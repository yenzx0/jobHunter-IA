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

type AuthenticatedContext = {
  browser: Browser
  context: BrowserContext
  page: Page
}

function prismaBytes(value: Buffer): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(value)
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
      && !['CONNECTED', 'TIMEOUT', 'CANCELLED', 'FAILED'].includes(connection.status),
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
      browser = await chromium.launch({ headless: true })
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
    return { browser, context, page }
  }

  async validateSession(userId: string, platform: SupportedPlatform) {
    await this.recordSessionEvent(userId, platform, 'SESSION_VALIDATION_STARTED', 'STARTED')
    let authenticatedContext: AuthenticatedContext | null = null
    try {
      authenticatedContext = await this.getAuthenticatedContext(userId, platform)
      const config = getPlatformConfig(platform)
      await authenticatedContext.page.goto(config.validationUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      })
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
      browser = await chromium.launch({ headless: false })
      this.updateConnection(connectionId, 'BROWSER_OPENED', 'A janela de login foi aberta.')
      const context = await browser.newContext()
      const page = await context.newPage()
      await page.goto(config.loginUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      this.updateConnection(
        connectionId,
        'WAITING_FOR_LOGIN',
        'Faça login normalmente e conclua CAPTCHA ou autenticação em duas etapas.',
      )

      const deadline = Date.now() + this.connectionTimeoutMs
      while (Date.now() < deadline) {
        if (await this.isAuthenticated(page, platform)) {
          this.updateConnection(connectionId, 'AUTHENTICATED', 'Login confirmado.')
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
            create: { userId, platform, ...encryptedData, status: 'CONNECTED' },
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
      const message = error instanceof Error && /executable doesn't exist|browserType\.launch/i.test(error.message)
        ? 'O Chromium do Playwright não está instalado. Execute npx playwright install chromium.'
        : safeAutomationErrorMessage(error)
      this.updateConnection(connectionId, 'FAILED', message)
      await this.recordSessionEvent(userId, platform, 'SESSION_CONNECTION_FAILED', 'FAILED')
    } finally {
      await browser?.close().catch(() => undefined)
    }
  }

  private async isAuthenticated(page: Page, platform: SupportedPlatform) {
    const config = getPlatformConfig(platform)
    const url = page.url().toLowerCase()
    const matchesUrl = config.authenticatedUrlFragments.some((fragment) =>
      url.includes(fragment.toLowerCase()),
    )
    const cookies = await page.context().cookies()
    const hasCookie = config.authenticationCookieNames.some((name) =>
      cookies.some((cookie) => cookie.name === name && Boolean(cookie.value)),
    )
    return matchesUrl || hasCookie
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
