import { z } from 'zod'

export const SCORE_RULE_VERSION = 'vacancy-score-v1'
export const DEFAULT_MIN_COMPATIBILITY_SCORE = 60

export const scoreBreakdownSchema = z.object({
  technicalSkills: z.number().int().min(0).max(100),
  experience: z.number().int().min(0).max(100),
  education: z.number().int().min(0).max(100),
  locationAndWorkModel: z.number().int().min(0).max(100),
  additionalRequirements: z.number().int().min(0).max(100),
}).strict()

export type ScoreBreakdown = z.infer<typeof scoreBreakdownSchema>

export type CompatibilityLevel = 'LOW' | 'MODERATE' | 'GOOD' | 'HIGH'

const scoreWeights: Readonly<Record<keyof ScoreBreakdown, number>> = {
  technicalSkills: 0.4,
  experience: 0.25,
  education: 0.15,
  locationAndWorkModel: 0.1,
  additionalRequirements: 0.1,
}

export function calculateCompatibilityScore(breakdown: ScoreBreakdown) {
  const validated = scoreBreakdownSchema.parse(breakdown)

  return Math.round(
    Object.entries(scoreWeights).reduce(
      (total, [criterion, weight]) =>
        total + validated[criterion as keyof ScoreBreakdown] * weight,
      0,
    ),
  )
}

export function classifyCompatibility(score: number): CompatibilityLevel {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)))
  if (safeScore <= 39) return 'LOW'
  if (safeScore <= 59) return 'MODERATE'
  if (safeScore <= 79) return 'GOOD'
  return 'HIGH'
}

export function shouldRecommendVacancy(input: {
  compatibilityScore: number
  minimumScore?: number
  hasMissingMandatoryRequirement: boolean
}) {
  const minimumScore = input.minimumScore ?? DEFAULT_MIN_COMPATIBILITY_SCORE
  return (
    input.compatibilityScore >= minimumScore
    && !input.hasMissingMandatoryRequirement
  )
}
