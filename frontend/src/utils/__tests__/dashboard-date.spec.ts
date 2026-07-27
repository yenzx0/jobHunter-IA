import { describe, expect, it } from 'vitest'
import { formatDashboardDate } from '@/utils/dashboard-date'

describe('dashboard date', () => {
  const monday = new Date(2026, 6, 27, 12)

  it('formata a data atual em português', () => {
    expect(formatDashboardDate(monday, 'pt-BR')).toBe(
      'SEGUNDA-FEIRA, 27 DE JULHO',
    )
  })

  it('formata a data atual em inglês', () => {
    expect(formatDashboardDate(monday, 'en')).toBe('MONDAY, JULY 27')
  })
})
