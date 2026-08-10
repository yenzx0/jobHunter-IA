import type { ApplicationDraft } from '@/types/application'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333/api'
const tokenKey = 'jobhunter-auth-token'

export type AuthUser = {
  id: string
  name: string
  email: string
  birthDate: string | null
  cpf: string | null
  rg: string | null
  phone: string | null
  postalCode: string | null
  address: string | null
  addressNumber: string | null
  neighborhood: string | null
  state: string | null
  country: string | null
  desiredRole: string | null
  city: string | null
  bio: string | null
  skills: string | null
  experienceSummary: string | null
  workPreference: string | null
  linkedinUrl: string | null
  githubUrl: string | null
  createdAt: string
  updatedAt: string
}

export type ResumeMetadata = {
  id: string
  originalName: string
  mimeType: string
  size: number
  createdAt: string
  updatedAt: string
}

export type VacancyAnalysisResult = {
  compatibilityScore: number
  recommended: boolean
  compatibilityLevel: 'LOW' | 'MODERATE' | 'GOOD' | 'HIGH'
  summary: string
  matchedSkills: string[]
  missingRequirements: string[]
  strengths: string[]
  risks: string[]
  resumeSuggestions: string[]
  applicationMessage: string
  scoreBreakdown: {
    technicalSkills: number
    experience: number
    education: number
    locationAndWorkModel: number
    additionalRequirements: number
  }
  hasMissingMandatoryRequirement: boolean
  scoringVersion: string
}

export type VacancyAnalysis = {
  id: string
  role: string
  company: string
  jobUrl: string | null
  description: string
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  result: VacancyAnalysisResult | null
  error: string | null
  vacancyId: string | null
  userId: string
  createdAt: string
  updatedAt: string
}

export type JobVacancy = {
  id: string
  title: string
  company: string
  platform: string | null
  location: string | null
  workModel: string | null
  jobUrl: string | null
  externalId: string | null
  savedAt: string | null
  dismissedAt: string | null
  description: string
  publishedAt: string | null
  status: string
  compatibilityScore: number | null
  recommended: boolean | null
  userId: string
  createdAt: string
  updatedAt: string
  latestAnalysis: {
    id: string
    status: VacancyAnalysis['status']
    result: VacancyAnalysisResult | null
    error: string | null
    createdAt: string
  } | null
}

export type AuditEntry = {
  id: string
  userId: string
  actionType: string
  entityType: string
  entityId: string | null
  platform: string | null
  status: string
  summary: string
  metadata: Record<string, unknown> | null
  createdAt: string
}

export type KnowledgeDocument = {
  id: string
  title: string
  description: string | null
  documentType: string
  sourceType: string
  visibility: string
  status: string
  createdAt: string
  updatedAt: string
  _count: { chunks: number }
}

export type KnowledgeDocumentDetail = KnowledgeDocument & {
  originalText: string
  chunks: Array<{
    id: string
    content: string
    category: string
    confidence: string
    visibility: string
    allowedUses: string[]
  }>
}

export type ApplicationAnswer = {
  id: string
  originalQuestion: string
  answerType: string
  answerValue: string
  category: string
  confidence: string
  allowedAutoSubmit: boolean
  sensitive: boolean
  active: boolean
}

export type AutomationSettings = {
  id: string
  mode: 'MANUAL' | 'ASSISTED' | 'AUTOMATIC'
  minimumCompatibility: number
  maximumApplicationsPerDay: number
  allowedRoles: string[]
  excludedRoles: string[]
  allowedLocations: string[]
  allowedWorkModes: string[]
  allowedEmploymentTypes: string[]
  minimumSalary: number | null
  allowUnknownSalary: boolean
  allowNightShift: boolean
  allowTravel: boolean
  allowRelocation: boolean
  requireReviewForOpenQuestions: boolean
  requireReviewBeforeSubmission: true
  active: boolean
}

export type AutomationSettingsAutofillResult = {
  settings: AutomationSettings
  suggestions: Pick<
    AutomationSettings,
    'allowedRoles' | 'allowedLocations' | 'allowedWorkModes' | 'allowedEmploymentTypes'
  > & {
    profile: {
      desiredRole: string
      city: string
      bio: string
      skills: string
      experienceSummary: string
      workPreference: string
    }
  }
  profileUpdated: boolean
}

