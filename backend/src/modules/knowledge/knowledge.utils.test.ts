import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  chunkKnowledgeText,
  cosineSimilarity,
  createContentHash,
  decodeEmbedding,
  encodeEmbedding,
  lexicalSimilarity,
} from './knowledge.utils.js'

test('divide conteúdo em chunks limitados com sobreposição', () => {
  const text = Array.from(
    { length: 30 },
    (_, index) => `Projeto ${index} desenvolvido com Vue, TypeScript e testes automatizados.`,
  ).join(' ')
  const chunks = chunkKnowledgeText(text, { maximumLength: 180, overlapCharacters: 30 })
  assert.ok(chunks.length > 1)
  assert.ok(chunks.every((chunk) => chunk.length <= 220))
})

test('normaliza o conteúdo antes de calcular hash para deduplicação', () => {
  assert.equal(
    createContentHash('  Experiência com VUE  '),
    createContentHash('experiencia com vue'),
  )
})

test('preserva embeddings e calcula similaridade semântica', () => {
  const vector = [0.2, 0.4, 0.8]
  assert.deepEqual(
    decodeEmbedding(encodeEmbedding(vector)).map((value) => Number(value.toFixed(3))),
    vector,
  )
  assert.equal(Number(cosineSimilarity(vector, vector).toFixed(3)), 1)
  assert.ok(lexicalSimilarity('Vue TypeScript', 'Projeto feito com Vue e TypeScript') > 0.9)
})
