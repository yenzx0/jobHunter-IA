import type { GeminiService } from '../../ai/gemini-service.js'
import type { AuditService } from '../../services/audit.service.js'
import {
  type CreateKnowledgeDocumentInput,
  type UpdateKnowledgeDocumentInput,
} from './knowledge.schemas.js'
import {
  type KnowledgeDocumentRecordInput,
  type KnowledgeRepository,
  type ProcessedKnowledgeChunk,
} from './knowledge.repository.js'
import {
  chunkKnowledgeText,
  createContentHash,
  encodeEmbedding,
  extractKeywords,
  normalizeKnowledgeText,
} from './knowledge.utils.js'

export class DuplicateKnowledgeDocumentError extends Error {
  readonly code = 'DUPLICATE_KNOWLEDGE_DOCUMENT'
  readonly status = 409

  constructor() {
    super('Este conteúdo já existe na sua base de conhecimento.')
  }
}

export class KnowledgeDocumentNotFoundError extends Error {
  readonly code = 'KNOWLEDGE_DOCUMENT_NOT_FOUND'
  readonly status = 404

  constructor() {
    super('Documento não encontrado.')
  }
}

export class KnowledgeService {
  constructor(
    private readonly repository: KnowledgeRepository,
    private readonly geminiService: GeminiService,
    private readonly auditService: AuditService,
  ) {}

  list(userId: string) {
    return this.repository.list(userId)
  }

  async get(userId: string, id: string) {
    const document = await this.repository.findById(userId, id)
    if (!document) throw new KnowledgeDocumentNotFoundError()
    return document
  }

  async create(userId: string, input: CreateKnowledgeDocumentInput) {
    const contentHash = createContentHash(input.originalText)
    if (await this.repository.findDuplicate(userId, contentHash)) {
      throw new DuplicateKnowledgeDocumentError()
    }

    const chunks = await this.processChunks(input)
    const document = await this.repository.createWithChunks(
      userId,
      this.documentRecord(input, contentHash),
      chunks,
    )
    await this.auditService.record({
      userId,
      actionType: 'KNOWLEDGE_DOCUMENT_CREATED',
      entityType: 'KNOWLEDGE_DOCUMENT',
      entityId: document.id,
      status: 'SUCCESS',
      summary: `Documento profissional “${document.title}” adicionado.`,
      metadata: {
        documentType: document.documentType,
        chunkCount: document._count.chunks,
      },
    })
    return document
  }

  async createFromPdf(
    userId: string,
    file: Express.Multer.File,
    documentType: CreateKnowledgeDocumentInput['documentType'] = 'OTHER',
  ) {
    const originalText = await this.geminiService.extractKnowledgeFromPdf({
      mimeType: 'application/pdf',
      data: Uint8Array.from(file.buffer),
    })

    return this.create(userId, {
      title: file.originalname.replace(/\.pdf$/i, '').slice(0, 200),
      description: 'Conteúdo profissional extraído de um documento PDF.',
      documentType,
      sourceType: 'IMPORT',
      sourceName: file.originalname,
      originalText,
      visibility: 'PROFESSIONAL',
      confidence: 'PENDING_CONFIRMATION',
      allowedUses: [
        'JOB_ANALYSIS',
        'RESUME_GENERATION',
        'INTERVIEW_PREPARATION',
        'COVER_LETTER',
        'CAREER_GUIDANCE',
        'PROFILE_QUESTION',
        'APPLICATION_FORM',
      ],
    })
  }

  async update(userId: string, id: string, input: UpdateKnowledgeDocumentInput) {
    const existing = await this.repository.findById(userId, id)
    if (!existing) throw new KnowledgeDocumentNotFoundError()

    const merged: CreateKnowledgeDocumentInput = {
      title: input.title ?? existing.title,
      description: input.description === undefined ? existing.description : input.description,
      documentType: (input.documentType ?? existing.documentType) as CreateKnowledgeDocumentInput['documentType'],
      sourceType: (input.sourceType ?? existing.sourceType) as CreateKnowledgeDocumentInput['sourceType'],
      sourceName: input.sourceName === undefined ? existing.sourceName : input.sourceName,
      originalText: input.originalText ?? existing.originalText,
      visibility: (input.visibility ?? existing.visibility) as CreateKnowledgeDocumentInput['visibility'],
      confidence: input.confidence
        ?? (existing.chunks[0]?.confidence as CreateKnowledgeDocumentInput['confidence'] | undefined)
        ?? 'CONFIRMED',
      allowedUses: input.allowedUses
        ?? (existing.chunks[0]?.allowedUses as CreateKnowledgeDocumentInput['allowedUses'] | undefined)
        ?? ['JOB_ANALYSIS'],
    }
    const contentHash = createContentHash(merged.originalText)
    if (await this.repository.findDuplicate(userId, contentHash, id)) {
      throw new DuplicateKnowledgeDocumentError()
    }

    const document = await this.repository.updateWithChunks(
      userId,
      id,
      this.documentRecord(merged, contentHash),
      await this.processChunks(merged),
    )
    if (!document) throw new KnowledgeDocumentNotFoundError()

    await this.auditService.record({
      userId,
      actionType: 'KNOWLEDGE_DOCUMENT_UPDATED',
      entityType: 'KNOWLEDGE_DOCUMENT',
      entityId: id,
      status: 'SUCCESS',
      summary: `Documento profissional “${document.title}” reprocessado.`,
      metadata: { chunkCount: document._count.chunks },
    })
    return document
  }

