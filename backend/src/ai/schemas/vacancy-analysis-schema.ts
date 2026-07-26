import { z } from 'zod'
import { scoreBreakdownSchema } from '../../scoring/vacancy-score.js'

export const vacancyAnalysisResultSchema = z.object({
  summary: z.string().min(1),
  matchedSkills: z.array(z.string().min(1)),
  missingRequirements: z.array(z.string().min(1)),
  strengths: z.array(z.string().min(1)),
  risks: z.array(z.string().min(1)),
  resumeSuggestions: z.array(z.string().min(1)),
  applicationMessage: z.string().min(1),
  scoreBreakdown: scoreBreakdownSchema,
  hasMissingMandatoryRequirement: z.boolean(),
}).strict()

export const vacancyAnalysisJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: {
      type: 'string',
      description: 'Resumo objetivo da compatibilidade, sustentado pelos dados fornecidos.',
    },
    matchedSkills: {
      type: 'array',
      items: { type: 'string' },
      description: 'Habilidades da vaga comprovadas pelo perfil ou currículo.',
    },
    missingRequirements: {
      type: 'array',
      items: { type: 'string' },
      description: 'Requisitos ausentes ou não comprovados.',
    },
    strengths: {
      type: 'array',
      items: { type: 'string' },
      description: 'Pontos fortes comprovados pelo perfil ou currículo.',
    },
    risks: {
      type: 'array',
      items: { type: 'string' },
      description: 'Riscos e incertezas relevantes para a candidatura.',
    },
    resumeSuggestions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Melhorias verdadeiras e específicas para o currículo.',
    },
    applicationMessage: {
      type: 'string',
      description: 'Mensagem curta de candidatura para o usuário revisar.',
    },
    scoreBreakdown: {
      type: 'object',
      additionalProperties: false,
      properties: {
        technicalSkills: { type: 'integer', minimum: 0, maximum: 100 },
        experience: { type: 'integer', minimum: 0, maximum: 100 },
        education: { type: 'integer', minimum: 0, maximum: 100 },
        locationAndWorkModel: { type: 'integer', minimum: 0, maximum: 100 },
        additionalRequirements: { type: 'integer', minimum: 0, maximum: 100 },
      },
      required: [
        'technicalSkills',
        'experience',
        'education',
        'locationAndWorkModel',
        'additionalRequirements',
      ],
    },
    hasMissingMandatoryRequirement: {
      type: 'boolean',
      description: 'Verdadeiro somente quando um requisito explicitamente obrigatório não foi comprovado.',
    },
  },
  required: [
    'summary',
    'matchedSkills',
    'missingRequirements',
    'strengths',
    'risks',
    'resumeSuggestions',
    'applicationMessage',
    'scoreBreakdown',
    'hasMissingMandatoryRequirement',
  ],
} as const
