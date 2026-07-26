export type ApplicationInput = {
  company: string
  role: string
  location: string
  mode: 'Remoto' | 'Híbrido' | 'Presencial'
  status: 'Salva' | 'Candidatado' | 'Entrevista'
  jobUrl?: string
  notes?: string
}

export type ApplicationRecord = {
  id: string
  company: string
  role: string
  location: string
  mode: string
  status: string
  jobUrl: string | null
  notes: string | null
  userId: string
  createdAt: Date
  updatedAt: Date
}

export interface ApplicationRepository {
  listByUser(userId: string): Promise<ApplicationRecord[]>
  findById(userId: string, id: string): Promise<ApplicationRecord | null>
  create(userId: string, input: ApplicationInput): Promise<ApplicationRecord>
  update(
    userId: string,
    id: string,
    input: Partial<ApplicationInput>,
  ): Promise<ApplicationRecord | null>
  delete(userId: string, id: string): Promise<boolean>
}
