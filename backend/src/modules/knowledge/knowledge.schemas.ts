import { z } from 'zod'

export const documentTypes = [
  'RESUME',
  'PROFESSIONAL_PROFILE',
  'EXPERIENCE',
  'EDUCATION',
  'COURSE',
  'CERTIFICATION',
  'PROJECT',
  'SKILL',
  'CAREER_PREFERENCE',
  'INTERVIEW_ANSWER',
  'PERSONAL_CONTEXT',
  'OTHER',
] as const

export const sourceTypes = [
  'MANUAL',
  'RESUME_UPLOAD',
  'PROFILE',
  'IMPORT',
  'SYSTEM',
] as const

export const knowledgeVisibilities = [
  'PROFESSIONAL',
  'PRIVATE',
  'INTERVIEW_ONLY',
  'INTERNAL',
] as const

export const knowledgeConfidences = [
  'CONFIRMED',
  'INFERRED',
  'PENDING_CONFIRMATION',
] as const

export const knowledgePurposes = [
  'JOB_ANALYSIS',
  'RESUME_GENERATION',
  'INTERVIEW_PREPARATION',
  'COVER_LETTER',
  'CAREER_GUIDANCE',
  'PROFILE_QUESTION',
  'APPLICATION_FORM',
] as const

export const createKnowledgeDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional().transform((value) => value || null),
  documentType: z.enum(documentTypes),
  sourceType: z.enum(sourceTypes).default('MANUAL'),
  sourceName: z.string().trim().max(255).optional().transform((value) => value || null),
  originalText: z.string().trim().min(20).max(100_000),
  visibility: z.enum(knowledgeVisibilities).default('PROFESSIONAL'),
  confidence: z.enum(knowledgeConfidences).default('CONFIRMED'),
  allowedUses: z.array(z.enum(knowledgePurposes)).min(1).default(['JOB_ANALYSIS']),
})

export const updateKnowledgeDocumentSchema = createKnowledgeDocumentSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo.')

export const knowledgeSearchSchema = z.object({
  query: z.string().trim().min(2).max(5000),
  purpose: z.enum(knowledgePurposes).default('PROFILE_QUESTION'),
  category: z.enum(documentTypes).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(8),
})

export type CreateKnowledgeDocumentInput = z.infer<typeof createKnowledgeDocumentSchema>
export type UpdateKnowledgeDocumentInput = z.infer<typeof updateKnowledgeDocumentSchema>
export type KnowledgePurpose = typeof knowledgePurposes[number]
