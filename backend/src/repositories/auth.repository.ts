export type AuthUser = {
  id: string
  email: string
  name: string
  birthDate: Date | null
  passwordHash: string
  createdAt: Date
  updatedAt: Date
}

export type CreateUserInput = Pick<AuthUser, 'email' | 'name' | 'birthDate' | 'passwordHash'>
export type UpdateUserInput = Pick<AuthUser, 'name' | 'birthDate'>

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUser | null>
  findById(id: string): Promise<AuthUser | null>
  create(input: CreateUserInput): Promise<AuthUser>
  update(id: string, input: UpdateUserInput): Promise<AuthUser | null>
}
