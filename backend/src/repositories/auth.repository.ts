export type AuthUser = {
  id: string
  email: string
  name: string
  birthDate: Date | null
  passwordHash: string
  desiredRole: string | null
  city: string | null
  bio: string | null
  skills: string | null
  experienceSummary: string | null
  workPreference: string | null
  linkedinUrl: string | null
  githubUrl: string | null
  createdAt: Date
  updatedAt: Date
}

export type CreateUserInput = Pick<AuthUser, 'email' | 'name' | 'birthDate' | 'passwordHash'>
export type UpdateUserInput = Pick<AuthUser, 'name' | 'birthDate'> &
  Partial<
    Pick<
      AuthUser,
      | 'desiredRole'
      | 'city'
      | 'bio'
      | 'skills'
      | 'experienceSummary'
      | 'workPreference'
      | 'linkedinUrl'
      | 'githubUrl'
    >
  >

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUser | null>
  findById(id: string): Promise<AuthUser | null>
  create(input: CreateUserInput): Promise<AuthUser>
  update(id: string, input: UpdateUserInput): Promise<AuthUser | null>
}
