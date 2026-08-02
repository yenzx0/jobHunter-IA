# JobHunter AI

Aplicação pessoal para descobrir vagas, comparar oportunidades com o perfil profissional e acompanhar candidaturas. O projeto usa Vue 3 no frontend, Node.js/Express no backend, Prisma/MySQL para persistência, Gemini + RAG para análise, Tavily para descoberta pública e Playwright para tentativas assistidas de candidatura.

## Funcionalidades

- Central IA minimalista com busca por palavra-chave e pendências acumulativas;
- busca de até 30 vagas abertas por execução;
- pesquisa limitada às plataformas com sessão `CONNECTED` no perfil;
- processamento sequencial das candidaturas em lotes de até 5 vagas;
- filtro de páginas genéricas, vagas encerradas, expiradas ou sem candidatura disponível;
- identificação de cargo, empresa, plataforma, link e score de compatibilidade;
- análise com Gemini e contexto profissional recuperado pelo RAG;
- seleção de currículo e preparação de respostas;
- preenchimento assistido com Playwright usando sessão autenticada criptografada;
- pendências com erro, explicação, ação necessária e última tentativa;
- estrela para enviar uma pendência para **Vagas salvas**;
- candidatura confirmada movida para **Candidaturas**;
- vagas descartadas não voltam a ser recomendadas;
- perfil profissional, currículo PDF, documentos RAG e respostas aprovadas;
- auditoria sanitizada sem expor senha, cookies, tokens ou currículo.

## Fluxo da Central IA

```text
Palavra-chave
    ↓
Plataformas conectadas no Perfil
    ↓
Tavily localiza até 30 vagas públicas abertas
    ↓
Backend filtra, identifica a empresa e deduplica
    ↓
Gemini + RAG analisam vaga, perfil e currículo
    ↓
Playwright tenta candidaturas em lotes de até 5
    ↓
Confirmada → Candidaturas
Pendente   → Central IA
Salva      → Vagas salvas
Descartada → não aparece novamente
```

Uma candidatura só recebe `SUBMITTED_AUTOMATICALLY` quando o site apresenta uma confirmação verificável. Um clique isolado no botão de envio não é considerado confirmação.

## Plataformas

As conexões são administradas em **Meu perfil → Plataformas conectadas**:

- LinkedIn;
- Gupy;
- Indeed;
- Vagas.com;
- Catho;
- InfoJobs;
- Glassdoor;
- TOTVS.

O login é feito manualmente em uma janela visível. CAPTCHA e autenticação em duas etapas devem ser resolvidos pelo usuário e nunca são contornados. A aplicação armazena a sessão criptografada, não a senha da plataforma.

Algumas plataformas podem rejeitar navegadores automatizados, exigir uma conta específica por portal ou alterar seus formulários. Nesses casos, a vaga permanece em Pendentes com a ação manual necessária.

## Tecnologias

### Frontend

- Vue 3;
- TypeScript;
- Vue Router;
- Vite;
- Vitest;
- CSS responsivo.

### Backend

- Node.js e Express;
- TypeScript;
- Prisma ORM e MySQL;
- Google Gemini;
- Tavily;
- Playwright;
- Zod;
- JWT e bcrypt;
- AES-256-GCM para sessões das plataformas.

## Requisitos

- Node.js 24.12 ou superior;
- npm;
- MySQL 8;
- Chromium do Playwright;
- chaves válidas do Gemini e Tavily.

## Configuração

Crie `backend/.env` com os valores locais. Nunca publique esse arquivo.

```env
DATABASE_HOST="localhost"
DATABASE_PORT="3306"
DATABASE_USER="root"
DATABASE_PASSWORD="sua-senha"
DATABASE_NAME="jobhunter_ai"

JWT_SECRET="uma-chave-jwt-longa"
GEMINI_API_KEY="sua-chave-gemini"
GEMINI_MODEL="gemini-3.5-flash-lite"
GEMINI_EMBEDDING_MODEL="gemini-embedding-001"
GEMINI_TIMEOUT_MS="120000"

TAVILY_API_KEY="sua-chave-tavily"
TAVILY_TIMEOUT_MS="30000"

PLATFORM_SESSION_ENCRYPTION_KEY="uma-chave-segura-de-32-caracteres"
PLATFORM_CONNECTION_TIMEOUT_MS="300000"
INTERACTIVE_PLATFORM_LOGIN_ENABLED="true"

MAX_APPLICATIONS_PER_DAY="10"
MIN_COMPATIBILITY_SCORE="60"
PORT="3333"
```

`PLATFORM_SESSION_ENCRYPTION_KEY` deve representar 32 bytes. Cookies e tokens descriptografados nunca são enviados ao frontend.

## Instalação

Backend:

```powershell
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate
npx playwright install chromium
npm run dev
```

Frontend, em outro terminal:

```powershell
cd frontend
npm install
npm run dev
```

Endereços locais:

- frontend: `http://localhost:5173`;
- backend: `http://localhost:3333`;
- diagnóstico: `http://localhost:3333/api/health`.

## Validação

Backend:

```powershell
cd backend
npm run type-check
npm test
npm run build
npm run prisma:generate
```

Frontend:

```powershell
cd frontend
npm run type-check
npx vitest run
npm run build
```

Estado validado nesta versão:

- 71 testes do backend aprovados;
- 17 testes do frontend aprovados;
- type-check e build aprovados nos dois projetos;
- Prisma Client gerado com sucesso.

Os testes automatizados não enviam candidaturas reais nem chamam o Gemini com dados reais.

## Segurança e limites

- senhas do JobHunter são protegidas com bcrypt;
- rotas privadas usam JWT e isolamento por usuário;
- sessões externas são criptografadas com AES-256-GCM;
- senhas das plataformas não são armazenadas como método de conexão;
- CAPTCHA, 2FA e mecanismos antibot não são contornados;
- dados sensíveis não entram nos logs de auditoria;
- a disponibilidade de uma vaga pode mudar depois da descoberta;
- o runner interrompe o processo quando não consegue confirmar o resultado real.

## Estrutura

```text
jobHunter IA/
├── frontend/    # Vue 3, telas, componentes e cliente da API
├── backend/     # Express, Prisma, Gemini, Tavily, RAG e Playwright
└── README.md
```
