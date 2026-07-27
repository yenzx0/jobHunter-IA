import { randomUUID } from 'node:crypto'
import type { GeminiService } from '../../ai/gemini-service.js'
import type { AuditService } from '../../services/audit.service.js'
import { buildRagContext } from './rag-context-builder.js'
import { buildRagPrompt, RAG_PROMPT_VERSION } from './rag-prompts.js'
import type { RagQueryInput } from './rag.schemas.js'
import type { RagRetriever } from './rag-retriever.js'

export class EmptyRagContextError extends Error {
  readonly code = 'EMPTY_RAG_CONTEXT'
  readonly status = 422

  constructor() {
    super('Não há informações suficientes na base de conhecimento para responder.')
  }
}

export class RagService {
  constructor(
    private readonly retriever: RagRetriever,
    private readonly geminiService: GeminiService,
    private readonly auditService: AuditService,
    private readonly maximumContextCharacters: number,
  ) {}

  search(
    userId: string,
    input: { query: string; purpose: RagQueryInput['purpose']; category?: string; limit?: number },
  ) {
    return this.retriever.search({ userId, ...input })
  }

  async query(userId: string, input: RagQueryInput) {
    const chunks = await this.retriever.search({
      userId,
      query: `${input.query}\n${input.jobDescription ?? ''}`,
      purpose: input.purpose,
    })
    if (!chunks.length) throw new EmptyRagContextError()

    const context = buildRagContext(chunks, this.maximumContextCharacters)
    if (!context) throw new EmptyRagContextError()

    const requestId = randomUUID()
    const answer = await this.geminiService.answerRag(
      buildRagPrompt(input, context),
    )
    await this.auditService.record({
      userId,
      actionType: 'RAG_QUERY_COMPLETED',
      entityType: 'RAG_QUERY',
      entityId: requestId,
      status: 'SUCCESS',
      summary: `Consulta profissional concluída com ${chunks.length} fontes.`,
      metadata: {
        retrievedChunks: chunks.length,
        selectedChunkIds: chunks.map(({ id }) => id),
        purpose: input.purpose,
        model: this.geminiService.getModelName(),
        promptVersion: RAG_PROMPT_VERSION,
      },
    })

    return {
      answer,
      sources: chunks.map((chunk) => ({
        chunkId: chunk.id,
        documentId: chunk.documentId,
        title: chunk.documentTitle,
        category: chunk.category,
        confidence: chunk.confidence,
        score: Number(chunk.score.toFixed(4)),
      })),
      retrievedChunks: chunks.length,
      model: this.geminiService.getModelName(),
      requestId,
    }
  }
}
