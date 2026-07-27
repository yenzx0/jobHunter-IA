import { Prisma, type PrismaClient } from '../../generated/prisma/client.js'
import type {
  ResumeVersionInput,
  UpdateResumeVersionInput,
} from './resume-version.schemas.js'

export class ResumeVersionError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export class ResumeVersionService {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string) {
    return this.prisma.resumeVersion.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async get(userId: string, id: string) {
    const version = await this.prisma.resumeVersion.findFirst({ where: { id, userId } })
    if (!version) throw this.notFound()
    return version
  }

  async create(userId: string, input: ResumeVersionInput) {
    await this.assertSourceResume(userId, input.sourceResumeId)
    const version = await this.prisma.resumeVersion.aggregate({
      where: { userId, name: input.name },
      _max: { version: true },
    })
    return this.prisma.$transaction(async (transaction) => {
      if (input.isDefault) {
        await transaction.resumeVersion.updateMany({
          where: { userId },
          data: { isDefault: false },
        })
      }
      return transaction.resumeVersion.create({
        data: {
          ...input,
          structuredContent: input.structuredContent as Prisma.InputJsonValue,
          userId,
          version: (version._max.version ?? 0) + 1,
        },
      })
    })
  }

  async update(userId: string, id: string, input: UpdateResumeVersionInput) {
    const existing = await this.prisma.resumeVersion.findFirst({ where: { id, userId } })
    if (!existing) throw this.notFound()
    await this.assertSourceResume(userId, input.sourceResumeId)

    const { structuredContent, ...scalarInput } = input
    return this.prisma.$transaction(async (transaction) => {
      if (input.isDefault) {
        await transaction.resumeVersion.updateMany({
          where: { userId, id: { not: id } },
          data: { isDefault: false },
        })
      }
      return transaction.resumeVersion.update({
        where: { id },
        data: {
          ...scalarInput,
          ...(structuredContent
            ? { structuredContent: structuredContent as Prisma.InputJsonValue }
            : {}),
        },
      })
    })
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.resumeVersion.deleteMany({ where: { id, userId } })
    if (!result.count) throw this.notFound()
  }

  private async assertSourceResume(userId: string, sourceResumeId?: string | null) {
    if (!sourceResumeId) return
    const resume = await this.prisma.resume.findFirst({
      where: { id: sourceResumeId, userId },
      select: { id: true },
    })
    if (!resume) {
      throw new ResumeVersionError(
        'Currículo de origem não encontrado.',
        'SOURCE_RESUME_NOT_FOUND',
        404,
      )
    }
  }

  private notFound() {
    return new ResumeVersionError(
      'Versão de currículo não encontrada.',
      'RESUME_VERSION_NOT_FOUND',
      404,
    )
  }
}
