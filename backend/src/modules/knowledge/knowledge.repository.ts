import { Prisma, type PrismaClient } from '../../generated/prisma/client.js'

export type ProcessedKnowledgeChunk = {
  content: string
  normalizedContent: string
  contentHash: string
  category: string
  sourceLabel: string | null
  confidence: string
  visibility: string
  allowedUses: string[]
  keywords: string[]
  embedding: Uint8Array<ArrayBuffer> | null
  embeddingModel: string | null
  embeddingDimensions: number | null
  chunkIndex: number
}

export type KnowledgeDocumentRecordInput = {
  title: string
  description: string | null
  documentType: string
  sourceType: string
  sourceName: string | null
  originalText: string
  visibility: string
  contentHash: string
}

const documentInclude = {
  _count: { select: { chunks: true } },
} as const

export class KnowledgeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string) {
    return this.prisma.knowledgeDocument.findMany({
      where: { userId },
      include: documentInclude,
      orderBy: { updatedAt: 'desc' },
    })
  }

  findById(userId: string, id: string) {
    return this.prisma.knowledgeDocument.findFirst({
      where: { id, userId },
      include: {
        chunks: {
          select: {
            id: true,
            content: true,
            category: true,
            confidence: true,
            visibility: true,
            allowedUses: true,
            keywords: true,
            chunkIndex: true,
            embeddingModel: true,
            embeddingDimensions: true,
          },
          orderBy: { chunkIndex: 'asc' },
        },
      },
    })
  }

  findDuplicate(userId: string, contentHash: string, excludedId?: string) {
    return this.prisma.knowledgeDocument.findFirst({
      where: {
        userId,
        contentHash,
        ...(excludedId ? { id: { not: excludedId } } : {}),
      },
      include: documentInclude,
    })
  }

  async createWithChunks(
    userId: string,
    document: KnowledgeDocumentRecordInput,
    chunks: ProcessedKnowledgeChunk[],
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const created = await transaction.knowledgeDocument.create({
        data: { ...document, userId, status: 'READY' },
      })
      await transaction.knowledgeChunk.createMany({
        data: chunks.map((chunk) => ({
          ...chunk,
          userId,
          documentId: created.id,
          allowedUses: chunk.allowedUses as Prisma.InputJsonValue,
          keywords: chunk.keywords as Prisma.InputJsonValue,
        })),
      })
      return transaction.knowledgeDocument.findUniqueOrThrow({
        where: { id: created.id },
        include: documentInclude,
      })
    })
  }

  async updateWithChunks(
    userId: string,
    id: string,
    document: KnowledgeDocumentRecordInput,
    chunks: ProcessedKnowledgeChunk[],
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.knowledgeDocument.findFirst({
        where: { id, userId },
      })
      if (!existing) return null

      await transaction.knowledgeDocument.update({
        where: { id },
        data: { ...document, status: 'READY' },
      })
      await transaction.knowledgeChunk.deleteMany({ where: { documentId: id, userId } })
      await transaction.knowledgeChunk.createMany({
        data: chunks.map((chunk) => ({
          ...chunk,
          userId,
          documentId: id,
          allowedUses: chunk.allowedUses as Prisma.InputJsonValue,
          keywords: chunk.keywords as Prisma.InputJsonValue,
        })),
      })
      return transaction.knowledgeDocument.findUniqueOrThrow({
        where: { id },
        include: documentInclude,
      })
    })
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.knowledgeDocument.deleteMany({
      where: { id, userId },
    })
    return result.count > 0
  }

  getProfessionalProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        desiredRole: true,
        city: true,
        bio: true,
        skills: true,
        experienceSummary: true,
        workPreference: true,
        linkedinUrl: true,
        githubUrl: true,
      },
    })
  }

  findProfileDocument(userId: string) {
    return this.prisma.knowledgeDocument.findFirst({
      where: {
        userId,
        documentType: 'PROFESSIONAL_PROFILE',
        sourceType: 'PROFILE',
      },
    })
  }
}
