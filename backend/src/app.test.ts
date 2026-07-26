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

test('API permite cadastrar, listar, editar e excluir uma candidatura', async (context) => {
  const server = createApp().listen(0)
  context.after(() => server.close())

  await new Promise<void>((resolve) => {
    server.once('listening', resolve)
  })

  const address = server.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${address.port}/api/applications`
  const applicationInput = {
    company: 'Nuvem Labs',
    role: 'Desenvolvedor Frontend Júnior',
    location: 'São Paulo, SP',
    mode: 'Remoto',
    status: 'Salva',
    jobUrl: 'https://example.com/vaga',
    notes: 'Revisar requisitos.',
  }

  const invalidResponse = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ company: '' }),
  })
  assert.equal(invalidResponse.status, 400)

  const createResponse = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(applicationInput),
  })
  const createdBody = await createResponse.json()

  assert.equal(createResponse.status, 201)
  assert.equal(createdBody.data.company, applicationInput.company)
  assert.ok(createdBody.data.id)

  const listResponse = await fetch(baseUrl)
  const listBody = await listResponse.json()

  assert.equal(listResponse.status, 200)
  assert.equal(listBody.data.length, 1)

  const updateResponse = await fetch(`${baseUrl}/${createdBody.data.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'Entrevista' }),
  })
  const updatedBody = await updateResponse.json()

  assert.equal(updateResponse.status, 200)
  assert.equal(updatedBody.data.status, 'Entrevista')

  const deleteResponse = await fetch(`${baseUrl}/${createdBody.data.id}`, {
    method: 'DELETE',
  })
  assert.equal(deleteResponse.status, 204)

  const missingResponse = await fetch(`${baseUrl}/${createdBody.data.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'Salva' }),
  })
  assert.equal(missingResponse.status, 404)
})
