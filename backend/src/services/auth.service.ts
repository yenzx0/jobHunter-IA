import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { HttpError } from '../errors/http-error.js'
import type { AuthRepository, AuthUser } from '../repositories/auth.repository.js'

function publicUser(user: AuthUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    birthDate: user.birthDate,
    cpf: user.cpf,
    rg: user.rg,
    phone: user.phone,
    postalCode: user.postalCode,
    address: user.address,
    addressNumber: user.addressNumber,
    neighborhood: user.neighborhood,
    state: user.state,
    country: user.country,
    desiredRole: user.desiredRole,
    city: user.city,
    bio: user.bio,
    skills: user.skills,
    experienceSummary: user.experienceSummary,
    workPreference: user.workPreference,
    linkedinUrl: user.linkedinUrl,
    githubUrl: user.githubUrl,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwtSecret: string,
  ) {}

  async register(input: { email: string; password: string; name: string; birthDate: Date }) {
    const existingUser = await this.repository.findByEmail(input.email)

    if (existingUser) {
      throw new HttpError(409, 'Este e-mail já está em uso.', 'EMAIL_IN_USE')
    }

    const passwordHash = await bcrypt.hash(input.password, 12)
    const user = await this.repository.create({
      email: input.email,
      name: input.name,
      birthDate: input.birthDate,
      passwordHash,
    })

    return publicUser(user)
  }

  async login(input: { email: string; password: string }) {
    const user = await this.repository.findByEmail(input.email)
    const validPassword = user ? await bcrypt.compare(input.password, user.passwordHash) : false

    if (!user || !validPassword) {
      throw new HttpError(401, 'E-mail ou senha incorretos.', 'INVALID_CREDENTIALS')
    }

    const token = jwt.sign({ userId: user.id }, this.jwtSecret, {
      expiresIn: '1h',
      issuer: 'jobhunter-ai',
      audience: 'jobhunter-ai-web',
    })

    return { token, user: publicUser(user) }
  }

  async me(userId: string) {
    const user = await this.repository.findById(userId)

    if (!user) {
      throw new HttpError(404, 'Usuário não encontrado.', 'USER_NOT_FOUND')
    }

    return publicUser(user)
  }

  async updateProfile(
    userId: string,
    input: {
      name: string
      email?: string
      birthDate: Date
      cpf?: string | null
      rg?: string | null
      phone?: string | null
      postalCode?: string | null
      address?: string | null
      addressNumber?: string | null
      neighborhood?: string | null
      state?: string | null
      country?: string | null
      desiredRole?: string | null
      city?: string | null
      bio?: string | null
      skills?: string | null
      experienceSummary?: string | null
      workPreference?: string | null
      linkedinUrl?: string | null
      githubUrl?: string | null
    },
  ) {
    const user = await this.repository.update(userId, input)

    if (!user) {
      throw new HttpError(404, 'Usuário não encontrado.', 'USER_NOT_FOUND')
    }

    return publicUser(user)
  }
}
