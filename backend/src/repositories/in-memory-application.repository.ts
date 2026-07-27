import { randomUUID } from 'node:crypto'
import type {
  ApplicationInput,
  ApplicationRecord,
  ApplicationRepository,
} from './application.repository.js'

export class InMemoryApplicationRepository implements ApplicationRepository {
  private readonly applications = new Map<string, ApplicationRecord>()

  async listByUser(userId: string) {
    return Array.from(this.applications.values())
      .filter((application) => application.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
  }

  async findById(userId: string, id: string) {
    const application = this.applications.get(id)
    return application?.userId === userId ? application : null
  }

  async create(userId: string, input: ApplicationInput) {
    const now = new Date()
    const application: ApplicationRecord = {
      ...input,
      jobUrl: input.jobUrl || null,
      notes: input.notes || null,
      interviewAt: input.interviewAt ?? null,
      preparation: input.preparation ?? [],
      id: randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
    }

    this.applications.set(application.id, application)
    return application
  }

  async update(userId: string, id: string, input: Partial<ApplicationInput>) {
    const application = await this.findById(userId, id)
    if (!application) return null

    const updatedApplication: ApplicationRecord = {
      ...application,
      ...input,
      jobUrl: input.jobUrl !== undefined ? input.jobUrl || null : application.jobUrl,
      notes: input.notes !== undefined ? input.notes || null : application.notes,
      interviewAt:
        input.interviewAt !== undefined ? input.interviewAt : application.interviewAt,
      preparation:
        input.preparation !== undefined ? input.preparation : application.preparation,
      updatedAt: new Date(),
    }
    this.applications.set(id, updatedApplication)
    return updatedApplication
  }

  async delete(userId: string, id: string) {
    const application = await this.findById(userId, id)
    return application ? this.applications.delete(id) : false
  }
}
