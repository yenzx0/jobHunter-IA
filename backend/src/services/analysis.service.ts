import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import type { AnalysisProvider } from './analysis-provider.js'

export type CreateAnalysisInput = {
  role: string
  company: string
  jobUrl?: string | null
  description: string
  language: 'pt-BR' | 'en'
}

export class AnalysisService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly provider: AnalysisProvider,
  ) {}

  list(userId: string) {
    return this.prisma.vacancyAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async create(userId: string, input: CreateAnalysisInput) {
    const analysis = await this.prisma.vacancyAnalysis.create({
      data: {
        role: input.role,
        company: input.company,
        jobUrl: input.jobUrl || null,
        description: input.description,
        status: 'PROCESSING',
        userId,
      },
    })

    return this.process(analysis.id, userId, input)
  }

  async retry(userId: string, id: string, language: 'pt-BR' | 'en') {
    const analysis = await this.prisma.vacancyAnalysis.findFirst({
      where: { id, userId },
    })

    if (!analysis) return null

    await this.prisma.vacancyAnalysis.update({
      where: { id },
      data: {
        status: 'PROCESSING',
        result: Prisma.DbNull,
        error: null,
      },
    })

    return this.process(id, userId, {
      role: analysis.role,
      company: analysis.company,
      jobUrl: analysis.jobUrl,
      description: analysis.description,
      language,
    })
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.vacancyAnalysis.deleteMany({
      where: { id, userId },
    })
    return result.count > 0
  }

  private async process(analysisId: string, userId: string, input: CreateAnalysisInput) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { resume: true },
      })

      if (!user) {
        throw new Error('Usuário não encontrado.')
      }

      const result = await this.provider.analyze({
        language: input.language,
        role: input.role,
        company: input.company,
        jobUrl: input.jobUrl,
        description: input.description,
        profile: {
          desiredRole: user.desiredRole,
          city: user.city,
          bio: user.bio,
          skills: user.skills,
          experienceSummary: user.experienceSummary,
          workPreference: user.workPreference,
          linkedinUrl: user.linkedinUrl,
          githubUrl: user.githubUrl,
        },
        resume: user.resume
          ? {
              originalName: user.resume.originalName,
              mimeType: user.resume.mimeType,
              data: user.resume.data,
            }
          : null,
      })

      return await this.prisma.vacancyAnalysis.update({
        where: { id: analysisId },
        data: {
          status: 'COMPLETED',
          result: result as Prisma.InputJsonValue,
          error: null,
        },
      })
    } catch (error) {
      console.error(
        `Falha ao analisar a vaga ${analysisId}:`,
        error instanceof Error ? error.message : 'erro desconhecido',
      )

      return this.prisma.vacancyAnalysis.update({
        where: { id: analysisId },
        data: {
          status: 'FAILED',
          error: this.publicErrorMessage(error),
        },
      })
    }
  }

  private publicErrorMessage(error: unknown) {
    if (error instanceof Error) {
      const status = 'status' in error ? Number(error.status) : undefined
      if (status === 401) {
        return 'A chave da OpenAI foi recusada. Revise OPENAI_API_KEY no backend.'
      }
      if (status === 429) {
        return 'O limite da OpenAI foi atingido. Aguarde ou revise os créditos da conta.'
      }
    }

    return 'Não foi possível concluir a análise agora. Tente novamente mais tarde.'
  }
}
