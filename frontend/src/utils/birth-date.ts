export function formatBirthDateInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  const day = digits.slice(0, 2)
  const month = digits.slice(2, 4)
  const year = digits.slice(4, 8)

  return [day, month, year].filter(Boolean).join('/')
}

export function parseBirthDateInput(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return date
}

export function calculateAge(birthDate: Date) {
  const today = new Date()
  let age = today.getFullYear() - birthDate.getUTCFullYear()
  const birthdayHasPassed =
    today.getMonth() > birthDate.getUTCMonth() ||
    (today.getMonth() === birthDate.getUTCMonth() &&
      today.getDate() >= birthDate.getUTCDate())

  if (!birthdayHasPassed) age -= 1
  return age
}

export function isAllowedBirthDate(value: string) {
  const birthDate = parseBirthDateInput(value)
  if (!birthDate) return false
  const age = calculateAge(birthDate)
  return age >= 14 && age <= 120
}

export function formatStoredBirthDate(value: string | null) {
  if (!value) return ''

  const [year, month, day] = value.slice(0, 10).split('-')
  if (!year || !month || !day) return ''
  return `${day}/${month}/${year}`
}

export function calculateStoredAge(value: string | null) {
  return calculateAgeFromStoredDate(value)
}

function calculateAgeFromStoredDate(value: string | null) {
  const formatted = formatStoredBirthDate(value)
  const date = parseBirthDateInput(formatted)
  return date ? calculateAge(date) : null
}
