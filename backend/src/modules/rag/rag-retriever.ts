import type { GeminiService } from '../../ai/gemini-service.js'
import type { PrismaClient } from '../../generated/prisma/client.js'
import type { KnowledgePurpose } from '../knowledge/knowledge.schemas.js'
import {
  cosineSimilarity,
  decodeEmbedding,
  lexicalSimilarity,
} from '../knowledge/knowledge.utils.js'

export type RetrievedKnowledgeChunk = {
  id: string
  documentId: string
  documentTitle: string
  content: string
  category: string
  confidence: string
  visibility: string
  score: number
}

function visibilityAllowed(visibility: string, purpose: KnowledgePurpose) {
  if (visibility === 'PROFESSIONAL') return true
  if (purpose === 'PROFILE_QUESTION') return true
  if (visibility === 'INTERVIEW_ONLY') return purpose === 'INTERVIEW_PREPARATION'
  return false
}

function confidenceBoost(confidence: string) {
  if (confidence === 'CONFIRMED') return 1
  if (confidence === 'INFERRED') return 0.45
  return 0
}

export class RagRetriever {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly geminiService: GeminiService,
    private readonly maximumChunks: number,
  ) {}

  async search(input: {
    userId: string
    query: string
    purpose: KnowledgePurpose
    category?: string
    limit?: number
  }): Promise<RetrievedKnowledgeChunk[]> {
    let queryEmbedding: number[] | null = null
    try {
      queryEmbedding = (await this.geminiService.embedTexts(
        [input.query],
        'RETRIEVAL_QUERY',
      ))[0] ?? null
    } catch {
      queryEmbedding = null
    }

    const chunks = await this.prisma.knowledgeChunk.findMany({
      where: {
        userId: input.userId,
        ...(input.category ? { category: input.category } : {}),
      },
      include: {
        document: { select: { title: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    })

    return chunks
      .filter((chunk) => {
        const allowedUses = Array.isArray(chunk.allowedUses)
          ? chunk.allowedUses.filter((value): value is string => typeof value === 'string')
          : []
        return (
          allowedUses.includes(input.purpose)
          && visibilityAllowed(chunk.visibility, input.purpose)
        )
      })
      .map((chunk) => {
        const lexical = lexicalSimilarity(input.query, chunk.normalizedContent)
        const semantic = queryEmbedding && chunk.embedding
          ? Math.max(0, cosineSimilarity(queryEmbedding, decodeEmbedding(chunk.embedding)))
          : null
        const confidence = confidenceBoost(chunk.confidence)
        const score = semantic === null
          ? lexical * 0.85 + confidence * 0.15
          : lexical * 0.4 + semantic * 0.5 + confidence * 0.1

        return {
          id: chunk.id,
          documentId: chunk.documentId,
          documentTitle: chunk.document.title,
          content: chunk.content,
          category: chunk.category,
          confidence: chunk.confidence,
          visibility: chunk.visibility,
          score,
        }
      })
      .filter(({ score }) => score > 0.05)
      .sort((left, right) => right.score - left.score)
      .slice(0, Math.min(input.limit ?? this.maximumChunks, this.maximumChunks))
  }
}
