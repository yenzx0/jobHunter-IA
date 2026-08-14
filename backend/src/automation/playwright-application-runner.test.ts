import assert from 'node:assert/strict'
import test from 'node:test'
import type { Locator, Page } from 'playwright'
import { AutomationOperationError } from './automation-errors.js'
import { PlaywrightApplicationRunner, type AutomationStage } from './playwright-application-runner.js'
import type { AutomationApplicationDraft } from './types.js'

function fakePage(confirmed: boolean, unresolvedQuestions: string[] = []) {
  let currentUrl = 'https://jobs.example.test/vacancy/123'

  const empty = {
    count: async () => 0,
    isVisible: async () => false,
    isEnabled: async () => true,
    first() { return this },
    nth() { return this },
    waitFor: async () => undefined,
    fill: async () => undefined,
    click: async () => undefined,
    textContent: async () => '',
    getAttribute: async () => null,
    allTextContents: async () => [],
    setInputFiles: async () => undefined,
    evaluateAll: async () => unresolvedQuestions.map((label) => ({ label, options: [] })),
    locator: () => empty,
  } as unknown as Locator

  const upload = {
    ...empty,
    count: async () => 1,
    first() { return this },
    setInputFiles: async () => undefined,
  } as unknown as Locator

  const submit = {
    ...empty,
    count: async () => 1,
    isVisible: async () => true,
    textContent: async () => 'Enviar candidatura',
    first() { return this },
    click: async () => {
      if (confirmed) currentUrl = 'https://jobs.example.test/application/success?applicationId=abc-123'
    },
  } as unknown as Locator

  const form = {
    ...empty,
    count: async () => 1,
    isVisible: async () => true,
    evaluate: async () => 20,
    first() { return this },
    locator: (selector: string) => {
      if (selector === 'input[type="file"]') return upload
      if (selector.includes('button[type="submit"]')) return submit
      return empty
    },
  } as unknown as Locator

  return {
    goto: async () => undefined,
    waitForTimeout: async () => undefined,
    url: () => currentUrl,
    waitForURL: async () => undefined,
    locator: (selector: string) => selector === 'form' ? form : empty,
  } as unknown as Page
}

const draft: AutomationApplicationDraft = {
  platform: 'LINKEDIN',
  vacancyExternalId: '123',
  jobUrl: 'https://jobs.example.test/vacancy/123',
  role: 'Frontend',
  company: 'Example',
  candidateName: 'Candidate',
  candidateEmail: 'candidate@example.test',
  resumeId: 'resume-1',
  resumeName: 'resume.pdf',
  applicationMessage: 'Tenho interesse.',
  questions: [],
  requiresCaptcha: false,
  requiresAuthentication: true,
  manualActionReasons: [],
}

test('marks submission only when a verifiable confirmation exists', async () => {
  const stages: AutomationStage[] = []
  const result = await new PlaywrightApplicationRunner().run({
    page: fakePage(true),
    draft,
    resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
    onStage: async (stage) => { stages.push(stage) },
  })
  assert.equal(result.confirmed, true)
  assert.equal(result.externalApplicationId, 'abc-123')
  assert.equal(stages.at(-1), 'SUBMITTED')
})

test('does not consider a click to be a confirmed submission', async () => {
  await assert.rejects(
    () => new PlaywrightApplicationRunner().run({
      page: fakePage(false),
      draft,
      resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
      onStage: async () => undefined,
    }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'SUBMISSION_NOT_CONFIRMED',
  )
})

test('returns the required field label when a question is unanswered', async () => {
  await assert.rejects(
    () => new PlaywrightApplicationRunner().run({
      page: fakePage(false, ['Possui disponibilidade para viagens?']),
      draft,
      resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
      onStage: async () => undefined,
    }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'UNKNOWN_QUESTION'
      && error.message.includes('Possui disponibilidade para viagens?')
      && error.actionRequired?.includes('Possui disponibilidade para viagens?') === true,
  )
})

test('preview reads the form and stops before the final submission click', async () => {
  const stages: AutomationStage[] = []
  const result = await new PlaywrightApplicationRunner().run({
    page: fakePage(false),
    draft,
    resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
    mode: 'PREVIEW',
    onStage: async (stage) => { stages.push(stage) },
  })
  assert.equal(result.preview, true)
  assert.equal(result.readyToSubmit, true)
  assert.equal(stages.at(-1), 'WAITING_REVIEW')
  assert.equal(stages.includes('SUBMITTING'), false)
  assert.equal(stages.includes('SUBMITTED'), false)
})

test('does not send a sensitive unanswered question to the automatic resolver', async () => {
  let resolverCalled = false
  await assert.rejects(
    () => new PlaywrightApplicationRunner().run({
      page: fakePage(false, ['Você possui alguma deficiência?']),
      draft,
      resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
      onStage: async () => undefined,
      resolveQuestion: async () => {
        resolverCalled = true
        return 'Não'
      },
    }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'UNKNOWN_QUESTION'
      && error.actionRequired?.includes('manualmente') === true,
  )
  assert.equal(resolverCalled, false)
})

test('reports when the automation browser has no network access', async () => {
  const page = fakePage(false)
  page.goto = async () => {
    throw new Error('page.goto: net::ERR_NETWORK_ACCESS_DENIED')
  }
  await assert.rejects(
    () => new PlaywrightApplicationRunner().run({
      page,
      draft,
      resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
      onStage: async () => undefined,
    }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'TEMPORARY_FAILURE'
      && error.message.includes('acesso à internet'),
  )
})

test('does not treat an in-progress Gupy application id as submission evidence', async () => {
  const page = fakePage(false)
  page.url = () => 'https://company.gupy.io/candidates/applications/746110773/steps/4181649230/curriculum'
  await assert.rejects(
    () => new PlaywrightApplicationRunner().run({
      page,
      draft: { ...draft, platform: 'GUPY' },
      resume: { originalName: 'resume.pdf', data: new Uint8Array([1, 2, 3]) },
      onStage: async () => undefined,
    }),
    (error) => error instanceof AutomationOperationError
      && error.code === 'SUBMISSION_NOT_CONFIRMED',
  )
})
