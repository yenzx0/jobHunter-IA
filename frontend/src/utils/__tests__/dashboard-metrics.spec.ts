import { describe, expect, it } from 'vitest'
import {
  buildWeeklyActivity,
  findNextInterview,
  preparationProgress,
} from '@/utils/dashboard-metrics'
import type { Application } from '@/types/application'

function application(overrides: Partial<Application> = {}): Application {
  return {
    id: 'application-1',
    company: 'Nuvem Labs',
    role: 'Frontend',
    location: 'Remoto',
    mode: 'Remoto',
    status: 'Salva',
    updated: 'Hoje',
    initials: 'NL',
    jobUrl: '',
    notes: '',
    interviewAt: null,
    preparation: [],
    createdAt: '2026-07-26T10:00:00.000Z',
    updatedAt: '2026-07-26T10:00:00.000Z',
    ...overrides,
  }
}

describe('dashboard metrics', () => {
  it('seleciona a entrevista futura mais próxima', () => {
    const now = new Date('2026-07-27T12:00:00.000Z')
    const later = application({
      id: 'later',
      status: 'Entrevista',
      interviewAt: '2026-07-29T12:00:00.000Z',
    })
    const next = application({
      id: 'next',
      status: 'Entrevista',
      interviewAt: '2026-07-28T12:00:00.000Z',
    })

    expect(findNextInterview([later, next], now)?.id).toBe('next')
  })

  it('calcula o progresso usando somente tarefas válidas e únicas', () => {
    expect(preparationProgress(['RESEARCH_COMPANY', 'RESEARCH_COMPANY'])).toBe(20)
    expect(preparationProgress([
      'RESEARCH_COMPANY',
      'REVIEW_JOB',
      'PREPARE_INTRO',
      'PREPARE_QUESTIONS',
      'CHECK_EQUIPMENT',
    ])).toBe(100)
  })

  it('monta sete dias de atividade a partir das datas reais', () => {
    const result = buildWeeklyActivity([
      application({
        status: 'Candidatado',
        createdAt: '2026-07-26T10:00:00.000Z',
        updatedAt: '2026-07-27T10:00:00.000Z',
      }),
      application({
        id: 'saved',
        createdAt: '2026-07-27T11:00:00.000Z',
        updatedAt: '2026-07-27T11:00:00.000Z',
      }),
    ], new Date('2026-07-27T15:00:00.000Z'))

    expect(result.days).toHaveLength(7)
    expect(result.totalEvents).toBe(3)
    expect(result.advancedCount).toBe(1)
    expect(result.savedCount).toBe(1)
    expect(result.days[result.days.length - 1]?.isToday).toBe(true)
  })
})
