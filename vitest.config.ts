import { defineConfig } from 'vitest/config'

// The tests use the database "test", never the one of development, unless DB_SOCKET_DIR says otherwise.
process.env.DB_SOCKET_DIR ??= '.db/test'

export default defineConfig({
  test: {
    globalSetup: ['./test/global-setup.ts'],
    // The test files share one database: they run one after another.
    fileParallelism: false
  }
})
