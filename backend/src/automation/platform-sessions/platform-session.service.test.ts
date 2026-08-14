import assert from 'node:assert/strict'
import test from 'node:test'
import type { PrismaClient } from '../../generated/prisma/client.js'
import type { AuditService } from '../../services/audit.service.js'
import { AutomationOperationError } from '../automation-errors.js'
import { PlatformSessionService } from './platform-session.service.js'
import {
  isAuthenticatedCandidateRoute,
  isAuthenticationRoute,
} from './platform-config.js'

function serviceWith(prisma: Partial<PrismaClient>, key = '0123456789abcdef0123456789abcdef') {
  const audit = { record: async () => ({}) } as unknown as AuditService
  return new PlatformSessionService(prisma as PrismaClient, audit, key, 20, true)
}

test('lists only safe platform session metadata scoped to the user', async () => {
  let receivedArgs: unknown
  const rows = [{
    platform: 'LINKEDIN',
    status: 'CONNECTED',
    connectedAt: new Date(),
    lastValidatedAt: null,
    expiresAt: null,
    lastError: null,
  }]
  const service = serviceWith({
    platformSession: {
      findMany: async (args: unknown) => {
        receivedArgs = args
        return rows
      },
    },
  } as unknown as Partial<PrismaClient>)

  assert.deepEqual(await service.list('user-a'), rows)
  assert.deepEqual((receivedArgs as { where: unknown }).where, { userId: 'user-a' })
  const select = (receivedArgs as { select: Record<string, boolean> }).select
  assert.equal(select.encryptedState, undefined)
  assert.equal(select.iv, undefined)
  assert.equal(select.authTag, undefined)
})

test('stops an application when the user has no platform session', async () => {
  const service = serviceWith({
    platformSession: { findUnique: async () => null },
  } as unknown as Partial<PrismaClient>)
  await assert.rejects(
    () => service.getAuthenticatedContext('user-a', 'LINKEDIN'),
    (error) => error instanceof AutomationOperationError
      && error.code === 'PLATFORM_NOT_CONNECTED',
  )
})

test('requires encryption configuration before opening interactive login', () => {
  const service = serviceWith({} as Partial<PrismaClient>, '')
  assert.throws(
    () => service.startConnection('user-a', 'LINKEDIN'),
    (error) => error instanceof AutomationOperationError
      && error.code === 'PLATFORM_SESSION_CONFIGURATION_ERROR',
  )
})

test('disconnect is isolated by user and platform', async () => {
  let receivedWhere: unknown
  const service = serviceWith({
    platformSession: {
      deleteMany: async ({ where }: { where: unknown }) => {
        receivedWhere = where
        return { count: 0 }
      },
    },
  } as unknown as Partial<PrismaClient>)
  assert.equal(await service.disconnect('user-a', 'GUPY'), false)
  assert.deepEqual(receivedWhere, { userId: 'user-a', platform: 'GUPY' })
})

test('recognizes current Gupy candidate routes without accepting sign-in routes', () => {
  assert.equal(isAuthenticatedCandidateRoute('GUPY', 'https://gestao.gupy.io/candidates/applications'), true)
  assert.equal(isAuthenticatedCandidateRoute('GUPY', 'https://candidates.gupy.io/candidate/profile'), true)
  assert.equal(isAuthenticationRoute('GUPY', 'https://login.gupy.io/candidates/signin'), true)
  assert.equal(isAuthenticatedCandidateRoute('GUPY', 'https://login.gupy.io/candidates/signin'), false)
})

test('recognizes InfoJobs candidate area and rejects its identity login host', () => {
  assert.equal(isAuthenticatedCandidateRoute('INFOJOBS', 'https://www.infojobs.com.br/Candidate/'), true)
  assert.equal(isAuthenticationRoute('INFOJOBS', 'https://login.infojobs.com.br/Account/Login'), true)
  assert.equal(isAuthenticatedCandidateRoute('INFOJOBS', 'https://login.infojobs.com.br/Account/Login'), false)
})
