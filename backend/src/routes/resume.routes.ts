import { Router } from 'express'
import multer from 'multer'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import type { ResumeService } from '../services/resume.service.js'

const maximumResumeSize = 5 * 1024 * 1024
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumResumeSize, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (file.mimetype !== 'application/pdf') {
      callback(new Error('INVALID_RESUME_TYPE'))
      return
    }
    callback(null, true)
  },
})

export function createResumeRouter(service: ResumeService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    const resume = await service.findMetadata(request.userId ?? '')
    response.json({ data: resume })
  })

  router.post('/', (request, response) => {
    upload.single('resume')(request, response, async (error) => {
      if (error) {
        const invalidType = error instanceof Error && error.message === 'INVALID_RESUME_TYPE'
        const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
        response.status(400).json({
          error: invalidType
            ? 'Envie um currículo no formato PDF.'
            : tooLarge
              ? 'O currículo deve ter no máximo 5 MB.'
              : 'Não foi possível receber o currículo.',
          code: invalidType ? 'INVALID_RESUME_TYPE' : tooLarge ? 'RESUME_TOO_LARGE' : 'UPLOAD_ERROR',
        })
        return
      }

      if (!request.file) {
        response.status(400).json({
          error: 'Selecione um currículo em PDF.',
          code: 'RESUME_REQUIRED',
        })
        return
      }

      if (request.file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        response.status(400).json({
          error: 'O arquivo enviado não possui um conteúdo PDF válido.',
          code: 'INVALID_RESUME_CONTENT',
        })
        return
      }

      try {
        const resume = await service.save(request.userId ?? '', request.file)
        response.status(201).json({ data: resume })
      } catch (saveError) {
        console.error(saveError)
        response.status(500).json({
          error: 'Não foi possível salvar o currículo.',
          code: 'RESUME_SAVE_ERROR',
        })
      }
    })
  })

  router.get('/download', async (request, response) => {
    const resume = await service.findFile(request.userId ?? '')

    if (!resume) {
      response.status(404).json({
        error: 'Currículo não encontrado.',
        code: 'RESUME_NOT_FOUND',
      })
      return
    }

    response.setHeader('content-type', resume.mimeType)
    response.setHeader(
      'content-disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(resume.originalName)}`,
    )
    response.send(Buffer.from(resume.data))
  })

  router.delete('/', async (request, response) => {
    await service.remove(request.userId ?? '')
    response.status(204).send()
  })

  return router
}
