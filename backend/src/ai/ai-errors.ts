export const geminiErrorCodes = [
  'GEMINI_CONFIGURATION_ERROR',
  'GEMINI_AUTHENTICATION_ERROR',
  'GEMINI_MODEL_NOT_FOUND',
  'GEMINI_RATE_LIMIT',
  'GEMINI_QUOTA_EXCEEDED',
  'GEMINI_TIMEOUT',
  'GEMINI_UNAVAILABLE',
  'GEMINI_EMPTY_RESPONSE',
  'GEMINI_INVALID_RESPONSE',
  'GEMINI_SAFETY_BLOCKED',
] as const

export type GeminiErrorCode = (typeof geminiErrorCodes)[number]

const errorDetails: Record<GeminiErrorCode, { status: number; message: string }> = {
  GEMINI_CONFIGURATION_ERROR: {
    status: 500,
    message: 'A chave do Gemini não está configurada.',
  },
  GEMINI_AUTHENTICATION_ERROR: {
    status: 503,
    message: 'Não foi possível conectar ao Gemini. Revise a chave configurada.',
  },
  GEMINI_MODEL_NOT_FOUND: {
    status: 503,
    message: 'O modelo Gemini configurado não foi encontrado.',
  },
  GEMINI_RATE_LIMIT: {
    status: 429,
    message: 'O limite de requisições do Gemini foi atingido.',
  },
  GEMINI_QUOTA_EXCEEDED: {
    status: 429,
    message: 'A cota da API do Gemini foi atingida.',
  },
  GEMINI_TIMEOUT: {
    status: 504,
    message: 'A análise demorou mais que o esperado.',
  },
  GEMINI_UNAVAILABLE: {
    status: 503,
    message: 'Não foi possível concluir a análise neste momento.',
  },
  GEMINI_EMPTY_RESPONSE: {
    status: 502,
    message: 'O Gemini não retornou conteúdo para a análise.',
  },
  GEMINI_INVALID_RESPONSE: {
    status: 502,
    message: 'O Gemini retornou uma resposta inválida.',
  },
  GEMINI_SAFETY_BLOCKED: {
    status: 422,
    message: 'A resposta foi bloqueada pelos filtros de segurança.',
  },
}

export class GeminiError extends Error {
  readonly code: GeminiErrorCode
  readonly status: number

  constructor(code: GeminiErrorCode) {
    const details = errorDetails[code]
    super(details.message)
    this.name = 'GeminiError'
    this.code = code
    this.status = details.status
  }
}

function readStatus(error: unknown) {
  if (
    typeof error === 'object'
    && error !== null
    && 'status' in error
    && typeof error.status === 'number'
  ) {
    return error.status
  }
  return undefined
}

function readName(error: unknown) {
  if (
    typeof error === 'object'
    && error !== null
    && 'name' in error
    && typeof error.name === 'string'
  ) {
    return error.name
  }
  return ''
}

function readMessage(error: unknown) {
  if (
    typeof error === 'object'
    && error !== null
    && 'message' in error
    && typeof error.message === 'string'
  ) {
    return error.message.toLowerCase()
  }
  return ''
}

export function mapGeminiApiError(error: unknown) {
  if (error instanceof GeminiError) return error

  const name = readName(error)
  if (name === 'AbortError' || name === 'TimeoutError' || name === 'RequestTimeoutError') {
    return new GeminiError('GEMINI_TIMEOUT')
  }

  const status = readStatus(error)
  if (status === 401 || status === 403) {
    return new GeminiError('GEMINI_AUTHENTICATION_ERROR')
  }
  if (status === 404) {
    return new GeminiError('GEMINI_MODEL_NOT_FOUND')
  }
  if (status === 429) {
    const message = readMessage(error)
    const quotaSignals = ['quota', 'billing', 'resource_exhausted', 'insufficient']
    return new GeminiError(
      quotaSignals.some((signal) => message.includes(signal))
        ? 'GEMINI_QUOTA_EXCEEDED'
        : 'GEMINI_RATE_LIMIT',
    )
  }
  if (status !== undefined && status >= 500) {
    return new GeminiError('GEMINI_UNAVAILABLE')
  }

  return new GeminiError('GEMINI_UNAVAILABLE')
}
