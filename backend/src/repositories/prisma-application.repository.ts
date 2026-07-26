import type { PrismaClient } from '../generated/prisma/client.js'
import type {
  ApplicationInput,
  ApplicationRepository,
} from './application.repository.js'

export class PrismaApplicationRepository implements ApplicationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  listByUser(userId: string) {
    return this.prisma.application.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    })
  }

  findById(userId: string, id: string) {
    return this.prisma.application.findFirst({
      where: { id, userId },
    })
  }

  create(userId: string, input: ApplicationInput) {
    return this.prisma.application.create({
      data: {
        ...input,
        jobUrl: input.jobUrl || null,
        notes: input.notes || null,
        userId,
      },
    })
  }

  async update(userId: string, id: string, input: Partial<ApplicationInput>) {
    const application = await this.findById(userId, id)
    if (!application) return null

    return this.prisma.application.update({
      where: { id },
      data: {
        ...input,
        ...(input.jobUrl !== undefined ? { jobUrl: input.jobUrl || null } : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      },
    })
  }

  async delete(userId: string, id: string) {
    const application = await this.findById(userId, id)
    if (!application) return false

    await this.prisma.application.delete({ where: { id } })
    return true
  }
}
