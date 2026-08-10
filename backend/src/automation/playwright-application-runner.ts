import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Locator, Page } from 'playwright'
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
  evidence: 'SUCCESS_MESSAGE' | 'CONFIRMATION_URL' | 'EXTERNAL_ID' | 'ALREADY_APPLIED'
}

type RunInput = {
  page: Page
  draft: AutomationApplicationDraft
  resume: { originalName: string; data: Uint8Array }
  onStage: (stage: AutomationStage) => Promise<void>
  resolveQuestion?: (question: string) => Promise<string | null>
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

async function clickFirstVisible(page: Page, selectors: string | string[]): Promise<Page | null> {
  for (const selector of Array.isArray(selectors) ? selectors : [selectors]) {
    const locator = page.locator(selector)
    const count = await locator.count()
    for (let index = 0; index < count; index += 1) {
      const candidate = locator.nth(index)
      if (await candidate.isVisible().catch(() => false)) {
        const opensNewTab = (await candidate.getAttribute('target'))?.toLowerCase() === '_blank'
        const popupPromise = opensNewTab
          ? page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null)
          : Promise.resolve(null)
        try {
          await candidate.click({ timeout: 5_000 })
        } catch {
          // O modal promocional do InfoJobs pode reaparecer entre a leitura e
          // o clique. O elemento de candidatura já foi identificado e está
          // visível; o clique forçado evita somente essa sobreposição.
          await candidate.click({ force: true, timeout: 5_000 })
        }
        return await popupPromise ?? page
      }
    }
  }
  return null
}

function directGupyApplyUrl(draft: AutomationApplicationDraft) {
  if (draft.platform !== 'GUPY') return null
  try {
    const source = new URL(draft.jobUrl)
    let jobId = source.pathname.match(/\/jobs?\/(\d+)/)?.[1] ?? null
    if (!jobId && draft.vacancyExternalId.startsWith('eyJ')) {
      const decoded = JSON.parse(Buffer.from(draft.vacancyExternalId, 'base64').toString('utf8')) as { jobId?: number | string }
      if (decoded.jobId) jobId = String(decoded.jobId)
    }
    if (!jobId) return null
    const target = new URL(`/candidates/jobs/${jobId}/apply`, source.origin)
    target.searchParams.set('jobBoardSource', source.searchParams.get('jobBoardSource') || 'gupy_portal')
    return target.toString()
  } catch {
    return null
  }
}

function isAuthenticationUrl(url: string) {
  try {
    const parsed = new URL(url)
    return /(^|\.)(login|accounts?)\./i.test(parsed.hostname)
      || /\/(account\/login|login|signin)(\/|$)/i.test(parsed.pathname)
  } catch {
    return false
  }
}

