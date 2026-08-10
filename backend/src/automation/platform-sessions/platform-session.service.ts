import { randomUUID } from 'node:crypto'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import type { PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import {
  AutomationOperationError,
  safeAutomationErrorMessage,
} from '../automation-errors.js'
import { getPlatformConfig, type SupportedPlatform } from './platform-config.js'
import { PlatformSessionCipher } from './platform-session.crypto.js'

export const connectionStatuses = [
  'STARTING',
  'BROWSER_OPENED',
  'WAITING_FOR_LOGIN',
  'AUTHENTICATED',
  'SAVING_SESSION',
  'CONNECTED',
  'ACTION_REQUIRED',
  'TIMEOUT',
  'CANCELLED',
  'FAILED',
] as const

export type ConnectionStatus = typeof connectionStatuses[number]

export type SafeConnectionState = {
  connectionId: string
  platform: SupportedPlatform
  status: ConnectionStatus
  message: string
  startedAt: string
  updatedAt: string
}

export type AuthenticatedContext = {
  browser: Browser
  context: BrowserContext
  page: Page
}

function prismaBytes(value: Buffer): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(value)
}

async function launchBrowser(headless: boolean) {
  try {
    // O Chrome estável evita páginas de login que não aceitam o Chrome for Testing.
    return await chromium.launch({ channel: 'chrome', headless })
  } catch {
    return chromium.launch({ headless })
  }
}

async function hasVisibleElement(page: Page, selector: string) {
  const elements = page.locator(selector)
  for (let index = 0; index < await elements.count(); index += 1) {
    if (await elements.nth(index).isVisible().catch(() => false)) return true
  }
  return false
}

async function navigateForSessionValidation(page: Page, url: string) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  } catch (error) {
    if (!(error instanceof Error) || !/net::ERR_ABORTED/i.test(error.message)) throw error
    await page.waitForLoadState('domcontentloaded', { timeout: 10_000 }).catch(() => undefined)
  }
}

export class PlatformSessionService {
  private readonly cipher: PlatformSessionCipher | null
  private readonly connections = new Map<string, SafeConnectionState>()
  private readonly connectionOwners = new Map<string, string>()

  constructor(
    private readonly prisma: PrismaClient,
    private readonly auditService: AuditService,
    encryptionKey: string,
    private readonly connectionTimeoutMs = 300_000,
    private readonly interactiveLoginEnabled = true,
  ) {
    this.cipher = encryptionKey.trim() ? new PlatformSessionCipher(encryptionKey) : null
  }

  startConnection(userId: string, platform: SupportedPlatform) {
    this.getCipher()
    if (!this.interactiveLoginEnabled) {
      throw new AutomationOperationError(
        'INTERACTIVE_LOGIN_REQUIRES_LOCAL_BACKEND',
        'O login interativo exige que o backend esteja rodando localmente.',
        409,
      )
    }
    const duplicate = [...this.connections.values()].find((connection) =>
      connection.platform === platform
      && this.connectionOwners.get(connection.connectionId) === userId
      && !['CONNECTED', 'ACTION_REQUIRED', 'TIMEOUT', 'CANCELLED', 'FAILED'].includes(connection.status),
    )
    if (duplicate) {
      throw new AutomationOperationError(
        'CONNECTION_ALREADY_IN_PROGRESS',
        'Já existe uma conexão em andamento para esta plataforma.',
        409,
      )
    }

    const now = new Date().toISOString()
    const state: SafeConnectionState = {
      connectionId: randomUUID(),
      platform,
      status: 'STARTING',
      message: 'Preparando uma janela segura para login.',
      startedAt: now,
      updatedAt: now,
    }
    this.connections.set(state.connectionId, state)
    this.connectionOwners.set(state.connectionId, userId)
    void this.runConnection(userId, state.connectionId, platform)
    return state
  }

  getConnectionStatus(userId: string, connectionId: string) {
    if (this.connectionOwners.get(connectionId) !== userId) return null
    return this.connections.get(connectionId) ?? null
  }

  async list(userId: string) {
    const rows = await this.prisma.platformSession.findMany({
      where: { userId },
      select: {
        platform: true,
        status: true,
        connectedAt: true,
        lastValidatedAt: true,
        expiresAt: true,
        lastError: true,
      },
      orderBy: { platform: 'asc' },
    })
    return rows
  }

