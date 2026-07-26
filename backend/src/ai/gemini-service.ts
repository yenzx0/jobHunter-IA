import {
  GoogleGenAI,
  type GenerateContentParameters,
} from '@google/genai'
import { z } from 'zod'
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_TIMEOUT_MS,
  type GeminiVacancyAssessment,
  type GeminiServiceConfigInput,
  type VacancyAnalysisInput,
} from './ai-types.js'
import { GeminiError, mapGeminiApiError } from './ai-errors.js'
import {
  buildVacancyAnalysisPrompt,
  vacancyAnalysisSystemInstruction,
} from './prompts/vacancy-analysis-prompt.js'
import {
  vacancyAnalysisJsonSchema,
  vacancyAnalysisResultSchema,
} from './schemas/vacancy-analysis-schema.js'

type GeminiResponse = {
  text?: string
  candidates?: Array<{ finishReason?: string }>
  promptFeedback?: { blockReason?: string }
}

export type GeminiGenerateContent = (
  parameters: GenerateContentParameters,
) => Promise<GeminiResponse>

type GeminiServiceDependencies = {
  generateContent?: GeminiGenerateContent
}

const configSchema = z.object({
  apiKey: z.string().trim().min(1),
  model: z.string().trim().min(1).default(DEFAULT_GEMINI_MODEL),
  timeoutMs: z.coerce
    .number()
    .int()
    .positive()
    .max(600_000)
    .default(DEFAULT_GEMINI_TIMEOUT_MS),
})

export function parseGeminiConfig(input: GeminiServiceConfigInput) {
  const result = configSchema.safeParse(input)
  if (!result.success) {
    throw new GeminiError('GEMINI_CONFIGURATION_ERROR')
  }
  return result.data
}

const blockedFinishReasons = new Set([
  'SAFETY',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
  'IMAGE_PROHIBITED_CONTENT',
])

export class GeminiService {
  private readonly model: string
  private readonly timeoutMs: number
  private readonly generateContent: GeminiGenerateContent

  constructor(
    configInput: GeminiServiceConfigInput,
    dependencies: GeminiServiceDependencies = {},
  ) {
    const config = parseGeminiConfig(configInput)
    this.model = config.model
    this.timeoutMs = config.timeoutMs

    if (dependencies.generateContent) {
      this.generateContent = dependencies.generateContent
      return
    }

    const client = new GoogleGenAI({ apiKey: config.apiKey })
    this.generateContent = (parameters) => client.models.generateContent(parameters)
  }

  getModelName() {
    return this.model
  }

  async analyze(input: VacancyAnalysisInput): Promise<GeminiVacancyAssessment> {
    const parts: Array<
      { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: buildVacancyAnalysisPrompt(input) }]

    if (input.resume) {
      parts.push({
        inlineData: {
          mimeType: input.resume.mimeType,
          data: Buffer.from(input.resume.data).toString('base64'),
        },
      })
    }

    const abortController = new AbortController()
    let timeoutHandle: NodeJS.Timeout | undefined

    const timeout = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        abortController.abort()
        reject(new GeminiError('GEMINI_TIMEOUT'))
      }, this.timeoutMs)
    })

    try {
      const response = await Promise.race([
        this.generateContent({
          model: this.model,
          contents: parts,
          config: {
            systemInstruction: vacancyAnalysisSystemInstruction,
            maxOutputTokens: 3000,
            responseMimeType: 'application/json',
            responseJsonSchema: vacancyAnalysisJsonSchema,
            httpOptions: { timeout: this.timeoutMs },
            abortSignal: abortController.signal,
          },
        }),
        timeout,
      ])

      this.ensureResponseWasNotBlocked(response)

      const rawResponse = response.text?.trim()
      if (!rawResponse) {
        throw new GeminiError('GEMINI_EMPTY_RESPONSE')
      }

      let parsedResponse: unknown
      try {
        parsedResponse = JSON.parse(rawResponse)
      } catch {
        throw new GeminiError('GEMINI_INVALID_RESPONSE')
      }

      const validation = vacancyAnalysisResultSchema.safeParse(parsedResponse)
      if (!validation.success) {
        throw new GeminiError('GEMINI_INVALID_RESPONSE')
      }

      return validation.data
    } catch (error) {
      throw mapGeminiApiError(error)
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle)
    }
  }

  private ensureResponseWasNotBlocked(response: GeminiResponse) {
    if (response.promptFeedback?.blockReason) {
      throw new GeminiError('GEMINI_SAFETY_BLOCKED')
    }

    if (
      response.candidates?.some(
        (candidate) =>
          candidate.finishReason !== undefined
          && blockedFinishReasons.has(candidate.finishReason),
      )
    ) {
      throw new GeminiError('GEMINI_SAFETY_BLOCKED')
    }
  }
}
