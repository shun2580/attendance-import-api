import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { connect } from './client.js'

// The folder that "npm run db:generate" writes. The path is the same from src/db and from dist/db.
const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

export async function applyMigrations(socketDir?: string): Promise<void> {
  const { db, pool } = connect(socketDir)
  try {
    await migrate(db, { migrationsFolder })
  } finally {
    await pool.end()
  }
}
