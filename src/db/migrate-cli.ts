import { applyMigrations } from './migrate.js'

// Migrations are applied by this command only. The server never changes the database when it starts.
await applyMigrations()
console.log('migrations applied')
