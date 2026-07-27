import { z } from 'zod'

export const resumeVersionSchema = z.object({
  sourceResumeId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(200),
  targetRole: z.string().trim().max(160).nullable().optional(),
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
  structuredContent: z.record(z.string(), z.unknown()),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
}).strict()

export const updateResumeVersionSchema = resumeVersionSchema.partial()
export type ResumeVersionInput = z.infer<typeof resumeVersionSchema>
export type UpdateResumeVersionInput = z.infer<typeof updateResumeVersionSchema>
