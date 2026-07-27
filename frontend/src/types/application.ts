export type ApplicationStatus = 'Candidatado' | 'Entrevista' | 'Salva'

export type WorkMode = 'Remoto' | 'Híbrido' | 'Presencial'

export type PreparationTaskId =
  | 'RESEARCH_COMPANY'
  | 'REVIEW_JOB'
  | 'PREPARE_INTRO'
  | 'PREPARE_QUESTIONS'
  | 'CHECK_EQUIPMENT'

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
  interviewAt: string | null
  preparation: PreparationTaskId[]
  createdAt: string
  updatedAt: string
}

export type ApplicationDraft = Pick<
  Application,
  | 'company'
  | 'role'
  | 'location'
  | 'mode'
  | 'status'
  | 'jobUrl'
  | 'notes'
  | 'interviewAt'
  | 'preparation'
>
