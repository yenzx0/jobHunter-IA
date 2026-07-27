import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import { ApplicationAnswerService } from './application-answer.service.js'

test('não autoriza reutilização automática de resposta sensível', async () => {
  let created: Record<string, unknown> = {}
  const prisma = {
    applicationAnswer: {
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        created = data
        return { id: 'answer-1', ...data }
      },
    },
  } as unknown as PrismaClient
  const audit = { record: async () => ({}) } as unknown as AuditService
  await new ApplicationAnswerService(prisma, audit).create('user-1', {
    originalQuestion: 'Você possui alguma condição de saúde?',
    answerType: 'TEXT',
    answerValue: 'Resposta privada confirmada pelo usuário.',
    category: 'SENSITIVE',
    confidence: 'CONFIRMED',
    allowedAutoSubmit: true,
    sensitive: true,
    active: true,
  })
  assert.equal(created.allowedAutoSubmit, false)
})

test('normaliza a pergunta antes de gerar a chave de deduplicação', async () => {
  let created: Record<string, unknown> = {}
  const prisma = {
    applicationAnswer: {
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        created = data
        return { id: 'answer-1', ...data }
      },
    },
  } as unknown as PrismaClient
  const audit = { record: async () => ({}) } as unknown as AuditService
  await new ApplicationAnswerService(prisma, audit).create('user-1', {
    originalQuestion: '  QUAL é sua disponibilidade? ',
    answerType: 'TEXT',
    answerValue: 'Disponibilidade confirmada.',
    category: 'AVAILABILITY',
    confidence: 'CONFIRMED',
    allowedAutoSubmit: false,
    sensitive: false,
    active: true,
  })
  assert.equal(created.normalizedQuestion, 'qual e sua disponibilidade')
  assert.equal(typeof created.questionHash, 'string')
})