export type AssistedApplicationDraft = {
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
  questions: Array<{
    id: string
    label: string
    answer: string | null
    source: 'PROFILE' | 'APPROVED_ANSWER' | 'MANUAL'
    requiresManualReview: boolean
    sensitive: boolean
  }>
  requiresCaptcha: boolean
  requiresAuthentication: boolean
  manualActionReasons: string[]
}

export type AssistedApplication = {
  id: string
  company: string
  role: string
  location: string
  mode: string
  status: string
  jobUrl: string | null
  notes: string | null
  vacancyId: string | null
  preparation: {
    draft: AssistedApplicationDraft
    approval: {
      required: true
      approved: boolean
      approvedAt: string | null
      approvedBy: string | null
    }
    submission?: {
      status: string
      submittedAt: string | null
      message: string
      manualActionReasons: string[]
    }
  }
  createdAt: string
  updatedAt: string
}

export type LocalJobSearchResult = {
  simulated: true
  platform: 'LOCAL_TEST'
  vacancies: JobVacancy[]
}

export type JobDiscoveryResult = {
  source: 'TAVILY'
  vacancies: Array<JobVacancy & {
    automationOutcome: null | {
      status: 'SUBMITTED_AUTOMATICALLY' | 'PENDING_ACTION'
      errorCode?: string
      error?: string
      actionRequired?: string
    }
  }>
  skippedDismissed: number
  summary: {
    found: number
    analyzed: number
    submitted: number
    pending: number
    applicationBatchSize: number
    batches: number
    skippedDismissed: number
  }
}

export type AutomationAttempt = {
  id: string
  platform: string
  stage: string
  status: string
  errorCode: string | null
  errorMessage: string | null
  actionRequired: string | null
  jobUrl: string | null
  createdAt: string
  vacancy?: { title: string; company: string; compatibilityScore: number | null } | null
  application?: { status: string; selectedResumeName: string | null; submittedAt: string | null } | null
}

export type PendingVacancy = JobVacancy & { lastAttempt: AutomationAttempt | null }

export type AiCentralOverview = {
  processing: JobVacancy[]
  pending: PendingVacancy[]
  recent: JobVacancy[]
}

export type PlatformSession = {
  platform: 'LINKEDIN' | 'GUPY' | 'INDEED' | 'VAGAS_COM' | 'CATHO' | 'INFOJOBS' | 'GLASSDOOR' | 'TOTVS'
  status: string
  connectedAt: string
  lastValidatedAt: string | null
  expiresAt: string | null
  lastError: string | null
}

export type PlatformConnection = {
  connectionId: string
  platform: PlatformSession['platform']
  status: 'STARTING' | 'BROWSER_OPENED' | 'WAITING_FOR_LOGIN' | 'AUTHENTICATED' | 'SAVING_SESSION' | 'CONNECTED' | 'ACTION_REQUIRED' | 'TIMEOUT' | 'CANCELLED' | 'FAILED'
  message: string
  startedAt: string
  updatedAt: string
}

export type ResumeVersion = {
  id: string
  name: string
  targetRole: string | null
  language: 'pt-BR' | 'en'
  structuredContent: Record<string, unknown>
  version: number
  isDefault: boolean
  isActive: boolean
  updatedAt: string
}

export type ApiApplication = Omit<ApplicationDraft, 'jobUrl' | 'notes'> & {
  id: string
  userId: string
  jobUrl: string | null
  notes: string | null
  interviewAt: string | null
  createdAt: string
  updatedAt: string
}

type ApiEnvelope<T> = {
  data: T
}

type ApiErrorBody = {
  error?: string
  code?: string
  data?: unknown
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly data?: unknown,
  ) {
    super(message)
  }
}

export function getAuthToken() {
  return localStorage.getItem(tokenKey)
}

