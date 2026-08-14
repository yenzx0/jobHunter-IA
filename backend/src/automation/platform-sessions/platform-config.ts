export const supportedPlatforms = [
  'LINKEDIN',
  'GUPY',
  'INDEED',
  'VAGAS_COM',
  'CATHO',
  'INFOJOBS',
  'GLASSDOOR',
  'TOTVS',
] as const

export type SupportedPlatform = typeof supportedPlatforms[number]

export type PlatformConfig = {
  platform: SupportedPlatform
  label: string
  loginUrl: string
  validationUrl: string
  authenticatedUrlFragments: string[]
  authenticationCookieNames: string[]
}

const configurations: Record<SupportedPlatform, PlatformConfig> = {
  LINKEDIN: {
    platform: 'LINKEDIN',
    label: 'LinkedIn',
    loginUrl: 'https://www.linkedin.com/login',
    validationUrl: 'https://www.linkedin.com/feed/',
    authenticatedUrlFragments: ['/feed', '/jobs'],
    authenticationCookieNames: ['li_at'],
  },
  GUPY: {
    platform: 'GUPY',
    label: 'Gupy',
    loginUrl: 'https://login.gupy.io/candidates',
    validationUrl: 'https://gestao.gupy.io/candidates/applications',
    authenticatedUrlFragments: [
      '/candidates/applications',
      '/candidates/profile',
    ],
    authenticationCookieNames: [],
  },
  INDEED: {
    platform: 'INDEED',
    label: 'Indeed',
    loginUrl: 'https://secure.indeed.com/auth',
    validationUrl: 'https://myjobs.indeed.com/',
    authenticatedUrlFragments: ['myjobs.indeed'],
    authenticationCookieNames: [],
  },
  VAGAS_COM: {
    platform: 'VAGAS_COM',
    label: 'Vagas.com',
    loginUrl: 'https://www.vagas.com.br/login-candidatos',
    validationUrl: 'https://www.vagas.com.br/candidato/',
    authenticatedUrlFragments: ['/candidato'],
    authenticationCookieNames: [],
  },
  CATHO: {
    platform: 'CATHO',
    label: 'Catho',
    loginUrl: 'https://seguro.catho.com.br/signin/entrar',
    validationUrl: 'https://www.catho.com.br/area-candidato/',
    authenticatedUrlFragments: ['/area-candidato', '/perfil', '/curriculo'],
    authenticationCookieNames: [],
  },
  INFOJOBS: {
    platform: 'INFOJOBS',
    label: 'InfoJobs',
    loginUrl: 'https://www.infojobs.com.br/candidate/',
    validationUrl: 'https://www.infojobs.com.br/Candidate/',
    authenticatedUrlFragments: ['/candidate'],
    authenticationCookieNames: [],
  },
  GLASSDOOR: {
    platform: 'GLASSDOOR',
    label: 'Glassdoor',
    loginUrl: 'https://www.glassdoor.com/member/profile/login',
    validationUrl: 'https://www.glassdoor.com/member/home/index.htm',
    authenticatedUrlFragments: ['/member/home/', '/member/profile/index'],
    authenticationCookieNames: [],
  },
  TOTVS: {
    platform: 'TOTVS',
    label: 'TOTVS',
    loginUrl: 'https://atracaodetalentos.totvs.app/',
    validationUrl: 'https://centraldocandidato.totvs.app/main/home',
    authenticatedUrlFragments: [
      'centraldocandidato.totvs.app',
      '/main/home',
      '/candidato',
      '/candidate',
      '/perfil',
    ],
    authenticationCookieNames: [],
  },
}

export function normalizePlatform(value: string): SupportedPlatform | null {
  const normalized = value.trim().toUpperCase().replace(/[.\s-]+/g, '_')
  if (normalized === 'VAGAS' || normalized === 'VAGAS_COM_BR') return 'VAGAS_COM'
  return supportedPlatforms.find((platform) => platform === normalized) ?? null
}

export function getPlatformConfig(platform: SupportedPlatform) {
  return configurations[platform]
}

export function isAuthenticationRoute(platform: SupportedPlatform, value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }

  const hostname = url.hostname.toLowerCase()
  const path = url.pathname.toLowerCase()

  if (platform === 'GUPY') {
    return hostname === 'login.gupy.io'
      && (path.includes('/signin') || path.includes('/signup'))
  }
  if (platform === 'INFOJOBS') {
    return hostname === 'login.infojobs.com.br'
      || path.includes('/signin-oidc')
      || path.includes('/account/login')
  }
  return false
}

export function isAuthenticatedCandidateRoute(platform: SupportedPlatform, value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }

  const hostname = url.hostname.toLowerCase()
  const path = url.pathname.toLowerCase()

  if (platform === 'GUPY') {
    const candidateHost = hostname === 'login.gupy.io'
      || hostname === 'gestao.gupy.io'
      || hostname === 'candidates.gupy.io'
      || hostname === 'portal.gupy.io'
    return candidateHost && (
      path.includes('/candidates/applications')
      || path.includes('/candidates/profile')
      || path.includes('/candidate/applications')
      || path.includes('/candidate/profile')
    )
  }
  if (platform === 'INFOJOBS') {
    return hostname.endsWith('infojobs.com.br')
      && hostname !== 'login.infojobs.com.br'
      && path.startsWith('/candidate')
  }
  return false
}
