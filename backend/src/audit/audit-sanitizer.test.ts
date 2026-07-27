import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sanitizeAuditMetadata } from './audit-sanitizer.js'

test('remove segredos e dados pessoais dos metadados de auditoria', () => {
  assert.deepEqual(
    sanitizeAuditMetadata({
      action: 'analysis',
      score: 74,
      token: 'jwt-secreto',
      apiKey: 'chave-secreta',
      resumeContent: 'currículo completo',
      nested: {
        cookie: 'sessão',
        model: 'gemini-test',
      },
    }),
    {
      action: 'analysis',
      score: 74,
      nested: {
        model: 'gemini-test',
      },
    },
  )
})

test('limita textos longos em metadados permitidos', () => {
  const sanitized = sanitizeAuditMetadata({
    safeSummary: 'x'.repeat(700),
  })
  assert.equal(sanitized?.safeSummary, 'x'.repeat(500))
})
