import { randomUUID } from 'node:crypto'
import type {
  AuthRepository,
  AuthUser,
  CreateUserInput,
  UpdateUserInput,
} from './auth.repository.js'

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
      desiredRole: null,
      cpf: null,
      rg: null,
      phone: null,
      postalCode: null,
      address: null,
      addressNumber: null,
      neighborhood: null,
      state: null,
      country: 'Brasil',
      city: null,
      bio: null,
      skills: null,
      experienceSummary: null,
      workPreference: null,
      linkedinUrl: null,
      githubUrl: null,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    }
    this.users.set(user.id, user)
    return user
  }

  async update(id: string, input: UpdateUserInput) {
    const user = this.users.get(id)
    if (!user) return null

    const updatedUser: AuthUser = {
      ...user,
      ...input,
      updatedAt: new Date(),
    }
    this.users.set(id, updatedUser)
    return updatedUser
  }
}
