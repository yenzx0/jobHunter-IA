import type { PrismaClient } from '../generated/prisma/client.js'

export type CreateAnalysisInput = {
  role: string
  company: string
  jobUrl?: string | null
  description: string
}

export class AnalysisService {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string) {
    return this.prisma.vacancyAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })
  }

  create(userId: string, input: CreateAnalysisInput) {
    return this.prisma.vacancyAnalysis.create({
      data: {
        ...input,
        jobUrl: input.jobUrl || null,
        userId,
      },
    })
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.vacancyAnalysis.deleteMany({
      where: { id, userId },
    })
    return result.count > 0
  }
}
