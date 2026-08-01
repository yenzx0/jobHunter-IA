import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import {
  finalizeVacancyAnalysis,
  normalizeStoredAnalysisResult,
} from '../analysis/analysis-result.js'
import { GeminiError, mapGeminiApiError } from '../ai/ai-errors.js'
import type { GeminiService } from '../ai/gemini-service.js'
import { VACANCY_ANALYSIS_PROMPT_VERSION } from '../ai/prompts/vacancy-analysis-prompt.js'
import type {
  RagRetriever,
  RetrievedKnowledgeChunk,
} from '../modules/rag/rag-retriever.js'
import type { AuditService } from './audit.service.js'

export type CreateAnalysisInput = {
  role: string
  company: string
  platform?: string | null
  location?: string | null
  workModel?: string | null
  jobUrl?: string | null
  publishedAt?: Date | null
  description: string
  language: 'pt-BR' | 'en'
}

export class AnalysisProcessingError extends Error {
  readonly code: GeminiError['code']
  readonly status: number

  constructor(
    error: GeminiError,
    readonly analysis: unknown,
  ) {
    super(error.message)
    this.name = 'AnalysisProcessingError'
    this.code = error.code
    this.status = error.status
  }
}

export class AnalysisService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly geminiService: GeminiService,
    private readonly auditService: AuditService,
    private readonly minimumCompatibilityScore: number,
    private readonly ragRetriever?: RagRetriever,
  ) {}

  async list(userId: string) {
    const analyses = await this.prisma.vacancyAnalysis.findMany({
      where: { userId },
      include: {
        vacancy: {
          select: {
            id: true,
            platform: true,
            location: true,
            workModel: true,
            publishedAt: true,
            status: true,
            compatibilityScore: true,
            recommended: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return analyses.map((analysis) => ({
      ...analysis,
      result: normalizeStoredAnalysisResult(
        analysis.result,
        this.minimumCompatibilityScore,
      ),
    }))
  }

  async create(userId: string, input: CreateAnalysisInput) {
    const { vacancy, analysis } = await this.prisma.$transaction(async (transaction) => {
      const vacancy = await transaction.jobVacancy.create({
        data: {
          title: input.role,
          company: input.company,
          platform: input.platform || null,
          location: input.location || null,
          workModel: input.workModel || null,
          jobUrl: input.jobUrl || null,
          description: input.description,
          publishedAt: input.publishedAt ?? null,
          status: 'ANALYSIS_IN_PROGRESS',
          userId,
        },
      })

      const analysis = await transaction.vacancyAnalysis.create({
        data: {
          role: input.role,
          company: input.company,
          jobUrl: input.jobUrl || null,
          description: input.description,
          status: 'PROCESSING',
          vacancyId: vacancy.id,
          userId,
        },
      })

      return { vacancy, analysis }
    })

    await this.auditService.record({
      userId,
      actionType: 'VACANCY_REGISTERED',
      entityType: 'JOB_VACANCY',
      entityId: vacancy.id,
      platform: vacancy.platform,
      status: 'SUCCESS',
      summary: `Vaga ${input.role} cadastrada para análise.`,
      metadata: { source: 'MANUAL_ANALYSIS_FORM' },
    })
    await this.auditService.record({
      userId,
      actionType: 'ANALYSIS_STARTED',
      entityType: 'VACANCY_ANALYSIS',
      entityId: analysis.id,
      platform: vacancy.platform,
      status: 'IN_PROGRESS',
      summary: `Análise iniciada para a vaga ${input.role}.`,
      metadata: {
        vacancyId: vacancy.id,
        model: this.geminiService.getModelName(),
        promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
        humanApprovalRequired: true,
      },
    })

    return this.process(analysis.id, vacancy.id, userId, input)
  }

  async analyzeExistingVacancy(
    userId: string,
    vacancyId: string,
    language: 'pt-BR' | 'en',
  ) {
    const vacancy = await this.prisma.jobVacancy.findFirst({
      where: { id: vacancyId, userId },
    })
    if (!vacancy) return null

    const analysis = await this.prisma.$transaction(async (transaction) => {
      await transaction.jobVacancy.update({
        where: { id: vacancy.id },
        data: { status: 'ANALYSIS_IN_PROGRESS' },
      })
      return transaction.vacancyAnalysis.create({
        data: {
          role: vacancy.title,
          company: vacancy.company,
          jobUrl: vacancy.jobUrl,
          description: vacancy.description,
          status: 'PROCESSING',
          vacancyId: vacancy.id,
          userId,
        },
      })
    })
    const input: CreateAnalysisInput = {
      role: vacancy.title,
      company: vacancy.company,
      platform: vacancy.platform,
      location: vacancy.location,
      workModel: vacancy.workModel,
      jobUrl: vacancy.jobUrl,
      publishedAt: vacancy.publishedAt,
      description: vacancy.description,
      language,
    }
    await this.auditService.record({
      userId,
      actionType: 'ANALYSIS_STARTED',
      entityType: 'VACANCY_ANALYSIS',
      entityId: analysis.id,
      platform: vacancy.platform,
      status: 'IN_PROGRESS',
      summary: `Análise iniciada para a vaga ${vacancy.title}.`,
      metadata: {
        vacancyId: vacancy.id,
        source: 'TAVILY_DISCOVERY',
        model: this.geminiService.getModelName(),
        promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
      },
    })
    return this.process(analysis.id, vacancy.id, userId, input)
  }

  async retry(userId: string, id: string, language: 'pt-BR' | 'en') {
    const analysis = await this.prisma.vacancyAnalysis.findFirst({
      where: { id, userId },
      include: { vacancy: true },
    })

    if (!analysis) return null

    const vacancy = analysis.vacancy ?? await this.prisma.jobVacancy.create({
      data: {
        title: analysis.role,
        company: analysis.company,
        jobUrl: analysis.jobUrl,
        description: analysis.description,
        status: 'ANALYSIS_IN_PROGRESS',
        userId,
      },
    })

    await this.prisma.$transaction([
      this.prisma.vacancyAnalysis.update({
        where: { id },
        data: {
          status: 'PROCESSING',
          result: Prisma.DbNull,
          error: null,
          vacancyId: vacancy.id,
        },
      }),
      this.prisma.jobVacancy.update({
        where: { id: vacancy.id },
        data: {
          status: 'ANALYSIS_IN_PROGRESS',
          compatibilityScore: null,
          recommended: null,
        },
      }),
    ])

    await this.auditService.record({
      userId,
      actionType: 'ANALYSIS_RETRIED',
      entityType: 'VACANCY_ANALYSIS',
      entityId: id,
      platform: vacancy.platform,
      status: 'IN_PROGRESS',
      summary: `Nova tentativa de análise iniciada para a vaga ${analysis.role}.`,
      metadata: {
        vacancyId: vacancy.id,
        model: this.geminiService.getModelName(),
        promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
        humanApprovalRequired: true,
      },
    })

    return this.process(id, vacancy.id, userId, {
      role: analysis.role,
      company: analysis.company,
      platform: vacancy.platform,
      location: vacancy.location,
      workModel: vacancy.workModel,
      jobUrl: analysis.jobUrl,
      publishedAt: vacancy.publishedAt,
      description: analysis.description,
      language,
    })
  }

  async remove(userId: string, id: string) {
    const analysis = await this.prisma.vacancyAnalysis.findFirst({
      where: { id, userId },
    })
    if (!analysis) return false

    await this.prisma.vacancyAnalysis.delete({ where: { id } })
    await this.auditService.record({
      userId,
      actionType: 'ANALYSIS_DELETED',
      entityType: 'VACANCY_ANALYSIS',
      entityId: id,
      status: 'SUCCESS',
      summary: `Histórico de análise removido para a vaga ${analysis.role}.`,
      metadata: { vacancyId: analysis.vacancyId },
    })
    return true
  }

  private async process(
    analysisId: string,
    vacancyId: string,
    userId: string,
    input: CreateAnalysisInput,
  ) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { resume: true },
      })

      if (!user) {
        throw new Error('Usuário não encontrado.')
      }

      const knowledgeChunks = await this.retrieveProfessionalContext(userId, input)
      if (knowledgeChunks.length) {
        await this.auditService.record({
          userId,
          actionType: 'RAG_CONTEXT_RETRIEVED',
          entityType: 'VACANCY_ANALYSIS',
          entityId: analysisId,
          platform: input.platform,
          status: 'SUCCESS',
          summary: `${knowledgeChunks.length} trechos profissionais recuperados para a análise.`,
          metadata: {
            vacancyId,
            selectedChunkIds: knowledgeChunks.map(({ id }) => id),
            promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
          },
        })
      }

      const assessment = await this.geminiService.analyze({
        role: input.role,
        company: input.company,
        platform: input.platform,
        location: input.location,
        workModel: input.workModel,
        description: input.description,
        profile: {
          desiredRole: user.desiredRole,
          city: user.city,
          bio: user.bio,
          skills: user.skills,
          experienceSummary: user.experienceSummary,
          workPreference: user.workPreference,
        },
        resume: user.resume
          ? {
              mimeType: user.resume.mimeType,
              data: user.resume.data,
            }
          : null,
        professionalContext: knowledgeChunks.map((chunk) => ({
          chunkId: chunk.id,
          category: chunk.category,
          confidence: chunk.confidence,
          content: chunk.content,
        })),
      })

      const result = finalizeVacancyAnalysis(
        assessment,
        this.minimumCompatibilityScore,
      )

      const [completedAnalysis] = await this.prisma.$transaction([
        this.prisma.vacancyAnalysis.update({
          where: { id: analysisId },
          data: {
            status: 'COMPLETED',
            result: result as Prisma.InputJsonValue,
            error: null,
            selectedChunkIds: knowledgeChunks.map(({ id }) => id) as Prisma.InputJsonValue,
            model: this.geminiService.getModelName(),
            promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
          },
        }),
        this.prisma.jobVacancy.update({
          where: { id: vacancyId },
          data: {
            status: result.recommended ? 'RECOMMENDED' : 'ANALYZED',
            compatibilityScore: result.compatibilityScore,
            recommended: result.recommended,
          },
        }),
      ])

      await this.auditService.record({
        userId,
        actionType: 'SCORE_CALCULATED',
        entityType: 'JOB_VACANCY',
        entityId: vacancyId,
        platform: input.platform,
        status: 'SUCCESS',
        summary: `Compatibilidade calculada em ${result.compatibilityScore}%.`,
        metadata: {
          analysisId,
          compatibilityScore: result.compatibilityScore,
          compatibilityLevel: result.compatibilityLevel,
          recommended: result.recommended,
          scoreBreakdown: result.scoreBreakdown,
          scoringVersion: result.scoringVersion,
          model: this.geminiService.getModelName(),
          promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
          humanApprovalRequired: true,
        },
      })
      await this.auditService.record({
        userId,
        actionType: 'ANALYSIS_COMPLETED',
        entityType: 'VACANCY_ANALYSIS',
        entityId: analysisId,
        platform: input.platform,
        status: 'SUCCESS',
        summary: `Análise concluída para a vaga ${input.role}.`,
        metadata: {
          vacancyId,
          scoringVersion: result.scoringVersion,
          model: this.geminiService.getModelName(),
          promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
        },
      })
      await this.auditService.record({
        userId,
        actionType: 'SUGGESTION_GENERATED',
        entityType: 'VACANCY_ANALYSIS',
        entityId: analysisId,
        platform: input.platform,
        status: 'SUCCESS',
        summary: `Sugestões geradas para a vaga ${input.role}; revisão humana obrigatória.`,
        metadata: {
          vacancyId,
          model: this.geminiService.getModelName(),
          promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
          humanApprovalRequired: true,
        },
      })

      return completedAnalysis
    } catch (error) {
      const geminiError = mapGeminiApiError(error)
      console.error('Falha controlada na análise de vaga.', {
        analysisId,
        code: geminiError.code,
      })

      const [failedAnalysis] = await this.prisma.$transaction([
        this.prisma.vacancyAnalysis.update({
          where: { id: analysisId },
          data: {
            status: 'FAILED',
            error: geminiError.message,
          },
        }),
        this.prisma.jobVacancy.update({
          where: { id: vacancyId },
          data: {
            status: 'ERROR',
            compatibilityScore: null,
            recommended: null,
          },
        }),
      ])
      await this.auditService.record({
        userId,
        actionType: 'ANALYSIS_FAILED',
        entityType: 'VACANCY_ANALYSIS',
        entityId: analysisId,
        platform: input.platform,
        status: 'FAILED',
        summary: `A análise da vaga ${input.role} não foi concluída.`,
        metadata: {
          vacancyId,
          errorCode: geminiError.code,
          model: this.geminiService.getModelName(),
          promptVersion: VACANCY_ANALYSIS_PROMPT_VERSION,
        },
      })
      throw new AnalysisProcessingError(geminiError, failedAnalysis)
    }
  }

  private async retrieveProfessionalContext(
    userId: string,
    input: CreateAnalysisInput,
  ): Promise<RetrievedKnowledgeChunk[]> {
    if (!this.ragRetriever) return []
    return this.ragRetriever.search({
      userId,
      purpose: 'JOB_ANALYSIS',
      query: [
        input.role,
        input.company,
        input.location,
        input.workModel,
        input.description,
      ].filter(Boolean).join('\n'),
    })
  }
}
