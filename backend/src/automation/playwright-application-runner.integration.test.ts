import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { PlaywrightApplicationRunner, type AutomationStage } from './playwright-application-runner.js'
import { localTestApplicationHtml } from './platforms/generic/local-test-page.js'
import type { AutomationApplicationDraft } from './types.js'

test('identifies and fills a complete local application form', async (context) => {
  let browser
  try {
    browser = await chromium.launch({ headless: true })
  } catch (error) {
    context.skip(`Chromium não está instalado: ${error instanceof Error ? error.message : String(error)}`)
    return
  }

  try {
    const page = await browser.newPage()
    const stages: AutomationStage[] = []
    const questions: string[] = []
    const draft: AutomationApplicationDraft = {
      platform: 'LOCAL_TEST',
      vacancyExternalId: 'local-form-1',
      jobUrl: `data:text/html;charset=utf-8,${encodeURIComponent(localTestApplicationHtml)}`,
      role: 'Desenvolvedor Front-end Júnior',
      company: 'Aurora Tecnologia',
      candidateName: 'Murilo Enzo de Souza',
      candidateEmail: 'murilo@example.test',
      candidatePhone: '11999999999',
      candidateState: 'São Paulo - SP',
      resumeId: 'resume-1',
      resumeName: 'curriculo.pdf',
      applicationMessage: 'Tenho interesse na oportunidade.',
      questions: [{
        id: 'confirmation',
        label: 'Confirmo que as informações profissionais são verdadeiras',
        answer: 'Sim',
        source: 'APPROVED_ANSWER',
        requiresManualReview: false,
        sensitive: false,
      }],
      requiresCaptcha: false,
      requiresAuthentication: false,
      manualActionReasons: [],
    }

    const result = await new PlaywrightApplicationRunner().run({
      page,
      draft,
      resume: { originalName: 'curriculo.pdf', data: new Uint8Array([37, 80, 68, 70]) },
      onStage: async (stage) => { stages.push(stage) },
      resolveQuestion: async (question, options) => {
        questions.push(question)
        if (question.includes('disponibilidade')) return 'Imediata'
        if (question.includes('modalidade') && options.includes('Remoto')) return 'Remoto'
        return null
      },
    })

    assert.equal(result.confirmed, true)
    assert.equal(result.evidence, 'SUCCESS_MESSAGE')
    assert.deepEqual(questions, [
      'Qual é a sua disponibilidade para início?',
      'Qual modalidade de trabalho você prefere?',
    ])
    assert.equal(await page.locator('#candidate-name').inputValue(), draft.candidateName)
    assert.equal(await page.locator('#candidate-email').inputValue(), draft.candidateEmail)
    assert.equal(await page.locator('#candidate-phone').inputValue(), draft.candidatePhone)
    assert.equal(await page.locator('#candidate-state').inputValue(), 'SP')
    assert.equal(await page.locator('#candidate-message').inputValue(), draft.applicationMessage)
    assert.equal(await page.locator('#candidate-availability').inputValue(), 'Imediata')
    assert.equal(await page.locator('input[name="workModel"]:checked').inputValue(), 'Remoto')
    assert.equal(await page.locator('#candidate-confirmation').isChecked(), true)
    assert.equal((await page.locator('#candidate-resume').inputValue()).endsWith('curriculo.pdf'), true)
    assert.equal(stages.at(-1), 'SUBMITTED')
  } finally {
    await browser.close()
  }
})
