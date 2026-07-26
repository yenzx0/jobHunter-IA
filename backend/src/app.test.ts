import assert from 'node:assert/strict'
import test from 'node:test'
import type { AddressInfo } from 'node:net'
import { createApp } from './app.js'

test('GET /api/health informa que o backend está funcionando', async (context) => {
  const server = createApp().listen(0)
  context.after(() => server.close())

  await new Promise<void>((resolve) => {
    server.once('listening', resolve)
  })

  const address = server.address() as AddressInfo
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.status, 'ok')
  assert.equal(body.service, 'jobhunter-ai-backend')
  assert.match(body.timestamp, /^\d{4}-\d{2}-\d{2}T/)
})
