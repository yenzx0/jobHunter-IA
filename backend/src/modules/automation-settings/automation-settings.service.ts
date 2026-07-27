import { Prisma, type PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import type { AutomationSettingsInput } from './automation-settings.schemas.js'

const emptyList = [] as Prisma.InputJsonValue

export class AutomationSettingsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly auditService: AuditService,
  ) {}

  get(userId: string) {
    return this.prisma.automationSettings.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        allowedRoles: emptyList,
        excludedRoles: emptyList,
        allowedLocations: emptyList,
        allowedWorkModes: emptyList,
        allowedEmploymentTypes: emptyList,
      },
    })
  }

  async update(userId: string, input: AutomationSettingsInput) {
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
        requireReviewBeforeSubmission: true,
      },
      create: {
        ...input,
        ...jsonFields,
        userId,
        allowedRoles: jsonFields.allowedRoles ?? emptyList,
        excludedRoles: jsonFields.excludedRoles ?? emptyList,
        allowedLocations: jsonFields.allowedLocations ?? emptyList,
        allowedWorkModes: jsonFields.allowedWorkModes ?? emptyList,
        allowedEmploymentTypes: jsonFields.allowedEmploymentTypes ?? emptyList,
        requireReviewBeforeSubmission: true,
      },
    })
    await this.auditService.record({
      userId,
      actionType: 'AUTOMATION_SETTINGS_UPDATED',
      entityType: 'AUTOMATION_SETTINGS',
      entityId: settings.id,
      status: 'SUCCESS',
      summary: 'Preferências de automação atualizadas; revisão humana continua obrigatória.',
      metadata: {
        mode: settings.mode,
        active: settings.active,
        minimumCompatibility: settings.minimumCompatibility,
        maximumApplicationsPerDay: settings.maximumApplicationsPerDay,
        requireReviewBeforeSubmission: true,
      },
    })
    return settings
  }
}