export function clearAuthToken() {
  localStorage.removeItem(tokenKey)
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = false,
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('accept', 'application/json')

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('content-type', 'application/json')
  }

  if (authenticated) {
    const token = getAuthToken()
    if (token) headers.set('authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao backend. Confirme se ele está aberto na porta 3333.',
      0,
      'NETWORK_ERROR',
    )
  }

  const body = response.status === 204
    ? null
    : await response.json().catch(() => null)

  if (!response.ok) {
    const errorBody = body as ApiErrorBody | null
    if (response.status === 401 && authenticated) {
      clearAuthToken()
      window.dispatchEvent(new CustomEvent('jobhunter:unauthorized'))
    }
    throw new ApiError(
      errorBody?.error || 'Não foi possível concluir a operação.',
      response.status,
      errorBody?.code,
      errorBody?.data,
    )
  }

  return body as T
}

export async function registerUser(input: {
  name: string
  birthDate: string
  email: string
  password: string
}) {
  const response = await request<ApiEnvelope<AuthUser>>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function loginUser(input: { email: string; password: string }) {
  const response = await request<ApiEnvelope<{ token: string; user: AuthUser }>>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
  localStorage.setItem(tokenKey, response.data.token)
  return response.data.user
}

export async function getCurrentUser() {
  const response = await request<ApiEnvelope<AuthUser>>('/auth/me', {}, true)
  return response.data
}

export async function updateCurrentUser(input: {
  name: string
  email: string
  birthDate: string
  cpf: string
  rg: string
  phone: string
  postalCode: string
  address: string
  addressNumber: string
  neighborhood: string
  state: string
  country: string
  desiredRole: string
  city: string
  bio: string
  skills: string
  experienceSummary: string
  workPreference: string
  linkedinUrl: string
  githubUrl: string
}) {
  const response = await request<ApiEnvelope<AuthUser>>(
    '/auth/me',
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    true,
  )
  return response.data
}

export async function listApplications() {
  const response = await request<ApiEnvelope<ApiApplication[]>>('/applications', {}, true)
  return response.data
}

export async function createApplication(input: ApplicationDraft) {
  const response = await request<ApiEnvelope<ApiApplication>>(
    '/applications',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    true,
  )
  return response.data
}

export async function updateApplication(id: string, input: ApplicationDraft) {
  const response = await request<ApiEnvelope<ApiApplication>>(
    `/applications/${id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    true,
  )
  return response.data
}

export async function removeApplication(id: string) {
  await request<null>(`/applications/${id}`, { method: 'DELETE' }, true)
}

export async function getResume() {
  const response = await request<ApiEnvelope<ResumeMetadata | null>>('/resume', {}, true)
  return response.data
}

export async function uploadResume(file: File) {
  const formData = new FormData()
  formData.append('resume', file)
  const response = await request<ApiEnvelope<ResumeMetadata>>(
    '/resume',
    {
      method: 'POST',
      body: formData,
    },
    true,
  )
  return response.data
}

export async function removeResume() {
  await request<null>('/resume', { method: 'DELETE' }, true)
}

export async function downloadResume() {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}/resume/download`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthToken()
      window.dispatchEvent(new CustomEvent('jobhunter:unauthorized'))
    }
    const body = await response.json().catch(() => null) as ApiErrorBody | null
    throw new ApiError(body?.error || 'Não foi possível baixar o currículo.', response.status)
  }

  return response.blob()
}

export async function listAnalyses() {
  const response = await request<ApiEnvelope<VacancyAnalysis[]>>('/analyses', {}, true)
  return response.data
}

export async function createAnalysis(input: {
  role: string
  company: string
  platform?: string
  location?: string
  workModel?: string
  jobUrl: string
  description: string
  language: 'pt-BR' | 'en'
}) {
  const response = await request<ApiEnvelope<VacancyAnalysis>>(
    '/analyses',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    true,
  )
  return response.data
}

export async function removeAnalysis(id: string) {
  await request<null>(`/analyses/${id}`, { method: 'DELETE' }, true)
}

export async function retryAnalysis(id: string, language: 'pt-BR' | 'en') {
  const response = await request<ApiEnvelope<VacancyAnalysis>>(
    `/analyses/${id}/retry`,
    {
      method: 'POST',
      body: JSON.stringify({ language }),
    },
    true,
  )
  return response.data
}

export async function listVacancies(filters: {
  status?: string
  minimumScore?: number
} = {}) {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.minimumScore !== undefined) {
    params.set('minimumScore', String(filters.minimumScore))
  }
  const suffix = params.size ? `?${params.toString()}` : ''
  const response = await request<ApiEnvelope<JobVacancy[]>>(
    `/vacancies${suffix}`,
    {},
    true,
  )
  return response.data
}

