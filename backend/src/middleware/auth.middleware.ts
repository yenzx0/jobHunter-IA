import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'

type AuthTokenPayload = {
  userId: string
}

export function createAuthMiddleware(jwtSecret: string) {
  return (request: Request, response: Response, next: NextFunction) => {
    // No modo de usuário único, o app já definiu o dono dos dados globalmente.
    if (request.userId) {
      next()
      return
    }

    const authorization = request.headers.authorization
    const [scheme, token] = authorization?.split(' ') ?? []

    if (scheme !== 'Bearer' || !token) {
      response.status(401).json({
        error: 'Token não fornecido.',
        code: 'TOKEN_MISSING',
      })
      return
    }

    try {
      const payload = jwt.verify(token, jwtSecret, {
        issuer: 'jobhunter-ai',
        audience: 'jobhunter-ai-web',
      }) as AuthTokenPayload
      request.userId = payload.userId
      next()
    } catch (error) {
      const expired = error instanceof jwt.TokenExpiredError
      response.status(401).json({
        error: expired ? 'Token expirado.' : 'Token inválido.',
        code: expired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
      })
    }
  }
}
