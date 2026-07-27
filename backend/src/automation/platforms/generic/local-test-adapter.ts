import { chromium } from 'playwright'
import type { JobPlatformAdapter } from '../../job-platform-adapter.js'
import type {
  AutomationApplicationDraft,
  AutomationCandidate,
  AutomationJobListing,
  AutomationJobSearchFilters,
  AutomationSubmissionConfirmation,
} from '../../types.js'
import { localTestJobsHtml } from './local-test-page.js'

const platformName = 'LOCAL_TEST'

function normalized(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export class LocalTestJobAdapter implements JobPlatformAdapter {
  readonly platformName = platformName

  async searchJobs(filters: AutomationJobSearchFilters) {
    const browser = await chromium.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.setContent(localTestJobsHtml)
      const jobs = await page.locator('.job').evaluateAll((elements) =>
        elements.map((element) => {
          const externalId = (element as HTMLElement).dataset.id ?? ''
          return {
            externalId,
            title: element.querySelector('h2')?.textContent?.trim() ?? '',
            company: element.querySelector('.company')?.textContent?.trim() ?? '',
            platform: 'LOCAL_TEST',
            location: element.querySelector('.location')?.textContent?.trim() ?? '',
            workModel: element.querySelector('.work-model')?.textContent?.trim() ?? '',
            employmentType:
              element.querySelector('.employment-type')?.textContent?.trim() ?? '',
            jobUrl: `local-test://vacancies/${externalId}`,
            description:
              element.querySelector('.description')?.textContent?.trim() ?? '',
            publishedAt: element.querySelector('time')?.textContent?.trim() || null,
            requiresCaptcha: (element as HTMLElement).dataset.captcha === 'true',
            requiresAuthentication:
              (element as HTMLElement).dataset.authentication === 'true',
          }
        }),
      )

      const query = normalized(filters.query ?? '')
      const roles = (filters.roles ?? []).map(normalized)
      const locations = (filters.locations ?? []).map(normalized)
      const workModels = (filters.workModels ?? []).map(normalized)
      const limit = Math.max(1, Math.min(filters.limit ?? 20, 50))

      return jobs
        .filter((job) => {
          const searchable = normalized(
            `${job.title} ${job.company} ${job.description}`,
          )
          return (!query || searchable.includes(query))
            && (roles.length === 0 || roles.some((role) => normalized(job.title).includes(role)))
            && (
              locations.length === 0
              || locations.some((location) => normalized(job.location).includes(location))
            )
            && (
              workModels.length === 0
              || workModels.includes(normalized(job.workModel))
            )
        })
        .slice(0, limit)
        .map((job): AutomationJobListing => ({
          ...job,
          publishedAt: job.publishedAt ? new Date(`${job.publishedAt}T12:00:00Z`) : null,
        }))
    } finally {
      await browser.close()
    }
  }

  async readJobDetails(jobUrl: string) {
    const jobs = await this.searchJobs({ limit: 50 })
    const job = jobs.find((item) => item.jobUrl === jobUrl)
    if (!job) throw new Error('Vaga local de teste não encontrada.')
    return job
  }

  async prepareApplication(
    job: AutomationJobListing,
    candidate: AutomationCandidate,
  ): Promise<AutomationApplicationDraft> {
    const manualActionReasons = [
      ...(job.requiresCaptcha ? ['CAPTCHA identificado'] : []),
      ...(job.requiresAuthentication ? ['Autenticação adicional necessária'] : []),
    ]
    const approvedIntroduction = candidate.approvedAnswers.find(
      (answer) => answer.category === 'PRESENTATION' && !answer.sensitive,
    )

    return {
      platform: this.platformName,
      vacancyExternalId: job.externalId,
      jobUrl: job.jobUrl,
      role: job.title,
      company: job.company,
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      resumeId: candidate.resume.id,
      resumeName: candidate.resume.originalName,
      applicationMessage:
        approvedIntroduction?.answer
        ?? `Olá! Tenho interesse na vaga de ${job.title}. Gostaria de participar do processo seletivo.`,
      questions: [
        {
          id: 'availability',
          label: 'Qual é a sua disponibilidade para início?',
          answer: null,
          source: 'MANUAL',
          requiresManualReview: true,
          sensitive: false,
        },
      ],
      requiresCaptcha: job.requiresCaptcha,
      requiresAuthentication: job.requiresAuthentication,
      manualActionReasons,
    }
  }

  async submitApplication(
    draft: AutomationApplicationDraft,
    confirmation: AutomationSubmissionConfirmation,
  ) {
    if (!confirmation.approvedByUser) {
      throw new Error('A aprovação humana é obrigatória.')
    }
    if (draft.manualActionReasons.length > 0) {
      return {
        status: 'MANUAL_ACTION_REQUIRED' as const,
        submittedAt: null,
        message: 'A simulação foi pausada para uma ação manual.',
        manualActionReasons: draft.manualActionReasons,
      }
    }
    return {
      status: 'SIMULATED_SUBMITTED' as const,
      submittedAt: new Date().toISOString(),
      message: 'Candidatura simulada com sucesso. Nenhum site real foi acessado.',
      manualActionReasons: [],
    }
  }
}
