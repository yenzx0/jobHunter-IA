import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calculateCompatibilityScore,
  classifyCompatibility,
  shouldRecommendVacancy,
} from './vacancy-score.js'

test('calcula o score usando os pesos 40/25/15/10/10', () => {
  assert.equal(
    calculateCompatibilityScore({
      technicalSkills: 80,
      experience: 60,
      education: 100,
      locationAndWorkModel: 50,
      additionalRequirements: 70,
    }),
    74,
  )
})

test('mantém o score calculado entre 0 e 100', () => {
  assert.equal(
    calculateCompatibilityScore({
      technicalSkills: 0,
      experience: 0,
      education: 0,
      locationAndWorkModel: 0,
      additionalRequirements: 0,
    }),
    0,
  )
  assert.equal(
    calculateCompatibilityScore({
      technicalSkills: 100,
      experience: 100,
      education: 100,
      locationAndWorkModel: 100,
      additionalRequirements: 100,
    }),
    100,
  )
})

test('classifica todas as faixas inclusive nos limites', () => {
  assert.equal(classifyCompatibility(39), 'LOW')
  assert.equal(classifyCompatibility(40), 'MODERATE')
  assert.equal(classifyCompatibility(59), 'MODERATE')
  assert.equal(classifyCompatibility(60), 'GOOD')
  assert.equal(classifyCompatibility(79), 'GOOD')
  assert.equal(classifyCompatibility(80), 'HIGH')
  assert.equal(classifyCompatibility(100), 'HIGH')
})

test('não recomenda abaixo do limite mínimo', () => {
  assert.equal(
    shouldRecommendVacancy({
      compatibilityScore: 59,
      hasMissingMandatoryRequirement: false,
    }),
    false,
  )
})

test('não recomenda quando falta requisito obrigatório mesmo com score alto', () => {
  assert.equal(
    shouldRecommendVacancy({
      compatibilityScore: 90,
      hasMissingMandatoryRequirement: true,
    }),
    false,
  )
})

test('recomenda quando atinge o limite e não falta requisito obrigatório', () => {
  assert.equal(
    shouldRecommendVacancy({
      compatibilityScore: 60,
      hasMissingMandatoryRequirement: false,
    }),
    true,
  )
})
