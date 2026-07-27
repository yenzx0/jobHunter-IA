import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  finalizeVacancyAnalysis,
  normalizeStoredAnalysisResult,
} from './analysis-result.js'

test('finaliza a análise usando a fórmula do backend', () => {
  const result = finalizeVacancyAnalysis({
    summary: 'Compatibilidade consistente.',
    matchedSkills: ['TypeScript'],
    missingRequirements: [],
    strengths: ['Projetos em TypeScript'],
    risks: [],
    resumeSuggestions: ['Adicionar resultados mensuráveis.'],
    applicationMessage: 'Olá! Tenho interesse na vaga.',
    scoreBreakdown: {
      technicalSkills: 80,
      experience: 60,
      education: 100,
      locationAndWorkModel: 50,
      additionalRequirements: 70,
    },
    hasMissingMandatoryRequirement: false,
  }, 60)

  assert.equal(result.compatibilityScore, 74)
  assert.equal(result.compatibilityLevel, 'GOOD')
  assert.equal(result.recommended, true)
})

test('normaliza resultados antigos sem apagar o histórico', () => {
  const result = normalizeStoredAnalysisResult({
    matchScore: 55,
    verdict: 'MEDIUM',
    summary: 'Resultado legado.',
    strengths: ['Vue'],
    gaps: ['Testes'],
    missingInformation: ['Experiência não informada'],
    recommendations: ['Revisar portfólio'],
    resumeSuggestions: ['Destacar projetos'],
    applicationMessage: 'Tenho interesse.',
    confidenceNote: 'Dados limitados.',
  }, 60)

  assert.equal(result?.compatibilityScore, 55)
  assert.equal(result?.compatibilityLevel, 'MODERATE')
  assert.equal(result?.recommended, false)
  assert.equal(result?.scoringVersion, 'legacy-gemini-score-v0')
})
