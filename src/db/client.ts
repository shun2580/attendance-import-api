import { resolve } from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'

// PostgreSQL is reached through a unix socket, not through a port. pg takes a host that starts with "/" as the
// directory of the socket. scripts/db.sh puts it into .db/<name>.
export function connect(socketDir = process.env.DB_SOCKET_DIR ?? '.db/dev') {
  const pool = new pg.Pool({
    host: resolve(socketDir),
    user: 'app',
    database: 'attendance'
  })
  return { db: drizzle(pool), pool }
}
