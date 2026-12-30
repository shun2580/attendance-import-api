import { applyMigrations } from '../src/db/migrate.js'

// Runs once before all test files. If the database cannot be reached, the whole run fails: no test is skipped.
export default async function setup() {
  await applyMigrations()
}
