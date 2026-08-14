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
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
    result: VacancyAnalysisResult | null
    error: string | null
    createdAt: string
  } | null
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
  requireReviewBeforeSubmission: boolean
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

type AutomationAttempt = {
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

export type AutomationFormPreview = {
  preview: true
  readyToSubmit: boolean
  platform: string
  pageUrl: string
  fields: Array<{
    label: string
    kind: string
    value: string | null
    required: boolean
    sensitive: boolean
    options: string[]
  }>
  pendingQuestions: Array<{ label: string; options: string[]; sensitive: boolean }>
}

export type PendingVacancy = JobVacancy & {
  lastAttempt: AutomationAttempt | null
  applicationId: string | null
  applicationStatus: string | null
  formPreview: AutomationFormPreview | null
}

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

function getAuthToken() {
  return localStorage.getItem(tokenKey)
}

function clearAuthToken() {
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

export async function inspectApplicationForm(applicationId: string) {
  const response = await request<ApiEnvelope<AutomationFormPreview>>(
    `/automation/applications/${applicationId}/inspect-form`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function approveAssistedApplication(applicationId: string) {
  const response = await request<ApiEnvelope<unknown>>(
    `/automation/applications/${applicationId}/approve`,
    { method: 'POST' },
    true,
  )
  return response.data
}

export async function submitAssistedApplication(applicationId: string) {
  const response = await request<ApiEnvelope<unknown>>(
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
