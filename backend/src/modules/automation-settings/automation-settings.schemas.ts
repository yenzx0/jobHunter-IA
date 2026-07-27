import { z } from 'zod'

const stringList = z.array(z.string().trim().min(1).max(160)).max(100)

export const automationSettingsSchema = z.object({
  mode: z.enum(['MANUAL', 'ASSISTED', 'AUTOMATIC']).optional(),
  minimumCompatibility: z.number().int().min(0).max(100).optional(),
  maximumApplicationsPerDay: z.number().int().min(1).max(50).optional(),
  allowedRoles: stringList.optional(),
  excludedRoles: stringList.optional(),
  allowedLocations: stringList.optional(),
  allowedWorkModes: stringList.optional(),
  allowedEmploymentTypes: stringList.optional(),
  minimumSalary: z.number().int().nonnegative().nullable().optional(),
  allowUnknownSalary: z.boolean().optional(),
  allowNightShift: z.boolean().optional(),
  allowTravel: z.boolean().optional(),
  allowRelocation: z.boolean().optional(),
  requireReviewForOpenQuestions: z.boolean().optional(),
  requireReviewBeforeSubmission: z.literal(true).optional(),
  active: z.boolean().optional(),
}).strict()

export type AutomationSettingsInput = z.infer<typeof automationSettingsSchema>
