export function formatDashboardDate(
  date: Date,
  locale: 'pt-BR' | 'en',
) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })
    .format(date)
    .toLocaleUpperCase(locale)
}
