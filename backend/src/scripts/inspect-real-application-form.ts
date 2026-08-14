import { chromium, type Locator } from 'playwright'
import { detectApplicationFields } from '../automation/application-form-detector.js'

const inputUrl = process.argv[2]
if (!inputUrl) throw new Error('Informe a URL HTTPS de uma vaga pública.')

const target = new URL(inputUrl)
const allowedHosts = ['gupy.io', 'greenhouse.io', 'jobs.lever.co']
if (target.protocol !== 'https:' || !allowedHosts.some((host) => target.hostname === host || target.hostname.endsWith(`.${host}`))) {
  throw new Error('A inspeção aceita somente URLs HTTPS públicas da Gupy, Greenhouse ou Lever.')
}

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  await page.goto(target.toString(), { waitUntil: 'domcontentloaded', timeout: 45_000 })
  await page.waitForTimeout(1_500)

  const cookieButton = page.locator('#onetrust-accept-btn-handler, button:has-text("Aceitar"), button:has-text("Accept all")').first()
  if (await cookieButton.isVisible().catch(() => false)) await cookieButton.click().catch(() => undefined)

  let forms = page.locator('form:visible')
  if (!(await forms.count())) {
    const apply = page.locator('[data-jobhunter-apply], a:has-text("Candidatar-se"), button:has-text("Candidatar-se"), a:has-text("Apply"), button:has-text("Apply")').first()
    if (await apply.isVisible().catch(() => false)) {
      await apply.click().catch(() => undefined)
      await page.waitForLoadState('domcontentloaded', { timeout: 15_000 }).catch(() => undefined)
      await page.waitForTimeout(1_500)
      forms = page.locator('form:visible')
    }
  }

  let selected: Locator | null = null
  let largestFieldCount = -1
  for (let index = 0; index < await forms.count(); index += 1) {
    const form = forms.nth(index)
    const count = await form.locator('input, textarea, select').count()
    if (count > largestFieldCount) {
      selected = form
      largestFieldCount = count
    }
  }

  const safeLocation = `${new URL(page.url()).origin}${new URL(page.url()).pathname}`
  const loginRequired = /\/(signin|login)(\/|$)/i.test(new URL(page.url()).pathname)
    || await page.locator('input[type="password"], form[action*="login" i]').count() > 0
  if (loginRequired) {
    console.log('A plataforma redirecionou para o login; nenhum formulário de candidatura foi inspecionado.', {
      page: safeLocation,
      loginRequired: true,
    })
    process.exitCode = 3
  } else if (!selected) {
    console.log('Nenhum formulário visível foi encontrado.', {
      page: safeLocation,
      loginRequired: false,
      captchaDetected: await page.locator('iframe[src*="captcha" i], [class*="captcha" i], [id*="captcha" i]').count() > 0,
    })
    process.exitCode = 2
  } else {
    const fields = await detectApplicationFields(selected)
    const fileUploads = await selected.locator('input[type="file"]').count()
    console.log('Formulário real identificado em modo somente leitura.', {
      page: safeLocation,
      fields: fields.length,
      fileUploads,
      sensitiveFields: fields.filter((field) => field.sensitive).length,
    })
    console.table(fields.map((field) => ({
      label: field.label.slice(0, 120),
      element: field.tag,
      type: field.type,
      understoodAs: field.kind,
      required: field.required,
      sensitive: field.sensitive,
      options: field.options.slice(0, 8).join(' | ') + (field.options.length > 8 ? ` | +${field.options.length - 8}` : ''),
    })))
  }
} finally {
  await browser.close()
}
