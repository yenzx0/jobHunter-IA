import { z } from 'zod'

function parseBirthDate(value: string) {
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

function calculateAge(birthDate: Date) {
  const today = new Date()
  let age = today.getFullYear() - birthDate.getUTCFullYear()
  const birthdayHasPassed =
    today.getMonth() > birthDate.getUTCMonth() ||
    (today.getMonth() === birthDate.getUTCMonth() &&
      today.getDate() >= birthDate.getUTCDate())

  if (!birthdayHasPassed) age -= 1
  return age
}

const birthDateSchema = z
  .string()
  .trim()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Use o formato DD/MM/AAAA.')
  .refine((value) => parseBirthDate(value) !== null, 'Informe uma data válida.')
  .refine((value) => {
    const date = parseBirthDate(value)
    if (!date) return false
    const age = calculateAge(date)
    return age >= 14 && age <= 120
  }, 'A data de nascimento está fora do intervalo permitido.')
  .transform((value) => parseBirthDate(value) as Date)

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  birthDate: birthDateSchema,
  email: z.string().trim().toLowerCase().email().max(191),
  password: z
    .string()
    .min(8)
    .max(72)
    .regex(/[A-Z]/, 'A senha precisa conter uma letra maiúscula.')
    .regex(/[!@#$%^&*(),.?":{}|<>]/, 'A senha precisa conter um caractere especial.'),
})

const optionalText = (maximum: number) =>
  z
    .string()
    .trim()
    .max(maximum)
    .optional()
    .transform((value) => value === undefined ? undefined : value || null)

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => !value || URL.canParse(value), 'Informe uma URL válida.')
  .optional()
  .transform((value) => value === undefined ? undefined : value || null)

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(191).optional(),
  birthDate: birthDateSchema,
  cpf: optionalText(14),
  rg: optionalText(30),
  phone: optionalText(30),
  postalCode: optionalText(12),
  address: optionalText(255),
  addressNumber: optionalText(20),
  neighborhood: optionalText(120),
  state: optionalText(80),
  country: optionalText(80),
  desiredRole: optionalText(160),
  city: optionalText(160),
  bio: optionalText(1200),
  skills: optionalText(1000),
  experienceSummary: optionalText(2500),
  workPreference: z
    .enum(['Remoto', 'Híbrido', 'Presencial', 'Indiferente'])
    .or(z.literal(''))
    .optional()
    .transform((value) => value === undefined ? undefined : value || null),
  linkedinUrl: optionalUrl,
  githubUrl: optionalUrl,
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(191),
  password: z.string().min(1).max(72),
})
