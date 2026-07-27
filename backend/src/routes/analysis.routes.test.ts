import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GeminiError } from '../ai/ai-errors.js'
import { AnalysisProcessingError } from '../services/analysis.service.js'
import { analysisErrorResponse } from './analysis.routes.js'

test('transforma erro do Gemini no contrato seguro esperado pelo frontend', () => {
  const failedAnalysis = {
    id: 'analysis-test',
    status: 'FAILED',
    error: 'A cota da API do Gemini foi atingida.',
  }
  const error = new AnalysisProcessingError(
    new GeminiError('GEMINI_QUOTA_EXCEEDED'),
    failedAnalysis,
  )

  assert.deepEqual(analysisErrorResponse(error), {
    status: 429,
    body: {
      error: 'A cota da API do Gemini foi atingida.',
      code: 'GEMINI_QUOTA_EXCEEDED',
      data: failedAnalysis,
    },
  })
  assert.equal(analysisErrorResponse(new Error('erro interno')), null)
})
