import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Page } from 'playwright'
import { AutomationOperationError } from './automation-errors.js'
import type { AutomationApplicationDraft } from './types.js'

export const automationStages = [
  'STARTING',
  'OPENING_BROWSER',
  'OPENING_JOB',
  'READING_FORM',
  'FILLING_FIELDS',
  'UPLOADING_RESUME',
  'WAITING_REVIEW',
  'SUBMITTING',
  'VERIFYING_SUBMISSION',
  'SUBMITTED',
  'MANUAL_REQUIRED',
  'FAILED',
] as const

export type AutomationStage = typeof automationStages[number]

export type SubmissionConfirmation = {
  confirmed: true
  confirmationUrl: string
  externalApplicationId: string | null
  evidence: 'SUCCESS_MESSAGE' | 'CONFIRMATION_URL' | 'EXTERNAL_ID'
}

type RunInput = {
  page: Page
  draft: AutomationApplicationDraft
  resume: { originalName: string; data: Uint8Array }
  onStage: (stage: AutomationStage) => Promise<void>
}

async function visibleCount(page: Page, selectors: string) {
  const locator = page.locator(selectors)
  const count = await locator.count()
  for (let index = 0; index < count; index += 1) {
    if (await locator.nth(index).isVisible().catch(() => false)) return true
  }
  return false
}

async function fillFirst(page: Page, selectors: string, value: string) {
  const locator = page.locator(selectors)
  const count = await locator.count()
  for (let index = 0; index < count; index += 1) {
    const field = locator.nth(index)
    if (await field.isVisible().catch(() => false)) {
      await field.fill(value)
      return true
    }
  }
  return false
}

