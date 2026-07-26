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
  jobUrl?: string
  notes?: string
}

export type ApplicationDraft = Pick<
  Application,
  'company' | 'role' | 'location' | 'mode' | 'status' | 'jobUrl' | 'notes'
>
