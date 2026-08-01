export const supportedPlatforms = [
  'LINKEDIN',
  'GUPY',
  'INDEED',
  'VAGAS_COM',
  'CATHO',
  'INFOJOBS',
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
    loginUrl: 'https://login.gupy.io/',
    validationUrl: 'https://portal.gupy.io/',
    authenticatedUrlFragments: ['portal.gupy.io'],
    authenticationCookieNames: [],
  },
  INDEED: {
    platform: 'INDEED',
    label: 'Indeed',
    loginUrl: 'https://secure.indeed.com/auth',
    validationUrl: 'https://myjobs.indeed.com/',
    authenticatedUrlFragments: ['myjobs.indeed'],
    authenticationCookieNames: ['CTK'],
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
    loginUrl: 'https://www.catho.com.br/login/',
    validationUrl: 'https://www.catho.com.br/area-candidato/',
    authenticatedUrlFragments: ['/area-candidato'],
    authenticationCookieNames: [],
  },
  INFOJOBS: {
    platform: 'INFOJOBS',
    label: 'InfoJobs',
    loginUrl: 'https://login.infojobs.com.br/',
    validationUrl: 'https://www.infojobs.com.br/Candidate/',
    authenticatedUrlFragments: ['/candidate'],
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
