export const automationErrorCodes = [
  'CAPTCHA_REQUIRED',
  'LOGIN_REQUIRED',
  'TWO_FACTOR_REQUIRED',
  'PLATFORM_RESTRICTED',
  'UNKNOWN_QUESTION',
  'FORM_NOT_SUPPORTED',
  'RESUME_UPLOAD_FAILED',
  'SESSION_EXPIRED',
  'SUBMISSION_NOT_CONFIRMED',
  'TEMPORARY_FAILURE',
  'PLATFORM_NOT_CONNECTED',
  'INTERACTIVE_LOGIN_REQUIRES_LOCAL_BACKEND',
  'PLAYWRIGHT_BROWSER_NOT_INSTALLED',
  'PLATFORM_SESSION_CONFIGURATION_ERROR',
  'CONNECTION_ALREADY_IN_PROGRESS',
  'PLATFORM_UNSUPPORTED',
] as const

export type AutomationErrorCode = typeof automationErrorCodes[number]

export class AutomationOperationError extends Error {
  constructor(
    readonly code: AutomationErrorCode,
    message: string,
    readonly status: number,
    readonly actionRequired?: string,
  ) {
    super(message)
    this.name = 'AutomationOperationError'
  }
}

export function safeAutomationErrorMessage(error: unknown) {
  if (error instanceof AutomationOperationError) return error.message.slice(0, 500)
  return 'Não foi possível concluir a operação na plataforma.'
}
