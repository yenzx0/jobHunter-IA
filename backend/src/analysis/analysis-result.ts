import { z } from 'zod'
import type {
  GeminiVacancyAssessment,
  VacancyAnalysisResult,
} from '../ai/ai-types.js'
import {
  calculateCompatibilityScore,
  classifyCompatibility,
  SCORE_RULE_VERSION,
  shouldRecommendVacancy,
} from '../scoring/vacancy-score.js'
import { vacancyAnalysisResultSchema } from '../ai/schemas/vacancy-analysis-schema.js'

export const storedVacancyAnalysisResultSchema = vacancyAnalysisResultSchema.extend({
  compatibilityScore: z.number().int().min(0).max(100),
  recommended: z.boolean(),
  compatibilityLevel: z.enum(['LOW', 'MODERATE', 'GOOD', 'HIGH']),
  scoringVersion: z.string().min(1),
}).strict()

const legacyVacancyAnalysisResultSchema = z.object({
  matchScore: z.number().min(0).max(100),
  verdict: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  summary: z.string(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  missingInformation: z.array(z.string()),
  recommendations: z.array(z.string()),
  resumeSuggestions: z.array(z.string()),
  applicationMessage: z.string(),
  confidenceNote: z.string(),
})

export function finalizeVacancyAnalysis(
  assessment: GeminiVacancyAssessment,
  minimumScore: number,
): VacancyAnalysisResult {
  const compatibilityScore = calculateCompatibilityScore(assessment.scoreBreakdown)

  return storedVacancyAnalysisResultSchema.parse({
    ...assessment,
    compatibilityScore,
    recommended: shouldRecommendVacancy({
      compatibilityScore,
      minimumScore,
      hasMissingMandatoryRequirement: assessment.hasMissingMandatoryRequirement,
    }),
    compatibilityLevel: classifyCompatibility(compatibilityScore),
    scoringVersion: SCORE_RULE_VERSION,
  })
}

export function normalizeStoredAnalysisResult(
  result: unknown,
  minimumScore: number,
): VacancyAnalysisResult | null {
  const current = storedVacancyAnalysisResultSchema.safeParse(result)
  if (current.success) return current.data

  const legacy = legacyVacancyAnalysisResultSchema.safeParse(result)
  if (!legacy.success) return null

  const compatibilityScore = Math.round(legacy.data.matchScore)
  const compatibilityLevel =
    legacy.data.verdict === 'MEDIUM'
      ? 'MODERATE'
      : legacy.data.verdict === 'LOW'
        ? 'LOW'
        : 'HIGH'

  return {
    summary: legacy.data.summary,
    matchedSkills: legacy.data.strengths,
    missingRequirements: legacy.data.gaps,
    strengths: legacy.data.strengths,
    risks: [
      ...legacy.data.missingInformation,
      ...legacy.data.recommendations,
    ],
    resumeSuggestions: legacy.data.resumeSuggestions,
    applicationMessage: legacy.data.applicationMessage,
    scoreBreakdown: {
      technicalSkills: compatibilityScore,
      experience: compatibilityScore,
      education: compatibilityScore,
      locationAndWorkModel: compatibilityScore,
      additionalRequirements: compatibilityScore,
    },
    hasMissingMandatoryRequirement: false,
    compatibilityScore,
    recommended: compatibilityScore >= minimumScore && legacy.data.verdict !== 'LOW',
    compatibilityLevel,
    scoringVersion: 'legacy-gemini-score-v0',
  }
}
