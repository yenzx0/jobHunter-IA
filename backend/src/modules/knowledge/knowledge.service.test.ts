import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GeminiService } from '../../ai/gemini-service.js'
import type { AuditService } from '../../services/audit.service.js'
import { KnowledgeRepository } from './knowledge.repository.js'
import {
  DuplicateKnowledgeDocumentError,
  KnowledgeService,
} from './knowledge.service.js'

const input = {
  title: 'Projeto confirmado',
  description: null,
  documentType: 'PROJECT' as const,
  sourceType: 'MANUAL' as const,
  sourceName: null,
  originalText: 'Projeto confirmado desenvolvido com Vue 3, TypeScript e testes.',
  visibility: 'PROFESSIONAL' as const,
  confidence: 'CONFIRMED' as const,
  allowedUses: ['JOB_ANALYSIS' as const],
}

test('cria chunks mesmo quando o serviço de embedding está indisponível', async () => {
  let storedChunks: Array<{ embedding: Uint8Array<ArrayBuffer> | null }> = []
  const repository = {
    findDuplicate: async () => null,
    createWithChunks: async (
      _userId: string,
      document: { title: string; documentType: string },
      chunks: Array<{ embedding: Uint8Array<ArrayBuffer> | null }>,
    ) => {
      storedChunks = chunks
      return {
        id: 'doc-1',
        title: document.title,
        documentType: document.documentType,
        _count: { chunks: chunks.length },
      }
    },
  } as unknown as KnowledgeRepository
  const gemini = {
    embedTexts: async () => { throw new Error('offline') },
    getEmbeddingModelName: () => 'embedding-test',
  } as unknown as GeminiService
  const audit = { record: async () => ({}) } as unknown as AuditService

  const document = await new KnowledgeService(repository, gemini, audit)
    .create('user-1', input)

  assert.equal(document.id, 'doc-1')
  assert.ok(storedChunks.length > 0)
  assert.ok(storedChunks.every(({ embedding }) => embedding === null))
})

test('rejeita conteúdo duplicado antes de gerar novos chunks', async () => {
  const repository = {
    findDuplicate: async () => ({ id: 'existing' }),
  } as unknown as KnowledgeRepository
  const service = new KnowledgeService(
    repository,
    {} as GeminiService,
    {} as AuditService,
  )
  await assert.rejects(
    service.create('user-1', input),
    (error: unknown) => error instanceof DuplicateKnowledgeDocumentError,
  )
})
