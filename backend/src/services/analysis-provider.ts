import { z } from 'zod'

export const analysisResultSchema = z.object({
  matchScore: z.number().int().min(0).max(100),
  verdict: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  summary: z.string().min(1),
  strengths: z.array(z.string().min(1)),
  gaps: z.array(z.string().min(1)),
  missingInformation: z.array(z.string().min(1)),
  recommendations: z.array(z.string().min(1)),
  resumeSuggestions: z.array(z.string().min(1)),
  applicationMessage: z.string().min(1),
  confidenceNote: z.string().min(1),
})

export type AnalysisResult = z.infer<typeof analysisResultSchema>

export type AnalysisProviderInput = {
  language: 'pt-BR' | 'en'
  role: string
  company: string
  jobUrl?: string | null
  description: string
  profile: {
    desiredRole: string | null
    city: string | null
    bio: string | null
    skills: string | null
    experienceSummary: string | null
    workPreference: string | null
    linkedinUrl: string | null
    githubUrl: string | null
  }
  resume: {
    originalName: string
    mimeType: string
    data: Uint8Array
  } | null
}

export interface AnalysisProvider {
  analyze(input: AnalysisProviderInput): Promise<AnalysisResult>
}
