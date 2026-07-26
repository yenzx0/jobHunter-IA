import { randomUUID } from 'node:crypto'
import type { AuthRepository, AuthUser, CreateUserInput } from './auth.repository.js'

export class InMemoryAuthRepository implements AuthRepository {
  private readonly users = new Map<string, AuthUser>()

  async findByEmail(email: string) {
    return Array.from(this.users.values()).find((user) => user.email === email) ?? null
  }

  async findById(id: string) {
    return this.users.get(id) ?? null
  }

  async create(input: CreateUserInput) {
    const now = new Date()
    const user: AuthUser = {
      ...input,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    }
    this.users.set(user.id, user)
    return user
  }
}
