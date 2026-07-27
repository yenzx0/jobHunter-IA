import { z } from 'zod'

const preferenceList = z.array(z.string().trim().min(1).max(160)).max(30)

export const inferredAutomationPreferencesSchema = z.object({
  allowedRoles: preferenceList,
  allowedLocations: preferenceList,
  allowedWorkModes: preferenceList,
  allowedEmploymentTypes: preferenceList,
  profile: z.object({
    desiredRole: z.string().trim().max(160),
    city: z.string().trim().max(160),
    bio: z.string().trim().max(1200),
    skills: z.string().trim().max(1000),
    experienceSummary: z.string().trim().max(2500),
    workPreference: z.enum(['', 'Remoto', 'Híbrido', 'Presencial', 'Indiferente']),
  }).strict(),
}).strict()

export const inferredAutomationPreferencesJsonSchema = {
  type: 'object',
  properties: {
    allowedRoles: {
      type: 'array',
      items: { type: 'string' },
      description: 'Cargos explicitamente desejados ou compatíveis com o objetivo declarado.',
    },
    allowedLocations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Localizações explicitamente informadas pelo candidato.',
    },
    allowedWorkModes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Modalidades explicitamente aceitas: Remoto, Híbrido ou Presencial.',
    },
    allowedEmploymentTypes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Tipos de contrato explicitamente aceitos, como CLT, PJ ou Estágio.',
    },
    profile: {
      type: 'object',
      properties: {
        desiredRole: { type: 'string' },
        city: { type: 'string' },
        bio: { type: 'string' },
        skills: { type: 'string' },
        experienceSummary: { type: 'string' },
        workPreference: {
          type: 'string',
          enum: ['', 'Remoto', 'Híbrido', 'Presencial', 'Indiferente'],
        },
      },
      required: [
        'desiredRole',
        'city',
        'bio',
        'skills',
        'experienceSummary',
        'workPreference',
      ],
      additionalProperties: false,
    },
  },
  required: [
    'allowedRoles',
    'allowedLocations',
    'allowedWorkModes',
    'allowedEmploymentTypes',
    'profile',
  ],
  additionalProperties: false,
} as const

export type InferredAutomationPreferences = z.infer<
  typeof inferredAutomationPreferencesSchema
>
