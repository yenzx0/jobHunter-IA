import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { AuditService } from '../services/audit.service.js'
import { VacancyService } from '../services/vacancy.service.js'

const session = await prisma.platformSession.findFirst({ where: { platform: 'LINKEDIN' } })
if (!session) throw new Error('Sessão do LinkedIn não encontrada.')

const [externalId, title, company, location = '', workModel = '', submittedAt] = process.argv.slice(2)
if (!externalId || !title || !company || !submittedAt) {
  throw new Error(
    'Uso: reconcile-linkedin-application <externalId> <titulo> <empresa> <local> <modalidade> <data ISO>',
  )
}

const service = new VacancyService(
  prisma,
  env.MIN_COMPATIBILITY_SCORE,
  new AuditService(prisma),
)

try {
  const result = await service.reconcileConfirmedApplication(session.userId, {
    platform: 'LINKEDIN',
    externalId,
    title,
    company,
    location,
    workModel,
    jobUrl: `https://www.linkedin.com/jobs/view/${externalId}`,
    submittedAt: new Date(submittedAt),
    evidence: 'LINKEDIN_JOB_TRACKER',
  })
  console.log(JSON.stringify({
    applicationId: result.application.id,
    vacancyId: result.vacancy.id,
    status: result.application.status,
    created: result.created,
  }, null, 2))
} finally {
  await prisma.$disconnect()
}
