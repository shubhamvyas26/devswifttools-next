import { createClient, type Client, type ResultSet } from '@libsql/client/web'
// The /web client talks HTTP only; the default Node client loads a native binary that Cloudflare Workers can't run.

// Created on first use, not at import: `next build` imports routes to collect page data,
// and build environments (Cloudflare) don't have the database secrets.
let client: Client | null = null
function getClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL
    if (!url) throw new Error('TURSO_DATABASE_URL is not set')
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  }
  return client
}

export const db = {
  execute: ((...args: Parameters<Client['execute']>) => getClient().execute(...args)) as Client['execute'],
}

// Type-safe query helpers
export async function query<T = any>(sql: string, args: any[] = []): Promise<T[]> {
  const result: ResultSet = await db.execute({ sql, args })
  return result.rows as T[]
}

export async function queryOne<T = any>(sql: string, args: any[] = []): Promise<T | null> {
  const result: ResultSet = await db.execute({ sql, args })
  return (result.rows[0] as T) || null
}

export async function execute(sql: string, args: any[] = []): Promise<ResultSet> {
  return await db.execute({ sql, args })
}

// Transaction helper
export async function transaction<T>(
  callback: (tx: Client) => Promise<T>
): Promise<T> {
  // Note: Turso/libSQL doesn't support transactions in the same way as Postgres
  // For now, we'll execute operations sequentially
  // TODO: Implement proper transaction support when available
  return await callback(getClient())
}

// Batch operations
export async function batch(statements: { sql: string; args?: any[] }[]): Promise<ResultSet[]> {
  const results: ResultSet[] = []
  for (const stmt of statements) {
    const result = await db.execute({ sql: stmt.sql, args: stmt.args || [] })
    results.push(result)
  }
  return results
}

// Health check
export async function healthCheck(): Promise<boolean> {
  try {
    await db.execute('SELECT 1')
    return true
  } catch (error) {
    console.error('Database health check failed:', error)
    return false
  }
}
