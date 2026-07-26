import type { ApplicationDraft } from '@/types/application'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333/api'
const tokenKey = 'jobhunter-auth-token'

export type AuthUser = {
  id: string
  name: string
  email: string
  birthDate: string | null
  createdAt: string
  updatedAt: string
}

export type ApiApplication = Omit<ApplicationDraft, 'jobUrl' | 'notes'> & {
  id: string
  userId: string
  jobUrl: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

type ApiEnvelope<T> = {
  data: T
}

type ApiErrorBody = {
  error?: string
  code?: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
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

  if (options.body) {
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

export async function updateCurrentUser(input: { name: string; birthDate: string }) {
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