export class PlaywrightApplicationRunner {
  async run(input: RunInput): Promise<SubmissionConfirmation> {
    let { page } = input
    const { draft, onStage } = input
    await onStage('OPENING_JOB')
    await page.goto(draft.jobUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await this.acceptCookieConsent(page)
    await this.detectProtection(page)

    // No InfoJobs, o fluxo de candidatura é renderizado dentro da pesquisa de
    // vagas. Abrir apenas a URL pública pode mostrar o formulário de busca em
    // vez da ação de candidatura. Reproduzimos o caminho oficial do candidato.
    if (draft.platform === 'INFOJOBS') {
      await this.openInfoJobsSearchResult(page, draft)
    }

    const applySelectors = [
      '[data-jobhunter-apply]',
      ...(draft.platform === 'INFOJOBS' ? [
        'a:has-text("CANDIDATAR-ME")',
        'button:has-text("CANDIDATAR-ME")',
        'a:has-text("Candidatar-se")',
        'button:has-text("Candidatar-se")',
        'input[type="button"][value*="Candidat" i]',
        'input[type="submit"][value*="Candidat" i]',
        'a[aria-label*="Candidat" i]',
        'button[aria-label*="Candidat" i]',
        '[data-testid*="apply" i]',
        '[data-test*="apply" i]',
      ] : []),
      'button:has-text("Candidatar")',
      'a:has-text("Candidatar")',
      'input[type="button"][value*="Candidatar" i]',
      'input[type="submit"][value*="Candidatar" i]',
      'a[href*="/apply" i]',
      'a[href*="application" i]',
      'a:has-text("Apply")',
      'button:has-text("Apply")',
    ]
    // Algumas versões do InfoJobs inserem o CTA depois do HTML inicial.
    // Aguardamos o botão, sem confundir o formulário de busca da página com
    // o formulário de candidatura.
    await page.locator(applySelectors.join(', ')).first()
      .waitFor({ state: 'visible', timeout: draft.platform === 'INFOJOBS' ? 8_000 : 2_000 })
      .catch(() => undefined)
    if (draft.platform === 'INFOJOBS') await this.dismissInfoJobsPremiumModal(page)
    const existingApplication = await this.readExistingInfoJobsApplication(page)
    if (existingApplication) return existingApplication
    const gupyApplyUrl = directGupyApplyUrl(draft)
    const applicationPage = gupyApplyUrl
      ? (await page.goto(gupyApplyUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 }), page)
      : await clickFirstVisible(page, applySelectors)
    if (applicationPage) {
      page = applicationPage
      await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined)
      await page.waitForTimeout(1_000)
      await this.acceptCookieConsent(page)
    }

    if (isAuthenticationUrl(page.url())) {
      throw new AutomationOperationError(
        'LOGIN_REQUIRED',
        'O InfoJobs solicitou login novamente ao iniciar a candidatura.',
        409,
        'Reconecte o InfoJobs no Perfil e confirme que a Área do Candidato abriu antes de fechar a janela.',
      )
    }

