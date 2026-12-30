import { defineConfig } from 'drizzle-kit'

// Only used to write SQL files from the schema ("npm run db:generate"): no database connection is needed.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle'
})
