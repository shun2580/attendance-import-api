import { describe, expect, test } from 'vitest'
import app from '../src/app.js'

describe('GET /healthz', () => {
  test('returns 200 and {"status":"ok"}', async () => {
    const res = await app.request('/healthz')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })
})
