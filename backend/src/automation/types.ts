export type AutomationJobSearchFilters = {
  query?: string
  roles?: string[]
  locations?: string[]
  workModels?: string[]
  limit?: number
}

export type AutomationJobListing = {
  externalId: string
  title: string
  company: string
  platform: string
  location: string
  workModel: string
  employmentType: string
  jobUrl: string
  description: string
  publishedAt: Date | null
  requiresCaptcha: boolean
  requiresAuthentication: boolean
}

export type AutomationCandidate = {
  userId: string
  name: string
  email: string
  cpf: string | null
  rg: string | null
  phone: string | null
  postalCode: string | null
  address: string | null
  addressNumber: string | null
  neighborhood: string | null
  state: string | null
  country: string | null
  city: string | null
  desiredRole: string | null
  professionalSummary: string | null
  skills: string | null
  resume: {
    id: string
    originalName: string
    mimeType: string
    size: number
  }
  approvedAnswers: Array<{
    question: string
    answer: string
    category: string
    sensitive: boolean
  }>
}

export type AutomationApplicationQuestion = {
  id: string
  label: string
  answer: string | null
  source: 'PROFILE' | 'APPROVED_ANSWER' | 'MANUAL'
  requiresManualReview: boolean
  sensitive: boolean
}

export type AutomationApplicationDraft = {
  platform: string
  vacancyExternalId: string
  jobUrl: string
  role: string
  company: string
  candidateName: string
  candidateEmail: string
  candidateCpf?: string | null
  candidateRg?: string | null
  candidatePhone?: string | null
  candidatePostalCode?: string | null
  candidateAddress?: string | null
  candidateAddressNumber?: string | null
  candidateNeighborhood?: string | null
  candidateState?: string | null
  candidateCountry?: string | null
  resumeId: string
  resumeName: string
  applicationMessage: string
  questions: AutomationApplicationQuestion[]
  requiresCaptcha: boolean
  requiresAuthentication: boolean
  manualActionReasons: string[]
}

export type AutomationSubmissionConfirmation = {
  approvedByUser: boolean
  approvedAt: string
}

export type AutomationSubmissionResult = {
  status: 'SIMULATED_SUBMITTED' | 'MANUAL_ACTION_REQUIRED'
  submittedAt: string | null
  message: string
  manualActionReasons: string[]
}

export type AutomationFormPreviewField = {
  label: string
  kind: string
  value: string | null
  required: boolean
  sensitive: boolean
  options: string[]
}

export type AutomationFormPreview = {
  preview: true
  readyToSubmit: boolean
  platform: string
  pageUrl: string
  fields: AutomationFormPreviewField[]
  pendingQuestions: Array<{ label: string; options: string[]; sensitive: boolean }>
}
