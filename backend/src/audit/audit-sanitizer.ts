const blockedKeyPattern =
  /(authorization|cookie|credential|password|secret|token|api.?key|prompt|resume|curriculum|curriculo|description|raw.?response|content|document|file|data)/i

const MAX_DEPTH = 4
const MAX_ARRAY_ITEMS = 25
const MAX_OBJECT_KEYS = 40
const MAX_STRING_LENGTH = 500

type SafeAuditValue =
  | string
  | number
  | boolean
  | null
  | SafeAuditMetadata
  | SafeAuditValue[]

export interface SafeAuditMetadata {
  [key: string]: SafeAuditValue
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return '[LIMITED]'
  if (value === null || typeof value === 'boolean' || typeof value === 'number') {
    return value
  }
  if (typeof value === 'string') {
    return value.slice(0, MAX_STRING_LENGTH)
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1))
  }
  if (typeof value !== 'object') return undefined

  const sanitized: Record<string, unknown> = {}
  for (const [key, nestedValue] of Object.entries(value).slice(0, MAX_OBJECT_KEYS)) {
    if (blockedKeyPattern.test(key)) continue
    const safeValue = sanitizeValue(nestedValue, depth + 1)
    if (safeValue !== undefined) sanitized[key] = safeValue
  }
  return sanitized
}

export function sanitizeAuditMetadata(
  metadata: Record<string, unknown> | null | undefined,
): SafeAuditMetadata | null {
  if (!metadata) return null
  return sanitizeValue(metadata, 0) as SafeAuditMetadata
}
