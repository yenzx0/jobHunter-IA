import type { Locator } from 'playwright'
import type { AutomationApplicationDraft } from './types.js'

export type ApplicationFieldKind =
  | 'FULL_NAME'
  | 'GIVEN_NAME'
  | 'FAMILY_NAME'
  | 'EMAIL'
  | 'PHONE'
  | 'CPF'
  | 'RG'
  | 'POSTAL_CODE'
  | 'ADDRESS'
  | 'ADDRESS_NUMBER'
  | 'NEIGHBORHOOD'
  | 'STATE'
  | 'COUNTRY'
  | 'APPLICATION_MESSAGE'
  | 'UNKNOWN'

export type DetectedApplicationField = {
  index: number
  tag: 'input' | 'textarea' | 'select'
  type: string
  label: string
  name: string
  autocomplete: string
  required: boolean
  sensitive: boolean
  kind: ApplicationFieldKind
  options: string[]
}

function normalize(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function isSensitiveApplicationField(text: string, type = '') {
  const value = normalize(`${text} ${type}`)
  return type === 'password' || /\b(senha|password|deficiencia|disability|dissability|saude|health|etnia|ethnicity|raca|race|origem racial|racial origin|religiao|religion|genero|gender|pronome|pronomes|pronoun|pronouns|orientacao sexual|sexual orientation|lgbt|lgbtq|veterano|veteran|servico militar|military service|grupo sub representado|underrepresented group|dados demograficos|demographic|autorizacao legal|work authorization|visto|visa|salario atual|current salary)\b/.test(value)
}

export function classifyApplicationField(field: Pick<DetectedApplicationField, 'label' | 'name' | 'autocomplete' | 'type' | 'tag'>): ApplicationFieldKind {
  const value = normalize(`${field.label} ${field.name} ${field.autocomplete}`)
  if (field.type === 'email' || /\b(e mail|email)\b/.test(value)) return 'EMAIL'
  if (field.type === 'tel' || /\b(telefone|phone|celular|mobile|whatsapp)\b/.test(value)) return 'PHONE'
  if (/\bcpf\b/.test(value)) return 'CPF'
  if (/\b(rg|registro geral|identity card)\b/.test(value)) return 'RG'
  if (/\b(cep|postal code|zip code|zipcode)\b/.test(value)) return 'POSTAL_CODE'
  if (/\b(numero|number|address number|numero do endereco)\b/.test(value) && /\b(endereco|address|residencia|street)\b/.test(value)) return 'ADDRESS_NUMBER'
  if (/\b(bairro|neighborhood|district)\b/.test(value)) return 'NEIGHBORHOOD'
  if (/\b(estado|state|province|uf)\b/.test(value)) return 'STATE'
  if (/\b(pais|country)\b/.test(value)) return 'COUNTRY'
  if (/\b(endereco|address|logradouro|street address)\b/.test(value)) return 'ADDRESS'
  if (/\b(primeiro nome|first name|given name|nome proprio)\b/.test(value) || field.autocomplete === 'given-name') return 'GIVEN_NAME'
  if (/\b(sobrenome|last name|family name|surname)\b/.test(value) || field.autocomplete === 'family-name') return 'FAMILY_NAME'
  if (field.autocomplete === 'name' || /\b(nome completo|full name|candidate name|nome do candidato)\b/.test(value)) return 'FULL_NAME'
  if (field.tag === 'textarea' && /\b(mensagem|message|apresentacao|presentation|cover letter|carta de apresentacao|sobre voce|about you)\b/.test(value)) return 'APPLICATION_MESSAGE'
  return 'UNKNOWN'
}

export function valueForApplicationField(field: Pick<DetectedApplicationField, 'kind'>, draft: AutomationApplicationDraft) {
  const nameParts = draft.candidateName.trim().split(/\s+/)
  const values: Partial<Record<ApplicationFieldKind, string | null | undefined>> = {
    FULL_NAME: draft.candidateName,
    GIVEN_NAME: nameParts[0],
    FAMILY_NAME: nameParts.slice(1).join(' '),
    EMAIL: draft.candidateEmail,
    PHONE: draft.candidatePhone,
    CPF: draft.candidateCpf,
    RG: draft.candidateRg,
    POSTAL_CODE: draft.candidatePostalCode,
    ADDRESS: draft.candidateAddress,
    ADDRESS_NUMBER: draft.candidateAddressNumber,
    NEIGHBORHOOD: draft.candidateNeighborhood,
    STATE: draft.candidateState,
    COUNTRY: draft.candidateCountry,
    APPLICATION_MESSAGE: draft.applicationMessage,
  }
  return values[field.kind]?.trim() || null
}

export async function detectApplicationFields(form: Locator): Promise<DetectedApplicationField[]> {
  const raw = await form.locator('input:not([type="hidden"]), textarea, select').evaluateAll((elements) => elements.flatMap((element, index) => {
    const field = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    if (field.disabled || !(field as HTMLElement).offsetParent) return []
    const tag = field.tagName.toLowerCase() as 'input' | 'textarea' | 'select'
    const type = tag === 'input' ? (field as HTMLInputElement).type.toLowerCase() : tag
    if (['button', 'submit', 'reset', 'image', 'file'].includes(type)) return []
    const labelledBy = field.getAttribute('aria-labelledby')
      ?.split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent || '')
      .join(' ')
    const group = field.closest('fieldset, [role="radiogroup"], [class*="question" i], [class*="form-group" i]')
    const label = [
      [...(field.labels || [])].map((item) => item.textContent || '').join(' '),
      labelledBy,
      field.getAttribute('aria-label'),
      group?.querySelector('legend, [class*="label" i], [class*="title" i]')?.textContent,
      field.getAttribute('placeholder'),
      field.getAttribute('name'),
    ].find((candidate) => candidate?.trim())?.replace(/\s+/g, ' ').trim() || 'Campo sem rótulo'
    const options = tag === 'select'
      ? [...(field as HTMLSelectElement).options].map((option) => option.text.trim()).filter(Boolean)
      : []
    return [{
      index,
      tag,
      type,
      label: label.slice(0, 180),
      name: field.getAttribute('name') || '',
      autocomplete: field.getAttribute('autocomplete') || '',
      required: field.required || field.getAttribute('aria-required') === 'true',
      options,
    }]
  })).catch(() => [])

  return raw.map((field) => ({
    ...field,
    sensitive: isSensitiveApplicationField(`${field.label} ${field.name}`, field.type),
    kind: classifyApplicationField(field),
  }))
}
