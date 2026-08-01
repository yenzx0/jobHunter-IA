import 'dotenv/config'
import { z } from 'zod'
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_EMBEDDING_MODEL,
  DEFAULT_GEMINI_TIMEOUT_MS,
} from '../ai/ai-types.js'

const envSchema = z.object({
  DATABASE_HOST: z.string().default('localhost'),
  DATABASE_PORT: z.coerce.number().int().positive().default(3306),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string(),
  DATABASE_NAME: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default(DEFAULT_GEMINI_MODEL),
  GEMINI_EMBEDDING_MODEL: z.string().min(1).default(DEFAULT_GEMINI_EMBEDDING_MODEL),
  GEMINI_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(600_000)
    .default(DEFAULT_GEMINI_TIMEOUT_MS),
  MAX_APPLICATIONS_PER_DAY: z.coerce.number().int().positive().default(10),
  MIN_COMPATIBILITY_SCORE: z.coerce.number().int().min(0).max(100).default(60),
  APPLICATION_MODE: z.literal('review').default('review'),
  RAG_MAX_CHUNKS: z.coerce.number().int().min(1).max(20).default(8),
  RAG_MAX_CONTEXT_CHARACTERS: z.coerce.number().int().min(1000).max(50_000).default(20_000),
  TAVILY_API_KEY: z.string().default(''),
  TAVILY_TIMEOUT_MS: z.coerce.number().int().positive().max(120_000).default(30_000),
  PLATFORM_SESSION_ENCRYPTION_KEY: z.string().default(''),
  PLATFORM_CONNECTION_TIMEOUT_MS: z.coerce.number().int().positive().max(900_000).default(300_000),
  INTERACTIVE_PLATFORM_LOGIN_ENABLED: z.string().default('true').transform((value) => value === 'true'),
  PORT: z.coerce.number().int().positive().default(3333),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  const missingVariables = result.error.issues
    .map((issue) => issue.path.join('.'))
    .filter(Boolean)
    .join(', ')

  throw new Error(
    `Configuração incompleta. Revise backend/.env. Variáveis inválidas ou ausentes: ${missingVariables}`,
  )
}

export const env = result.data