export class PlaywrightApplicationRunner {
  async run(input: RunInput): Promise<SubmissionConfirmation> {
    const { page, draft, onStage } = input
    await onStage('OPENING_JOB')
    await page.goto(draft.jobUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await this.detectProtection(page)

    const applyButton = page.locator([
      '[data-jobhunter-apply]',
      'a:has-text("Candidatar")',
      'button:has-text("Candidatar")',
      'a:has-text("Apply")',
      'button:has-text("Apply")',
    ].join(', ')).first()
    if (await applyButton.isVisible().catch(() => false)) {
      await applyButton.click()
      await page.waitForTimeout(500)
    }

    await onStage('READING_FORM')
    await this.detectProtection(page)
    const form = page.locator('form').first()
    if (!(await form.isVisible().catch(() => false))) {
      throw new AutomationOperationError(
        'FORM_NOT_SUPPORTED',
        'O formulário desta vaga ainda não é suportado.',
        422,
        'Abra a vaga e candidate-se manualmente.',
      )
    }

    await onStage('FILLING_FIELDS')
    await fillFirst(page, 'input[name*="name" i], input[autocomplete="name"]', draft.candidateName)
    await fillFirst(page, 'input[type="email"], input[name*="email" i]', draft.candidateEmail)
    await fillFirst(
      page,
      'textarea[name*="message" i], textarea[name*="cover" i], textarea',
      draft.applicationMessage,
    )
    for (const question of draft.questions) {
      if (question.requiresManualReview || question.sensitive || !question.answer) {
        throw new AutomationOperationError(
          'UNKNOWN_QUESTION',
          `A pergunta “${question.label.slice(0, 120)}” exige revisão manual.`,
          422,
          'Responda a pergunta manualmente antes do envio.',
        )
      }
      const escapedName = question.id.replaceAll('"', '\\"')
      await fillFirst(page, `[name="${escapedName}"], [data-question-id="${escapedName}"]`, question.answer)
    }

    const unresolvedRequired = await form.locator(
      'input[required]:not([type="hidden"]):not([type="file"]), textarea[required], select[required]',
    ).evaluateAll((elements) => elements.some((element) => {
      const field = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      return !field.disabled && !String(field.value ?? '').trim()
    }))
    if (unresolvedRequired) {
      throw new AutomationOperationError(
        'UNKNOWN_QUESTION',
        'O formulário possui campos obrigatórios que não puderam ser respondidos com segurança.',
        422,
        'Revise e preencha os campos pendentes manualmente.',
      )
    }

    await onStage('UPLOADING_RESUME')
    const upload = form.locator('input[type="file"]').first()
    if (!(await upload.count())) {
      throw new AutomationOperationError(
        'RESUME_UPLOAD_FAILED',
        'O campo para anexar o currículo não foi encontrado.',
        422,
        'Anexe o currículo manualmente.',
      )
    }
    const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'jobhunter-resume-'))
    const safeName = path.basename(input.resume.originalName).replace(/[^\w. -]/g, '_')
    const temporaryResume = path.join(temporaryDirectory, safeName || 'curriculo.pdf')
    try {
      await writeFile(temporaryResume, input.resume.data)
      await upload.setInputFiles(temporaryResume)
      await onStage('SUBMITTING')
      const submit = form.locator([
        '[data-jobhunter-submit]',
        'button[type="submit"]',
        'input[type="submit"]',
        'button:has-text("Enviar candidatura")',
        'button:has-text("Submit application")',
      ].join(', ')).first()
      if (!(await submit.isVisible().catch(() => false))) {
        throw new AutomationOperationError(
          'FORM_NOT_SUPPORTED',
          'O botão de envio do formulário não foi identificado.',
          422,
          'Conclua a candidatura manualmente.',
        )
      }
      const previousUrl = page.url()
      await submit.click()
      await onStage('VERIFYING_SUBMISSION')
      await Promise.race([
        page.waitForURL(
          (url) => url.toString() !== previousUrl
            && /confirm|success|submitted|application-complete|obrigado/i.test(url.toString()),
          { timeout: 15_000 },
        ).catch(() => undefined),
        page.locator(
          '[data-jobhunter-success], [role="status"]:has-text("sucesso"), text=/application (sent|submitted)/i, text=/candidatura (enviada|realizada)/i',
        ).first().waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
      ])
      await this.detectProtection(page)
      const confirmedByMessage = await visibleCount(
        page,
        '[data-jobhunter-success], [role="status"]:has-text("sucesso"), text=/application (sent|submitted)/i, text=/candidatura (enviada|realizada)/i',
      )
      const currentUrl = page.url()
      const confirmedByUrl = currentUrl !== previousUrl
        && /confirm|success|submitted|application-complete|obrigado/i.test(currentUrl)
      const externalApplicationId = new URL(currentUrl).searchParams.get('applicationId')
        ?? currentUrl.match(/applications?\/([\w-]{6,})/i)?.[1]
        ?? null
      if (!confirmedByMessage && !confirmedByUrl && !externalApplicationId) {
        throw new AutomationOperationError(
          'SUBMISSION_NOT_CONFIRMED',
          'O envio não pôde ser confirmado pela plataforma.',
          409,
          'Verifique a vaga manualmente antes de tentar novamente.',
        )
      }
      await onStage('SUBMITTED')
      return {
        confirmed: true,
        confirmationUrl: currentUrl,
        externalApplicationId,
        evidence: externalApplicationId
          ? 'EXTERNAL_ID'
          : confirmedByMessage ? 'SUCCESS_MESSAGE' : 'CONFIRMATION_URL',
      }
    } finally {
      await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private async detectProtection(page: Page) {
    if (await visibleCount(page, 'iframe[src*="captcha" i], [class*="captcha" i], [id*="captcha" i]')) {
      throw new AutomationOperationError(
        'CAPTCHA_REQUIRED',
        'A plataforma solicitou um CAPTCHA.',
        409,
        'Abra a plataforma e conclua o CAPTCHA manualmente.',
      )
    }
    if (await visibleCount(page, 'input[autocomplete="one-time-code"], input[name*="otp" i], input[name*="verification" i]')) {
      throw new AutomationOperationError(
        'TWO_FACTOR_REQUIRED',
        'A plataforma solicitou autenticação em duas etapas.',
        409,
        'Conclua a autenticação manualmente.',
      )
    }
  }
}
