import { detectApplicationFields } from '../automation/application-form-detector.js'
import { PlatformSessionService } from '../automation/platform-sessions/platform-session.service.js'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { AuditService } from '../services/audit.service.js'

const vacancyId = process.argv[2]
if (!vacancyId) throw new Error('Informe o ID de uma vaga Gupy já cadastrada.')

const vacancy = await prisma.jobVacancy.findUnique({ where: { id: vacancyId } })
if (!vacancy || vacancy.platform !== 'GUPY' || !vacancy.jobUrl || !vacancy.externalId) {
  throw new Error('Vaga Gupy não encontrada ou incompleta.')
}

const sessions = new PlatformSessionService(
  prisma,
  new AuditService(prisma),
  env.PLATFORM_SESSION_ENCRYPTION_KEY,
  env.PLATFORM_CONNECTION_TIMEOUT_MS,
  env.INTERACTIVE_PLATFORM_LOGIN_ENABLED,
)
const authenticated = await sessions.getAuthenticatedContext(vacancy.userId, 'GUPY')
try {
  const source = new URL(vacancy.jobUrl)
  const decoded = JSON.parse(Buffer.from(vacancy.externalId, 'base64').toString('utf8')) as { jobId: number }
  const target = new URL(`/candidates/jobs/${decoded.jobId}/apply`, source.origin)
  target.searchParams.set('jobBoardSource', 'gupy_portal')
  await authenticated.page.goto(target.toString(), { waitUntil: 'domcontentloaded', timeout: 45_000 })

  for (let step = 1; step <= 4; step += 1) {
    await authenticated.page.waitForTimeout(5_000)
    const fields = await detectApplicationFields(authenticated.page.locator('body'))
    const controls = await authenticated.page.locator('button, a, [role="button"]').evaluateAll((elements) =>
      elements.flatMap((element) => {
        const html = element as HTMLElement
        if (!html.offsetParent) return []
        const text = (element.textContent || element.getAttribute('aria-label') || '')
          .replace(/\s+/g, ' ').trim()
        if (!text || text.includes('@') || /[0-9]{7,}/.test(text)) return []
        return [text.slice(0, 120)]
      }).slice(0, 30),
    )
    const questions = await authenticated.page.locator('input[type="radio"]').evaluateAll((elements) =>
      [...new Set(elements.flatMap((element) => {
        const group = element.closest('fieldset, [role="radiogroup"], [class*="question" i], [class*="form-group" i]')
        const text = (group?.textContent || '').replace(/\s+/g, ' ').trim()
        if (!text || text.includes('@') || /[0-9]{7,}/.test(text)) return []
        return [text.slice(0, 240)]
      }))],
    )
    const radioState = await authenticated.page.locator('input[type="radio"]').evaluateAll((elements) =>
      elements.flatMap((element) => {
        const input = element as HTMLInputElement
        if (!input.checked) return []
        const label = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent : null
        const group = input.closest('fieldset, [role="radiogroup"], [class*="question" i], [class*="form-group" i]')
        const text = (group?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 240)
        return [{ question: text, selected: (label || input.value || '').trim() }]
      }),
    )
    console.log(JSON.stringify({
      step,
      path: new URL(authenticated.page.url()).pathname,
      fields: fields.map(({ label, kind, type, required, sensitive }) => ({
        label: label.slice(0, 100), kind, type, required, sensitive,
      })),
      questions,
      radioState,
      controls,
    }, null, 2))

    const labels = ['Continuar', 'Próximo', 'Avançar', 'Next']
    let next = null
    for (const label of labels) {
      const candidate = authenticated.page.getByRole('button', { name: label, exact: true }).first()
      if (await candidate.isVisible().catch(() => false)) {
        next = candidate
        break
      }
    }
    if (!next) break
    await next.click()
  }
} finally {
  await authenticated.context.close()
  await authenticated.browser.close()
  await prisma.$disconnect()
}