export async function removeVacancy(id: string) {
  await request<null>(`/vacancies/${id}`, { method: 'DELETE' }, true)
}

export async function performVacancyAction(
  id: string,
  action: 'SAVE' | 'UNSAVE' | 'MANUAL_IN_PROGRESS' | 'SUBMITTED_MANUALLY' | 'DISMISS' | 'RETRY',
) {
  const response = await request<ApiEnvelope<{ vacancy: JobVacancy; application: ApiApplication | null }>>(
    `/vacancies/${id}/actions`,
    { method: 'POST', body: JSON.stringify({ action }) },
    true,
  )
  return response.data
}

export async function listAuditEntries(filters: {
  actionType?: string
  status?: string
  platform?: string
  dateFrom?: string
  dateTo?: string
} = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue
    params.set(
      key,
      key === 'dateTo' ? `${value}T23:59:59.999` : value,
    )
  }
  const suffix = params.size ? `?${params.toString()}` : ''
  const response = await request<ApiEnvelope<AuditEntry[]>>(
    `/audit${suffix}`,
    {},
    true,
  )
  return response.data
}

export async function listKnowledgeDocuments() {
  const response = await request<ApiEnvelope<KnowledgeDocument[]>>('/knowledge/documents', {}, true)
  return response.data
}

export async function getKnowledgeDocument(id: string) {
  const response = await request<ApiEnvelope<KnowledgeDocumentDetail>>(
    `/knowledge/documents/${id}`,
    {},
    true,
  )
  return response.data
}

