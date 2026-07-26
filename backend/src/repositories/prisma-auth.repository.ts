import type { PrismaClient } from '../generated/prisma/client.js'
import type { AuthRepository, CreateUserInput } from './auth.repository.js'

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } })
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } })
  }

  create(input: CreateUserInput) {
    return this.prisma.user.create({ data: input })
  }
}
