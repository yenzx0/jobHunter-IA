import { createApp } from './app.js'
import { env } from './config/env.js'
import { prisma } from './config/prisma.js'
import { PrismaAuthRepository } from './repositories/prisma-auth.repository.js'
import { AuthService } from './services/auth.service.js'

const authRepository = new PrismaAuthRepository(prisma)
const authService = new AuthService(authRepository, env.JWT_SECRET)
const app = createApp({ authService, jwtSecret: env.JWT_SECRET })

app.listen(env.PORT, () => {
  console.log(`JobHunter AI backend disponível em http://localhost:${env.PORT}`)
})
