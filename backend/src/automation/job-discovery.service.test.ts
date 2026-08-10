import assert from 'node:assert/strict'
import test from 'node:test'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { AnalysisService } from '../services/analysis.service.js'
import type { AuditService } from '../services/audit.service.js'
import { JobDiscoveryService } from './job-discovery.service.js'
import type { TavilyService } from './tavily/tavily.service.js'

test('does not reimport a vacancy dismissed by the same user', async () => {
  let analyzed = false
  let searchedPlatforms: string[] | undefined
  const tavily = {
    searchJobs: async (input: { platforms?: string[] }) => {
      searchedPlatforms = input.platforms
      return [{
      externalId: 'job-1',
      title: 'Frontend',
      company: 'Example',
      description: 'Description',
      location: null,
      platform: 'LINKEDIN',
      url: 'https://linkedin.com/jobs/view/job-1',
      publishedAt: null,
      dedupeKey: 'a'.repeat(64),
      }]
    },
  } as unknown as TavilyService
  const prisma = {
    platformSession: {
      findMany: async () => [{ platform: 'LINKEDIN' }],
    },
    jobVacancy: {
      findUnique: async () => ({ id: 'vacancy-1', status: 'DISMISSED', dismissedAt: new Date() }),
    },
  } as unknown as PrismaClient
  const analysis = {
    analyzeExistingVacancy: async () => { analyzed = true },
  } as unknown as AnalysisService
  const audit = { record: async () => ({}) } as unknown as AuditService
  const gemini = { validateJobListing: async () => ({
    isIndividualJob: true, isOpen: true, title: 'Frontend', company: 'Example', reason: 'Vaga válida.',
  }) }
  const service = new JobDiscoveryService(prisma, tavily, analysis, audit, gemini as never)

  const result = await service.searchAnalyzeAndSave('user-a', { query: 'frontend' })
  assert.equal(result.skippedDismissed, 1)
  assert.equal(result.vacancies.length, 0)
  assert.equal(analyzed, false)
  assert.deepEqual(searchedPlatforms, ['LINKEDIN'])
})

test('requires a connected platform before searching public vacancies', async () => {
  let searched = false
  const prisma = {
    platformSession: { findMany: async () => [] },
  } as unknown as PrismaClient
  const tavily = {
    searchJobs: async () => { searched = true; return [] },
  } as unknown as TavilyService
  const analysis = {} as AnalysisService
  const audit = { record: async () => ({}) } as unknown as AuditService
  const gemini = { validateJobListing: async () => ({
    isIndividualJob: true, isOpen: true, title: 'Frontend', company: 'Example', reason: 'Vaga válida.',
  }) }
  const service = new JobDiscoveryService(prisma, tavily, analysis, audit, gemini as never)

  await assert.rejects(() => service.searchAnalyzeAndSave('user-a', { query: 'frontend' }))
  assert.equal(searched, false)
})
