import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifyApplicationField,
  isSensitiveApplicationField,
  valueForApplicationField,
} from './application-form-detector.js'
import type { AutomationApplicationDraft } from './types.js'

const draft = {
  candidateName: 'Murilo Enzo de Souza',
  candidateEmail: 'murilo@example.test',
  candidatePhone: '11999999999',
  applicationMessage: 'Tenho interesse na oportunidade.',
} as AutomationApplicationDraft

test('identifies common application fields using labels and autocomplete', () => {
  assert.equal(classifyApplicationField({ label: 'Nome completo', name: 'candidate', autocomplete: '', type: 'text', tag: 'input' }), 'FULL_NAME')
  assert.equal(classifyApplicationField({ label: 'E-mail', name: '', autocomplete: '', type: 'email', tag: 'input' }), 'EMAIL')
  assert.equal(classifyApplicationField({ label: 'Celular com DDD', name: '', autocomplete: '', type: 'text', tag: 'input' }), 'PHONE')
  assert.equal(classifyApplicationField({ label: 'Carta de apresentação', name: '', autocomplete: '', type: 'textarea', tag: 'textarea' }), 'APPLICATION_MESSAGE')
})

test('splits the candidate name only for explicit first and last name fields', () => {
  assert.equal(valueForApplicationField({ kind: 'GIVEN_NAME' }, draft), 'Murilo')
  assert.equal(valueForApplicationField({ kind: 'FAMILY_NAME' }, draft), 'Enzo de Souza')
  assert.equal(valueForApplicationField({ kind: 'FULL_NAME' }, draft), 'Murilo Enzo de Souza')
})

test('does not classify generic text fields as known personal data', () => {
  assert.equal(classifyApplicationField({ label: 'Conte sobre um desafio', name: 'answer_42', autocomplete: '', type: 'text', tag: 'input' }), 'UNKNOWN')
})

test('marks protected or credential questions as sensitive', () => {
  assert.equal(isSensitiveApplicationField('Senha da plataforma', 'password'), true)
  assert.equal(isSensitiveApplicationField('Você possui alguma deficiência?'), true)
  assert.equal(isSensitiveApplicationField('What gender do you identify as?'), true)
  assert.equal(isSensitiveApplicationField('Are you a veteran or current military service member?'), true)
  assert.equal(isSensitiveApplicationField('What pronouns do you use?'), true)
  assert.equal(isSensitiveApplicationField('Qual é o seu e-mail?'), false)
})
