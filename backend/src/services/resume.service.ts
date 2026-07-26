import type { PrismaClient } from '../generated/prisma/client.js'

const resumeSelection = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true,
  updatedAt: true,
} as const

export class ResumeService {
  constructor(private readonly prisma: PrismaClient) {}

  findMetadata(userId: string) {
    return this.prisma.resume.findUnique({
      where: { userId },
      select: resumeSelection,
    })
  }

  save(userId: string, file: Express.Multer.File) {
    const data = Uint8Array.from(file.buffer)

    return this.prisma.resume.upsert({
      where: { userId },
      create: {
        userId,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        data,
      },
      update: {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        data,
      },
      select: resumeSelection,
    })
  }

  findFile(userId: string) {
    return this.prisma.resume.findUnique({ where: { userId } })
  }

  async remove(userId: string) {
    const result = await this.prisma.resume.deleteMany({ where: { userId } })
    return result.count > 0
  }
}
