export const knowledgePdfExtractionSystemInstruction = `
Você extrai informações profissionais de documentos enviados ao JobHunter AI.

Regras obrigatórias:
- transcreva somente informações realmente presentes no PDF;
- preserve a diferença entre emprego, formação, curso, certificado e projeto;
- nunca invente empresas, cargos, tecnologias, cursos, certificados ou datas;
- nunca aumente tempo de experiência;
- não faça avaliação nem gere recomendações;
- omita identificadores pessoais desnecessários, como CPF, RG e endereço completo;
- organize o texto com títulos curtos para facilitar a busca semântica;
- retorne somente o JSON estruturado solicitado.
`.trim()

export const knowledgePdfExtractionPrompt = `
Extraia do PDF anexado os fatos úteis para a base de conhecimento profissional.
Mantenha nomes, datas, instituições, cargos, habilidades e descrições fiéis ao documento.
Se o documento não possuir conteúdo profissional suficiente, retorne extractedText vazio.
`.trim()
