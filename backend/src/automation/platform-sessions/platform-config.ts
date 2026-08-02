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
    loginUrl: 'https://seguro.catho.com.br/signin/entrar?b2b=true',
    validationUrl: 'https://seguro.catho.com.br/',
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
    validationUrl: 'https://centraldocandidato.totvs.app/undefined/main/home',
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
