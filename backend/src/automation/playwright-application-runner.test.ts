import assert from 'node:assert/strict'
import test from 'node:test'
import type { Locator, Page } from 'playwright'
import { AutomationOperationError } from './automation-errors.js'
import { PlaywrightApplicationRunner, type AutomationStage } from './playwright-application-runner.js'
import type { AutomationApplicationDraft } from './types.js'

function fakePage(confirmed: boolean) {
  let currentUrl = 'https://jobs.example.test/vacancy/123'

  const empty = {
    count: async () => 0,
    isVisible: async () => false,
    first() { return this },
    waitFor: async () => undefined,
    fill: async () => undefined,
    click: async () => undefined,
    setInputFiles: async () => undefined,
    evaluateAll: async () => false,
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
    isVisible: async () => true,
    first() { return this },
    click: async () => {
      if (confirmed) currentUrl = 'https://jobs.example.test/application/success?applicationId=abc-123'
    },
  } as unknown as Locator

  const form = {
    ...empty,
    isVisible: async () => true,
    first() { return this },
    locator: (selector: string) => {
      if (selector === 'input[type="file"]') return upload
      if (selector.includes('button[type="submit"]')) return submit
      return empty
    },
  } as unknown as Locator

  return {
    goto: async () => undefined,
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
