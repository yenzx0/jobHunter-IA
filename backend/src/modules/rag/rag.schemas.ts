import { z } from 'zod'
import { knowledgeSearchSchema } from '../knowledge/knowledge.schemas.js'

export const ragQuerySchema = knowledgeSearchSchema.pick({
  query: true,
  purpose: true,
}).extend({
  jobDescription: z.string().trim().max(50_000).optional().transform((value) => value || null),
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
})

export const ragAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(12_000),
}).strict()

export const ragAnswerJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    answer: { type: 'string' },
  },
  required: ['answer'],
} as const

export type RagQueryInput = z.infer<typeof ragQuerySchema>
