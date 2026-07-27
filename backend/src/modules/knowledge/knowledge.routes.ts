import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { GeminiError } from '../../ai/ai-errors.js'
import { createAuthMiddleware } from '../../middleware/auth.middleware.js'
import {
  createKnowledgeDocumentSchema,
  updateKnowledgeDocumentSchema,
  documentTypes,
} from './knowledge.schemas.js'
import {
  DuplicateKnowledgeDocumentError,
  KnowledgeDocumentNotFoundError,
  type KnowledgeService,
} from './knowledge.service.js'

const idSchema = z.string().uuid()
const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    callback(
      null,
      file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname),
    )
  },
})

function sendKnowledgeError(response: import('express').Response, error: unknown) {
  if (
    error instanceof DuplicateKnowledgeDocumentError
    || error instanceof KnowledgeDocumentNotFoundError
  ) {
    response.status(error.status).json({ error: error.message, code: error.code })
    return true
  }
  return false
}

export function createKnowledgeRouter(service: KnowledgeService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/documents', async (request, response) => {
    response.json({ data: await service.list(request.userId ?? '') })
  })

  router.get('/documents/:id', async (request, response) => {
    const id = idSchema.safeParse(request.params.id)
    if (!id.success) {
      response.status(400).json({ error: 'Identificador inválido.', code: 'INVALID_ID' })
      return
    }
    try {
      response.json({ data: await service.get(request.userId ?? '', id.data) })
    } catch (error) {
      if (!sendKnowledgeError(response, error)) throw error
    }
  })

  router.post('/documents', async (request, response) => {
    const input = createKnowledgeDocumentSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({
        error: 'Revise os dados do documento.',
        code: 'INVALID_KNOWLEDGE_DOCUMENT',
        fields: input.error.flatten().fieldErrors,
      })
      return
    }
    try {
      response.status(201).json({
        data: await service.create(request.userId ?? '', input.data),
      })
    } catch (error) {
      if (!sendKnowledgeError(response, error)) throw error
    }
  })

  router.post('/documents/pdf', (request, response) => {
    uploadPdf.single('document')(request, response, async (uploadError) => {
      if (uploadError || !request.file) {
        response.status(400).json({
          error: uploadError instanceof multer.MulterError && uploadError.code === 'LIMIT_FILE_SIZE'
            ? 'O PDF deve ter no máximo 5 MB.'
            : 'Envie um documento no formato PDF.',
          code: 'INVALID_KNOWLEDGE_PDF',
        })
        return
      }

      const documentType = z.enum(documentTypes).safeParse(
        request.body.documentType || 'OTHER',
      )
      if (!documentType.success) {
        response.status(400).json({
          error: 'Tipo de documento inválido.',
          code: 'INVALID_KNOWLEDGE_DOCUMENT_TYPE',
        })
        return
      }

      try {
        response.status(201).json({
          data: await service.createFromPdf(
            request.userId ?? '',
            request.file,
            documentType.data,
          ),
        })
      } catch (error) {
        if (sendKnowledgeError(response, error)) return
        if (error instanceof GeminiError) {
          response.status(error.status).json({ error: error.message, code: error.code })
          return
        }
        response.status(500).json({
          error: 'Não foi possível processar o PDF.',
          code: 'KNOWLEDGE_PDF_PROCESSING_ERROR',
        })
      }
    })
  })

  router.patch('/documents/:id', async (request, response) => {
    const id = idSchema.safeParse(request.params.id)
    const input = updateKnowledgeDocumentSchema.safeParse(request.body)
    if (!id.success || !input.success) {
      response.status(400).json({
        error: 'Revise os dados do documento.',
        code: 'INVALID_KNOWLEDGE_DOCUMENT',
      })
      return
    }
    try {
      response.json({
        data: await service.update(request.userId ?? '', id.data, input.data),
      })
    } catch (error) {
      if (!sendKnowledgeError(response, error)) throw error
    }
  })

  router.delete('/documents/:id', async (request, response) => {
    const id = idSchema.safeParse(request.params.id)
    if (!id.success) {
      response.status(400).json({ error: 'Identificador inválido.', code: 'INVALID_ID' })
      return
    }
    try {
      await service.remove(request.userId ?? '', id.data)
      response.status(204).send()
    } catch (error) {
      if (!sendKnowledgeError(response, error)) throw error
    }
  })

  router.post('/import-profile', async (request, response) => {
    response.status(201).json({
      data: await service.importProfile(request.userId ?? ''),
    })
  })

  return router
}
