import { Prisma, type PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import { createContentHash, normalizeKnowledgeText } from '../knowledge/knowledge.utils.js'
import type {
  ApplicationAnswerInput,
  UpdateApplicationAnswerInput,
} from './application-answer.schemas.js'

export class ApplicationAnswerError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message)
  }
}

function safeAutoSubmit(input: {
  allowedAutoSubmit: boolean
  confidence: string
  sensitive: boolean
}) {
  return input.allowedAutoSubmit
    && input.confidence === 'CONFIRMED'
    && !input.sensitive
}

export class ApplicationAnswerService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly auditService: AuditService,
  ) {}

  list(userId: string) {
    return this.prisma.applicationAnswer.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    })
  }

  async create(userId: string, input: ApplicationAnswerInput) {
    const normalizedQuestion = normalizeKnowledgeText(input.originalQuestion)
    const questionHash = createContentHash(normalizedQuestion)
    const duplicate = await this.prisma.applicationAnswer.findUnique({
      where: { userId_questionHash: { userId, questionHash } },
    })
    if (duplicate) {
      throw new ApplicationAnswerError(
        'Esta pergunta já está cadastrada.',
        'DUPLICATE_APPLICATION_ANSWER',
        409,
      )
    }

    const answer = await this.prisma.applicationAnswer.create({
      data: {
        ...input,
        category: input.category ?? 'GENERAL',
        normalizedQuestion,
        questionHash,
        userId,
        allowedAutoSubmit: safeAutoSubmit(input),
      },
    })
    await this.auditService.record({
      userId,
      actionType: 'APPLICATION_ANSWER_CREATED',
      entityType: 'APPLICATION_ANSWER',
      entityId: answer.id,
      status: 'SUCCESS',
      summary: 'Resposta de candidatura adicionada para revisão futura.',
      metadata: {
        category: answer.category,
        confidence: answer.confidence,
        allowedAutoSubmit: answer.allowedAutoSubmit,
        sensitive: answer.sensitive,
      },
    })
    return answer
  }

  async update(userId: string, id: string, input: UpdateApplicationAnswerInput) {
    const existing = await this.prisma.applicationAnswer.findFirst({
      where: { id, userId },
    })
    if (!existing) {
      throw new ApplicationAnswerError(
        'Resposta não encontrada.',
        'APPLICATION_ANSWER_NOT_FOUND',
        404,
      )
    }
    const originalQuestion = input.originalQuestion ?? existing.originalQuestion
    const normalizedQuestion = normalizeKnowledgeText(originalQuestion)
    const questionHash = createContentHash(normalizedQuestion)
    const confidence = input.confidence ?? existing.confidence
    const sensitive = input.sensitive ?? existing.sensitive
    const allowedAutoSubmit = safeAutoSubmit({
      allowedAutoSubmit: input.allowedAutoSubmit ?? existing.allowedAutoSubmit,
      confidence,
      sensitive,
    })

    try {
      return await this.prisma.applicationAnswer.update({
        where: { id },
        data: {
          ...input,
          originalQuestion,
          normalizedQuestion,
          questionHash,
          confidence,
          sensitive,
          allowedAutoSubmit,
        },
      })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError
        && error.code === 'P2002'
      ) {
        throw new ApplicationAnswerError(
          'Esta pergunta já está cadastrada.',
          'DUPLICATE_APPLICATION_ANSWER',
          409,
        )
      }
      throw error
    }
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.applicationAnswer.deleteMany({
      where: { id, userId },
    })
    if (!result.count) {
      throw new ApplicationAnswerError(
        'Resposta não encontrada.',
        'APPLICATION_ANSWER_NOT_FOUND',
        404,
      )
    }
  }
}
