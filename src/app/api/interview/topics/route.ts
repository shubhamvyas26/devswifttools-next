import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { db } from '@/lib/db/turso'

/**
 * GET /api/interview/topics
 * Get all topics with their subtopics
 *
 * Authentication: ❌ Not required
 * Rate Limit: Relaxed (100/min)
 */
export async function GET(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: false,
    rateLimit: 'relaxed',
    allowedMethods: ['GET'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  try {
    const { searchParams } = new URL(request.url)
    const topicSlug = searchParams.get('topic')

    if (topicSlug) {
      // Get single topic with its subtopics
      const topicResult = await db.execute({
        sql: `SELECT id, name, slug, icon, question_count, description
              FROM topics
              WHERE slug = ?`,
        args: [topicSlug]
      })

      if (topicResult.rows.length === 0) {
        return NextResponse.json(
          { error: 'Topic not found' },
          { status: 404 }
        )
      }

      const topic = topicResult.rows[0] as any

      // Get subtopics for this topic
      const subtopicsResult = await db.execute({
        sql: `SELECT id, name, slug, question_count, description
              FROM subtopics
              WHERE topic_id = ?
              ORDER BY order_index ASC`,
        args: [topic.id]
      })

      return NextResponse.json({
        topic: {
          ...topic,
          subtopics: subtopicsResult.rows
        }
      })
    } else {
      // Get all topics with their subtopics
      const topicsResult = await db.execute({
        sql: `SELECT id, name, slug, icon, question_count, description
              FROM topics
              ORDER BY order_index ASC`,
        args: []
      })

      const topics = topicsResult.rows as any[]

      // Get all subtopics grouped by topic
      const subtopicsResult = await db.execute({
        sql: `SELECT id, topic_id, name, slug, question_count, description
              FROM subtopics
              ORDER BY order_index ASC`,
        args: []
      })

      const subtopicsByTopic: Record<string, any[]> = {}
      for (const subtopic of subtopicsResult.rows as any[]) {
        if (!subtopicsByTopic[subtopic.topic_id]) {
          subtopicsByTopic[subtopic.topic_id] = []
        }
        subtopicsByTopic[subtopic.topic_id].push(subtopic)
      }

      // Attach subtopics to topics
      const topicsWithSubtopics = topics.map(topic => ({
        ...topic,
        subtopics: subtopicsByTopic[topic.id] || []
      }))

      return NextResponse.json({
        topics: topicsWithSubtopics
      })
    }
  } catch (error) {
    console.error('Error fetching topics:', error)
    return NextResponse.json(
      { error: 'Failed to fetch topics' },
      { status: 500 }
    )
  }
}
