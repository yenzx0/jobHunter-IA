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

async function clickFirstVisible(page: Page, selectors: string): Promise<Page | null> {
  const locator = page.locator(selectors)
  const count = await locator.count()
  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index)
    if (await candidate.isVisible().catch(() => false)) {
      const opensNewTab = (await candidate.getAttribute('target'))?.toLowerCase() === '_blank'
      const popupPromise = opensNewTab
        ? page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null)
        : Promise.resolve(null)
      await candidate.click()
      return await popupPromise ?? page
    }
  }
  return null
}

export class PlaywrightApplicationRunner {
  async run(input: RunInput): Promise<SubmissionConfirmation> {
    let { page } = input
    const { draft, onStage } = input
    await onStage('OPENING_JOB')
    await page.goto(draft.jobUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await this.detectProtection(page)

    const applySelectors = [
      '[data-jobhunter-apply]',
      'a[href*="/register" i]',
      'a[href*="/signup" i]',
      'a[href*="/apply" i]',
      'a[href*="application" i]',
      'a:has-text("Candidatar")',
      'button:has-text("Candidatar")',
      'a:has-text("Apply")',
      'button:has-text("Apply")',
    ].join(', ')
    const applicationPage = await clickFirstVisible(page, applySelectors)
    if (applicationPage) {
      page = applicationPage
      await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined)
      await page.waitForTimeout(1_000)
    }

    await onStage('READING_FORM')
    await this.detectProtection(page)
    const form = page.locator('form').first()
    if (!(await form.isVisible().catch(() => false))) {
      if (await visibleCount(page, 'text=/crie sua conta|cadastre-se|create (an )?account|sign up/i')) {
        throw new AutomationOperationError(
          'LOGIN_REQUIRED',
          'A plataforma exige criação de conta ou confirmação do cadastro antes da candidatura.',
          409,
          'Confirme um e-mail real no Perfil e conclua o cadastro solicitado pela plataforma.',
        )
      }
      if (await visibleCount(page, 'input[type="password"], form[action*="login" i], a[href*="login" i]')) {
        throw new AutomationOperationError(
          'LOGIN_REQUIRED',
          'A plataforma exige login antes de abrir o formulário.',
          409,
          'Conecte a plataforma no Perfil ou faça a candidatura manualmente.',
        )
      }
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
    if (draft.candidatePhone) {
      await fillFirst(page, 'input[type="tel"], input[name*="phone" i], input[name*="telefone" i], input[name*="celular" i]', draft.candidatePhone)
    }
    if (draft.candidateCpf) {
      await fillFirst(page, 'input[name*="cpf" i], input[autocomplete="off"][placeholder*="CPF" i]', draft.candidateCpf)
    }
    if (draft.candidateRg) {
      await fillFirst(page, 'input[name="rg" i], input[name*="identity" i], input[placeholder*="RG" i]', draft.candidateRg)
    }
    if (draft.candidatePostalCode) {
      await fillFirst(page, 'input[autocomplete="postal-code"], input[name*="postal" i], input[name*="cep" i]', draft.candidatePostalCode)
    }
    if (draft.candidateAddress) {
      await fillFirst(page, 'input[autocomplete="street-address"], input[name*="address" i], input[name*="endereco" i]', draft.candidateAddress)
    }
    if (draft.candidateAddressNumber) {
      await fillFirst(page, 'input[name*="addressNumber" i], input[name*="numero" i]', draft.candidateAddressNumber)
    }
    if (draft.candidateNeighborhood) {
      await fillFirst(page, 'input[name*="neighborhood" i], input[name*="bairro" i]', draft.candidateNeighborhood)
    }
    if (draft.candidateState) {
      await fillFirst(page, 'input[autocomplete="address-level1"], input[name*="state" i], input[name*="estado" i]', draft.candidateState)
    }
    if (draft.candidateCountry) {
      await fillFirst(page, 'input[autocomplete="country-name"], input[name*="country" i], input[name*="pais" i]', draft.candidateCountry)
    }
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
    if (await visibleCount(page, 'text=/access denied|unusual traffic|automated requests|acesso bloqueado/i')) {
      throw new AutomationOperationError(
        'PLATFORM_RESTRICTED',
        'A plataforma restringiu o acesso automatizado.',
        409,
        'Abra a vaga e conclua a candidatura manualmente.',
      )
    }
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
