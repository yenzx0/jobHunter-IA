import {
  GoogleGenAI,
  type EmbedContentParameters,
  type GenerateContentParameters,
} from '@google/genai'
import { z } from 'zod'
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_EMBEDDING_MODEL,
  DEFAULT_GEMINI_TIMEOUT_MS,
  type AutomationPreferencesInput,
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
import {
  jobListingValidationJsonSchema,
  jobListingValidationSchema,
  type JobListingValidation,
} from './schemas/job-listing-validation-schema.js'
import {
  buildJobListingValidationPrompt,
  jobListingValidationSystemInstruction,
} from './prompts/job-listing-validation-prompt.js'
import {
  ragAnswerJsonSchema,
  ragAnswerSchema,
} from '../modules/rag/rag.schemas.js'
import { ragSystemInstruction } from '../modules/rag/rag-prompts.js'
import {
  inferredAutomationPreferencesJsonSchema,
  inferredAutomationPreferencesSchema,
  type InferredAutomationPreferences,
} from '../modules/automation-settings/automation-preferences.schemas.js'
import {
  automationPreferencesSystemInstruction,
  buildAutomationPreferencesPrompt,
} from '../modules/automation-settings/automation-preferences.prompt.js'
import {
  knowledgePdfExtractionJsonSchema,
  knowledgePdfExtractionSchema,
} from '../modules/knowledge/knowledge-pdf.schemas.js'
import {
  knowledgePdfExtractionPrompt,
  knowledgePdfExtractionSystemInstruction,
} from '../modules/knowledge/knowledge-pdf.prompt.js'

type GeminiResponse = {
  text?: string
  candidates?: Array<{ finishReason?: string }>
  promptFeedback?: { blockReason?: string }
}

export type GeminiGenerateContent = (
  parameters: GenerateContentParameters,
) => Promise<GeminiResponse>

type GeminiEmbeddingResponse = {
  embeddings?: Array<{ values?: number[] }>
}

export type GeminiEmbedContent = (
  parameters: EmbedContentParameters,
) => Promise<GeminiEmbeddingResponse>

type GeminiServiceDependencies = {
  generateContent?: GeminiGenerateContent
  embedContent?: GeminiEmbedContent
}

