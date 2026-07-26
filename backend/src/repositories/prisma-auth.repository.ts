import type { PrismaClient } from '../generated/prisma/client.js'
import type {
  AuthRepository,
  CreateUserInput,
  UpdateUserInput,
} from './auth.repository.js'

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

  async update(id: string, input: UpdateUserInput) {
    const user = await this.findById(id)
    if (!user) return null

    return this.prisma.user.update({
      where: { id },
      data: input,
    })
  }
}
