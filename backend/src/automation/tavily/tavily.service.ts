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
  'glassdoor.com': 'GLASSDOOR',
  'glassdoor.com.br': 'GLASSDOOR',
  'atracaodetalentos.totvs.app': 'TOTVS',
  'novotrampo.com.br': 'TOTVS',
  'centraldocandidato.totvs.app': 'TOTVS',
  'totvs.com': 'TOTVS',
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

export function isLikelyIndividualJobResult(urlValue: string, title: string) {
  let url: URL
  try {
    url = new URL(urlValue)
  } catch {
    return false
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname.toLowerCase()
  const normalizedTitle = title.toLowerCase()

  if (/\b\d+[+.\s]*\s*(vagas|ofertas|jobs)\b/i.test(title)) return false
  if (/^(vagas|ofertas|empregos)\s+(de|para)\b/i.test(title)) return false
  if (/jobs?\s*\(now hiring\)/i.test(title)) return false

  if (host.endsWith('linkedin.com')) return path.includes('/jobs/view/')
  if (host.endsWith('indeed.com') || host.endsWith('indeed.com.br')) {
    return path.includes('/viewjob') || url.searchParams.has('jk')
  }
  if (host.endsWith('glassdoor.com') || host.endsWith('glassdoor.com.br')) {
    return path.includes('/job-listing/') || path.includes('/partner/joblisting/')
  }
  if (host === 'portal.gupy.io' && path.startsWith('/job-search')) return false
  // A Catho usa /vagas/... tanto para páginas de busca quanto para vagas
  // individuais. Mantemos somente URLs que carregam um identificador numérico
  // da vaga, em vez de descartar a plataforma inteira.
  if (host.endsWith('catho.com.br') && path.startsWith('/vagas/')) {
    return /\/vagas\/(?:[^/]+\/)*\d{5,}(?:\/|$)/i.test(path)
  }
  if (host.endsWith('infojobs.com.br') && /^\/vagas-de-.*\.aspx$/i.test(path)) return false
  if (host.endsWith('ziprecruiter.com') && /^\/jobs\//i.test(path)) return false
  if (host.endsWith('programathor.com.br') && /^\/jobs-[^/]+$/i.test(path)) return false
  if (host.endsWith('bairesdev.com') && path.startsWith('/pt/vagas-remotas-')) return false
  if (host.endsWith('roberthalf.com') && path.includes('/vagas/')) return false

  const knownPlatformHost = Object.keys(platformDomains).some((domain) =>
    host === domain || host.endsWith(`.${domain}`),
  )
  const externalJobMarker = /\/(job|jobs|vaga|vagas|vacancy|vacancies|career|careers|position|positions|opportunity|opportunities|trabalhe-conosco)(\/|-)/i.test(path)
    || /^(jobs|careers|talent)\./i.test(host)
  if (!knownPlatformHost && !externalJobMarker) return false

  return !normalizedTitle.includes('resultados de vagas')
}

export function isLikelyAvailableJobResult(title: string, description: string) {
  const text = `${title}\n${description}`.toLowerCase().replace(/\s+/g, ' ')
  if (/\bencontre\s+\d+\s+vagas\b/i.test(text) || /\b\d+\s+vagas\s+no\s+total\b/i.test(text)) {
    return false
  }
  // Conteúdo retornado por buscadores que corresponde à página de pesquisa
  // ou ao bloco de vagas similares, não à vaga individual do link.
  if (/você deve preencher pelo menos um dos campos.*buscar vagas/i.test(text)) return false
  if ((text.match(/candidatura enviada/gi) ?? []).length >= 2) return false
  const unavailableSignals = [
    /vaga (encerrada|expirada|finalizada|preenchida|indisponível)/i,
    /processo seletivo (encerrado|finalizado)/i,
    /não (está|esta) mais (aceitando|recebendo) candidaturas/i,
    /não estamos (aceitando|recebendo) novas candidaturas/i,
    /candidaturas? (encerradas?|finalizadas?)/i,
    /o prazo para (se candidatar|candidatura) (encerrou|terminou)/i,
    /job (is )?(closed|expired|filled|no longer available)/i,
    /position (has been )?(closed|filled)/i,
    /no longer accepting applications/i,
    /this job is no longer available/i,
  ]
  return !unavailableSignals.some((signal) => signal.test(text))
}

function extractDirectApplicationUrl(description: string) {
  const candidates = description.match(/https?:\/\/[^\s)\]]+/gi) ?? []
  return candidates.find((candidate) =>
    /(?:gupy\.io\/(?:job|jobs)\/|boards\.greenhouse\.io\/[^/]+\/jobs\/|jobs\.lever\.co\/|myworkdayjobs\.com\/[^\s]*job\/)/i.test(candidate),
  ) ?? null
}

