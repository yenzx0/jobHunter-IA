import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'

try {
  const userCount = await prisma.user.count()
  console.log('Conexão com o MySQL: OK')
  console.log(`Usuários encontrados: ${userCount}`)
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  const safeMessage = message.replaceAll(env.DATABASE_PASSWORD, '[REDACTED]')
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : 'sem código'

  console.error('Conexão com o MySQL: FALHOU')
  console.error(`Tipo: ${error instanceof Error ? error.name : 'Erro desconhecido'}`)
  console.error(`Código: ${code}`)
  console.error(`Detalhes: ${safeMessage}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
