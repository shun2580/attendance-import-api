import { Hono } from 'hono'
import { defineHandler } from 'hono/handler'

const app = new Hono()

app.get(
  '/healthz',
  defineHandler(() => ({ status: 'ok' }))
)

export default app
