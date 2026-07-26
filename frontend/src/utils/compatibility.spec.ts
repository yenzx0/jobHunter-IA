import { describe, expect, it } from 'vitest'
import {
  compatibilityLabel,
  compatibilityLevelFromScore,
} from './compatibility'

describe('compatibility', () => {
  it('classifica corretamente os limites visuais', () => {
    expect(compatibilityLevelFromScore(39)).toBe('LOW')
    expect(compatibilityLevelFromScore(40)).toBe('MODERATE')
    expect(compatibilityLevelFromScore(59)).toBe('MODERATE')
    expect(compatibilityLevelFromScore(60)).toBe('GOOD')
    expect(compatibilityLevelFromScore(79)).toBe('GOOD')
    expect(compatibilityLevelFromScore(80)).toBe('HIGH')
  })

  it('oferece texto além da cor nos dois idiomas', () => {
    expect(compatibilityLabel('LOW', 'pt-BR')).toBe('Baixa compatibilidade')
    expect(compatibilityLabel('HIGH', 'en')).toBe('High compatibility')
  })
})
