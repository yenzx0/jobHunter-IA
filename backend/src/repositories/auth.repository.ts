export type AuthUser = {
  id: string
  email: string
  name: string
  age: number | null
  passwordHash: string
  createdAt: Date
  updatedAt: Date
}

export type CreateUserInput = Pick<AuthUser, 'email' | 'name' | 'age' | 'passwordHash'>
export type UpdateUserInput = Pick<AuthUser, 'name' | 'age'>

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUser | null>
  findById(id: string): Promise<AuthUser | null>
  create(input: CreateUserInput): Promise<AuthUser>
  update(id: string, input: UpdateUserInput): Promise<AuthUser | null>
}
