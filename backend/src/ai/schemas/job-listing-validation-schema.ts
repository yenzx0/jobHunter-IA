import { z } from 'zod'

export const jobListingValidationSchema = z.object({
  isIndividualJob: z.boolean(),
  isOpen: z.boolean(),
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().min(1).max(120),
  reason: z.string().trim().min(1).max(500),
}).strict()

export const jobListingValidationJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    isIndividualJob: { type: 'boolean' },
    isOpen: { type: 'boolean' },
    title: { type: 'string' },
    company: { type: 'string' },
    reason: { type: 'string' },
  },
  required: ['isIndividualJob', 'isOpen', 'title', 'company', 'reason'],
} as const

export type JobListingValidation = z.infer<typeof jobListingValidationSchema>
