import { createApp } from './app.js'
import { GeminiService } from './ai/gemini-service.js'
import { env } from './config/env.js'
import { prisma } from './config/prisma.js'
import { PrismaApplicationRepository } from './repositories/prisma-application.repository.js'
import { PrismaAuthRepository } from './repositories/prisma-auth.repository.js'
import { AnalysisService } from './services/analysis.service.js'
import { AuditService } from './services/audit.service.js'
import { AuthService } from './services/auth.service.js'
import { ResumeService } from './services/resume.service.js'
import { VacancyService } from './services/vacancy.service.js'

const authRepository = new PrismaAuthRepository(prisma)
const authService = new AuthService(authRepository, env.JWT_SECRET)
const applicationRepository = new PrismaApplicationRepository(prisma)
const geminiService = new GeminiService({
  apiKey: env.GEMINI_API_KEY,
  model: env.GEMINI_MODEL,
  timeoutMs: env.GEMINI_TIMEOUT_MS,
})
const auditService = new AuditService(prisma)
const analysisService = new AnalysisService(
  prisma,
  geminiService,
  auditService,
  env.MIN_COMPATIBILITY_SCORE,
)
const resumeService = new ResumeService(prisma)
const vacancyService = new VacancyService(
  prisma,
  env.MIN_COMPATIBILITY_SCORE,
  auditService,
)
const app = createApp({
  authService,
  jwtSecret: env.JWT_SECRET,
  applicationRepository,
  analysisService,
  resumeService,
  auditService,
  vacancyService,
})

app.listen(env.PORT, () => {
  console.log(`JobHunter AI backend disponível em http://localhost:${env.PORT}`)
})
