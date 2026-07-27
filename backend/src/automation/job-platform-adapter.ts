import type {
  AutomationApplicationDraft,
  AutomationCandidate,
  AutomationJobListing,
  AutomationJobSearchFilters,
  AutomationSubmissionConfirmation,
  AutomationSubmissionResult,
} from './types.js'

export interface JobPlatformAdapter {
  readonly platformName: string

  searchJobs(filters: AutomationJobSearchFilters): Promise<AutomationJobListing[]>

  readJobDetails(jobUrl: string): Promise<AutomationJobListing>

  prepareApplication(
    job: AutomationJobListing,
    candidate: AutomationCandidate,
  ): Promise<AutomationApplicationDraft>

  submitApplication(
    draft: AutomationApplicationDraft,
    confirmation: AutomationSubmissionConfirmation,
  ): Promise<AutomationSubmissionResult>
}

