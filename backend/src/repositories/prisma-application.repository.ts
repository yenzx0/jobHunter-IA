import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import type {
  ApplicationInput,
  ApplicationRecord,
  ApplicationRepository,
  PreparationTaskId,
} from './application.repository.js'

export class PrismaApplicationRepository implements ApplicationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByUser(userId: string) {
    const applications = await this.prisma.application.findMany({
      where: {
        userId,
        status: {
          in: ['Salva', 'Candidatado', 'Entrevista', 'SUBMITTED_AUTOMATICALLY', 'SUBMITTED_MANUALLY'],
        },
      },
      orderBy: { updatedAt: 'desc' },
    })
    return applications.map(this.toRecord)
  }

  async findById(userId: string, id: string) {
    const application = await this.prisma.application.findFirst({
      where: { id, userId },
    })
    return application ? this.toRecord(application) : null
  }

  async create(userId: string, input: ApplicationInput) {
    const application = await this.prisma.application.create({
      data: {
        ...input,
        jobUrl: input.jobUrl || null,
        notes: input.notes || null,
        interviewAt: input.interviewAt ?? null,
        preparation: (input.preparation ?? []) as Prisma.InputJsonValue,
        userId,
      },
    })
    return this.toRecord(application)
  }

  async update(userId: string, id: string, input: Partial<ApplicationInput>) {
    const application = await this.findById(userId, id)
    if (!application) return null

    const updatedApplication = await this.prisma.application.update({
      where: { id },
      data: {
        ...input,
        ...(input.jobUrl !== undefined ? { jobUrl: input.jobUrl || null } : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(input.interviewAt !== undefined ? { interviewAt: input.interviewAt } : {}),
        ...(input.preparation !== undefined
          ? { preparation: input.preparation as Prisma.InputJsonValue }
          : {}),
      },
    })
    return this.toRecord(updatedApplication)
  }

  async delete(userId: string, id: string) {
    const application = await this.findById(userId, id)
    if (!application) return false

    await this.prisma.application.delete({ where: { id } })
    return true
  }

  private toRecord(application: {
    id: string
    company: string
    role: string
    location: string
    mode: string
    status: string
    jobUrl: string | null
    notes: string | null
    interviewAt: Date | null
    preparation: Prisma.JsonValue | null
    userId: string
    createdAt: Date
    updatedAt: Date
  }): ApplicationRecord {
    const preparation = Array.isArray(application.preparation)
      ? application.preparation.filter(
          (task): task is PreparationTaskId =>
            typeof task === 'string' && [
              'RESEARCH_COMPANY',
              'REVIEW_JOB',
              'PREPARE_INTRO',
              'PREPARE_QUESTIONS',
              'CHECK_EQUIPMENT',
            ].includes(task),
        )
      : []

    const publicStatus = application.status === 'SUBMITTED_AUTOMATICALLY'
      || application.status === 'SUBMITTED_MANUALLY'
      ? 'Candidatado'
      : application.status
    return {
      ...application,
      status: publicStatus,
      preparation,
    }
  }
}