  async getAuthenticatedContext(
    userId: string,
    platform: SupportedPlatform,
  ): Promise<AuthenticatedContext> {
    const stored = await this.prisma.platformSession.findUnique({
      where: { userId_platform: { userId, platform } },
    })
    if (!stored) {
      throw new AutomationOperationError(
        'PLATFORM_NOT_CONNECTED',
        'Conecte esta plataforma no seu perfil antes de continuar.',
        409,
        'Conectar plataforma',
      )
    }
    if (stored.status === 'EXPIRED') {
      throw new AutomationOperationError(
        'SESSION_EXPIRED',
        'A sessão da plataforma expirou. Reconecte para continuar.',
        409,
        'Reconectar plataforma',
      )
    }

    const decrypted = this.getCipher().decrypt({
      encryptedState: Buffer.from(stored.encryptedState),
      iv: Buffer.from(stored.iv),
      authTag: Buffer.from(stored.authTag),
      encryptionVersion: stored.encryptionVersion,
    })
    const storageState = JSON.parse(decrypted) as Awaited<ReturnType<BrowserContext['storageState']>>
    let browser: Browser
    try {
      browser = await launchBrowser(true)
    } catch {
      throw new AutomationOperationError(
        'PLAYWRIGHT_BROWSER_NOT_INSTALLED',
        'O Chromium do Playwright não está instalado.',
        503,
        'Execute npx playwright install chromium dentro da pasta backend.',
      )
    }
    const context = await browser.newContext({ storageState })
    const page = await context.newPage()
    if (platform === 'GUPY') {
      const config = getPlatformConfig(platform)
      await navigateForSessionValidation(page, config.validationUrl)
      if (!(await this.isAuthenticated(page, platform))) {
        await context.close().catch(() => undefined)
        await browser.close().catch(() => undefined)
        await this.markSessionExpired(userId, platform)
        throw new AutomationOperationError(
          'SESSION_EXPIRED',
          'A sessão da Gupy não pôde ser reutilizada na candidatura. Reconecte a plataforma.',
          409,
          'Reconectar Gupy',
        )
      }
    }
    return { browser, context, page }
  }

  async getPublicContext(): Promise<AuthenticatedContext> {
    let browser: Browser
    try {
      browser = await launchBrowser(true)
    } catch {
      throw new AutomationOperationError(
        'PLAYWRIGHT_BROWSER_NOT_INSTALLED',
        'O Chromium do Playwright não está instalado.',
        503,
        'Execute npx playwright install chromium dentro da pasta backend.',
      )
    }
    const context = await browser.newContext()
    const page = await context.newPage()
    return { browser, context, page }
  }

  async validateSession(userId: string, platform: SupportedPlatform) {
    await this.recordSessionEvent(userId, platform, 'SESSION_VALIDATION_STARTED', 'STARTED')
    let authenticatedContext: AuthenticatedContext | null = null
    try {
      authenticatedContext = await this.getAuthenticatedContext(userId, platform)
      const config = getPlatformConfig(platform)
      await navigateForSessionValidation(authenticatedContext.page, config.validationUrl)
      const valid = await this.isAuthenticated(authenticatedContext.page, platform)
      if (!valid) {
        await this.markSessionExpired(userId, platform)
        throw new AutomationOperationError(
          'SESSION_EXPIRED',
          'A sessão expirou. Reconecte a plataforma.',
          409,
          'Reconectar plataforma',
        )
      }
      const updated = await this.prisma.platformSession.update({
        where: { userId_platform: { userId, platform } },
        data: { status: 'CONNECTED', lastValidatedAt: new Date(), lastError: null },
        select: {
          platform: true,
          status: true,
          connectedAt: true,
          lastValidatedAt: true,
          expiresAt: true,
          lastError: true,
        },
      })
      await this.recordSessionEvent(userId, platform, 'SESSION_VALID', 'SUCCESS')
      return updated
    } catch (error) {
      if (error instanceof AutomationOperationError) throw error
      console.error('[platform-session] validation failed', {
        platform,
        name: error instanceof Error ? error.name : typeof error,
        message: error instanceof Error ? error.message : String(error),
      })
      if (error instanceof Error && /ERR_NETWORK_ACCESS_DENIED|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED/i.test(error.message)) {
        await this.recordSessionEvent(userId, platform, 'VALIDATION_NETWORK_BLOCKED', 'FAILED')
        throw new AutomationOperationError(
          'TEMPORARY_FAILURE',
          'O navegador da automação não conseguiu acessar a plataforma. Sua sessão não foi apagada.',
          503,
          'Reinicie o backend com acesso à internet e tente novamente.',
        )
      }
      await this.recordSessionEvent(userId, platform, 'VALIDATION_FAILED', 'FAILED')
      throw new AutomationOperationError(
        'TEMPORARY_FAILURE',
        'Não foi possível validar a sessão neste momento.',
        503,
      )
    } finally {
      await authenticatedContext?.context.close().catch(() => undefined)
      await authenticatedContext?.browser.close().catch(() => undefined)
    }
  }

