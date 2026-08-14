import { PlatformSessionService } from '../automation/platform-sessions/platform-session.service.js'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { AuditService } from '../services/audit.service.js'

const session = await prisma.platformSession.findFirst({ where: { platform: 'LINKEDIN' } })
if (!session) throw new Error('Sessão do LinkedIn não encontrada.')

const sessions = new PlatformSessionService(
  prisma,
  new AuditService(prisma),
  env.PLATFORM_SESSION_ENCRYPTION_KEY,
  env.PLATFORM_CONNECTION_TIMEOUT_MS,
  env.INTERACTIVE_PLATFORM_LOGIN_ENABLED,
)
const authenticated = await sessions.getAuthenticatedContext(session.userId, 'LINKEDIN')
try {
  await authenticated.page.goto('https://www.linkedin.com/my-items/saved-jobs/?cardType=APPLIED', {
    waitUntil: 'domcontentloaded',
    timeout: 45_000,
  })
  await authenticated.page.waitForTimeout(5_000)
  const submittedTab = authenticated.page.getByText(/Candidaturas enviadas/i, { exact: false }).first()
  if (await submittedTab.isVisible().catch(() => false)) {
    await submittedTab.click()
    await authenticated.page.waitForTimeout(4_000)
  }
  const jobs = await authenticated.page.locator('a[href*="/jobs/view/"]').evaluateAll((links) => {
    const unique = new Map<string, { url: string; title: string; context: string }>()
    for (const link of links) {
      const href = (link as HTMLAnchorElement).href
      const match = href.match(/\/jobs\/view\/(\d+)/)
      const jobId = match?.[1]
      if (!jobId || unique.has(jobId)) continue
      const container = link.closest('li, article, [data-view-name*="job" i], [class*="job-card" i]')
      const context = (container?.textContent || link.parentElement?.parentElement?.textContent || '')
        .replace(/\s+/g, ' ').trim().slice(0, 500)
      unique.set(jobId, {
        url: `https://www.linkedin.com/jobs/view/${jobId}`,
        title: (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 180),
        context,
      })
    }
    return [...unique.values()].slice(0, 30)
  })
  const relevantLinks = await authenticated.page.locator('a').evaluateAll((links) => links.flatMap((link) => {
    const href = (link as HTMLAnchorElement).href
    const text = (link.textContent || '').replace(/\s+/g, ' ').trim()
    if (!/job|vaga|analista|applied|candidat/i.test(`${href} ${text}`)) return []
    return [{ href: href.split('?')[0], text: text.slice(0, 160) }]
  }).slice(0, 80))
  const visibleText = (await authenticated.page.locator('body').innerText())
    .split('\n').map((line) => line.trim())
    .filter((line) => line && !line.includes('@') && !/[0-9]{7,}/.test(line))
    .slice(0, 160)
  console.log(JSON.stringify({
    page: `${new URL(authenticated.page.url()).origin}${new URL(authenticated.page.url()).pathname}`,
    jobs,
    relevantLinks,
    visibleText,
  }, null, 2))
} finally {
  await authenticated.context.close()
  await authenticated.browser.close()
  await prisma.$disconnect()
}
