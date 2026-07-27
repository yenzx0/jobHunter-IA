import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GeminiService } from '../../ai/gemini-service.js'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { encodeEmbedding } from '../knowledge/knowledge.utils.js'
import { RagRetriever } from './rag-retriever.js'

test('busca somente chunks do usuário e do uso permitido', async () => {
  let receivedUserId = ''
  const prisma = {
    knowledgeChunk: {
      findMany: async ({ where }: { where: { userId: string } }) => {
        receivedUserId = where.userId
        return [
          {
            id: 'confirmed',
            documentId: 'doc-1',
            content: 'Projeto confirmado com Vue e TypeScript.',
            normalizedContent: 'projeto confirmado com vue e typescript',
            category: 'PROJECT',
            confidence: 'CONFIRMED',
            visibility: 'PROFESSIONAL',
            allowedUses: ['JOB_ANALYSIS'],
            embedding: encodeEmbedding([1, 0]),
            updatedAt: new Date(),
            document: { title: 'Projeto confirmado' },
          },
          {
            id: 'private',
            documentId: 'doc-2',
            content: 'Dado privado.',
            normalizedContent: 'dado privado',
            category: 'PERSONAL_CONTEXT',
            confidence: 'CONFIRMED',
            visibility: 'PRIVATE',
            allowedUses: ['JOB_ANALYSIS'],
            embedding: encodeEmbedding([1, 0]),
            updatedAt: new Date(),
            document: { title: 'Privado' },
          },
          {
            id: 'wrong-purpose',
            documentId: 'doc-3',
            content: 'Resposta de entrevista.',
            normalizedContent: 'resposta de entrevista',
            category: 'INTERVIEW_ANSWER',
            confidence: 'CONFIRMED',
            visibility: 'PROFESSIONAL',
            allowedUses: ['INTERVIEW_PREPARATION'],
            embedding: encodeEmbedding([1, 0]),
            updatedAt: new Date(),
            document: { title: 'Entrevista' },
          },
        ]
      },
    },
  } as unknown as PrismaClient
  const gemini = {
    embedTexts: async () => [[1, 0]],
  } as unknown as GeminiService

  const result = await new RagRetriever(prisma, gemini, 8).search({
    userId: 'user-a',
    query: 'Vue TypeScript',
    purpose: 'JOB_ANALYSIS',
  })

  assert.equal(receivedUserId, 'user-a')
  assert.deepEqual(result.map(({ id }) => id), ['confirmed'])
})

test('usa busca lexical quando o embedding falha', async () => {
  const prisma = {
    knowledgeChunk: {
      findMany: async () => [{
        id: 'chunk-1',
        documentId: 'doc-1',
        content: 'Experiência com Node.js e APIs REST.',
        normalizedContent: 'experiencia com node.js e apis rest',
        category: 'EXPERIENCE',
        confidence: 'CONFIRMED',
        visibility: 'PROFESSIONAL',
        allowedUses: ['JOB_ANALYSIS'],
        embedding: null,
        updatedAt: new Date(),
        document: { title: 'Experiência' },
      }],
    },
  } as unknown as PrismaClient
  const gemini = {
    embedTexts: async () => { throw new Error('offline') },
  } as unknown as GeminiService

  const result = await new RagRetriever(prisma, gemini, 8).search({
    userId: 'user-a',
    query: 'Node.js REST',
    purpose: 'JOB_ANALYSIS',
  })
  assert.equal(result[0]?.id, 'chunk-1')
})
