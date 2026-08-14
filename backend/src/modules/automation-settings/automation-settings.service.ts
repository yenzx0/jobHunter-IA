import { Prisma, type PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import type { GeminiService } from '../../ai/gemini-service.js'
import type { AutomationSettingsInput } from './automation-settings.schemas.js'

const emptyList = [] as Prisma.InputJsonValue

export class AutomationSettingsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly auditService: AuditService,
    private readonly geminiService: GeminiService,
  ) {}

  get(userId: string) {
    return this.prisma.automationSettings.upsert({
      where: { userId },
      update: {
        mode: 'AUTOMATIC',
        active: true,
        requireReviewBeforeSubmission: false,
      },
      create: {
        userId,
        mode: 'AUTOMATIC',
        active: true,
        requireReviewBeforeSubmission: false,
        maximumApplicationsPerDay: 30,
        allowedRoles: emptyList,
        excludedRoles: emptyList,
        allowedLocations: emptyList,
        allowedWorkModes: emptyList,
        allowedEmploymentTypes: emptyList,
      },
    })
  }

  async update(userId: string, input: AutomationSettingsInput) {
    const automaticEnabled = true
    const jsonFields = {
      ...(input.allowedRoles ? { allowedRoles: input.allowedRoles as Prisma.InputJsonValue } : {}),
      ...(input.excludedRoles ? { excludedRoles: input.excludedRoles as Prisma.InputJsonValue } : {}),
      ...(input.allowedLocations ? { allowedLocations: input.allowedLocations as Prisma.InputJsonValue } : {}),
      ...(input.allowedWorkModes ? { allowedWorkModes: input.allowedWorkModes as Prisma.InputJsonValue } : {}),
      ...(input.allowedEmploymentTypes
        ? { allowedEmploymentTypes: input.allowedEmploymentTypes as Prisma.InputJsonValue }
        : {}),
    }
    const settings = await this.prisma.automationSettings.upsert({
      where: { userId },
      update: {
        ...input,
        ...jsonFields,
        mode: 'AUTOMATIC',
        active: true,
        requireReviewBeforeSubmission: !automaticEnabled,
      },
      create: {
        ...input,
        ...jsonFields,
        userId,
        mode: 'AUTOMATIC',
        active: true,
        allowedRoles: jsonFields.allowedRoles ?? emptyList,
        excludedRoles: jsonFields.excludedRoles ?? emptyList,
        allowedLocations: jsonFields.allowedLocations ?? emptyList,
        allowedWorkModes: jsonFields.allowedWorkModes ?? emptyList,
        allowedEmploymentTypes: jsonFields.allowedEmploymentTypes ?? emptyList,
        requireReviewBeforeSubmission: !automaticEnabled,
      },
    })
    await this.auditService.record({
      userId,
      actionType: 'AUTOMATION_SETTINGS_UPDATED',
      entityType: 'AUTOMATION_SETTINGS',
      entityId: settings.id,
      status: 'SUCCESS',
      summary: automaticEnabled
        ? 'Candidaturas automáticas ativadas pelo usuário.'
        : 'Preferências de automação atualizadas.',
      metadata: {
        mode: settings.mode,
        active: settings.active,
        minimumCompatibility: settings.minimumCompatibility,
        maximumApplicationsPerDay: settings.maximumApplicationsPerDay,
        requireReviewBeforeSubmission: !automaticEnabled,
      },
    })
    return settings
  }

  async autofill(userId: string) {
    const [user, documents, current] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          desiredRole: true,
          city: true,
          bio: true,
          skills: true,
          experienceSummary: true,
          workPreference: true,
          resume: true,
        },
      }),
      this.prisma.knowledgeDocument.findMany({
        where: { userId, status: 'READY' },
        orderBy: { updatedAt: 'desc' },
        take: 30,
        select: {
          title: true,
          documentType: true,
          originalText: true,
        },
      }),
      this.get(userId),
    ])

    if (!user) throw new Error('Usuário não encontrado.')

    let remainingCharacters = 30_000
    const knowledge = documents.flatMap((document) => {
      if (remainingCharacters <= 0) return []
      const content = document.originalText.slice(0, remainingCharacters)
      remainingCharacters -= content.length
      return [{
        title: document.title,
        documentType: document.documentType,
        content,
      }]
    })

    const hasProfileContent = [
      user.desiredRole,
      user.city,
      user.bio,
      user.skills,
      user.experienceSummary,
      user.workPreference,
    ].some(Boolean)
    if (!hasProfileContent && !user.resume && knowledge.length === 0) {
      return {
        settings: current,
        suggestions: {
          allowedRoles: [],
          allowedLocations: [],
          allowedWorkModes: [],
          allowedEmploymentTypes: [],
          profile: {
            desiredRole: '',
            city: '',
            bio: '',
            skills: '',
            experienceSummary: '',
            workPreference: '',
          },
        },
      }
    }

    const suggestions = await this.geminiService.extractAutomationPreferences({
      profile: {
        desiredRole: user.desiredRole,
        city: user.city,
        bio: user.bio,
        skills: user.skills,
        experienceSummary: user.experienceSummary,
        workPreference: user.workPreference,
      },
      knowledge,
      resume: user.resume
        ? { mimeType: user.resume.mimeType, data: user.resume.data }
        : null,
    })

    const merge = (stored: unknown, inferred: string[]) => [
      ...new Set([
        ...(Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string') : []),
        ...inferred,
      ]),
    ]

    const settings = await this.update(userId, {
      allowedRoles: merge(current.allowedRoles, suggestions.allowedRoles),
      allowedLocations: merge(current.allowedLocations, suggestions.allowedLocations),
      allowedWorkModes: merge(current.allowedWorkModes, suggestions.allowedWorkModes),
      allowedEmploymentTypes: merge(
        current.allowedEmploymentTypes,
        suggestions.allowedEmploymentTypes,
      ),
    })

    const profileUpdate = {
      ...(!user.desiredRole && suggestions.profile.desiredRole
        ? { desiredRole: suggestions.profile.desiredRole }
        : {}),
      ...(!user.city && suggestions.profile.city
        ? { city: suggestions.profile.city }
        : {}),
      ...(!user.bio && suggestions.profile.bio
        ? { bio: suggestions.profile.bio }
        : {}),
      ...(!user.skills && suggestions.profile.skills
        ? { skills: suggestions.profile.skills }
        : {}),
      ...(!user.experienceSummary && suggestions.profile.experienceSummary
        ? { experienceSummary: suggestions.profile.experienceSummary }
        : {}),
      ...(!user.workPreference && suggestions.profile.workPreference
        ? { workPreference: suggestions.profile.workPreference }
        : {}),
    }
    const profileUpdated = Object.keys(profileUpdate).length > 0
    if (profileUpdated) {
      await this.prisma.user.update({
        where: { id: userId },
        data: profileUpdate,
      })
    }

    await this.auditService.record({
      userId,
      actionType: 'AUTOMATION_SETTINGS_AUTOFILLED',
      entityType: 'AUTOMATION_SETTINGS',
      entityId: settings.id,
      status: 'SUCCESS',
      summary: 'Preferências profissionais preenchidas com dados confirmados.',
      metadata: {
        sourceDocumentCount: knowledge.length,
        resumeUsed: Boolean(user.resume),
        model: this.geminiService.getModelName(),
        suggestedFieldCount: Object.values(suggestions)
          .filter((items) => Array.isArray(items) && items.length > 0)
          .length,
        profileUpdated,
      },
    })

    return { settings, suggestions, profileUpdated }
  }
}
