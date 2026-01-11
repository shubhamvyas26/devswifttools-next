import { Redis } from '@upstash/redis'

// Initialize Upstash Redis
export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
})

// Cache configuration
export const CACHE_TTL = {
  TOPICS: 3600, // 1 hour
  SUBTOPICS: 3600, // 1 hour
  QUESTIONS: 600, // 10 minutes
  QUESTION_DETAIL: 300, // 5 minutes
  USER_PROGRESS: 60, // 1 minute
  COMPANIES: 86400, // 24 hours
} as const

// Cache key generators
export const cacheKeys = {
  topics: () => 'topics:all',
  topic: (slug: string) => `topic:${slug}`,
  subtopics: (topicId: string) => `subtopics:topic:${topicId}`,
  questions: (subtopicId: string) => `questions:subtopic:${subtopicId}`,
  question: (id: string) => `question:${id}`,
  unansweredQuestions: () => 'questions:unanswered',
  userProgress: (userId: string) => `progress:user:${userId}`,
  companies: () => 'companies:all',
  questionVotes: (questionId: string) => `votes:question:${questionId}`,
} as const

// Multi-layer cache helper
class CacheManager {
  // In-memory cache (L1) - only for server-side rendering
  private memoryCache = new Map<string, { data: any; expires: number }>()

  async get<T>(key: string): Promise<T | null> {
    // Check L1 cache (memory)
    const cached = this.memoryCache.get(key)
    if (cached && cached.expires > Date.now()) {
      return cached.data as T
    }

    // Check L2 cache (Redis)
    const redisData = await redis.get<T>(key)
    if (redisData) {
      // Populate L1 cache
      this.memoryCache.set(key, {
        data: redisData,
        expires: Date.now() + 60000, // 1 minute in memory
      })
      return redisData
    }

    return null
  }

  async set(key: string, value: any, ttl: number): Promise<void> {
    // Set L1 cache
    this.memoryCache.set(key, {
      data: value,
      expires: Date.now() + Math.min(ttl * 1000, 60000), // Max 1 min in memory
    })

    // Set L2 cache (Redis)
    await redis.setex(key, ttl, value)
  }

  async del(...keys: string[]): Promise<void> {
    // Clear from L1
    keys.forEach(key => this.memoryCache.delete(key))

    // Clear from L2
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    // Clear L1 matching pattern
    for (const key of this.memoryCache.keys()) {
      if (key.startsWith(pattern)) {
        this.memoryCache.delete(key)
      }
    }

    // Clear L2 - scan and delete (expensive, use sparingly)
    const keys = await redis.keys(`${pattern}*`)
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  }

  clearMemory(): void {
    this.memoryCache.clear()
  }
}

export const cache = new CacheManager()

// Helper function to wrap DB queries with caching
export async function withCache<T>(
  key: string,
  ttl: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  // Try cache first
  const cached = await cache.get<T>(key)
  if (cached !== null) {
    return cached
  }

  // Fetch from source
  const data = await fetchFn()

  // Cache it
  await cache.set(key, data, ttl)

  return data
}

// Rate limiting helper
export async function rateLimit(
  identifier: string,
  limit: number = 100,
  window: number = 60
): Promise<{ success: boolean; remaining: number; reset: number }> {
  const key = `ratelimit:${identifier}`

  const count = await redis.incr(key)

  if (count === 1) {
    await redis.expire(key, window)
  }

  const ttl = await redis.ttl(key)
  const remaining = Math.max(0, limit - count)
  const reset = Date.now() + (ttl * 1000)

  return {
    success: count <= limit,
    remaining,
    reset,
  }
}

// Atomic counter for votes
export async function incrementVoteCount(questionId: string): Promise<number> {
  const key = `votes:count:${questionId}`
  return await redis.incr(key)
}

export async function decrementVoteCount(questionId: string): Promise<number> {
  const key = `votes:count:${questionId}`
  return await redis.decr(key)
}

// Get or set vote count
export async function getVoteCount(questionId: string): Promise<number> {
  const key = `votes:count:${questionId}`
  const count = await redis.get<number>(key)
  return count || 0
}
