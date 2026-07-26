import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PrismaClient } from '../generated/prisma/client.js'
import { AuditService } from './audit.service.js'

test('cria evento sanitizado sem chave, token ou currículo', async () => {
  let received: unknown
  const prisma = {
    auditLog: {
      create(input: unknown) {
        received = input
        return Promise.resolve(input)
      },
    },
  } as unknown as PrismaClient
  const service = new AuditService(prisma)

  await service.record({
    userId: 'user-a',
    actionType: 'ANALYSIS_COMPLETED',
    entityType: 'VACANCY_ANALYSIS',
    status: 'SUCCESS',
    summary: 'Análise concluída.',
    metadata: {
      score: 80,
      apiKey: 'não-pode-ser-salva',
      token: 'não-pode-ser-salvo',
      resume: 'não-pode-ser-salvo',
    },
  })

  const serialized = JSON.stringify(received)
  assert.match(serialized, /"score":80/)
  assert.doesNotMatch(serialized, /não-pode-ser/)
})

test('lista auditoria sempre isolada pelo usuário autenticado', async () => {
  let received: unknown
  const prisma = {
    auditLog: {
      findMany(input: unknown) {
        received = input
        return Promise.resolve([])
      },
    },
  } as unknown as PrismaClient
  const service = new AuditService(prisma)

  await service.list('user-a', { status: 'FAILED', limit: 500 })

  assert.deepEqual(received, {
    where: {
      userId: 'user-a',
      status: 'FAILED',
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
})
