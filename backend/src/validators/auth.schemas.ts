import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  age: z.coerce.number().int().min(14).max(120),
  email: z.string().trim().toLowerCase().email().max(191),
  password: z
    .string()
    .min(8)
    .max(72)
    .regex(/[A-Z]/, 'A senha precisa conter uma letra maiúscula.')
    .regex(/[!@#$%^&*(),.?":{}|<>]/, 'A senha precisa conter um caractere especial.'),
})

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  age: z.coerce.number().int().min(14).max(120),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(191),
  password: z.string().min(1).max(72),
})
