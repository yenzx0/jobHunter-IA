export type ApplicationStatus = 'Candidatado' | 'Entrevista' | 'Salva'

export type WorkMode = 'Remoto' | 'Híbrido' | 'Presencial'

export type Application = {
  id: string
  company: string
  role: string
  location: string
  mode: WorkMode
  status: ApplicationStatus
  updated: string
  initials: string
}
