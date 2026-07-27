import { Router } from 'express'
import { createAuthMiddleware } from '../../middleware/auth.middleware.js'
import { knowledgeSearchSchema } from '../knowledge/knowledge.schemas.js'
import { ragQuerySchema } from './rag.schemas.js'
import { EmptyRagContextError, type RagService } from './rag.service.js'

export function createRagRouter(service: RagService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/search', async (request, response) => {
    const input = knowledgeSearchSchema.safeParse(request.query)
    if (!input.success) {
      response.status(400).json({ error: 'Busca inválida.', code: 'INVALID_RAG_SEARCH' })
      return
    }
    response.json({
      data: await service.search(request.userId ?? '', input.data),
    })
  })

  router.post('/query', async (request, response) => {
    const input = ragQuerySchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({
        error: 'Revise a pergunta enviada.',
        code: 'INVALID_RAG_QUERY',
        fields: input.error.flatten().fieldErrors,
      })
      return
    }
    try {
      response.json({ data: await service.query(request.userId ?? '', input.data) })
    } catch (error) {
      if (error instanceof EmptyRagContextError) {
        response.status(error.status).json({ error: error.message, code: error.code })
        return
      }
      throw error
    }
  })

  return router
}
