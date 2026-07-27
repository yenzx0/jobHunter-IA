import { z } from 'zod'

const optionalText = z.string().trim().max(100).optional()

export const applicationAnswerSchema = z.object({
  originalQuestion: z.string().trim().min(3).max(2000),
  answerType: z.enum(['TEXT', 'BOOLEAN', 'NUMBER', 'DATE', 'SELECT']).default('TEXT'),
  answerValue: z.string().trim().min(1).max(5000),
  category: optionalText.default('GENERAL'),
  confidence: z.enum(['CONFIRMED', 'INFERRED', 'PENDING_CONFIRMATION']).default('CONFIRMED'),
  allowedAutoSubmit: z.boolean().default(false),
  sensitive: z.boolean().default(false),
  active: z.boolean().default(true),
}).strict()

export const updateApplicationAnswerSchema = applicationAnswerSchema.partial()

export type ApplicationAnswerInput = z.infer<typeof applicationAnswerSchema>
export type UpdateApplicationAnswerInput = z.infer<typeof updateApplicationAnswerSchema>
