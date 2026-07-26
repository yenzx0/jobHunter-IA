import { Router } from 'express'
import { createAuthController } from '../controllers/auth.controller.js'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import type { AuthService } from '../services/auth.service.js'

export function createAuthRouter(service: AuthService, jwtSecret: string) {
  const router = Router()
  const controller = createAuthController(service)
  const authenticate = createAuthMiddleware(jwtSecret)

  router.post('/register', controller.register)
  router.post('/login', controller.login)
  router.get('/me', authenticate, controller.me)
  router.patch('/me', authenticate, controller.updateMe)

  return router
}
