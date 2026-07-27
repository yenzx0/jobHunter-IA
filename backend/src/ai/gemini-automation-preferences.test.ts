import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenerateContentParameters } from '@google/genai'
import type { AutomationPreferencesInput } from './ai-types.js'
import { GeminiError } from './ai-errors.js'
import {
  GeminiService,
  type GeminiGenerateContent,
} from './gemini-service.js'

const validInput: AutomationPreferencesInput = {
  profile: {
    desiredRole: 'Desenvolvedor Frontend',
    city: 'São Paulo, SP',
    bio: null,
    skills: 'Vue 3, TypeScript',
    experienceSummary: null,
    workPreference: 'Remoto',
  },
  knowledge: [{
    title: 'Preferências confirmadas',
    documentType: 'PROFESSIONAL_PROFILE',
    content: 'Busco vagas remotas para Desenvolvedor Frontend.',
  }],
  resume: null,
}

function createService(generateContent: GeminiGenerateContent) {
  return new GeminiService(
    { apiKey: 'test-key', model: 'gemini-test', timeoutMs: 1000 },
    { generateContent },
  )
}

test('extrai preferências de automação em JSON estruturado', async () => {
  let parameters: GenerateContentParameters | undefined
  const service = createService(async (receivedParameters) => {
    parameters = receivedParameters
    return {
      text: JSON.stringify({
        allowedRoles: ['Desenvolvedor Frontend'],
        allowedLocations: ['São Paulo, SP'],
        allowedWorkModes: ['Remoto'],
        allowedEmploymentTypes: [],
        profile: {
          desiredRole: 'Desenvolvedor Frontend',
          city: 'São Paulo, SP',
          bio: 'Pessoa desenvolvedora frontend.',
          skills: 'Vue 3, TypeScript',
          experienceSummary: '',
          workPreference: 'Remoto',
        },
      }),
    }
  })

  const result = await service.extractAutomationPreferences(validInput)

  assert.deepEqual(result.allowedRoles, ['Desenvolvedor Frontend'])
  assert.deepEqual(result.allowedLocations, ['São Paulo, SP'])
  assert.equal(result.profile.skills, 'Vue 3, TypeScript')
  assert.equal(parameters?.config?.responseMimeType, 'application/json')
  assert.ok(parameters?.config?.responseJsonSchema)
})

test('rejeita preferências automáticas incompatíveis com o schema', async () => {
  const service = createService(async () => ({
    text: JSON.stringify({
      allowedRoles: 'Desenvolvedor Frontend',
      allowedLocations: [],
      allowedWorkModes: [],
      allowedEmploymentTypes: [],
    }),
  }))

  await assert.rejects(
    service.extractAutomationPreferences(validInput),
    (error: unknown) => {
      assert.ok(error instanceof GeminiError)
      assert.equal(error.code, 'GEMINI_INVALID_RESPONSE')
      return true
    },
  )
})

test('extrai texto profissional de PDF usando resposta estruturada', async () => {
  const service = createService(async () => ({
    text: JSON.stringify({
      extractedText: 'Formação: Tecnologia em Sistemas. Projeto: aplicação Vue 3.',
    }),
  }))

  const text = await service.extractKnowledgeFromPdf({
    mimeType: 'application/pdf',
    data: Uint8Array.from([37, 80, 68, 70]),
  })

  assert.equal(
    text,
    'Formação: Tecnologia em Sistemas. Projeto: aplicação Vue 3.',
  )
})

test('rejeita extração vazia de PDF', async () => {
  const service = createService(async () => ({
    text: JSON.stringify({ extractedText: '' }),
  }))

  await assert.rejects(
    service.extractKnowledgeFromPdf({
      mimeType: 'application/pdf',
      data: Uint8Array.from([37, 80, 68, 70]),
    }),
    (error: unknown) => {
      assert.ok(error instanceof GeminiError)
      assert.equal(error.code, 'GEMINI_INVALID_RESPONSE')
      return true
    },
  )
})
