/**
 * Subtopic Helper Functions
 * Auto-creates subtopics if they don't exist
 */

import { db } from '@/lib/db/turso'

/**
 * Get or create a subtopic
 * If subtopic doesn't exist, creates it automatically
 *
 * @param topicId - The topic ID
 * @param subtopicName - The subtopic name (e.g., "Concurrency", "Async Programming")
 * @returns The subtopic ID
 */
export async function getOrCreateSubtopic(
  topicId: string,
  subtopicName: string
): Promise<string> {
  // Generate slug from name
  const slug = subtopicName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  // Try to find existing subtopic
  const existing = await db.execute({
    sql: `SELECT id FROM subtopics
          WHERE slug = ? AND topic_id = ?`,
    args: [slug, topicId]
  })

  if (existing.rows.length > 0) {
    return (existing.rows[0] as any).id
  }

  // Get the highest order_index for this topic
  const maxOrderResult = await db.execute({
    sql: `SELECT COALESCE(MAX(order_index), 0) as max_order
          FROM subtopics
          WHERE topic_id = ?`,
    args: [topicId]
  })

  const maxOrder = (maxOrderResult.rows[0] as any).max_order
  const newOrderIndex = maxOrder + 1

  // Create new subtopic
  const subtopicId = crypto.randomUUID()

  await db.execute({
    sql: `INSERT INTO subtopics (id, topic_id, name, slug, order_index, question_count)
          VALUES (?, ?, ?, ?, ?, 0)`,
    args: [subtopicId, topicId, subtopicName, slug, newOrderIndex]
  })

  return subtopicId
}

/**
 * Generate slug from name
 * @param name - The name to slugify
 * @returns Slug string
 */
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
}