  async remove(userId: string, id: string) {
    const existing = await this.repository.findById(userId, id)
    if (!existing || !(await this.repository.remove(userId, id))) {
      throw new KnowledgeDocumentNotFoundError()
    }
    await this.auditService.record({
      userId,
      actionType: 'KNOWLEDGE_DOCUMENT_DELETED',
      entityType: 'KNOWLEDGE_DOCUMENT',
      entityId: id,
      status: 'SUCCESS',
      summary: `Documento profissional “${existing.title}” removido.`,
    })
  }

  async importProfile(userId: string) {
    const profile = await this.repository.getProfessionalProfile(userId)
    if (!profile) throw new KnowledgeDocumentNotFoundError()

    const originalText = [
      profile.desiredRole && `Objetivo profissional: ${profile.desiredRole}`,
      profile.city && `Localização: ${profile.city}`,
      profile.workPreference && `Preferência de trabalho: ${profile.workPreference}`,
      profile.bio && `Resumo profissional: ${profile.bio}`,
      profile.skills && `Habilidades: ${profile.skills}`,
      profile.experienceSummary && `Experiências e projetos informados: ${profile.experienceSummary}`,
      profile.linkedinUrl && `LinkedIn: ${profile.linkedinUrl}`,
      profile.githubUrl && `GitHub: ${profile.githubUrl}`,
    ].filter(Boolean).join('\n\n')

    if (originalText.length < 20) {
      throw new Error('Complete o perfil profissional antes de importá-lo.')
    }

    const input: CreateKnowledgeDocumentInput = {
      title: 'Perfil profissional confirmado',
      description: 'Informações profissionais importadas do perfil cadastrado.',
      documentType: 'PROFESSIONAL_PROFILE',
      sourceType: 'PROFILE',
      sourceName: 'CURRENT_PROFILE',
      originalText,
      visibility: 'PROFESSIONAL',
      confidence: 'CONFIRMED',
      allowedUses: [
        'JOB_ANALYSIS',
        'RESUME_GENERATION',
        'INTERVIEW_PREPARATION',
        'COVER_LETTER',
        'CAREER_GUIDANCE',
        'PROFILE_QUESTION',
        'APPLICATION_FORM',
      ],
    }
    const current = await this.repository.findProfileDocument(userId)
    if (current) return this.update(userId, current.id, input)
    return this.create(userId, input)
  }

  private documentRecord(
    input: CreateKnowledgeDocumentInput,
    contentHash: string,
  ): KnowledgeDocumentRecordInput {
    return {
      title: input.title,
      description: input.description,
      documentType: input.documentType,
      sourceType: input.sourceType,
      sourceName: input.sourceName,
      originalText: input.originalText,
      visibility: input.visibility,
      contentHash,
    }
  }

  private async processChunks(input: CreateKnowledgeDocumentInput) {
    const texts = chunkKnowledgeText(input.originalText)
    let embeddings: number[][] = []
    try {
      embeddings = await this.geminiService.embedTexts(texts, 'RETRIEVAL_DOCUMENT')
    } catch {
      embeddings = []
    }

    return texts.map<ProcessedKnowledgeChunk>((content, chunkIndex) => {
      const embedding = embeddings[chunkIndex]
      return {
        content,
        normalizedContent: normalizeKnowledgeText(content),
        contentHash: createContentHash(content),
        category: input.documentType,
        sourceLabel: input.sourceName || input.title,
        confidence: input.confidence,
        visibility: input.visibility,
        allowedUses: input.allowedUses,
        keywords: extractKeywords(content),
        embedding: embedding ? encodeEmbedding(embedding) : null,
        embeddingModel: embedding ? this.geminiService.getEmbeddingModelName() : null,
        embeddingDimensions: embedding?.length ?? null,
        chunkIndex,
      }
    })
  }
}
