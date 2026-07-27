import type { VacancyAnalysisResult } from '@/services/api'

export type SupportedLocale = 'pt-BR' | 'en'

export function compatibilityLabel(
  level: VacancyAnalysisResult['compatibilityLevel'],
  locale: SupportedLocale,
) {
  const labels = {
    LOW: {
      'pt-BR': 'Baixa compatibilidade',
      en: 'Low compatibility',
    },
    MODERATE: {
      'pt-BR': 'Compatibilidade moderada',
      en: 'Moderate compatibility',
    },
    GOOD: {
      'pt-BR': 'Boa compatibilidade',
      en: 'Good compatibility',
    },
    HIGH: {
      'pt-BR': 'Alta compatibilidade',
      en: 'High compatibility',
    },
  }
  return labels[level][locale]
}

export function compatibilityLevelFromScore(
  score: number,
): VacancyAnalysisResult['compatibilityLevel'] {
  if (score <= 39) return 'LOW'
  if (score <= 59) return 'MODERATE'
  if (score <= 79) return 'GOOD'
  return 'HIGH'
}