export function parseTitle(value: string) {
  const linkedInHiring = value.match(
    /^A empresa\s+(.+?)\s+está contratando para o cargo de\s+(.+?)(?:\s+em:\s+.+)?$/i,
  )
  if (linkedInHiring) {
    return {
      title: linkedInHiring[2]!.trim().slice(0, 160),
      company: linkedInHiring[1]!.trim().slice(0, 120),
    }
  }
  const parts = value.split(/\s+[|–—-]\s+/).map((part) => part.trim()).filter(Boolean)
  return {
    title: (parts[0] || 'Vaga encontrada').slice(0, 160),
    company: (parts[1] || 'Empresa não identificada').slice(0, 120),
  }
}

function readableTenantName(value: string) {
  return value
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim()
}

export function inferCompanyName(urlValue: string, parsedCompany: string, description: string) {
  if (parsedCompany !== 'Empresa não identificada') return parsedCompany
  const contentMatch = description.match(
    /(?:"(?:companyName|hiringOrganization|company)"\s*:\s*"|(?:empresa|company)\s*:\s*)([^"<>\n|]{2,120})/i,
  )?.[1]?.trim()
  if (contentMatch) return contentMatch.slice(0, 120)
  try {
    const hostname = new URL(urlValue).hostname.toLowerCase().replace(/^www\./, '')
    const tenant = hostname.split('.')[0] ?? ''
    if (hostname.endsWith('.gupy.io') && !['portal', 'login', 'gestao'].includes(tenant)) {
      return readableTenantName(tenant).slice(0, 120)
    }
    if (hostname === 'jobs.lever.co' || hostname === 'boards.greenhouse.io') {
      const organization = new URL(urlValue).pathname.split('/').filter(Boolean)[0]
      if (organization) return readableTenantName(organization).slice(0, 120)
    }
  } catch {
    // O nome genérico é mantido quando a URL não puder ser interpretada.
  }
  return parsedCompany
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
    const requestedLimit = Math.min(Math.max(input.limit ?? 30, 1), 30)
    // A Tavily frequentemente lista uma página de busca antes das páginas de
    // vagas. Buscamos candidatos extras, eliminamos esses resultados e só então
    // aplicamos o limite solicitado pelo usuário.
    const candidateLimit = Math.min(Math.max(requestedLimit * 5, 10), 30)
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
          // O domínio já é filtrado por include_domains. Evitamos operadores
          // "site:" aqui porque eles tornam a busca da Tavily excessivamente
          // restritiva e podem retornar zero vagas mesmo em plataformas conectadas.
          query: `${input.query}${locationTerms} vaga emprego requisitos candidatura`.trim(),
          topic: 'general',
          search_depth: 'advanced',
          max_results: candidateLimit,
          include_raw_content: true,
          // Sem filtro explícito, a busca permanece aberta para também encontrar
          // páginas próprias de empresas além dos ATS conhecidos.
          include_domains: requestedPlatforms.length && domains.length ? domains : undefined,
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
        if (!isLikelyIndividualJobResult(url, item.title)) return []
        const parsed = parseTitle(item.title)
        const raw = typeof item.raw_content === 'string' ? item.raw_content : ''
        const content = typeof item.content === 'string' ? item.content : ''
        const description = (raw || content).trim().slice(0, 15_000)
        if (description.length < 80) return []
        if (!isLikelyAvailableJobResult(parsed.title, description)) return []
        const directApplicationUrl = extractDirectApplicationUrl(description)
        if (directApplicationUrl) {
          try {
            url = canonicalUrl(directApplicationUrl)
          } catch {
            // Mantém a URL pública original quando o link direto estiver malformado.
          }
        }
        const platform = inferPlatform(url)
        if (requestedPlatforms.length && !requestedPlatforms.includes(platform.toLowerCase())) return []
        const externalId = new URL(url).pathname.match(/[\w-]{6,}/)?.[0] ?? null
        return [{
          ...parsed,
          company: inferCompanyName(url, parsed.company, description),
          externalId,
          description,
          location: input.locations?.[0] ?? null,
          platform,
          url,
          publishedAt: typeof item.published_date === 'string'
            ? new Date(item.published_date)
            : null,
          dedupeKey: createHash('sha256').update(url).digest('hex'),
        }]
      }).slice(0, requestedLimit)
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