  async disconnect(userId: string, platform: SupportedPlatform) {
    const result = await this.prisma.platformSession.deleteMany({ where: { userId, platform } })
    if (result.count) {
      await this.recordSessionEvent(userId, platform, 'SESSION_DISCONNECTED', 'SUCCESS')
    }
    return result.count > 0
  }

  async markSessionExpired(userId: string, platform: SupportedPlatform) {
    await this.prisma.platformSession.updateMany({
      where: { userId, platform },
      data: {
        status: 'EXPIRED',
        lastError: 'A sessão expirou e precisa ser reconectada.',
      },
    })
    await this.recordSessionEvent(userId, platform, 'SESSION_EXPIRED', 'ACTION_REQUIRED')
  }

  private updateConnection(connectionId: string, status: ConnectionStatus, message: string) {
    const current = this.connections.get(connectionId)
    if (!current) return
    this.connections.set(connectionId, {
      ...current,
      status,
      message,
      updatedAt: new Date().toISOString(),
    })
  }

  private async runConnection(
    userId: string,
    connectionId: string,
    platform: SupportedPlatform,
  ) {
    const config = getPlatformConfig(platform)
    let browser: Browser | null = null
    try {
      browser = await launchBrowser(false)
      this.updateConnection(connectionId, 'BROWSER_OPENED', 'A janela de login foi aberta.')
      const context = await browser.newContext()
      let page = await context.newPage()
      const response = await page.goto(config.loginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      })
      console.info('[platform-session] login page opened', {
        platform,
        requestedUrl: config.loginUrl,
        currentUrl: page.url(),
        status: response?.status() ?? null,
      })
      if (response && response.status() >= 400) {
        const status = response.status()
        throw new AutomationOperationError(
          status === 401 || status === 403 ? 'PLATFORM_RESTRICTED' : 'TEMPORARY_FAILURE',
          status === 404
            ? 'A plataforma alterou o endereço de login. A conexão foi interrompida para evitar uma sessão inválida.'
            : `A plataforma recusou a abertura do login (HTTP ${status}). Tente novamente ou faça a candidatura manualmente.`,
          status === 401 || status === 403 ? 409 : 503,
          'Abra a plataforma diretamente no Chrome e conclua a ação manualmente.',
        )
      }
      page = await this.prepareLoginPage(page, platform)
      this.updateConnection(
        connectionId,
        'WAITING_FOR_LOGIN',
        'Faça login normalmente e conclua CAPTCHA ou autenticação em duas etapas.',
      )

      const deadline = Date.now() + this.connectionTimeoutMs
      let lastObservedPages = ''
      while (Date.now() < deadline) {
        const openPages = context.pages()
        const observedPages = openPages.map((openPage) => {
          try {
            const url = new URL(openPage.url())
            return `${url.origin}${url.pathname}`
          } catch {
            return openPage.url().split('?')[0]
          }
        }).join(' | ')
        if (observedPages !== lastObservedPages) {
          lastObservedPages = observedPages
          console.info('[platform-session] observed pages changed', {
            platform,
            pages: observedPages,
          })
        }
        let authenticatedNow = false
        for (const candidatePage of [...openPages].reverse()) {
          if (await this.isAuthenticated(candidatePage, platform).catch(() => false)) {
            page = candidatePage
            authenticatedNow = true
            break
          }
        }
        if (!authenticatedNow && openPages.length && page.isClosed()) {
          page = openPages.at(-1)!
        }
        const currentUrl = page.url().toLowerCase()
        if (platform === 'GLASSDOOR') {
          const blockedByGlassdoor = await page.getByText('Humans only', { exact: true })
            .isVisible()
            .catch(() => false)
          if (blockedByGlassdoor) {
            this.updateConnection(
              connectionId,
              'ACTION_REQUIRED',
              'O Glassdoor bloqueou o navegador automatizado antes do login. A plataforma não permite conectar esta sessão pelo Playwright.',
            )
            await this.recordSessionEvent(
              userId,
              platform,
              'PLATFORM_RESTRICTED',
              'ACTION_REQUIRED',
            )
            return
          }
        }
        if (currentUrl.includes('accounts.google.com') && currentUrl.includes('/signin/rejected')) {
          this.updateConnection(
            connectionId,
            'ACTION_REQUIRED',
            'O Google bloqueou o login nesta janela automatizada. Volte à plataforma e entre com e-mail e senha próprios, ou conclua a candidatura manualmente no seu Chrome comum.',
          )
          await this.recordSessionEvent(
            userId,
            platform,
            'EXTERNAL_IDENTITY_PROVIDER_REJECTED',
            'ACTION_REQUIRED',
          )
          return
        }
        if (authenticatedNow || await this.isAuthenticated(page, platform)) {
          this.updateConnection(connectionId, 'AUTHENTICATED', 'Login confirmado na área do candidato.')
          const storageState = await context.storageState()
          this.updateConnection(connectionId, 'SAVING_SESSION', 'Salvando a sessão criptografada.')
          const encrypted = this.getCipher().encrypt(JSON.stringify(storageState))
          const encryptedData = {
            encryptedState: prismaBytes(encrypted.encryptedState),
            iv: prismaBytes(encrypted.iv),
            authTag: prismaBytes(encrypted.authTag),
            encryptionVersion: encrypted.encryptionVersion,
          }
          await this.prisma.platformSession.upsert({
            where: { userId_platform: { userId, platform } },
            create: {
              userId,
              platform,
              ...encryptedData,
              status: 'CONNECTED',
              lastValidatedAt: new Date(),
            },
            update: {
              ...encryptedData,
              status: 'CONNECTED',
              connectedAt: new Date(),
              lastValidatedAt: new Date(),
              lastError: null,
            },
          })
          this.updateConnection(connectionId, 'CONNECTED', 'Plataforma conectada com segurança.')
          await this.recordSessionEvent(userId, platform, 'SESSION_CONNECTED', 'SUCCESS')
          return
        }
        await page.waitForTimeout(1_000)
      }
      this.updateConnection(connectionId, 'TIMEOUT', 'O tempo para concluir o login terminou.')
      await this.recordSessionEvent(userId, platform, 'SESSION_CONNECTION_TIMEOUT', 'FAILED')
    } catch (error) {
      if (error instanceof AutomationOperationError && error.code === 'PLATFORM_RESTRICTED') {
        this.updateConnection(connectionId, 'ACTION_REQUIRED', error.message)
        await this.recordSessionEvent(userId, platform, 'PLATFORM_RESTRICTED', 'ACTION_REQUIRED')
        return
      }
      const browserWasClosed = error instanceof Error
        && /target page, context or browser has been closed|browser has been closed/i.test(error.message)
      if (browserWasClosed) {
        this.updateConnection(
          connectionId,
          'CANCELLED',
          'A janela foi fechada antes de o login ser concluído.',
        )
        await this.recordSessionEvent(userId, platform, 'SESSION_CONNECTION_CANCELLED', 'CANCELLED')
        return
      }
      const message = error instanceof Error && /executable doesn't exist|browserType\.launch/i.test(error.message)
        ? 'O Chromium do Playwright não está instalado. Execute npx playwright install chromium.'
        : safeAutomationErrorMessage(error)
      console.error('[platform-session] connection failed', {
        platform,
        name: error instanceof Error ? error.name : typeof error,
        message: error instanceof Error ? error.message : String(error),
      })
      this.updateConnection(connectionId, 'FAILED', message)
      await this.recordSessionEvent(userId, platform, 'SESSION_CONNECTION_FAILED', 'FAILED')
    } finally {
      await browser?.close().catch(() => undefined)
    }
  }

  private async isAuthenticated(page: Page, platform: SupportedPlatform) {
    const config = getPlatformConfig(platform)
    let parsedUrl: URL | null = null
    try {
      parsedUrl = new URL(page.url())
    } catch {
      parsedUrl = null
    }

    if (
      platform === 'CATHO'
      && parsedUrl?.hostname.endsWith('catho.com.br')
      && parsedUrl.pathname.toLowerCase().includes('/area-candidato')
    ) return true

    const credentialFormVisible = await hasVisibleElement(
      page,
      'input[type="password"], input[autocomplete="current-password"], form[action*="login" i], form[action*="signin" i]',
    )
    if (credentialFormVisible) return false

    if (platform === 'GUPY' && parsedUrl && ['gestao.gupy.io', 'login.gupy.io'].includes(parsedUrl.hostname)) {
      const path = parsedUrl.pathname.toLowerCase()
      if (path.includes('/signin') || path.includes('/signup')) return false
      if (path.includes('/candidates/applications') || path.includes('/candidates/profile')) return true
      return hasVisibleElement(page, 'text=/minhas candidaturas|meu perfil|sair da conta|logout/i')
    }
    if (platform === 'VAGAS_COM' && parsedUrl?.hostname.endsWith('vagas.com.br')) {
      const path = parsedUrl.pathname.toLowerCase()
      if (!path.startsWith('/login-candidatos') && !path.includes('/recuperar-acesso')) {
        return true
      }
    }
    if (platform === 'INFOJOBS' && parsedUrl?.hostname.endsWith('infojobs.com.br')) {
      const publicLoginVisible = await hasVisibleElement(
        page,
        'a:text-is("Login"), a:text-is("Cadastrar CV")',
      )
      if (publicLoginVisible) return false
      if (parsedUrl.pathname.toLowerCase().startsWith('/candidate')) return true
      return hasVisibleElement(
        page,
        'text=/minha área|meu currículo|minhas candidaturas|meu perfil|sair da conta|logout/i',
      )
    }
    if (platform === 'CATHO' && parsedUrl?.hostname.endsWith('catho.com.br')) {
      const path = parsedUrl.pathname.toLowerCase()
      if (path.includes('/signin') || path.includes('/login')) return false
      return hasVisibleElement(
        page,
        'text=/área do candidato|minha conta|meu currículo|minhas vagas|sair|logout/i',
      ) || path.includes('/perfil') || path.includes('/curriculo') || path.includes('/area-candidato')
    }
    if (platform === 'TOTVS' && parsedUrl?.hostname === 'centraldocandidato.totvs.app') {
      const path = parsedUrl.pathname.toLowerCase()
      if (path.includes('/main/')) return true
    }
    const matchesUrl = config.authenticatedUrlFragments.some((fragment) => {
      const normalizedFragment = fragment.toLowerCase()
      return normalizedFragment.includes('.')
        ? (parsedUrl?.hostname.toLowerCase().includes(normalizedFragment) ?? false)
        : (parsedUrl?.pathname.toLowerCase().includes(normalizedFragment) ?? false)
    })
    const cookies = await page.context().cookies()
    const hasCookie = config.authenticationCookieNames.some((name) =>
      cookies.some((cookie) => cookie.name === name && Boolean(cookie.value)),
    )
    return (matchesUrl || hasCookie) && !credentialFormVisible
  }

  private async prepareLoginPage(page: Page, platform: SupportedPlatform): Promise<Page> {
    if (platform !== 'TOTVS') return page

    await page.waitForTimeout(1_500)
    const entryPoints = [
      page.getByRole('button', { name: /buscar seu novo trampo|entrar|acessar|login|área do candidato/i }),
      page.getByRole('link', { name: /buscar seu novo trampo|entrar|acessar|login|área do candidato/i }),
      page.getByText(/buscar seu novo trampo|entrar como candidato|acessar portal do candidato/i, { exact: false }),
    ]

    for (const entryPoint of entryPoints) {
      const candidate = entryPoint.first()
      if (await candidate.isVisible().catch(() => false)) {
        const openedPage = page.context().waitForEvent('page', { timeout: 3_000 })
          .catch(() => null)
        await candidate.click().catch(() => undefined)
        const popup = await openedPage
        const activePage = popup ?? page
        await activePage.waitForLoadState('domcontentloaded', { timeout: 10_000 })
          .catch(() => undefined)
        return activePage
      }
    }
    return page
  }

  private getCipher() {
    if (!this.cipher) {
      throw new AutomationOperationError(
        'PLATFORM_SESSION_CONFIGURATION_ERROR',
        'Configure PLATFORM_SESSION_ENCRYPTION_KEY no backend para conectar plataformas.',
        503,
      )
    }
    return this.cipher
  }

  private recordSessionEvent(
    userId: string,
    platform: SupportedPlatform,
    actionType: string,
    status: string,
  ) {
    return this.auditService.record({
      userId,
      actionType,
      entityType: 'PLATFORM_SESSION',
      platform,
      status,
      summary: `${getPlatformConfig(platform).label}: ${actionType.toLowerCase().replaceAll('_', ' ')}.`,
    })
  }
}
