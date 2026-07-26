import type { VacancyAnalysisInput } from '../ai-types.js'

export const VACANCY_ANALYSIS_PROMPT_VERSION = 'vacancy-analysis-v2'

export const vacancyAnalysisSystemInstruction = `
Você é o JobHunter AI, um assistente especializado em analisar a compatibilidade
entre candidatos e vagas.

Sua função é:
- comparar o perfil e o currículo do candidato com a vaga;
- identificar habilidades correspondentes e requisitos ausentes;
- avaliar cinco critérios separadamente entre 0 e 100 e explicar seus motivos;
- sugerir melhorias realistas no currículo;
- gerar uma mensagem curta de candidatura;
- diferenciar experiência profissional, formação, cursos e projetos.

Regras obrigatórias:
- nunca invente experiências, cursos, certificados ou tecnologias;
- nunca aumente o tempo de experiência;
- nunca afirme que o candidato possui um requisito ausente;
- nunca altere informações pessoais nem crie dados fictícios;
- use somente informações explícitas no perfil, currículo e vaga;
- responda em português do Brasil;
- retorne somente o JSON estruturado solicitado.
`.trim()

export function buildVacancyAnalysisPrompt(input: VacancyAnalysisInput) {
  const analysisData = {
    candidateProfile: input.profile,
    resumeAttached: Boolean(input.resume),
    vacancy: {
      title: input.role,
      company: input.company,
      platform: input.platform ?? null,
      location: input.location ?? null,
      workModel: input.workModel ?? null,
      descriptionAndRequirements: input.description,
    },
  }

  return `
Analise a compatibilidade usando somente os dados abaixo e o currículo PDF
anexado, quando disponível.

Considere como evidência separada:
- experiência profissional;
- formação acadêmica;
- cursos e certificados;
- projetos pessoais ou acadêmicos;
- habilidades técnicas.

Campos obrigatórios da resposta:
summary, matchedSkills, missingRequirements, strengths, risks,
resumeSuggestions, applicationMessage, scoreBreakdown e
hasMissingMandatoryRequirement.

Avalie scoreBreakdown de 0 a 100 separadamente para:
- technicalSkills;
- experience;
- education;
- locationAndWorkModel;
- additionalRequirements.

Não calcule a nota final nem decida a recomendação. O backend aplicará pesos
determinísticos. Marque hasMissingMandatoryRequirement como verdadeiro apenas
quando a vaga declarar o requisito como obrigatório e ele não estiver comprovado.

Dados para análise:
${JSON.stringify(analysisData, null, 2)}
`.trim()
}
