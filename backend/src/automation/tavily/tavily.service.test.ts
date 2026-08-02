import assert from 'node:assert/strict'
import test from 'node:test'
import { AutomationOperationError } from '../automation-errors.js'
import { isLikelyIndividualJobResult, TavilyService } from './tavily.service.js'

test('rejects job search pages and keeps individual vacancies', () => {
  assert.equal(isLikelyIndividualJobResult(
    'https://br.linkedin.com/jobs/desenvolvedor-front-end-junior-vagas',
    '447 vagas de Desenvolvedor Front End Junior em: Brasil',
  ), false)
  assert.equal(isLikelyIndividualJobResult(
    'https://pt.indeed.com/q-junior-front-end-developer-ofertas.html',
    '200+ Ofertas (Junior Front End Developer)',
  ), false)
  assert.equal(isLikelyIndividualJobResult(
    'https://glassdoor.com.br/Vaga/desenvolvedor-front-end-vagas-SRCH_KO0,30.htm',
    '41 vagas de Desenvolvedor Front End',
  ), false)
  assert.equal(isLikelyIndividualJobResult(
    'https://jobs.recrutei.com.br/devellop-labs/vacancy/12698-desenvolvedor-front-end',
    'Desenvolvedor Front end Júnior',
  ), true)
  assert.equal(isLikelyIndividualJobResult(
    'https://www.linkedin.com/jobs/view/123456',
    'Desenvolvedor Front-end | Empresa Exemplo',
  ), true)
  assert.equal(isLikelyIndividualJobResult(
    'https://play.google.com/store/apps/details?id=br.gov.fazenda.receita.eprocesso',
    'e-Processo | Apps on Google Play',
  ), false)
  assert.equal(isLikelyIndividualJobResult(
    'https://empresa.example/careers/desenvolvedor-front-end-junior',
    'Desenvolvedor Front-end Júnior | Empresa Exemplo',
  ), true)
})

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
