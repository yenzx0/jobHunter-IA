import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createApp } from '../app.js'
import { GeminiService } from '../ai/gemini-service.js'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { PrismaApplicationRepository } from '../repositories/prisma-application.repository.js'
import { PrismaAuthRepository } from '../repositories/prisma-auth.repository.js'
import { AnalysisService } from '../services/analysis.service.js'
import { AuditService } from '../services/audit.service.js'
import { AuthService } from '../services/auth.service.js'
import { ResumeService } from '../services/resume.service.js'
import { VacancyService } from '../services/vacancy.service.js'

const email = `check-${Date.now()}@jobhunter.local`
const authService = new AuthService(new PrismaAuthRepository(prisma), env.JWT_SECRET)
const testGeminiService = new GeminiService(
  {
    apiKey: 'test-key',
    model: 'gemini-test',
    timeoutMs: 1000,
  },
  {
    async generateContent() {
      return {
        text: JSON.stringify({
          summary: 'Perfil compatível com os principais requisitos da vaga.',
          matchedSkills: ['Vue 3 e TypeScript'],
          missingRequirements: ['Experiência profissional não informada'],
          strengths: ['Vue 3 e TypeScript'],
          risks: ['Tempo de experiência não informado'],
          resumeSuggestions: ['Destacar resultados dos projetos'],
          applicationMessage: 'Olá! Tenho interesse na oportunidade e experiência com Vue 3.',
          scoreBreakdown: {
            technicalSkills: 90,
            experience: 60,
            education: 70,
            locationAndWorkModel: 100,
            additionalRequirements: 80,
          },
          hasMissingMandatoryRequirement: false,
        }),
      }
    },
  },
)
const auditService = new AuditService(prisma)
const app = createApp({
  authService,
  jwtSecret: env.JWT_SECRET,
  applicationRepository: new PrismaApplicationRepository(prisma),
  analysisService: new AnalysisService(
    prisma,
    testGeminiService,
    auditService,
    env.MIN_COMPATIBILITY_SCORE,
  ),
  resumeService: new ResumeService(prisma),
  auditService,
  vacancyService: new VacancyService(
    prisma,
    env.MIN_COMPATIBILITY_SCORE,
    auditService,
  ),
})
const server = app.listen(0)

async function closeServer() {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
}

try {
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const address = server.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${address.port}/api`

  const registerResponse = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Teste Profissional',
      birthDate: '12/11/1997',
      email,
      password: 'Senha@123',
    }),
  })
  assert.equal(registerResponse.status, 201)

  const loginResponse = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'Senha@123' }),
  })
  const loginBody = await loginResponse.json()
  assert.equal(loginResponse.status, 200)
  const authorization = `Bearer ${loginBody.data.token}`

  const profileResponse = await fetch(`${baseUrl}/auth/me`, {
    method: 'PATCH',
    headers: {
      authorization,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Teste Profissional',
      birthDate: '12/11/1997',
      desiredRole: 'Desenvolvedor Frontend',
      city: 'São Paulo, SP',
      bio: 'Pessoa desenvolvedora em busca de novos desafios.',
      skills: 'Vue 3, TypeScript, Node.js',
      experienceSummary: 'Projetos pessoais e estudos em desenvolvimento web.',
      workPreference: 'Remoto',
      linkedinUrl: 'https://linkedin.com/in/teste',
      githubUrl: 'https://github.com/teste',
    }),
  })
  const profileBody = await profileResponse.json()
  assert.equal(profileResponse.status, 200)
  assert.equal(profileBody.data.desiredRole, 'Desenvolvedor Frontend')

  const resumeForm = new FormData()
  resumeForm.append(
    'resume',
    new Blob(['%PDF-1.4\n% JobHunter AI test resume\n'], { type: 'application/pdf' }),
    'curriculo-teste.pdf',
  )
  const resumeResponse = await fetch(`${baseUrl}/resume`, {
    method: 'POST',
    headers: { authorization },
    body: resumeForm,
  })
  const resumeBody = await resumeResponse.json()
  assert.equal(resumeResponse.status, 201)
  assert.equal(resumeBody.data.originalName, 'curriculo-teste.pdf')

  const downloadResponse = await fetch(`${baseUrl}/resume/download`, {
    headers: { authorization },
  })
  assert.equal(downloadResponse.status, 200)
  assert.equal(downloadResponse.headers.get('content-type'), 'application/pdf')
  assert.ok((await downloadResponse.arrayBuffer()).byteLength > 0)

  const analysisResponse = await fetch(`${baseUrl}/analyses`, {
    method: 'POST',
    headers: {
      authorization,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      role: 'Desenvolvedor Vue',
      company: 'Nuvem Labs',
      jobUrl: 'https://example.com/vaga',
      description:
        'Buscamos pessoa desenvolvedora com experiência em Vue 3, TypeScript, APIs REST, testes e trabalho colaborativo em equipe.',
    }),
  })
  const analysisBody = await analysisResponse.json()
  assert.equal(analysisResponse.status, 201)
  assert.equal(analysisBody.data.status, 'COMPLETED')
  assert.equal(analysisBody.data.result.compatibilityScore, 80)

  const retryResponse = await fetch(`${baseUrl}/analyses/${analysisBody.data.id}/retry`, {
    method: 'POST',
    headers: {
      authorization,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ language: 'pt-BR' }),
  })
  const retryBody = await retryResponse.json()
  assert.equal(retryResponse.status, 200)
  assert.equal(retryBody.data.status, 'COMPLETED')

  const listResponse = await fetch(`${baseUrl}/analyses`, {
    headers: { authorization },
  })
  const listBody = await listResponse.json()
  assert.equal(listResponse.status, 200)
  assert.equal(listBody.data.length, 1)

  console.log('Perfil profissional: OK')
  console.log('Upload e download do currículo: OK')
  console.log('Fila de análise de vagas: OK')
} finally {
  await prisma.user.deleteMany({ where: { email } })
  await closeServer()
  await prisma.$disconnect()
}
