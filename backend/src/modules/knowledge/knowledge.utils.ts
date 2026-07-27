import { createHash } from 'node:crypto'

const stopWords = new Set([
  'a', 'ao', 'aos', 'as', 'com', 'como', 'da', 'das', 'de', 'do', 'dos',
  'e', 'em', 'entre', 'esta', 'este', 'eu', 'na', 'nas', 'no', 'nos', 'o',
  'os', 'ou', 'para', 'por', 'que', 'se', 'um', 'uma', 'the', 'and', 'for',
  'from', 'in', 'of', 'on', 'or', 'to', 'with',
])

export function normalizeKnowledgeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}+#./\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function createContentHash(value: string) {
  return createHash('sha256').update(normalizeKnowledgeText(value)).digest('hex')
}

function splitOversizedSegment(segment: string, maximumLength: number) {
  const words = segment.split(/\s+/)
  const parts: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > maximumLength && current) {
      parts.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) parts.push(current)
  return parts
}

function overlapTail(value: string, overlapCharacters: number) {
  const tail = value.slice(-overlapCharacters)
  const firstSpace = tail.indexOf(' ')
  return firstSpace >= 0 ? tail.slice(firstSpace + 1) : tail
}

export function chunkKnowledgeText(
  value: string,
  options: { maximumLength?: number; overlapCharacters?: number } = {},
) {
  const maximumLength = options.maximumLength ?? 850
  const overlapCharacters = options.overlapCharacters ?? 100
  const normalizedSpacing = value.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim()
  const initialSegments = normalizedSpacing
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map((segment) => segment.trim())
    .filter(Boolean)
  const segments = initialSegments.flatMap((segment) =>
    segment.length > maximumLength
      ? splitOversizedSegment(segment, maximumLength)
      : [segment],
  )

  const chunks: string[] = []
  let current = ''

  for (const segment of segments) {
    const candidate = current ? `${current} ${segment}` : segment
    if (candidate.length > maximumLength && current) {
      chunks.push(current.trim())
      const overlap = overlapTail(current, overlapCharacters)
      current = `${overlap} ${segment}`.trim()
    } else {
      current = candidate
    }
  }
  if (current) chunks.push(current.trim())

  return [...new Set(chunks.filter(Boolean))]
}

export function extractKeywords(value: string, limit = 20) {
  const frequency = new Map<string, number>()
  for (const token of normalizeKnowledgeText(value).split(/\s+/)) {
    if (token.length < 3 || stopWords.has(token)) continue
    frequency.set(token, (frequency.get(token) ?? 0) + 1)
  }
  return [...frequency.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, limit)
    .map(([keyword]) => keyword)
}

export function encodeEmbedding(values: number[]): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(values.length * Float32Array.BYTES_PER_ELEMENT)
  new Float32Array(buffer).set(values)
  return new Uint8Array(buffer)
}

export function decodeEmbedding(value: Uint8Array) {
  const bytes = Uint8Array.from(value)
  const aligned = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  return [...new Float32Array(aligned)]
}

export function cosineSimilarity(left: number[], right: number[]) {
  if (!left.length || left.length !== right.length) return 0
  let dot = 0
  let leftMagnitude = 0
  let rightMagnitude = 0
  for (let index = 0; index < left.length; index += 1) {
    const leftValue = left[index] ?? 0
    const rightValue = right[index] ?? 0
    dot += leftValue * rightValue
    leftMagnitude += leftValue ** 2
    rightMagnitude += rightValue ** 2
  }
  if (!leftMagnitude || !rightMagnitude) return 0
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude))
}

export function lexicalSimilarity(query: string, content: string) {
  const queryTokens = new Set(extractKeywords(query, 50))
  if (!queryTokens.size) return 0
  const contentTokens = new Set(extractKeywords(content, 100))
  let matches = 0
  for (const token of queryTokens) {
    if (contentTokens.has(token)) matches += 1
  }
  return matches / queryTokens.size
}
