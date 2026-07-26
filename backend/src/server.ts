import { createApp } from './app.js'
import { env } from './config/env.js'
import { prisma } from './config/prisma.js'
import { PrismaApplicationRepository } from './repositories/prisma-application.repository.js'
import { PrismaAuthRepository } from './repositories/prisma-auth.repository.js'
import { AnalysisService } from './services/analysis.service.js'
import { AuthService } from './services/auth.service.js'
import { OpenAIAnalysisProvider } from './services/openai-analysis.provider.js'
import { ResumeService } from './services/resume.service.js'

const authRepository = new PrismaAuthRepository(prisma)
const authService = new AuthService(authRepository, env.JWT_SECRET)
const applicationRepository = new PrismaApplicationRepository(prisma)
const analysisProvider = new OpenAIAnalysisProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL)
const analysisService = new AnalysisService(prisma, analysisProvider)
const resumeService = new ResumeService(prisma)
const app = createApp({
  authService,
  jwtSecret: env.JWT_SECRET,
  applicationRepository,
  analysisService,
  resumeService,
})

app.listen(env.PORT, () => {
  console.log(`JobHunter AI backend disponível em http://localhost:${env.PORT}`)
})
