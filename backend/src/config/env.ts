import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  DATABASE_HOST: z.string().default('localhost'),
  DATABASE_PORT: z.coerce.number().int().positive().default(3306),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string(),
  DATABASE_NAME: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL: z.string().min(1).default('gpt-5.6-sol'),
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
