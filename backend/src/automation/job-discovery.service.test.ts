import assert from 'node:assert/strict'
import test from 'node:test'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { AnalysisService } from '../services/analysis.service.js'
import type { AuditService } from '../services/audit.service.js'
import { JobDiscoveryService } from './job-discovery.service.js'
import type { TavilyService } from './tavily/tavily.service.js'

test('does not reimport a vacancy dismissed by the same user', async () => {
  let analyzed = false
  const tavily = {
    searchJobs: async () => [{
      externalId: 'job-1',
      title: 'Frontend',
      company: 'Example',
      description: 'Description',
      location: null,
      platform: 'LINKEDIN',
      url: 'https://linkedin.com/jobs/view/job-1',
      publishedAt: null,
      dedupeKey: 'a'.repeat(64),
    }],
  } as unknown as TavilyService
  const prisma = {
    jobVacancy: {
      findUnique: async () => ({ id: 'vacancy-1', status: 'DISMISSED', dismissedAt: new Date() }),
    },
  } as unknown as PrismaClient
  const analysis = {
    analyzeExistingVacancy: async () => { analyzed = true },
  } as unknown as AnalysisService
  const audit = { record: async () => ({}) } as unknown as AuditService
  const service = new JobDiscoveryService(prisma, tavily, analysis, audit)

  const result = await service.searchAnalyzeAndSave('user-a', { query: 'frontend' })
  assert.equal(result.skippedDismissed, 1)
  assert.equal(result.vacancies.length, 0)
  assert.equal(analyzed, false)
})
