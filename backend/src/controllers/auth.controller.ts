import type { Request, Response } from 'express'
import { HttpError } from '../errors/http-error.js'
import type { AuthService } from '../services/auth.service.js'
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.schemas.js'

function handleError(error: unknown, response: Response) {
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({
      error: error.message,
      code: error.code,
    })
    return
  }

  console.error(error)
  response.status(500).json({
    error: 'Erro interno do servidor.',
    code: 'INTERNAL_ERROR',
  })
}

export function createAuthController(service: AuthService) {
  return {
    register: async (request: Request, response: Response) => {
      const result = registerSchema.safeParse(request.body)

      if (!result.success) {
        response.status(400).json({
          error: 'Dados de cadastro inválidos.',
          fields: result.error.flatten().fieldErrors,
        })
        return
      }

      try {
        const user = await service.register(result.data)
        response.status(201).json({ data: user })
      } catch (error) {
        handleError(error, response)
      }
    },

    login: async (request: Request, response: Response) => {
      const result = loginSchema.safeParse(request.body)

      if (!result.success) {
        response.status(400).json({
          error: 'Dados de login inválidos.',
          fields: result.error.flatten().fieldErrors,
        })
        return
      }

      try {
        const session = await service.login(result.data)
        response.json({ data: session })
      } catch (error) {
        handleError(error, response)
      }
    },

    me: async (request: Request, response: Response) => {
      try {
        const user = await service.me(request.userId ?? '')
        response.json({ data: user })
      } catch (error) {
        handleError(error, response)
      }
    },

    updateMe: async (request: Request, response: Response) => {
      const result = updateProfileSchema.safeParse(request.body)

      if (!result.success) {
        response.status(400).json({
          error: 'Dados do perfil inválidos.',
          fields: result.error.flatten().fieldErrors,
        })
        return
      }

      try {
        const user = await service.updateProfile(request.userId ?? '', result.data)
        response.json({ data: user })
      } catch (error) {
        handleError(error, response)
      }
    },
  }
}
