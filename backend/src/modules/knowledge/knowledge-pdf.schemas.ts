import { z } from 'zod'

export const knowledgePdfExtractionSchema = z.object({
  extractedText: z.string().trim().min(20).max(100_000),
}).strict()

export const knowledgePdfExtractionJsonSchema = {
  type: 'object',
  properties: {
    extractedText: {
      type: 'string',
      description: 'Texto profissional fiel extraído do documento PDF.',
    },
  },
  required: ['extractedText'],
  additionalProperties: false,
} as const

export type KnowledgePdfExtraction = z.infer<typeof knowledgePdfExtractionSchema>