const configSchema = z.object({
  apiKey: z.string().trim().min(1),
  model: z.string().trim().min(1).default(DEFAULT_GEMINI_MODEL),
  embeddingModel: z
    .string()
    .trim()
    .min(1)
    .default(DEFAULT_GEMINI_EMBEDDING_MODEL),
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
  private readonly embeddingModel: string
  private readonly timeoutMs: number
  private readonly generateContent: GeminiGenerateContent
  private readonly embedContent: GeminiEmbedContent

  constructor(
    configInput: GeminiServiceConfigInput,
    dependencies: GeminiServiceDependencies = {},
  ) {
    const config = parseGeminiConfig(configInput)
    this.model = config.model
    this.embeddingModel = config.embeddingModel
    this.timeoutMs = config.timeoutMs

    const client = (
      dependencies.generateContent && dependencies.embedContent
    ) ? null : new GoogleGenAI({ apiKey: config.apiKey })
    this.generateContent = dependencies.generateContent
      ?? ((parameters) => client!.models.generateContent(parameters))
    this.embedContent = dependencies.embedContent
      ?? ((parameters) => client!.models.embedContent(parameters))
  }

  getModelName() {
    return this.model
  }

  getEmbeddingModelName() {
    return this.embeddingModel
  }

  async embedTexts(
    texts: string[],
    taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY',
  ): Promise<number[][]> {
    if (!texts.length) return []

    const response = await this.runWithTimeout((abortSignal) => this.embedContent({
      model: this.embeddingModel,
      contents: texts,
      config: {
        taskType,
        httpOptions: { timeout: this.timeoutMs },
        abortSignal,
      },
    }))
    const embeddings = response.embeddings?.map(({ values }) => values ?? [])
    if (
      !embeddings
      || embeddings.length !== texts.length
      || embeddings.some((values) => values.length === 0)
    ) {
      throw new GeminiError('GEMINI_INVALID_RESPONSE')
    }
    return embeddings
  }

  async answerRag(prompt: string): Promise<string> {
    const response = await this.runWithTimeout(() => this.generateContent({
      model: this.model,
      contents: [{ text: prompt }],
      config: {
        systemInstruction: ragSystemInstruction,
        maxOutputTokens: 3000,
        responseMimeType: 'application/json',
        responseJsonSchema: ragAnswerJsonSchema,
        httpOptions: { timeout: this.timeoutMs },
      },
    }))

    this.ensureResponseWasNotBlocked(response)
    const rawResponse = response.text?.trim()
    if (!rawResponse) throw new GeminiError('GEMINI_EMPTY_RESPONSE')

    let parsedResponse: unknown
    try {
      parsedResponse = JSON.parse(rawResponse)
    } catch {
      throw new GeminiError('GEMINI_INVALID_RESPONSE')
    }
    const validation = ragAnswerSchema.safeParse(parsedResponse)
    if (!validation.success) throw new GeminiError('GEMINI_INVALID_RESPONSE')
    return validation.data.answer
  }

  async validateJobListing(input: {
    url: string
    title: string
    company: string
    platform: string
    description: string
  }): Promise<JobListingValidation> {
    try {
      const response = await this.runWithTimeout((abortSignal) => this.generateContent({
        model: this.model,
        contents: [{ text: buildJobListingValidationPrompt(input) }],
        config: {
          systemInstruction: jobListingValidationSystemInstruction,
          maxOutputTokens: 800,
          responseMimeType: 'application/json',
          responseJsonSchema: jobListingValidationJsonSchema,
          httpOptions: { timeout: this.timeoutMs },
          abortSignal,
        },
      }))
      this.ensureResponseWasNotBlocked(response)
      const rawResponse = response.text?.trim()
      if (!rawResponse) throw new GeminiError('GEMINI_EMPTY_RESPONSE')
      const validation = jobListingValidationSchema.safeParse(JSON.parse(rawResponse))
      if (!validation.success) throw new GeminiError('GEMINI_INVALID_RESPONSE')
      return validation.data
    } catch (error) {
      throw mapGeminiApiError(error)
    }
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

    try {
      const response = await this.runWithTimeout((abortSignal) =>
        this.generateContent({
          model: this.model,
          contents: parts,
          config: {
            systemInstruction: vacancyAnalysisSystemInstruction,
            maxOutputTokens: 3000,
            responseMimeType: 'application/json',
            responseJsonSchema: vacancyAnalysisJsonSchema,
            httpOptions: { timeout: this.timeoutMs },
            abortSignal,
          },
        }),
      )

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
    }
  }

  async extractAutomationPreferences(
    input: AutomationPreferencesInput,
  ): Promise<InferredAutomationPreferences> {
    const parts: Array<
      { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: buildAutomationPreferencesPrompt(input) }]

    if (input.resume) {
      parts.push({
        inlineData: {
          mimeType: input.resume.mimeType,
          data: Buffer.from(input.resume.data).toString('base64'),
        },
      })
    }

    try {
      const response = await this.runWithTimeout((abortSignal) =>
        this.generateContent({
          model: this.model,
          contents: parts,
          config: {
            systemInstruction: automationPreferencesSystemInstruction,
            maxOutputTokens: 1200,
            responseMimeType: 'application/json',
            responseJsonSchema: inferredAutomationPreferencesJsonSchema,
            httpOptions: { timeout: this.timeoutMs },
            abortSignal,
          },
        }),
      )

      this.ensureResponseWasNotBlocked(response)
      const rawResponse = response.text?.trim()
      if (!rawResponse) throw new GeminiError('GEMINI_EMPTY_RESPONSE')

      let parsedResponse: unknown
      try {
        parsedResponse = JSON.parse(rawResponse)
      } catch {
        throw new GeminiError('GEMINI_INVALID_RESPONSE')
      }

      const validation = inferredAutomationPreferencesSchema.safeParse(parsedResponse)
      if (!validation.success) throw new GeminiError('GEMINI_INVALID_RESPONSE')
      return validation.data
    } catch (error) {
      throw mapGeminiApiError(error)
    }
  }

  async extractKnowledgeFromPdf(input: {
    mimeType: string
    data: Uint8Array
  }): Promise<string> {
    try {
      const response = await this.runWithTimeout((abortSignal) =>
        this.generateContent({
          model: this.model,
          contents: [
            { text: knowledgePdfExtractionPrompt },
            {
              inlineData: {
                mimeType: input.mimeType,
                data: Buffer.from(input.data).toString('base64'),
              },
            },
          ],
          config: {
            systemInstruction: knowledgePdfExtractionSystemInstruction,
            maxOutputTokens: 5000,
            responseMimeType: 'application/json',
            responseJsonSchema: knowledgePdfExtractionJsonSchema,
            httpOptions: { timeout: this.timeoutMs },
            abortSignal,
          },
        }),
      )

      this.ensureResponseWasNotBlocked(response)
      const rawResponse = response.text?.trim()
      if (!rawResponse) throw new GeminiError('GEMINI_EMPTY_RESPONSE')

      let parsedResponse: unknown
      try {
        parsedResponse = JSON.parse(rawResponse)
      } catch {
        throw new GeminiError('GEMINI_INVALID_RESPONSE')
      }

      const validation = knowledgePdfExtractionSchema.safeParse(parsedResponse)
      if (!validation.success) throw new GeminiError('GEMINI_INVALID_RESPONSE')
      return validation.data.extractedText
    } catch (error) {
      throw mapGeminiApiError(error)
    }
  }

  private async runWithTimeout<T>(
    operation: (abortSignal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const abortController = new AbortController()
    let timeoutHandle: NodeJS.Timeout | undefined
    const timeout = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        abortController.abort()
        reject(new GeminiError('GEMINI_TIMEOUT'))
      }, this.timeoutMs)
    })

    try {
      return await Promise.race([
        operation(abortController.signal),
        timeout,
      ])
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
