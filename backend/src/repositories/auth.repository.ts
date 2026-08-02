export type AuthUser = {
  id: string
  email: string
  name: string
  birthDate: Date | null
  passwordHash: string
  cpf: string | null
  rg: string | null
  phone: string | null
  postalCode: string | null
  address: string | null
  addressNumber: string | null
  neighborhood: string | null
  state: string | null
  country: string | null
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
      | 'email'
      | 'desiredRole'
      | 'cpf'
      | 'rg'
      | 'phone'
      | 'postalCode'
      | 'address'
      | 'addressNumber'
      | 'neighborhood'
      | 'state'
      | 'country'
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
