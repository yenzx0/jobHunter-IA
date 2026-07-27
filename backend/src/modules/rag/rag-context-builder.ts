import type { RetrievedKnowledgeChunk } from './rag-retriever.js'

export function buildRagContext(
  chunks: RetrievedKnowledgeChunk[],
  maximumCharacters: number,
) {
  const parts: string[] = []
  let usedCharacters = 0

  for (const chunk of chunks) {
    const part = [
      `[Fonte: ${chunk.documentTitle}]`,
      `[Categoria: ${chunk.category}; confiança: ${chunk.confidence}; visibilidade: ${chunk.visibility}]`,
      chunk.content,
    ].join('\n')
    if (usedCharacters + part.length > maximumCharacters) break
    parts.push(part)
    usedCharacters += part.length
  }
  return parts.join('\n\n')
}
