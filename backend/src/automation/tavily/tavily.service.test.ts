import assert from 'node:assert/strict'
import test from 'node:test'
import { AutomationOperationError } from '../automation-errors.js'
import { TavilyService } from './tavily.service.js'

test('normalizes Tavily results without exposing the API key', async () => {
  let receivedAuthorization = ''
  const fetcher: typeof fetch = async (_input, init) => {
    receivedAuthorization = new Headers(init?.headers).get('authorization') ?? ''
    return new Response(JSON.stringify({
      results: [{
        title: 'Desenvolvedor Front-end | Empresa Exemplo',
        url: 'https://www.linkedin.com/jobs/view/123456?utm_source=test',
        content: 'Descrição completa da vaga com requisitos de Vue, TypeScript, testes, comunicação e trabalho remoto.'.repeat(2),
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  const service = new TavilyService('test-api-key', 1_000, fetcher)
  const results = await service.searchJobs({ query: 'frontend', limit: 2 })

  assert.equal(receivedAuthorization, 'Bearer test-api-key')
  assert.equal(results.length, 1)
  assert.equal(results[0]?.platform, 'LINKEDIN')
  assert.equal(results[0]?.company, 'Empresa Exemplo')
  assert.doesNotMatch(results[0]?.url ?? '', /utm_source/)
  assert.match(results[0]?.dedupeKey ?? '', /^[a-f\d]{64}$/)
})

test('requires Tavily configuration only when a search is requested', async () => {
  const service = new TavilyService('')
  await assert.rejects(
    () => service.searchJobs({ query: 'frontend' }),
    (error) => error instanceof AutomationOperationError
      && error.status === 503,
  )
})

test('maps Tavily rate limit to a controlled error', async () => {
  const service = new TavilyService(
    'test-key',
    1_000,
    async () => new Response('{}', { status: 429 }),
  )
  await assert.rejects(
    () => service.searchJobs({ query: 'frontend' }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'TEMPORARY_FAILURE'
      && error.status === 429,
  )
})
