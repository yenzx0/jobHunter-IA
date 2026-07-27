export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
export const DEFAULT_GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001'
export const DEFAULT_GEMINI_TIMEOUT_MS = 120_000

export type VacancyScoreBreakdown = {
  technicalSkills: number
  experience: number
  education: number
  locationAndWorkModel: number
  additionalRequirements: number
}

export type GeminiVacancyAssessment = {
  summary: string
  matchedSkills: string[]
  missingRequirements: string[]
  strengths: string[]
  risks: string[]
  resumeSuggestions: string[]
  applicationMessage: string
  scoreBreakdown: VacancyScoreBreakdown
  hasMissingMandatoryRequirement: boolean
}

export type VacancyAnalysisResult = GeminiVacancyAssessment & {
  compatibilityScore: number
  recommended: boolean
  compatibilityLevel: 'LOW' | 'MODERATE' | 'GOOD' | 'HIGH'
  scoringVersion: string
}

export type VacancyAnalysisInput = {
  role: string
  company: string
  platform?: string | null
  location?: string | null
  workModel?: string | null
  description: string
  profile: {
    desiredRole: string | null
    city: string | null
    bio: string | null
    skills: string | null
    experienceSummary: string | null
    workPreference: string | null
  }
  resume: {
    mimeType: string
    data: Uint8Array
  } | null
  professionalContext?: Array<{
    chunkId: string
    category: string
    confidence: string
    content: string
  }>
}

export type AutomationPreferencesInput = {
  profile: {
    desiredRole: string | null
    city: string | null
    bio: string | null
    skills: string | null
    experienceSummary: string | null
    workPreference: string | null
  }
  knowledge: Array<{
    title: string
    documentType: string
    content: string
  }>
  resume: {
    mimeType: string
    data: Uint8Array
  } | null
}

export type GeminiServiceConfigInput = {
  apiKey?: string
  model?: string
  embeddingModel?: string
  timeoutMs?: number | string
}
