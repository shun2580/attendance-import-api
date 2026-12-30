import { connect } from './client.js'
import { seed } from './seed.js'

const { db, pool } = connect()
try {
  console.log((await seed(db)) ? 'sample data added' : 'sample data is already there, nothing changed')
} finally {
  await pool.end()
}
