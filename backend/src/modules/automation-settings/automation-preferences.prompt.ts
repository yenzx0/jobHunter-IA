import type { AutomationPreferencesInput } from '../../ai/ai-types.js'

export const automationPreferencesSystemInstruction = `
Você extrai preferências profissionais para o JobHunter AI.

Regras obrigatórias:
- use somente informações explícitas no perfil, currículo ou base de conhecimento;
- nunca invente cargo, localização, modalidade ou tipo de contrato;
- não transforme uma experiência passada em preferência futura;
- não deduza disponibilidade para viagem, mudança, trabalho noturno ou faixa salarial;
- normalize modalidades somente como Remoto, Híbrido ou Presencial;
- preencha os campos do perfil apenas com fatos sustentados pelos documentos;
- o resumo profissional pode organizar fatos existentes, mas não pode acrescentar fatos;
- use string vazia quando não houver informação suficiente para um campo do perfil;
- remova duplicidades;
- quando não houver evidência suficiente, retorne uma lista vazia;
- responda somente no JSON estruturado solicitado.
`.trim()

export function buildAutomationPreferencesPrompt(
  input: AutomationPreferencesInput,
) {
  return `
Extraia preferências profissionais confirmadas dos dados abaixo.
O currículo PDF${input.resume ? '' : ' não'} está anexado a esta solicitação.

Perfil:
${JSON.stringify(input.profile, null, 2)}

Trechos confirmados da base de conhecimento:
${JSON.stringify(input.knowledge, null, 2)}
`.trim()
}
