import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { AutomationOperationError } from '../automation-errors.js'

export type EncryptedPlatformState = {
  encryptedState: Buffer
  iv: Buffer
  authTag: Buffer
  encryptionVersion: number
}

function decodeKey(value: string) {
  const trimmed = value.trim()
  if (/^[a-f\d]{64}$/i.test(trimmed)) return Buffer.from(trimmed, 'hex')

  try {
    const decoded = Buffer.from(trimmed, 'base64')
    if (decoded.length === 32) return decoded
  } catch {
    // A mensagem controlada abaixo evita revelar detalhes da configuração.
  }

  if (Buffer.byteLength(trimmed, 'utf8') === 32) return Buffer.from(trimmed, 'utf8')
  throw new AutomationOperationError(
    'PLATFORM_SESSION_CONFIGURATION_ERROR',
    'A chave de criptografia das sessões não está configurada corretamente.',
    503,
  )
}

export class PlatformSessionCipher {
  private readonly key: Buffer

  constructor(key: string) {
    this.key = decodeKey(key)
  }

  encrypt(value: string): EncryptedPlatformState {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    const encryptedState = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ])
    return {
      encryptedState,
      iv,
      authTag: cipher.getAuthTag(),
      encryptionVersion: 1,
    }
  }

  decrypt(input: EncryptedPlatformState) {
    if (input.encryptionVersion !== 1) {
      throw new AutomationOperationError(
        'PLATFORM_SESSION_CONFIGURATION_ERROR',
        'A versão de criptografia da sessão não é suportada.',
        503,
      )
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, input.iv)
    decipher.setAuthTag(input.authTag)
    return Buffer.concat([
      decipher.update(input.encryptedState),
      decipher.final(),
    ]).toString('utf8')
  }
}
