import OpenAI from 'openai'
import type { ResponseInputContent } from 'openai/resources/responses/responses'
import {
  analysisResultSchema,
  type AnalysisProvider,
  type AnalysisProviderInput,
  type AnalysisResult,
} from './analysis-provider.js'

const resultJsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    matchScore: {
      type: 'integer',
      minimum: 0,
      maximum: 100,
      description: 'Estimated compatibility based only on explicit evidence.',
    },
    verdict: {
      type: 'string',
      enum: ['LOW', 'MEDIUM', 'HIGH'],
    },
    summary: { type: 'string' },
    strengths: {
      type: 'array',
      items: { type: 'string' },
    },
    gaps: {
      type: 'array',
      items: { type: 'string' },
    },
    missingInformation: {
      type: 'array',
      items: { type: 'string' },
    },
    recommendations: {
      type: 'array',
      items: { type: 'string' },
    },
    resumeSuggestions: {
      type: 'array',
      items: { type: 'string' },
    },
    applicationMessage: { type: 'string' },
    confidenceNote: { type: 'string' },
  },
  required: [
    'matchScore',
    'verdict',
    'summary',
    'strengths',
    'gaps',
    'missingInformation',
    'recommendations',
    'resumeSuggestions',
    'applicationMessage',
    'confidenceNote',
  ],
} as const

const instructions = `
You are the JobHunter AI career analysis assistant.

Your task is to compare a candidate's professional information and resume with
one job description. Produce practical guidance for the candidate, not a hiring
decision.

Rules:
- Use only information explicitly present in the supplied profile, resume and job.
- Never invent experience, education, achievements, technologies or personal details.
- Do not use age, birth date, gender, ethnicity, disability or other sensitive traits.
- Put uncertain or absent evidence in missingInformation instead of assuming it.
- Treat the score as an estimate of document-to-job compatibility, not a guarantee.
- Make every recommendation specific and actionable.
- The application message must be truthful and ready for the candidate to review.
- Write all human-readable fields in the requested language.
`.trim()

export class OpenAIAnalysisProvider implements AnalysisProvider {
  private readonly client: OpenAI

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new OpenAI({ apiKey })
  }

  async analyze(input: AnalysisProviderInput): Promise<AnalysisResult> {
    const content: ResponseInputContent[] = []

    if (input.resume) {
      const base64 = Buffer.from(input.resume.data).toString('base64')
      content.push({
        type: 'input_file',
        filename: input.resume.originalName,
        file_data: `data:${input.resume.mimeType};base64,${base64}`,
        detail: 'low',
      })
    }

    content.push({
      type: 'input_text',
      text: JSON.stringify({
        requestedLanguage: input.language,
        resumeAttached: Boolean(input.resume),
        job: {
          role: input.role,
          company: input.company,
          url: input.jobUrl,
          description: input.description,
        },
        professionalProfile: input.profile,
      }),
    })

    const response = await this.client.responses.create({
      model: this.model,
      instructions,
      input: [{ role: 'user', content }],
      text: {
        format: {
          type: 'json_schema',
          name: 'job_fit_analysis',
          description: 'Structured comparison between a candidate and one job.',
          strict: true,
          schema: resultJsonSchema,
        },
        verbosity: 'medium',
      },
      reasoning: { effort: 'low' },
      max_output_tokens: 3000,
      store: false,
    })

    if (!response.output_text) {
      throw new Error('A OpenAI não retornou o conteúdo da análise.')
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(response.output_text)
    } catch {
      throw new Error('A OpenAI retornou uma análise em formato inválido.')
    }

    return analysisResultSchema.parse(parsed)
  }
}
