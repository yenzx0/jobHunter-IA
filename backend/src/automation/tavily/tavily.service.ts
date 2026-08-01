import { createHash } from 'node:crypto'
import { AutomationOperationError } from '../automation-errors.js'

export type TavilyJobSearchInput = {
  query: string
  locations?: string[]
  platforms?: string[]
  limit?: number
}

export type TavilyJobResult = {
  externalId: string | null
  title: string
  company: string
  description: string
  location: string | null
  platform: string
  url: string
  publishedAt: Date | null
  dedupeKey: string
}

type TavilyApiResult = {
  title?: unknown
  url?: unknown
  content?: unknown
  raw_content?: unknown
  published_date?: unknown
}

type TavilyApiResponse = { results?: TavilyApiResult[] }

const platformDomains: Record<string, string> = {
  'linkedin.com': 'LINKEDIN',
  'gupy.io': 'GUPY',
  'indeed.com': 'INDEED',
  'indeed.com.br': 'INDEED',
  'vagas.com.br': 'VAGAS_COM',
  'catho.com.br': 'CATHO',
  'infojobs.com.br': 'INFOJOBS',
  'greenhouse.io': 'GREENHOUSE',
  'lever.co': 'LEVER',
  'myworkdayjobs.com': 'WORKDAY',
}

function canonicalUrl(value: string) {
  const url = new URL(value)
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|ref|referrer|trk|tracking)/i.test(key)) url.searchParams.delete(key)
  }
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  url.pathname = url.pathname.replace(/\/$/, '') || '/'
  return url.toString()
}

function inferPlatform(url: string) {
  const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  const match = Object.entries(platformDomains).find(([domain]) =>
    hostname === domain || hostname.endsWith(`.${domain}`),
  )
  return match?.[1] ?? 'EXTERNAL'
}

function parseTitle(value: string) {
  const parts = value.split(/\s+[|–—-]\s+/).map((part) => part.trim()).filter(Boolean)
  return {
    title: (parts[0] || 'Vaga encontrada').slice(0, 160),
    company: (parts[1] || 'Empresa não identificada').slice(0, 120),
  }
}

export class TavilyService {
  constructor(
    private readonly apiKey: string,
    private readonly timeoutMs = 30_000,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async searchJobs(input: TavilyJobSearchInput): Promise<TavilyJobResult[]> {
    if (!this.apiKey.trim()) {
      throw new AutomationOperationError(
        'PLATFORM_SESSION_CONFIGURATION_ERROR',
        'A chave da Tavily não está configurada no backend.',
        503,
      )
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    const locationTerms = input.locations?.length
      ? ` (${input.locations.join(' OR ')})`
      : ''
    const requestedPlatforms = input.platforms?.map((item) => item.toLowerCase()) ?? []
    const domains = Object.entries(platformDomains)
      .filter(([, platform]) => !requestedPlatforms.length
        || requestedPlatforms.includes(platform.toLowerCase()))
      .map(([domain]) => domain)

    try {
      const response = await this.fetcher('https://api.tavily.com/search', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          query: `${input.query}${locationTerms} vagas emprego candidatura`,
          topic: 'general',
          search_depth: 'advanced',
          max_results: Math.min(Math.max(input.limit ?? 10, 1), 20),
          include_raw_content: true,
          include_domains: domains.length ? domains : undefined,
        }),
        signal: controller.signal,
      })
      if (response.status === 401 || response.status === 403) {
        throw new AutomationOperationError(
          'PLATFORM_SESSION_CONFIGURATION_ERROR',
          'A chave da Tavily é inválida ou não possui acesso.',
          503,
        )
      }
      if (response.status === 429) {
        throw new AutomationOperationError(
          'TEMPORARY_FAILURE',
          'O limite de buscas da Tavily foi atingido.',
          429,
        )
      }
      if (!response.ok) {
        throw new AutomationOperationError(
          'TEMPORARY_FAILURE',
          'A busca de vagas está temporariamente indisponível.',
          503,
        )
      }
      const body = await response.json() as TavilyApiResponse
      return (body.results ?? []).flatMap((item) => {
        if (typeof item.url !== 'string' || typeof item.title !== 'string') return []
        let url: string
        try {
          url = canonicalUrl(item.url)
        } catch {
          return []
        }
        const parsed = parseTitle(item.title)
        const raw = typeof item.raw_content === 'string' ? item.raw_content : ''
        const content = typeof item.content === 'string' ? item.content : ''
        const description = (raw || content).trim().slice(0, 15_000)
        if (description.length < 80) return []
        const externalId = new URL(url).pathname.match(/[\w-]{6,}/)?.[0] ?? null
        return [{
          ...parsed,
          externalId,
          description,
          location: input.locations?.[0] ?? null,
          platform: inferPlatform(url),
          url,
          publishedAt: typeof item.published_date === 'string'
            ? new Date(item.published_date)
            : null,
          dedupeKey: createHash('sha256').update(url).digest('hex'),
        }]
      })
    } catch (error) {
      if (error instanceof AutomationOperationError) throw error
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AutomationOperationError(
          'TEMPORARY_FAILURE',
          'A pesquisa de vagas demorou mais que o esperado.',
          504,
        )
      }
      throw new AutomationOperationError(
        'TEMPORARY_FAILURE',
        'Não foi possível pesquisar vagas neste momento.',
        503,
      )
    } finally {
      clearTimeout(timer)
    }
  }
}
