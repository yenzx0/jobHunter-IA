import type { Application, PreparationTaskId } from '@/types/application'

export const PREPARATION_TASK_IDS: PreparationTaskId[] = [
  'RESEARCH_COMPANY',
  'REVIEW_JOB',
  'PREPARE_INTRO',
  'PREPARE_QUESTIONS',
  'CHECK_EQUIPMENT',
]

export type WeeklyActivityDay = {
  date: Date
  eventCount: number
  height: number
  isToday: boolean
}

export type WeeklyActivity = {
  days: WeeklyActivityDay[]
  totalEvents: number
  advancedCount: number
  savedCount: number
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function validDate(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function findNextInterview(
  applications: Application[],
  now = new Date(),
) {
  const interviews = applications.filter(
    (application) => application.status === 'Entrevista',
  )
  const scheduled = interviews
    .map((application) => ({
      application,
      date: validDate(application.interviewAt),
    }))
    .filter(
      (entry): entry is { application: Application; date: Date } =>
        Boolean(entry.date && entry.date.getTime() >= now.getTime()),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  return scheduled[0]?.application
    ?? interviews.find((application) => !validDate(application.interviewAt))
    ?? null
}

export function preparationProgress(completed: PreparationTaskId[]) {
  const completedCount = new Set(
    completed.filter((task) => PREPARATION_TASK_IDS.includes(task)),
  ).size
  return Math.round((completedCount / PREPARATION_TASK_IDS.length) * 100)
}

export function buildWeeklyActivity(
  applications: Application[],
  now = new Date(),
): WeeklyActivity {
  const today = startOfDay(now)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (6 - index))
    return date
  })
  const eventCounts = new Map(days.map((date) => [dayKey(date), 0]))

  for (const application of applications) {
    const createdAt = validDate(application.createdAt)
    const updatedAt = validDate(application.updatedAt)

    if (createdAt && eventCounts.has(dayKey(createdAt))) {
      eventCounts.set(dayKey(createdAt), (eventCounts.get(dayKey(createdAt)) ?? 0) + 1)
    }
    if (
      updatedAt
      && eventCounts.has(dayKey(updatedAt))
      && (!createdAt || dayKey(updatedAt) !== dayKey(createdAt))
    ) {
      eventCounts.set(dayKey(updatedAt), (eventCounts.get(dayKey(updatedAt)) ?? 0) + 1)
    }
  }

  const counts = days.map((date) => eventCounts.get(dayKey(date)) ?? 0)
  const maximum = Math.max(...counts, 1)
  const firstDay = days[0]!
  const periodStart = firstDay.getTime()
  const recentlyUpdated = applications.filter((application) => {
    const updatedAt = validDate(application.updatedAt)
    return updatedAt && updatedAt.getTime() >= periodStart
  })

  return {
    days: days.map((date, index) => {
      const eventCount = counts[index] ?? 0
      return {
        date,
        eventCount,
        height: eventCount === 0 ? 12 : Math.round(28 + (eventCount / maximum) * 72),
        isToday: dayKey(date) === dayKey(today),
      }
    }),
    totalEvents: counts.reduce((total, count) => total + count, 0),
    advancedCount: recentlyUpdated.filter(
      (application) =>
        application.status === 'Candidatado' || application.status === 'Entrevista',
    ).length,
    savedCount: recentlyUpdated.filter(
      (application) => application.status === 'Salva',
    ).length,
  }
}