export async function createKnowledgeDocument(input: {
  title: string
  description?: string
  documentType: string
  sourceType: string
  sourceName?: string
  originalText: string
  visibility: string
  confidence: string
  allowedUses: string[]
}) {
  const response = await request<ApiEnvelope<KnowledgeDocument>>(
    '/knowledge/documents',
    { method: 'POST', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function uploadKnowledgePdf(file: File, documentType = 'OTHER') {
  const formData = new FormData()
  formData.append('document', file)
  formData.append('documentType', documentType)
  const response = await request<ApiEnvelope<KnowledgeDocument>>(
    '/knowledge/documents/pdf',
    { method: 'POST', body: formData },
    true,
  )
  return response.data
}

export async function importProfileKnowledge() {
  const response = await request<ApiEnvelope<KnowledgeDocument>>(
    '/knowledge/import-profile',
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function removeKnowledgeDocument(id: string) {
  await request<null>(`/knowledge/documents/${id}`, { method: 'DELETE' }, true)
}

export async function updateKnowledgeDocument(
  id: string,
  input: {
    title?: string
    originalText?: string
    documentType?: string
    visibility?: string
    confidence?: string
    allowedUses?: string[]
  },
) {
  const response = await request<ApiEnvelope<KnowledgeDocument>>(
    `/knowledge/documents/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function queryKnowledge(input: {
  query: string
  purpose: string
  language: 'pt-BR' | 'en'
  jobDescription?: string
}) {
  const response = await request<ApiEnvelope<{
    answer: string
    sources: Array<{ chunkId: string; title: string; category: string; confidence: string }>
  }>>('/rag/query', { method: 'POST', body: JSON.stringify(input) }, true)
  return response.data
}

export async function listApplicationAnswers() {
  const response = await request<ApiEnvelope<ApplicationAnswer[]>>('/application-answers', {}, true)
  return response.data
}

export async function createApplicationAnswer(input: {
  originalQuestion: string
  answerType?: string
  answerValue: string
  category: string
  confidence: string
  sensitive: boolean
  allowedAutoSubmit: boolean
  active?: boolean
}) {
  const response = await request<ApiEnvelope<ApplicationAnswer>>(
    '/application-answers',
    { method: 'POST', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function removeApplicationAnswer(id: string) {
  await request<null>(`/application-answers/${id}`, { method: 'DELETE' }, true)
}

export async function updateApplicationAnswer(id: string, input: Partial<{
  originalQuestion: string
  answerValue: string
  category: string
  confidence: string
  sensitive: boolean
  allowedAutoSubmit: boolean
  active: boolean
}>) {
  const response = await request<ApiEnvelope<ApplicationAnswer>>(
    `/application-answers/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function getAutomationSettings() {
  const response = await request<ApiEnvelope<AutomationSettings>>('/automation/settings', {}, true)
  return response.data
}

export async function updateAutomationSettings(input: Partial<AutomationSettings>) {
  const response = await request<ApiEnvelope<AutomationSettings>>(
    '/automation/settings',
    { method: 'PATCH', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function autofillAutomationSettings() {
  const response = await request<ApiEnvelope<AutomationSettingsAutofillResult>>(
    '/automation/settings/autofill',
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function searchLocalTestJobs(input: {
  query?: string
  roles?: string[]
  locations?: string[]
  workModels?: string[]
  limit?: number
}) {
  const response = await request<ApiEnvelope<LocalJobSearchResult>>(
    '/automation/test/search',
    { method: 'POST', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function discoverJobs(input: {
  query: string
  locations?: string[]
  platforms?: string[]
  limit?: number
}) {
  const response = await request<ApiEnvelope<JobDiscoveryResult>>(
    '/automation/search',
    { method: 'POST', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function getAiCentralOverview() {
  const response = await request<ApiEnvelope<AiCentralOverview>>('/automation/central', {}, true)
  return response.data
}

export async function retryAutomaticApplication(vacancyId: string) {
  const response = await request<ApiEnvelope<unknown>>(
    `/automation/vacancies/${vacancyId}/retry`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function listAssistedApplications() {
  const response = await request<ApiEnvelope<AssistedApplication[]>>(
    '/automation/reviews',
    {},
    true,
  )
  return response.data
}

export async function prepareAssistedApplication(vacancyId: string) {
  const response = await request<ApiEnvelope<AssistedApplication>>(
    `/automation/vacancies/${vacancyId}/prepare`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function approveAssistedApplication(applicationId: string) {
  const response = await request<ApiEnvelope<AssistedApplication>>(
    `/automation/applications/${applicationId}/approve`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function simulateAssistedApplicationSubmission(applicationId: string) {
  const response = await request<ApiEnvelope<AssistedApplication>>(
    `/automation/applications/${applicationId}/simulate-submit`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function submitAssistedApplication(applicationId: string) {
  const response = await request<ApiEnvelope<AssistedApplication>>(
    `/automation/applications/${applicationId}/submit`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function listPlatformSessions() {
  const response = await request<ApiEnvelope<PlatformSession[]>>('/platform-sessions', {}, true)
  return response.data
}

export async function connectPlatform(platform: PlatformSession['platform']) {
  const response = await request<ApiEnvelope<PlatformConnection>>(
    `/platform-sessions/${platform}/connect`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function getPlatformConnection(connectionId: string) {
  const response = await request<ApiEnvelope<PlatformConnection>>(
    `/platform-sessions/connections/${connectionId}`,
    {},
    true,
  )
  return response.data
}

export async function validatePlatformSession(platform: PlatformSession['platform']) {
  const response = await request<ApiEnvelope<PlatformSession>>(
    `/platform-sessions/${platform}/validate`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function disconnectPlatform(platform: PlatformSession['platform']) {
  await request<null>(`/platform-sessions/${platform}`, { method: 'DELETE' }, true)
}

export async function listResumeVersions() {
  const response = await request<ApiEnvelope<ResumeVersion[]>>('/resumes', {}, true)
  return response.data
}

export async function createResumeVersion(input: {
  name: string
  targetRole: string
  language: 'pt-BR' | 'en'
  structuredContent: Record<string, unknown>
  isDefault: boolean
}) {
  const response = await request<ApiEnvelope<ResumeVersion>>(
    '/resumes',
    { method: 'POST', body: JSON.stringify(input) },
    true,
  )
  return response.data
}

export async function removeResumeVersion(id: string) {
  await request<null>(`/resumes/${id}`, { method: 'DELETE' }, true)
}

export async function updateResumeVersion(
  id: string,
  input: Partial<{
    name: string
    targetRole: string
    language: 'pt-BR' | 'en'
    structuredContent: Record<string, unknown>
    isDefault: boolean
    isActive: boolean
  }>,
) {
  const response = await request<ApiEnvelope<ResumeVersion>>(
    `/resumes/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    true,
  )
  return response.data
}