    if (draft.platform.length >= 0) return this.runMultiStepForm(page, input)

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
          `Responda: “${question.label.slice(0, 120)}”`,
        )
      }
      const escapedName = question.id.replaceAll('"', '\\"')
      await fillFirst(page, `[name="${escapedName}"], [data-question-id="${escapedName}"]`, question.answer)
    }

    const unresolvedRequired = await form.locator(
      'input[required]:not([type="hidden"]):not([type="file"]), textarea[required], select[required]',
    ).evaluateAll((elements) => elements.flatMap((element) => {
      const field = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      if (field.disabled || String(field.value ?? '').trim()) return []
      const explicitLabel = field.id
        ? document.querySelector(`label[for="${CSS.escape(field.id)}"]`)?.textContent
        : null
      const wrappingLabel = field.closest('label')?.textContent
      const label = explicitLabel
        || field.getAttribute('aria-label')
        || field.getAttribute('placeholder')
        || wrappingLabel
        || field.getAttribute('name')
        || 'Campo obrigatório'
      return [label.replace(/\s+/g, ' ').trim().slice(0, 180)]
    }))
    if (Array.isArray(unresolvedRequired) && unresolvedRequired.length) {
      const question = unresolvedRequired[0]
      throw new AutomationOperationError(
        'UNKNOWN_QUESTION',
        `Pergunta pendente: “${question}”`,
        422,
        `Responda: “${question}”`,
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

  private async runMultiStepForm(page: Page, input: RunInput): Promise<SubmissionConfirmation> {
    const { draft, onStage } = input
    const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'jobhunter-resume-'))
    const safeName = path.basename(input.resume.originalName).replace(/[^\w. -]/g, '_')
    const temporaryResume = path.join(temporaryDirectory, safeName || 'curriculo.pdf')
    await writeFile(temporaryResume, input.resume.data)

    try {
      for (let step = 0; step < 12; step += 1) {
        await onStage(step === 0 ? 'READING_FORM' : 'FILLING_FIELDS')
        await this.acceptCookieConsent(page)
        await this.detectProtection(page)
        if (isAuthenticationUrl(page.url())) {
          throw new AutomationOperationError(
            'LOGIN_REQUIRED',
            'A plataforma redirecionou para a tela de login durante a candidatura.',
            409,
            'Reconecte a plataforma no Perfil e tente novamente.',
          )
        }
        const form = await this.findApplicationForm(page)
        console.info('[automation:runner] form-step', {
          platform: draft.platform,
          step: step + 1,
          url: page.url(),
          forms: await page.locator('form').count(),
          fields: await page.locator('input, textarea, select').count(),
        })
        if (!form || !(await form.isVisible().catch(() => false))) {
          const dynamicPanels = await page.locator('[role="dialog"], [class*="modal" i], [class*="drawer" i]').evaluateAll((elements) =>
            elements.flatMap((element) => {
              const html = element as HTMLElement
              if (!html.offsetParent) return []
              const controls = [...html.querySelectorAll('button, a, input, select, textarea')]
                .slice(0, 20)
                .map((control) => ({
                  tag: control.tagName.toLowerCase(),
                  type: control.getAttribute('type'),
                  text: (control.textContent || control.getAttribute('value') || control.getAttribute('aria-label') || control.getAttribute('placeholder') || '')
                    .replace(/\s+/g, ' ').trim().slice(0, 100),
                }))
              return [{
                text: (html.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 500),
                controls,
              }]
            }),
          ).catch(() => [])
          console.info('[automation:runner] dynamic application panels', {
            platform: draft.platform,
            panels: dynamicPanels,
          })
          if (await visibleCount(page, 'input[type="password"], form[action*="login" i], a[href*="login" i]')) {
            throw new AutomationOperationError(
              'LOGIN_REQUIRED',
              'A plataforma solicitou login novamente antes da candidatura.',
              409,
              'Reconecte a plataforma no Perfil.',
            )
          }
          throw new AutomationOperationError(
            'FORM_NOT_SUPPORTED',
            'A plataforma não exibiu o formulário de candidatura.',
            422,
            'Abra a vaga para revisar a etapa que não foi reconhecida.',
          )
        }
        if (await visibleCount(page, 'input[type="password"], input[autocomplete="current-password"], form[action*="login" i], form[action*="signin" i]')) {
          throw new AutomationOperationError(
            'LOGIN_REQUIRED',
            'A sessão da plataforma não está autenticada na área de candidatura.',
            409,
            'Reconecte a plataforma no Perfil e conclua o login de candidato.',
          )
        }

        await onStage('FILLING_FIELDS')
        await this.fillKnownFields(page, draft)
        await this.fillApprovedQuestions(page, draft)

        const unresolved = await this.unresolvedQuestions(form)
        if (unresolved.length) {
          const question = unresolved[0]!
          const resolvedAnswer = await input.resolveQuestion?.(question)
          if (resolvedAnswer && await this.applyResolvedAnswer(form, question, resolvedAnswer)) {
            continue
          }
          throw new AutomationOperationError(
            'UNKNOWN_QUESTION',
            `Pergunta pendente: “${question}”`,
            422,
            `Responda: “${question}”`,
          )
        }

        const upload = form.locator('input[type="file"]:not([disabled])').first()
        if (await upload.count()) {
          await onStage('UPLOADING_RESUME')
          await upload.setInputFiles(temporaryResume)
        }

        const stepButtonSelectors = [
          '[data-jobhunter-submit]',
          'button[type="submit"]',
          'input[type="submit"]',
          'button:has-text("Continuar")',
          'button:has-text("Próximo")',
          'button:has-text("Avançar")',
          'button:has-text("Next")',
          'button:has-text("Enviar candidatura")',
          'button:has-text("Finalizar candidatura")',
          'a:has-text("CONCLUIR CANDIDATURA")',
          'button:has-text("CONCLUIR CANDIDATURA")',
          'button:has-text("Submit application")',
          ...(draft.platform === 'INFOJOBS' ? [
            'a:has-text("CANDIDATAR-ME")',
            'button:has-text("CANDIDATAR-ME")',
          ] : []),
        ]
        let button = await this.firstVisibleButton(form, stepButtonSelectors)
        // O InfoJobs renderiza os botões de ação como irmãos do formulário em
        // algumas versões do modal. A busca global continua limitada aos dois
        // rótulos específicos para não clicar em navegação ou anúncios.
        if (!button && draft.platform === 'INFOJOBS') {
          button = await this.firstVisibleButton(page.locator('body'), [
            'a:has-text("CONCLUIR CANDIDATURA")',
            'button:has-text("CONCLUIR CANDIDATURA")',
            'a:has-text("CANDIDATAR-ME")',
            'button:has-text("CANDIDATAR-ME")',
          ])
        }
        if (!button) {
          const controls = await form.locator('button, input[type="submit"], a').evaluateAll((elements) =>
            elements.slice(0, 20).map((element) => ({
              tag: element.tagName.toLowerCase(),
              type: element.getAttribute('type'),
              text: (element.textContent || element.getAttribute('value') || element.getAttribute('aria-label') || '')
                .replace(/\s+/g, ' ').trim().slice(0, 100),
              className: String(element.getAttribute('class') || '').slice(0, 120),
            })),
          ).catch(() => [])
          console.info('[automation:runner] unsupported form controls', {
            platform: draft.platform,
            step: step + 1,
            controls,
          })
          const visibleActions = await page.locator('button, a, input[type="submit"]').evaluateAll((elements) =>
            elements.flatMap((element) => {
              const html = element as HTMLElement
              if (!html.offsetParent || element.hasAttribute('disabled')) return []
              const label = (element.textContent || element.getAttribute('value') || element.getAttribute('aria-label') || '')
                .replace(/\s+/g, ' ').trim().slice(0, 80)
              return label ? [label] : []
            }).slice(0, 12),
          ).catch(() => [])
          const visibleHint = visibleActions.length
            ? ` Controles visíveis: ${visibleActions.join(' | ')}`
            : ''
          throw new AutomationOperationError(
            'FORM_NOT_SUPPORTED',
            `O botão para continuar ou enviar a candidatura não foi identificado.${visibleHint}`,
            422,
            'Abra a vaga para revisar o formulário.',
          )
        }

        const buttonLabel = `${await button.textContent().catch(() => '')} ${await button.getAttribute('value').catch(() => '')}`.trim()
        // No InfoJobs, "CANDIDATAR-ME" abre a próxima etapa. Somente
        // "CONCLUIR CANDIDATURA" representa o envio final verificável.
        const finalSubmission = /enviar candidatura|finalizar candidatura|concluir candidatura|submit application|candidatar-se|aplicar/i.test(buttonLabel)
          && !(draft.platform === 'INFOJOBS' && /candidatar-me/i.test(buttonLabel))
        const previousUrl = page.url()
        await onStage(finalSubmission ? 'SUBMITTING' : 'FILLING_FIELDS')
        await button.click()
        await page.waitForTimeout(1_200)
        await this.detectProtection(page)

        const confirmation = await this.readConfirmation(page, previousUrl)
        if (confirmation) {
          await onStage('SUBMITTED')
          return confirmation
        }
        if (finalSubmission) {
          const validationText = await page.locator('[role="alert"], [class*="error" i], [aria-invalid="true"]').allTextContents().catch(() => [])
          const detail = validationText.map((text) => text.trim()).filter(Boolean)[0]
          throw new AutomationOperationError(
            detail ? 'UNKNOWN_QUESTION' : 'SUBMISSION_NOT_CONFIRMED',
            detail ? `Pergunta ou validação pendente: “${detail.slice(0, 180)}”` : 'O envio não pôde ser confirmado pela plataforma.',
            409,
            detail ? `Responda: “${detail.slice(0, 180)}”` : 'Verifique a vaga antes de tentar novamente.',
          )
        }
      }
      throw new AutomationOperationError(
        'FORM_NOT_SUPPORTED',
        'A candidatura possui mais etapas do que o JobHunter consegue concluir com segurança.',
        422,
        'Abra a vaga para concluir as etapas restantes.',
      )
    } finally {
      await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private async fillKnownFields(page: Page, draft: AutomationApplicationDraft) {
    await fillFirst(page, 'input[name*="name" i], input[autocomplete="name"]', draft.candidateName)
    await fillFirst(page, 'input[type="email"], input[name*="email" i]', draft.candidateEmail)
    const values: Array<[string, string | null | undefined]> = [
      ['input[type="tel"], input[name*="phone" i], input[name*="telefone" i], input[name*="celular" i]', draft.candidatePhone],
      ['input[name*="cpf" i], input[placeholder*="CPF" i]', draft.candidateCpf],
      ['input[name="rg" i], input[name*="identity" i], input[placeholder*="RG" i]', draft.candidateRg],
      ['input[autocomplete="postal-code"], input[name*="postal" i], input[name*="cep" i]', draft.candidatePostalCode],
      ['input[autocomplete="street-address"], input[name*="address" i], input[name*="endereco" i]', draft.candidateAddress],
      ['input[name*="addressNumber" i], input[name*="numero" i]', draft.candidateAddressNumber],
      ['input[name*="neighborhood" i], input[name*="bairro" i]', draft.candidateNeighborhood],
      ['input[autocomplete="address-level1"], input[name*="state" i], input[name*="estado" i]', draft.candidateState],
      ['input[autocomplete="country-name"], input[name*="country" i], input[name*="pais" i]', draft.candidateCountry],
    ]
    for (const [selector, value] of values) if (value) await fillFirst(page, selector, value)
    await fillFirst(page, 'textarea[name*="message" i], textarea[name*="cover" i]', draft.applicationMessage)
  }

  private async openInfoJobsSearchResult(page: Page, draft: AutomationApplicationDraft) {
    // Mantém a navegação iniciada na Área do Candidato. Ir direto para a home
    // pública pode remover o contexto que o InfoJobs usa para montar o painel
    // autenticado da busca.
    await page.goto('https://www.infojobs.com.br/Candidate/', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await this.acceptCookieConsent(page)

    const jobSearchLink = page.getByText(/achar vagas/i, { exact: false }).first()
    if (await jobSearchLink.isVisible().catch(() => false)) {
      await jobSearchLink.click().catch(() => undefined)
      await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined)
      await page.waitForTimeout(800)
    }

    const title = draft.role
      .replace(/^vaga de emprego de\s+/i, '')
      .replace(/\s+em\s+.+$/i, '')
      .trim()
    const location = /sao-paulo/i.test(draft.jobUrl)
      ? 'São Paulo - SP'
      : draft.candidateState || 'São Paulo - SP'
    let filledTitle = await fillFirst(page, [
      'input[placeholder*="Cargo" i]',
      'input[placeholder*="palavra" i]',
      'input[name*="keyword" i]',
      'input[name*="cargo" i]',
    ].join(', '), title)
    let filledLocation = await fillFirst(page, [
      'input[placeholder*="Cidade" i]',
      'input[placeholder*="Onde" i]',
      'input[name*="location" i]',
      'input[name*="cidade" i]',
    ].join(', '), location)
    // A home do InfoJobs alterna os atributos internos conforme a versão, mas
    // mantém os dois inputs visíveis na ordem exibida: “O quê?” e “Onde?”.
    if (!filledTitle || !filledLocation) {
      const inputs = page.locator('input:not([type="hidden"]):not([disabled])')
      const visible: Locator[] = []
      for (let index = 0; index < await inputs.count(); index += 1) {
        const input = inputs.nth(index)
        if (await input.isVisible().catch(() => false)) visible.push(input)
      }
      if (!filledTitle && visible[0]) {
        await visible[0].fill(title).catch(() => undefined)
        filledTitle = await visible[0].inputValue().then((value) => Boolean(value.trim())).catch(() => false)
      }
      if (!filledLocation && visible[1]) {
        await visible[1].fill(location).catch(() => undefined)
        filledLocation = await visible[1].inputValue().then((value) => Boolean(value.trim())).catch(() => false)
      }
    }
    let searchStarted = false
    if (filledTitle && filledLocation) {
      const search = await clickFirstVisible(page, [
        'button:has-text("ACHAR VAGAS")',
        'input[type="submit"][value*="ACHAR VAGAS" i]',
        'button:has-text("Buscar vagas")',
      ])
      searchStarted = Boolean(search)
    } else {
      // A própria página oferece a pesquisa recente do candidato. É o mesmo
      // fluxo de busca e evita depender dos controles proprietários do header.
      const recentSearch = page.getByText(title, { exact: false }).first()
      if (await recentSearch.isVisible().catch(() => false)) {
        await recentSearch.click().catch(() => undefined)
        searchStarted = true
      }
    }
    if (!searchStarted) return
    await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined)
    await page.waitForTimeout(1_200)

    // A lista e o painel de detalhes usam o título da vaga. O primeiro texto
    // clicável corresponde ao card da esquerda, que revela o CTA Candidatar-me.
    const result = page.getByText(title, { exact: false }).first()
    if (await result.isVisible().catch(() => false)) {
      await result.click().catch(() => undefined)
      await page.waitForTimeout(600)
    }
  }

  private async dismissInfoJobsPremiumModal(page: Page) {
    const modal = page.locator('#modalPremiumDestaque, modal:has-text("Destaque seu perfil")').first()
    if (!(await modal.isVisible().catch(() => false))) return
    const close = modal.locator([
      'button.close',
      '[data-dismiss="modal"]',
      '[aria-label="Close"]',
      '[aria-label="Fechar"]',
      'button:has-text("Agora não")',
      'button:has-text("Não, obrigado")',
    ].join(', ')).first()
    if (await close.isVisible().catch(() => false)) {
      await close.click().catch(() => undefined)
      await modal.waitFor({ state: 'hidden', timeout: 3_000 }).catch(() => undefined)
    }
    // Algumas campanhas Premium usam backdrop estático, sem controle de fechar.
    // É uma sobreposição promocional, não uma etapa da candidatura; removemos
    // apenas esse modal para que o CTA legítimo volte a receber o clique.
    if (await modal.isVisible().catch(() => false)) {
      await modal.evaluate((element) => element.remove()).catch(() => undefined)
      await page.locator('.modal-backdrop').evaluateAll((elements) => elements.forEach((element) => element.remove()))
        .catch(() => undefined)
      await page.locator('body').evaluate((element) => element.classList.remove('modal-open')).catch(() => undefined)
    }
  }

  private async findApplicationForm(page: Page): Promise<Locator | null> {
    await page.locator('form').first().waitFor({ state: 'visible', timeout: 12_000 }).catch(() => undefined)
    const forms = page.locator('form')
    let best: { form: Locator; score: number } | null = null
    for (let index = 0; index < await forms.count(); index += 1) {
      const form = forms.nth(index)
      if (!(await form.isVisible().catch(() => false))) continue
      const score = await form.evaluate((element) => {
        const count = (selector: string) => element.querySelectorAll(selector).length
        const action = (element.getAttribute('action') || '').toLowerCase()
        return count('input[type="file"]') * 12
          + count('input[type="email"]') * 10
          + count('input[type="password"]') * 10
          + count('input[type="tel"]') * 5
          + Math.min(count('input[type="radio"]'), 4) * 3
          + count('textarea') * 4
          + (count('button, a') > 0 && /candidatura|continuar|próximo|avançar|submit/i.test(element.textContent || '') ? 6 : 0)
          + Math.min(count('[required]'), 5)
          + (element.closest('[role="dialog"], [class*="modal" i]') ? 8 : 0)
          - (/search|buscar|pesquisa/.test(action) ? 12 : 0)
      }).catch(() => -1)
      if (!best || score > best.score) best = { form, score }
    }
    return best && best.score >= 5 ? best.form : null
  }

  private async fillApprovedQuestions(page: Page, draft: AutomationApplicationDraft) {
    for (const question of draft.questions) {
      if (question.requiresManualReview || question.sensitive || !question.answer) continue
      const answer = question.answer
      const field = page.getByLabel(question.label, { exact: false }).first()
      if (!(await field.isVisible().catch(() => false))) continue
      const tagName = await field.evaluate((element) => element.tagName.toLowerCase()).catch(() => '')
      const type = await field.getAttribute('type')
      if (tagName === 'select') await field.selectOption({ label: answer }).catch(() => undefined)
      else if (type === 'checkbox' || type === 'radio') {
        const answerOption = page.getByLabel(answer, { exact: false }).first()
        if (await answerOption.isVisible().catch(() => false)) {
          await answerOption.check().catch(() => undefined)
        } else {
          await field.check().catch(() => undefined)
        }
      }
      else await field.fill(answer).catch(() => undefined)
    }
  }

  private async unresolvedQuestions(form: ReturnType<Page['locator']>) {
    return form.locator('input[required]:not([type="hidden"]):not([type="file"]), input[type="radio"], textarea[required], select[required]').evaluateAll((elements) => elements.flatMap((element) => {
      const field = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      const type = field instanceof HTMLInputElement ? field.type : ''
      const radioGroupAnswered = type === 'radio' && field.name
        ? Boolean(document.querySelector(`input[type="radio"][name="${CSS.escape(field.name)}"]:checked`))
        : false
      const unresolved = (type === 'checkbox' || type === 'radio')
        ? !(field as HTMLInputElement).checked && !radioGroupAnswered
        : !String(field.value ?? '').trim()
      if (field.disabled || !unresolved || !field.offsetParent) return []
      if (type === 'radio' && field.name) {
        const firstRadio = document.querySelector(`input[type="radio"][name="${CSS.escape(field.name)}"]`)
        if (firstRadio !== field) return []
      }
      const explicitLabel = field.id ? document.querySelector(`label[for="${CSS.escape(field.id)}"]`)?.textContent : null
      const group = type === 'radio'
        ? field.closest('fieldset, [role="radiogroup"], [class*="question" i], [class*="form-group" i]')
        : null
      const groupHeading = group?.querySelector('legend, h1, h2, h3, h4, p, [class*="title" i], [class*="label" i]')?.textContent
        || field.parentElement?.parentElement?.previousElementSibling?.textContent
      const label = groupHeading || explicitLabel || field.getAttribute('aria-label') || field.closest('label')?.textContent || field.getAttribute('placeholder') || field.getAttribute('name') || 'Campo obrigatório'
      return [label.replace(/\s+/g, ' ').trim().slice(0, 180)]
    })).catch(() => [] as string[])
  }

  private async applyResolvedAnswer(
    form: ReturnType<Page['locator']>,
    question: string,
    answer: string,
  ) {
    const normalize = (value: string) => value.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
    const labelled = form.getByLabel(question, { exact: false }).first()
    if (await labelled.isVisible().catch(() => false)) {
      const tag = await labelled.evaluate((element) => element.tagName.toLowerCase()).catch(() => '')
      const type = (await labelled.getAttribute('type'))?.toLowerCase() ?? ''
      if (tag === 'textarea' || (tag === 'input' && !['radio', 'checkbox', 'file', 'submit'].includes(type))) {
        await labelled.fill(answer).catch(() => undefined)
        return true
      }
      if (tag === 'select') {
        await labelled.selectOption({ label: answer }).catch(async () => labelled.selectOption(answer).catch(() => undefined))
        return true
      }
      if (type === 'checkbox') {
        const affirmative = /^(sim|yes|aceito|concordo)\b/i.test(normalize(answer))
        await labelled.setChecked(affirmative).catch(() => undefined)
        return await labelled.isChecked().catch(() => false) === affirmative
      }
    }
    const radios = form.locator('input[type="radio"]')
    const index = await radios.evaluateAll((elements, expected) => {
      const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      const expectedQuestion = normalize(expected.question)
      const expectedAnswer = normalize(expected.answer)
      return elements.findIndex((element) => {
        const field = element as HTMLInputElement
        const explicitLabel = field.id ? document.querySelector(`label[for="${CSS.escape(field.id)}"]`)?.textContent : null
        const option = normalize(explicitLabel || field.closest('label')?.textContent || field.value || '')
        const container = field.closest('fieldset, [role="radiogroup"], [class*="question" i], [class*="form-group" i]')
          || field.parentElement?.parentElement?.parentElement
        const containerText = normalize(container?.textContent || '')
        const questionMatches = containerText.includes(expectedQuestion)
          || expectedQuestion.includes(containerText.slice(0, Math.min(containerText.length, 80)))
        const answerMatches = option === expectedAnswer
          || option.startsWith(`${expectedAnswer} `)
          || expectedAnswer.startsWith(`${option} `)
        return questionMatches && answerMatches
      })
    }, { question, answer }).catch(() => -1)
    if (index < 0) return false
    const target = radios.nth(index)
    if (!(await target.isVisible().catch(() => false))) return false
    await target.check().catch(() => undefined)
    return await target.isChecked().catch(() => false)
  }

  private async firstVisibleButton(form: ReturnType<Page['locator']>, selectors: string[]) {
    const buttons = form.locator(selectors.join(', '))
    for (let index = 0; index < await buttons.count(); index += 1) {
      const button = buttons.nth(index)
      if (
        await button.isVisible().catch(() => false)
        && await button.isEnabled().catch(() => false)
      ) return button
    }
    return null
  }

  private async readConfirmation(page: Page, previousUrl: string): Promise<SubmissionConfirmation | null> {
    const successSelector = '[data-jobhunter-success], [role="status"]:has-text("sucesso"), text=/application (sent|submitted)/i, text=/candidatura (enviada|realizada)/i'
    const confirmedByMessage = await visibleCount(page, successSelector)
    const currentUrl = page.url()
    const confirmedByUrl = currentUrl !== previousUrl && /confirm|success|submitted|application-complete|obrigado/i.test(currentUrl)
    const externalApplicationId = new URL(currentUrl).searchParams.get('applicationId') ?? currentUrl.match(/applications?\/([\w-]{6,})/i)?.[1] ?? null
    if (!confirmedByMessage && !confirmedByUrl && !externalApplicationId) return null
    return { confirmed: true, confirmationUrl: currentUrl, externalApplicationId, evidence: externalApplicationId ? 'EXTERNAL_ID' : confirmedByMessage ? 'SUCCESS_MESSAGE' : 'CONFIRMATION_URL' }
  }

  private async readExistingInfoJobsApplication(page: Page): Promise<SubmissionConfirmation | null> {
    const alreadyApplied = await visibleCount(
      page,
      'text=/você já se candidatou (a|à) esta vaga|voce ja se candidatou (a|à) esta vaga/i',
    )
    if (!alreadyApplied) return null
    return {
      confirmed: true,
      confirmationUrl: page.url(),
      externalApplicationId: null,
      evidence: 'ALREADY_APPLIED',
    }
  }

  private async acceptCookieConsent(page: Page) {
    const consentButton = page.locator([
      '[role="dialog"] button:has-text("Aceitar")',
      '[role="dialog"] button:has-text("Agree and close")',
      '[role="dialog"] button:has-text("Accept all")',
      '#onetrust-accept-btn-handler',
    ].join(', ')).first()
    if (await consentButton.isVisible().catch(() => false)) {
      await consentButton.click().catch(() => undefined)
      await page.waitForTimeout(300)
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
