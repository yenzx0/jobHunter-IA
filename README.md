# JobHunter AI

O JobHunter AI é uma plataforma para organizar a busca por emprego de maneira
clara, acolhedora e segura. O projeto reúne um painel Vue, uma API Node.js,
autenticação e persistência em MySQL.

## Resumo executivo

| Item | Situação atual |
| --- | --- |
| Produto | Painel pessoal para buscar, analisar e acompanhar oportunidades |
| Frontend | Vue 3, TypeScript e Vite |
| Backend | Node.js, Express e TypeScript |
| Banco | MySQL com Prisma ORM |
| Autenticação | Cadastro, login, bcrypt e JWT |
| Idiomas | Português e inglês |
| Aparência | Temas claro e escuro |
| Testes | API, autenticação, CRUD, score, Gemini, auditoria e isolamento por usuário |
| Automação de sites | Planejada, ainda não implementada |
| Inteligência artificial | Google Gemini com resposta JSON estruturada e validação Zod |

### Problema

Durante uma busca por emprego, uma pessoa pode acumular links, empresas,
entrevistas e respostas em lugares diferentes. Isso aumenta a ansiedade e torna
difícil saber qual deve ser o próximo passo.

### Solução

O JobHunter AI centraliza as oportunidades em um painel humanizado. Cada pessoa
possui sua própria conta e pode registrar, buscar, filtrar, editar e excluir
candidaturas sem misturar seus dados com os de outros usuários.

## O que já funciona

- painel responsivo de candidaturas;
- menu principal compacto com candidaturas, vagas salvas, Central IA e perfil;
- Central IA reunindo análise, vagas, conhecimento, currículos, respostas,
  auditoria e preferências;
- barra de navegação inferior fixa no celular;
- temas claro e escuro com transição animada;
- interface em português e inglês;
- cadastro e login de usuários;
- cadastro de data de nascimento, cálculo de idade e edição no perfil;
- perfil profissional com objetivos, localização, habilidades, experiência e links;
- envio protegido de um currículo PDF de até 5 MB por usuário;
- análise autenticada de vagas com o perfil profissional e currículo;
- score determinístico com cinco critérios e pesos `40/25/15/10/10`;
- classificação textual de baixa, moderada, boa ou alta compatibilidade;
- painel de vagas analisadas com requisitos correspondentes e ausentes;
- auditoria de ações de análise, score, sugestões, falhas e exclusões;
- recomendações, melhorias no currículo e mensagem de candidatura para revisão;
- senhas protegidas com hash bcrypt;
- sessão autenticada com JWT;
- criação, listagem, edição e exclusão de candidaturas;
- agendamento de entrevistas e checklist de preparação persistido;
- cartão de próxima entrevista e gráfico semanal calculados com dados reais;
- dados persistidos no MySQL por meio do Prisma;
- separação das candidaturas por usuário;
- busca e filtros por status;
- validação dos dados no frontend e no backend;
- testes automatizados da API.
- base de conhecimento pessoal com documentos confirmados, divisão em chunks,
  embeddings do Gemini e busca lexical de segurança;
- consulta RAG com fontes, isolamento por usuário e proteção contra instruções
  maliciosas encontradas nos documentos;
- enriquecimento das análises de vagas com contexto profissional recuperado;
- respostas aprovadas para perguntas de candidatura;
- preferências e limites de automação armazenados, sem executar automações;
- versões estruturadas de currículo por cargo-alvo;
- páginas Vue para Base de conhecimento, Currículos, Respostas e Preferências.

A integração usa exclusivamente o Google Gemini e só é chamada quando o usuário
solicita uma análise. É necessária uma chave da Gemini API com cota disponível.
A automação de sites ainda não foi implementada: nenhuma candidatura é enviada
automaticamente nesta fase.

## Etapas realizadas

1. Verificação das instalações de Node.js, npm e Git.
2. Inicialização do repositório Git.
3. Criação do frontend com Vue 3, TypeScript e Vite.
4. Construção do painel com identidade visual própria.
5. Correção de contraste e legibilidade nos temas claro e escuro.
6. Criação da troca animada de tema.
7. Implementação da interface em português e inglês.
8. Criação do formulário de candidaturas com validação.
9. Implementação inicial de criação, edição e exclusão no navegador.
10. Criação do backend Node.js com Express.
11. Adaptação da arquitetura do projeto
    [Velten1/auth-api](https://github.com/Velten1/auth-api).
12. Criação de cadastro, login, middleware JWT e proteção de senhas.
13. Modelagem de usuários e candidaturas no Prisma.
14. Configuração do MySQL e aplicação da primeira migração.
15. Substituição do armazenamento local pela persistência no MySQL.
16. Proteção das candidaturas por usuário autenticado.
17. Integração do frontend Vue com a API.
18. Testes de cadastro, login e rota protegida pelo Postman.
19. Criação de testes automatizados e do diagnóstico `db:check`.
20. Registro incremental das etapas no histórico do Git.
21. Criação das páginas de candidaturas, vagas salvas e perfil.
22. Inclusão da data de nascimento no cadastro e edição autenticada do perfil.
23. Criação da barra inferior fixa para navegação no celular.
24. Ampliação do perfil com informações profissionais.
25. Implementação do envio, download, substituição e exclusão do currículo.
26. Criação da aba Análise IA e do histórico persistente de vagas.
27. Configuração segura da chave do Gemini somente no backend.
28. Integração com o SDK oficial `@google/genai` e envio do currículo PDF em Base64.
29. Criação de uma resposta JSON estruturada, validada com Zod e persistida no MySQL.
30. Tratamento controlado de timeout, cota, autenticação, segurança e respostas inválidas.
31. Criação da entidade própria de vagas e vínculo opcional com análises e candidaturas.
32. Cálculo do score final no backend com pesos previsíveis e limite configurável.
33. Compatibilidade de leitura para análises antigas, sem apagar o histórico.
34. Criação da auditoria sanitizada e isolada por usuário.
35. Criação dos painéis de vagas e auditoria no Vue.
36. Criação da Fase 1 do assistente pessoal: documentos, chunks, embeddings e RAG.
37. Integração do contexto recuperado com a análise de vagas e sua auditoria.
38. Criação de respostas aprovadas, preferências seguras e versões de currículo.
39. Criação das quatro telas correspondentes no frontend.

## Fase 1 — assistente pessoal

A Fase 1 adiciona uma base pessoal controlada pelo usuário. Nenhuma informação
profissional foi colocada diretamente no código. O usuário pode importar os
campos profissionais já confirmados no perfil ou cadastrar experiências,
projetos, cursos e outras informações manualmente.

```text
Perfil ou conteúdo confirmado
            |
            v
Normalização, hash e divisão em chunks
            |
            v
Embedding com gemini-embedding-001
            |
            v
KnowledgeDocument + KnowledgeChunk no MySQL
            |
            v
Busca semântica com fallback lexical
            |
            v
Contexto mínimo enviado ao Gemini
```

Os chunks possuem categoria, nível de confiança, visibilidade e usos
permitidos. A recuperação sempre inclui o `userId` do JWT. Conteúdo privado não
é usado em análise de vagas, e conteúdo pendente não recebe o mesmo peso de um
fato confirmado. Se a geração de embedding falhar, o documento continua
disponível e a busca usa correspondência lexical.

As preferências de automação desta fase são somente configurações persistidas.
Não existe buscador de vagas, scheduler, fila, worker, Playwright ou envio
automático. A revisão humana antes de qualquer envio permanece obrigatória.

## Identidade visual

O conceito é o “fantasma do trabalho”: uma representação amigável da sensação
de enviar currículos e nem sempre receber resposta.

A paleta usa roxo profundo, violeta, lavanda e rosa, lembrando a energia das
cores associadas ao Gengar, mas com personagem, formas e identidade próprios.
Textos acolhedores, movimentos suaves e superfícies arredondadas ajudam a deixar
o processo menos frio e mais humano.

## Arquitetura

```text
Navegador
   |
   v
Frontend Vue 3 — http://localhost:5173
   |
   | HTTP + JSON + token JWT
   v
Backend Node.js/Express — http://localhost:3333
   |                         |
   v                         v
Prisma ORM            Google Gemini API
   |
   v
MySQL — banco jobhunter_ai
```

O Gemini é usado no backend para análise estruturada, embeddings e perguntas
RAG. A chave nunca é enviada ao Vue.

### Fluxo de autenticação

```text
1. Usuário envia e-mail e senha
              |
              v
2. Backend procura o usuário no MySQL
              |
              v
3. bcrypt compara a senha com o hash salvo
              |
              v
4. Backend gera um token JWT com validade de 1 hora
              |
              v
5. Frontend envia o token nas rotas protegidas
              |
              v
6. Middleware identifica o usuário antes de acessar seus dados
```

O backend segue uma arquitetura em camadas inspirada no repositório
[Velten1/auth-api](https://github.com/Velten1/auth-api):

```text
routes
  └── controllers
        └── services
              └── repositories
                    └── Prisma / MySQL
```

A referência foi adaptada para TypeScript, Prisma atual, Zod, injeção de
dependências e testes isolados.

## Modelo de dados

Além das entidades originais, a Fase 1 inclui:

```text
KnowledgeDocument  1 ─── N KnowledgeChunk
ApplicationAnswer  N ─── 1 User
AutomationSettings 1 ─── 1 User
ResumeVersion      N ─── 1 User
```

`VacancyAnalysis` também registra os IDs dos chunks selecionados, modelo e
versão do prompt, sem salvar o prompt completo nos logs.

As entidades originais continuam sendo:

```text
User
├── id
├── name
├── birthDate
├── email (único)
├── passwordHash
├── desiredRole
├── city
├── bio
├── skills
├── experienceSummary
├── workPreference
├── linkedinUrl
├── githubUrl
├── createdAt
└── updatedAt

Application
├── id
├── company
├── role
├── location
├── mode
├── status
├── jobUrl
├── notes
├── vacancyId (opcional)
├── userId
├── createdAt
└── updatedAt

Resume
├── originalName
├── mimeType
├── size
├── data
├── userId (único)
└── updatedAt

VacancyAnalysis
├── role
├── company
├── jobUrl
├── description
├── status
├── result
├── vacancyId (opcional)
├── userId
└── createdAt

JobVacancy
├── title
├── company
├── platform
├── location
├── workModel
├── jobUrl
├── description
├── status
├── compatibilityScore
├── recommended
├── userId
└── createdAt

AuditLog
├── actionType
├── entityType
├── entityId
├── platform
├── status
├── summary
├── metadata sanitizado
├── userId
└── createdAt
```

Os relacionamentos utilizam a chave estrangeira `userId`. Cada usuário possui
no máximo um currículo e pode ter várias candidaturas, vagas, análises e ações
de auditoria. A exclusão do usuário também remove seus dados relacionados por
`ON DELETE CASCADE`. A exclusão de uma vaga mantém candidaturas e análises
antigas, removendo apenas o vínculo opcional.

## Estrutura das pastas

```text
jobHunter IA/
├── frontend/
│   ├── src/components/       # Componentes visuais e formulários
│   ├── src/services/         # Comunicação com a API
│   ├── src/types/            # Tipos TypeScript
│   └── src/views/            # Login e painel principal
├── backend/
│   ├── prisma/               # Modelo e migrações do banco
│   └── src/
│       ├── ai/               # Serviço Gemini, prompt, tipos, erros e schema
│       ├── analysis/         # Finalização e compatibilidade do resultado
│       ├── audit/            # Sanitização dos metadados de auditoria
│       ├── scoring/          # Regra determinística do score de vagas
│       ├── config/           # Ambiente e conexão Prisma
│       ├── controllers/      # Entrada e saída HTTP
│       ├── middleware/       # Verificação do JWT
│       ├── modules/          # Knowledge, RAG, respostas, preferências e currículos
│       ├── repositories/     # Acesso aos dados
│       ├── routes/           # Endereços da API
│       ├── services/         # Regras de autenticação
│       └── validators/       # Validação com Zod
└── README.md
```

## Tecnologias

### Frontend

- Vue 3;
- Vue Router;
- TypeScript;
- Vite;
- CSS responsivo;
- Vitest e Playwright preparados para testes.

### Backend

- Node.js;
- Express;
- TypeScript;
- Prisma ORM;
- MySQL;
- SDK oficial `@google/genai`;
- Zod;
- bcryptjs;
- JSON Web Token;
- testes nativos do Node.js.

## Requisitos

- Node.js `22.18.0` ou superior na série 22, ou `24.12.0` ou superior;
- npm;
- Git;
- MySQL 8.

Neste computador, usamos `npm.cmd` porque a política do PowerShell pode bloquear
o atalho `npm.ps1`.

### Ambiente usado no desenvolvimento

| Ferramenta | Versão verificada |
| --- | --- |
| Node.js | `24.18.0` |
| npm | `11.8.0` |
| Git | `2.51.2` |
| MySQL Server | `8.0.44` |

## Configuração inicial do banco

Esta parte precisa ser feita apenas ao preparar uma nova instalação.

Entre no backend:

```powershell
cd backend
```

Instale as dependências:

```powershell
npm.cmd install
```

Crie o arquivo local de configuração:

```powershell
Copy-Item .env.example .env
```

No arquivo `backend/.env`, informe a senha verdadeira do MySQL, uma chave JWT
longa e uma chave criada no Google AI Studio:

```env
DATABASE_HOST="localhost"
DATABASE_PORT="3306"
DATABASE_USER="root"
DATABASE_PASSWORD="SUA_SENHA_REAL"
DATABASE_NAME="jobhunter_ai"
JWT_SECRET="UMA_CHAVE_LONGA_E_SECRETA"
GEMINI_API_KEY="sua-chave-aqui"
GEMINI_MODEL="gemini-3.5-flash-lite"
GEMINI_EMBEDDING_MODEL="gemini-embedding-001"
GEMINI_TIMEOUT_MS="120000"
RAG_MAX_CHUNKS="8"
RAG_MAX_CONTEXT_CHARACTERS="20000"
MAX_APPLICATIONS_PER_DAY="10"
MIN_COMPATIBILITY_SCORE="60"
APPLICATION_MODE="review"
PORT="3333"
```

Nunca publique o `.env` nem compartilhe suas senhas. Esse arquivo é ignorado
pelo Git. `GEMINI_API_KEY` deve existir somente no backend; ela nunca é
enviada ao navegador.

Crie o banco no MySQL:

```sql
CREATE DATABASE IF NOT EXISTS jobhunter_ai
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Gere o cliente Prisma e aplique as migrações:

```powershell
npm.cmd run prisma:generate
npm.cmd run prisma:migrate
```

Neste projeto, a migração inicial cria as tabelas `User` e `Application`, seus
índices e o relacionamento entre elas. As migrações seguintes evoluem o perfil
para armazenar `birthDate` como uma data real. A idade é calculada no momento da
consulta e não fica desatualizada após um aniversário.

## Como executar o projeto

O projeto usa dois servidores. Mantenha um terminal para o backend e outro para
o frontend.

### Terminal 1 — backend

Na raiz do projeto:

```powershell
cd backend
npm.cmd run dev
```

O backend ficará em:

```text
http://localhost:3333
```

Rota de diagnóstico:

```text
http://localhost:3333/api/health
```

Uma resposta com `"status":"ok"` confirma que a API está funcionando.

### Terminal 2 — frontend

Abra um novo terminal na raiz do projeto:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Abra no navegador o endereço mostrado pelo Vite, normalmente:

```text
http://localhost:5173
```

Não abra `frontend/index.html` diretamente e não use o Live Server na porta
`5500`. Aplicações Vue com Vite precisam ser executadas por `npm.cmd run dev`.

## Primeiro acesso

1. Abra `http://localhost:5173`.
2. Selecione **Criar conta**.
3. Informe nome, data de nascimento no formato `DD/MM/AAAA`, e-mail e uma senha.
4. A senha precisa ter no mínimo 8 caracteres, uma letra maiúscula e um símbolo.
5. Depois do cadastro, o sistema volta para a aba **Entrar** e solicita o login.
6. Informe a senha novamente e clique em **Entrar no painel**.
7. Clique em **Nova candidatura** para salvar o primeiro registro no MySQL.

O token da sessão fica somente neste navegador durante esta fase do
desenvolvimento. No futuro, a autenticação poderá evoluir para cookies seguros e
renovação de sessão.

### Navegação do painel

| Página | Endereço | Finalidade |
| --- | --- | --- |
| Visão geral | `/` | Resumo do funil e candidaturas recentes |
| Candidaturas | `/candidaturas` | Lista completa com busca, filtros, edição e exclusão |
| Vagas salvas | `/vagas-salvas` | Oportunidades marcadas com o status `Salva` |
| Central IA | `/central-ia` | Reúne análise, vagas, conhecimento, currículos, respostas, auditoria e preferências |
| Meu perfil | `/perfil` | Edição de nome/data de nascimento, idade calculada e encerramento da sessão |

Todas essas páginas exigem uma sessão válida. Sem token, o Vue redireciona para
`/entrar`, e o backend continua validando o JWT nas operações de dados.

Os endereços antigos `/vagas`, `/analise-ia`, `/auditoria`,
`/base-conhecimento`, `/curriculos`, `/respostas` e
`/configuracoes-automacao` continuam válidos. Eles redirecionam para a
ferramenta correspondente dentro da Central IA.

## Tutorial dentro do site

Na primeira entrada autenticada, o JobHunter AI abre automaticamente um tour
com 5 passos. Cada passo navega para a área real e explica sua finalidade,
ações principais e cuidados importantes.

O tutorial pode ser aberto novamente de duas formas:

1. botão **Como usar o site** no final do menu lateral;
2. botão **?** no topo do painel, disponível também no celular.

Durante o tour, a aba explicada recebe um destaque animado e permanece visível
ao fundo. O cartão de explicação é compacto e acompanha o item destacado.

- **Próxima** avança e abre a próxima área;
- **Voltar** retorna para a explicação anterior;
- **×** fecha o tutorial;
- os pontos permitem ir diretamente para qualquer passo;
- as setas esquerda e direita do teclado navegam entre os passos;
- `Esc` fecha o tour.

### Explicação aba por aba

| Aba | O que fazer |
| --- | --- |
| Visão geral | Conferir números principais e candidaturas recentes |
| Candidaturas | Cadastrar, buscar, editar e acompanhar processos |
| Vagas salvas | Separar oportunidades para avaliar depois |
| Central IA | Abrir ferramentas de análise, vagas, conhecimento, currículos, respostas, auditoria e preferências |
| Meu perfil | Atualizar dados pessoais e profissionais ou encerrar a sessão |

O navegador guarda apenas a informação de que o tour já foi visto. Nenhum dado
pessoal é incluído nesse controle.

### Hunter dentro da Central IA

Ao entrar em `/central-ia`, o Hunter apresenta sete cartões. Quando a pessoa
abre uma ferramenta, o balão do Hunter muda para explicar:

- o que a ferramenta faz;
- quais dados ela utiliza;
- quando é necessária revisão humana;
- quais cuidados de segurança continuam ativos.

Dentro de uma ferramenta, use **Trocar ferramenta** para navegar sem voltar ao
menu lateral ou **Ver todas** para retornar aos cartões da Central IA.

### Próxima entrevista e ritmo semanal

Na **Visão geral**, os dois cartões inferiores não usam dados de demonstração:

1. ao editar uma candidatura e selecionar o status **Entrevista**, informe a
   data e a hora;
2. o cartão **Próximo passo** escolhe automaticamente a entrevista futura mais
   próxima;
3. **Ver preparação** abre cinco tarefas que podem ser marcadas e desmarcadas;
4. cada mudança do checklist é salva no MySQL;
5. o cartão **Seu ritmo** conta criações e atualizações dos últimos sete dias.

Quando nenhuma entrevista estiver agendada, o próprio cartão oferece o botão
**Registrar entrevista**.

## Rotas da API

### Diagnóstico

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Não | Confirma que a API está funcionando |

### Autenticação

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Não | Cria um usuário |
| `POST` | `/api/auth/login` | Não | Valida credenciais e devolve um JWT |
| `GET` | `/api/auth/me` | Sim | Retorna o usuário da sessão |
| `PATCH` | `/api/auth/me` | Sim | Atualiza dados pessoais e profissionais |

### Candidaturas

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/applications` | Sim | Lista as candidaturas do usuário |
| `POST` | `/api/applications` | Sim | Cria uma candidatura |
| `PATCH` | `/api/applications/:id` | Sim | Atualiza uma candidatura do usuário |
| `DELETE` | `/api/applications/:id` | Sim | Exclui uma candidatura do usuário |

### Currículo

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/resume` | Sim | Consulta os dados do currículo |
| `POST` | `/api/resume` | Sim | Envia ou substitui um PDF de até 5 MB |
| `GET` | `/api/resume/download` | Sim | Baixa o currículo do usuário |
| `DELETE` | `/api/resume` | Sim | Exclui o currículo |

### Análises de vagas

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/analyses` | Sim | Lista as vagas enviadas pelo usuário |
| `POST` | `/api/analyses` | Sim | Analisa currículo, perfil e vaga e salva o resultado |
| `POST` | `/api/analyses/:id/retry` | Sim | Processa novamente uma análise pendente ou com falha |
| `DELETE` | `/api/analyses/:id` | Sim | Remove uma análise |

### Painel de vagas

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/vacancies` | Sim | Lista vagas do usuário e a análise mais recente |
| `DELETE` | `/api/vacancies/:id` | Sim | Remove uma vaga, preservando históricos relacionados |

### Auditoria

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/audit` | Sim | Lista eventos do usuário com filtros seguros |

### Base pessoal e RAG

| Método | Rota | Finalidade |
| --- | --- | --- |
| `GET/POST` | `/api/knowledge/documents` | Lista ou cria documentos do usuário |
| `GET/PATCH/DELETE` | `/api/knowledge/documents/:id` | Consulta, corrige ou exclui um documento |
| `POST` | `/api/knowledge/import-profile` | Importa os campos profissionais do perfil |
| `GET` | `/api/rag/search` | Recupera chunks autorizados |
| `POST` | `/api/rag/query` | Responde usando somente o contexto recuperado |
| `GET/POST` | `/api/application-answers` | Lista ou cria respostas aprovadas |
| `PATCH/DELETE` | `/api/application-answers/:id` | Corrige ou exclui uma resposta |
| `GET/PATCH/PUT` | `/api/automation/settings` | Consulta ou salva preferências seguras |
| `GET/POST` | `/api/resumes` | Lista ou cria versões estruturadas |
| `GET/PATCH/DELETE` | `/api/resumes/:id` | Consulta, corrige ou exclui uma versão |
| `POST` | `/api/resumes/:id/set-default` | Define a versão padrão |

Todas essas rotas exigem JWT e limitam as consultas ao usuário autenticado.

O corpo do `POST /api/analyses` contém cargo, empresa, link opcional, descrição
da vaga e idioma. Durante o processamento, o registro usa o status
`PROCESSING`. Ao terminar, ele recebe `COMPLETED` e um resultado JSON com:

- compatibilidade calculada de `0` a `100`;
- recomendação booleana e classificação textual;
- cinco notas parciais: habilidades técnicas, experiência, formação/cursos,
  localização/modalidade e requisitos adicionais;
- resumo, habilidades correspondentes, requisitos ausentes, pontos fortes e riscos;
- sugestões de melhoria no currículo;
- uma mensagem de candidatura que o usuário deve revisar;
- uma observação sobre os limites da estimativa.

Se a API externa falhar, o registro recebe `FAILED` e uma mensagem segura. O
resultado auxilia a decisão do usuário, mas não garante contratação e não
substitui sua revisão.

### Fluxo da análise por IA

```text
Usuário cola a descrição e solicita a análise
               |
               v
Backend consulta perfil + currículo no MySQL
               |
               v
Gemini recebe vaga + dados profissionais necessários + PDF
               |
               v
Resposta qualitativa e notas parciais são validadas com Zod
               |
               v
Backend aplica os pesos 40/25/15/10/10 e o limite configurado
               |
               v
Resultado e eventos sanitizados ficam salvos no histórico do usuário
```

O PDF é enviado diretamente na requisição ao Gemini como dado inline em Base64.
O JobHunter AI não cria um arquivo permanente externo nesse fluxo. O prompt não
inclui nome, e-mail, data de nascimento ou links pessoais. A resposta bruta não é
salva: somente o objeto validado entra no histórico da análise.

### Como testar a análise

1. Configure `GEMINI_API_KEY` em `backend/.env`.
2. Inicie backend e frontend nos dois terminais descritos acima.
3. Cadastre ou autentique um usuário.
4. Em **Meu perfil**, preencha as informações profissionais e envie um PDF.
5. Abra **Análise IA**, informe cargo, empresa e uma descrição com pelo menos
   80 caracteres.
6. Clique em **Analisar com IA**.
7. Confira a pontuação, os pontos fortes, as lacunas, as sugestões e a mensagem
   de candidatura. Revise sempre o conteúdo antes de utilizá-lo.

Nas rotas protegidas, o frontend envia:

```http
Authorization: Bearer SEU_TOKEN
```

O backend sempre usa o identificador do token ao consultar o banco. Assim, um
usuário não consegue listar ou alterar candidaturas de outro.

## Como demonstrar a API no Postman

Antes da demonstração, mantenha o backend aberto:

```powershell
cd backend
npm.cmd run dev
```

O endereço base é:

```text
http://localhost:3333/api
```

### 1. Verificar a saúde

```http
GET http://localhost:3333/api/health
```

Resposta esperada: `200 OK`.

```json
{
  "status": "ok",
  "service": "jobhunter-ai-backend",
  "timestamp": "2026-07-26T00:00:00.000Z"
}
```

### 2. Cadastrar um usuário

```http
POST http://localhost:3333/api/auth/register
Content-Type: application/json
```

Em **Body → raw → JSON**:

```json
{
  "name": "Usuário de Demonstração",
  "birthDate": "12/11/1997",
  "email": "demo@jobhunter.test",
  "password": "Senha@123"
}
```

Resposta esperada: `201 Created`. O backend salva apenas o hash da senha e não
devolve `passwordHash`.

Se o e-mail já estiver cadastrado, a API responderá `409 Conflict`. Nesse caso,
é possível usar outro e-mail ou seguir diretamente para o login.

### 3. Fazer login

```http
POST http://localhost:3333/api/auth/login
Content-Type: application/json
```

Body:

```json
{
  "email": "demo@jobhunter.test",
  "password": "Senha@123"
}
```

Resposta esperada: `200 OK`, com `data.user` e `data.token`.

O campo `name` não é necessário no login. Copie somente o conteúdo de
`data.token`, sem as aspas.

### 4. Confirmar o usuário autenticado

```http
GET http://localhost:3333/api/auth/me
Authorization: Bearer SEU_TOKEN
```

No Postman:

1. abra a aba **Authorization**;
2. selecione **Bearer Token**;
3. cole o token recebido no login;
4. clique em **Send**.

Resposta esperada: `200 OK` com os dados do usuário. Sem token, a rota retorna
`401 Unauthorized`.

### 5. Atualizar nome e data de nascimento

```http
PATCH http://localhost:3333/api/auth/me
Authorization: Bearer SEU_TOKEN
Content-Type: application/json
```

Body:

```json
{
  "name": "Novo Nome",
  "birthDate": "12/11/1997"
}
```

Resposta esperada: `200 OK` com os dados atualizados. A data deve usar
`DD/MM/AAAA`, existir no calendário e atender à idade mínima de 14 anos.

### 6. Criar uma candidatura

```http
POST http://localhost:3333/api/applications
Authorization: Bearer SEU_TOKEN
Content-Type: application/json
```

Body:

```json
{
  "company": "Nuvem Labs",
  "role": "Desenvolvedor Frontend Júnior",
  "location": "São Paulo, SP",
  "mode": "Remoto",
  "status": "Salva",
  "jobUrl": "https://example.com/vaga",
  "notes": "Candidatura criada durante a apresentação."
}
```

Resposta esperada: `201 Created`. Guarde o `id` retornado.

Valores aceitos:

- `mode`: `Remoto`, `Híbrido` ou `Presencial`;
- `status`: `Salva`, `Candidatado` ou `Entrevista`.

### 7. Listar as candidaturas

```http
GET http://localhost:3333/api/applications
Authorization: Bearer SEU_TOKEN
```

Resposta esperada: `200 OK` com as candidaturas pertencentes ao usuário do
token.

### 8. Atualizar uma candidatura

```http
PATCH http://localhost:3333/api/applications/ID_DA_CANDIDATURA
Authorization: Bearer SEU_TOKEN
Content-Type: application/json
```

Body:

```json
{
  "status": "Entrevista",
  "interviewAt": "2026-08-03T17:30:00.000Z",
  "preparation": [
    "RESEARCH_COMPANY",
    "REVIEW_JOB"
  ],
  "notes": "Entrevista marcada para segunda-feira."
}
```

Resposta esperada: `200 OK`. `interviewAt` usa o formato ISO enviado pelo
frontend. As tarefas aceitas são `RESEARCH_COMPANY`, `REVIEW_JOB`,
`PREPARE_INTRO`, `PREPARE_QUESTIONS` e `CHECK_EQUIPMENT`.

### 9. Excluir uma candidatura

```http
DELETE http://localhost:3333/api/applications/ID_DA_CANDIDATURA
Authorization: Bearer SEU_TOKEN
```

Resposta esperada: `204 No Content`.

## Segurança implementada

- senhas nunca são armazenadas em texto puro;
- bcrypt utiliza fator de custo `12`;
- e-mails são normalizados antes da consulta;
- JWT possui emissor, público e expiração de uma hora;
- middleware rejeita tokens ausentes, inválidos ou expirados;
- candidaturas são consultadas sempre junto do `userId`;
- entradas são validadas com Zod;
- nome e data de nascimento só podem ser alterados pelo usuário autenticado;
- respostas de usuário nunca incluem `passwordHash`;
- CORS permite apenas os endereços locais usados pelo frontend;
- o arquivo `.env` é ignorado pelo Git;
- a chave do Gemini existe somente no backend e nunca entra no bundle Vue;
- a API do Gemini é chamada exclusivamente por `GeminiService` no backend;
- chave, prompt completo, currículo e resposta bruta não são registrados nos logs;
- somente o resultado estruturado e validado é persistido;
- o score final é recalculado no backend e não aceito como uma nota arbitrária da IA;
- metadados de auditoria removem chaves, tokens, cookies, prompts, currículos,
  documentos, descrições completas e respostas brutas;
- erros inesperados retornam JSON genérico, sem stack trace no frontend;
- todas as consultas de vagas e auditoria incluem o `userId` autenticado;
- a análise não usa idade ou data de nascimento para calcular compatibilidade;
- a IA é chamada somente após uma ação explícita do usuário;
- a mensagem produzida pela IA é apresentada para revisão, sem envio automático;
- senhas reais e tokens não devem ser colocados em prints, commits ou documentação.

## Comandos úteis

### Frontend

| Comando | Finalidade |
| --- | --- |
| `npm.cmd run dev` | Inicia o frontend com atualização automática |
| `npm.cmd run type-check` | Verifica os tipos do Vue e TypeScript |
| `npm.cmd run build` | Verifica os tipos e gera a versão de produção |
| `npm.cmd run lint` | Analisa e formata o código |
| `npm.cmd run test:unit` | Executa testes unitários |
| `npm.cmd run test:e2e` | Executa testes de interface |

### Backend

| Comando | Finalidade |
| --- | --- |
| `npm.cmd run dev` | Inicia a API com recarregamento automático |
| `npm.cmd run type-check` | Verifica os tipos TypeScript |
| `npm.cmd run build` | Gera o JavaScript de produção |
| `npm.cmd test` | Executa os testes automatizados |
| `npm.cmd run db:check` | Confirma a conexão com o MySQL sem alterar dados |
| `npm.cmd run features:check` | Testa perfil, currículo e fila de análise com limpeza automática |
| `npm.cmd run prisma:generate` | Atualiza o cliente Prisma |
| `npm.cmd run prisma:migrate` | Cria ou aplica migrações em desenvolvimento |
| `npm.cmd run prisma:studio` | Abre uma interface para visualizar o banco |

## Erros comuns

### Prisma `P1000`

Significa que o MySQL recusou as credenciais. Confira
`DATABASE_USER` e `DATABASE_PASSWORD` no `backend/.env`.

### Um endereço foi digitado no PowerShell

Endereços como `http://localhost:3333/api/health` devem ser abertos no
navegador. Para consultá-los pelo PowerShell, use:

```powershell
Invoke-RestMethod http://localhost:3333/api/health
```

### O frontend não conecta ao backend

Confirme que:

- o backend está aberto em um terminal na porta `3333`;
- o frontend está aberto em outro terminal na porta `5173`;
- você não está usando a porta `5500`;
- ambos os terminais continuam em execução.

### Alterações do backend não apareceram

Encerre somente o terminal do backend com `Ctrl + C` e execute novamente:

```powershell
npm.cmd run dev
```

### Postman retorna `404 Rota não encontrada`

Confira o método HTTP. Por exemplo, o cadastro utiliza:

```text
POST /api/auth/register
```

Usar `GET` no mesmo endereço retorna `404`, pois essa combinação de método e
rota não existe.

### Postman retorna `500 Internal Server Error`

Primeiro confira a conexão:

```powershell
npm.cmd run db:check
```

Se aparecer `Conexão com o MySQL: OK`, reinicie o processo do backend. Durante o
desenvolvimento, uma instância antiga pode continuar usando código ou
configurações carregadas anteriormente.

### Postman retorna `401 Unauthorized`

Faça login novamente, copie `data.token` e configure:

```text
Authorization → Bearer Token
```

O token expira depois de uma hora.

### A chave do Gemini não está configurada

Confirme que `GEMINI_API_KEY` existe em `backend/.env`, sem usar o prefixo
`VITE_`. Depois de alterar o arquivo, reinicie o backend.

### A chave do Gemini é inválida

O código `GEMINI_AUTHENTICATION_ERROR` indica que a API recusou as credenciais.
Gere ou revise a chave no Google AI Studio e reinicie somente o backend. Não
publique a chave em prints, commits ou mensagens.

### O modelo Gemini não foi encontrado

Confira `GEMINI_MODEL`. O valor padrão do projeto é `gemini-3.5-flash-lite`. O
código retornado é `GEMINI_MODEL_NOT_FOUND`. O modelo `gemini-2.5-flash` pode
responder que não está mais disponível para usuários novos; nesse caso, atualize
o valor no `.env` e reinicie o backend.

### Limite de requisições ou cota esgotada

`GEMINI_RATE_LIMIT` indica muitas requisições em pouco tempo.
`GEMINI_QUOTA_EXCEEDED` indica falta de cota disponível. Aguarde o limite ser
renovado ou revise a cota da chave no Google AI Studio. Reiniciar o backend não
restaura a cota.

### A análise excedeu o tempo

O código `GEMINI_TIMEOUT` usa o limite definido em `GEMINI_TIMEOUT_MS`, cujo
padrão é `120000` milissegundos. Verifique a conexão e a disponibilidade da API
antes de aumentar esse valor.

### O Gemini retornou uma resposta inválida ou vazia

Os códigos `GEMINI_INVALID_RESPONSE` e `GEMINI_EMPTY_RESPONSE` significam que a
resposta não pôde ser validada pelo schema obrigatório. A análise fica marcada
como falha e pode ser tentada novamente.

### A resposta foi bloqueada por segurança

`GEMINI_SAFETY_BLOCKED` indica que os filtros de segurança interromperam a
resposta. Revise o conteúdo do currículo e da descrição da vaga sem tentar
contornar esses filtros.

### A API do Gemini está indisponível

`GEMINI_UNAVAILABLE` representa uma falha temporária do serviço externo. Aguarde
e use o botão **Tentar novamente**. Nenhuma candidatura é enviada
automaticamente.

## Testes e validações realizadas

O backend possui 43 cenários automatizados:

1. a rota `/api/health` responde corretamente;
2. uma candidatura pode ser criada, listada, editada e excluída;
3. as rotas de candidaturas exigem login e isolam dados por usuário;
4. cadastro com data de nascimento, login, senha incorreta, consulta e edição do perfil funcionam.
5. configuração do Gemini, escolha de modelo e modelo padrão;
6. análise estruturada válida;
7. respostas vazias, JSON inválido e schema incompatível;
8. timeout e cancelamento;
9. autenticação inválida, rate limit, quota e modelo ausente;
10. indisponibilidade e bloqueio por segurança.
11. transformação do erro controlado para o contrato seguro do frontend.
12. pesos, limites, classificação e requisito obrigatório do score;
13. conversão segura de análises antigas;
14. sanitização e isolamento por usuário da auditoria.
15. embeddings simulados, chunking, hashes e similaridade;
16. isolamento, visibilidade, finalidade e fallback lexical do RAG.

Executar:

```powershell
cd backend
npm.cmd test
```

Resultado verificado:

```text
tests 43
pass 43
fail 0
```

O frontend possui 7 testes unitários aprovados, incluindo o fluxo inicial da
Base de conhecimento e navegação do tutorial. Nenhum teste chama o Gemini real.

Também foram aprovados:

- verificação de tipos do backend;
- build de produção do backend;
- verificação de tipos do frontend;
- build de produção do frontend;
- conexão Prisma com o MySQL;
- saúde e proteção da API em execução;
- cadastro, login e autenticação pelo Postman.
- perfil profissional salvo no MySQL;
- envio e download autenticado de currículo PDF;
- criação e listagem de vagas na fila de análise;
- resposta estruturada da análise salva no MySQL com Gemini simulado nos testes;
- configuração segura, seleção do modelo e timeout configurável;
- transformação dos erros do Gemini em mensagens seguras para o frontend;
- nenhum teste automatizado faz chamada real ao Gemini;
- limpeza automática dos registros usados na verificação.

## Estado atual

- [x] ambiente Node.js, npm e Git verificado;
- [x] frontend Vue 3;
- [x] painel responsivo e humanizado;
- [x] temas claro e escuro;
- [x] português e inglês;
- [x] backend Node.js com Express;
- [x] arquitetura inspirada no `Velten1/auth-api`;
- [x] MySQL configurado;
- [x] migração inicial aplicada;
- [x] cadastro e login;
- [x] data de nascimento no cadastro, idade calculada e edição no perfil;
- [x] rotas protegidas com JWT;
- [x] senhas com hash bcrypt;
- [x] candidaturas persistidas no MySQL;
- [x] próxima entrevista, checklist de preparação e ritmo semanal com dados reais;
- [x] integração entre frontend e backend;
- [x] testes de autenticação e isolamento por usuário;
- [x] perfil profissional;
- [x] currículo PDF protegido por usuário;
- [x] aba Análise IA e fila persistente de vagas;
- [x] processamento das vagas e currículos pelo Google Gemini;
- [x] relatório estruturado em português do Brasil;
- [x] painel próprio de vagas com score determinístico;
- [x] auditoria base sanitizada e isolada por usuário;
- [x] revisão humana obrigatória indicada nas ações de IA;
- [x] base de conhecimento pessoal com RAG;
- [x] respostas aprovadas e preferências seguras;
- [x] versões estruturadas de currículo;
- [ ] recuperação de senha;
- [ ] histórico das mudanças de etapa;
- [ ] automações responsáveis com Playwright;
- [ ] publicação em ambiente de produção.

## Próximas etapas

1. validar e aprovar a Fase 1;
2. somente após aprovação, planejar a Fase 2 de descoberta de vagas;
3. manter revisão humana obrigatória antes de qualquer envio futuro;
4. preparar adaptadores e Playwright apenas em uma fase posterior;
5. preparar a publicação com banco, arquivos e segredos de produção.

## Princípios

- privacidade desde o início;
- controle do usuário sobre ações importantes;
- transparência no uso de IA;
- acessibilidade e linguagem simples;
- nenhuma candidatura enviada silenciosamente;
- automações responsáveis e auditáveis;
- evolução incremental com testes.

## Roteiro curto para apresentação

### 1. Introdução

> “O JobHunter AI nasceu para reduzir a desorganização e a ansiedade durante uma
> busca por emprego. Ele reúne as candidaturas de cada usuário em um painel
> claro, acolhedor e seguro.”

### 2. Interface

Mostre:

- o fantasma original e a identidade visual roxa;
- os temas claro e escuro com animação;
- a troca entre português e inglês;
- a busca, os filtros e o formulário de candidatura;
- o envio de uma vaga para a IA e o relatório expansível.

### 3. Arquitetura

Explique:

> “O frontend foi construído em Vue 3. Ele conversa com uma API Node.js e
> Express. A API usa Prisma para salvar os dados no MySQL e o SDK oficial do
> Gemini para comparar a vaga com o perfil e o currículo, devolvendo um JSON
> estruturado e validado novamente com Zod.”

### 4. Segurança

Explique:

> “A senha passa pelo bcrypt e somente seu hash vai para o banco. Depois do
> login, a API gera um token JWT. Todas as consultas de candidaturas utilizam o
> identificador desse token, evitando que um usuário veja os dados de outro.”

### 5. Demonstração

1. cadastre ou autentique um usuário;
2. mostre o token retornado sem compartilhá-lo;
3. consulte `/api/auth/me`;
4. edite nome e data de nascimento no perfil;
5. crie uma candidatura;
6. liste e atualize o status;
7. abra o painel Vue e mostre a persistência.

### 6. Encerramento

> “A base completa já funciona: frontend, backend, autenticação, banco, perfil,
> currículo e análise transparente com Gemini. As próximas etapas são métricas
> reais e, futuramente, automações autorizadas com Playwright.”

---

## Busca e candidatura assistida (branch de desenvolvimento)

O fluxo em desenvolvimento separa claramente cada responsabilidade:

```text
Tavily encontra conteúdo público de vagas
        ↓
Backend normaliza, deduplica e salva
        ↓
Gemini + RAG analisam perfil, currículo e vaga
        ↓
Usuário revisa e aprova o rascunho
        ↓
Playwright tenta preencher usando uma sessão conectada
        ↓
Somente uma confirmação verificável marca a candidatura como enviada
```

- Tavily não calcula score e não prepara respostas.
- Gemini não navega em sites e nunca deve inventar informações do candidato.
- Playwright não pesquisa nem analisa vagas; ele somente abre, preenche, anexa e verifica.
- CAPTCHA, autenticação em duas etapas, perguntas desconhecidas e declarações legais exigem ação humana.
- Um clique no botão de envio, sozinho, nunca representa confirmação.

### Configuração adicional do backend

Adicione ao arquivo `backend/.env` local, sem publicar os valores:

```env
TAVILY_API_KEY="sua-chave-tavily"
TAVILY_TIMEOUT_MS="30000"
PLATFORM_SESSION_ENCRYPTION_KEY="uma-chave-segura-de-32-caracteres"
PLATFORM_CONNECTION_TIMEOUT_MS="300000"
INTERACTIVE_PLATFORM_LOGIN_ENABLED="true"
```

`PLATFORM_SESSION_ENCRYPTION_KEY` aceita exatamente 32 caracteres, 64 caracteres
hexadecimais ou Base64 que represente 32 bytes. Ela protege o `storageState` com
AES-256-GCM. Cookies, tokens e a sessão descriptografada nunca são enviados ao
frontend.

### Preparar o banco e o navegador no Windows

Na pasta `backend`:

```powershell
npm.cmd install
npm.cmd run prisma:generate
npm.cmd run prisma:migrate -- --name add_platform_sessions_and_automation_tracking
npx.cmd playwright install chromium
npm.cmd run dev
```

Em outro terminal, na pasta `frontend`:

```powershell
npm.cmd install
npm.cmd run dev
```

O login interativo exige o backend rodando localmente, pois uma janela visível
do Chromium precisa ser aberta no computador do usuário. Em um backend remoto,
desative a opção e trate `INTERACTIVE_LOGIN_REQUIRES_LOCAL_BACKEND`.

### Como testar sem enviar candidatura

1. abra **Meu perfil**;
2. localize **Conexões para candidatura**;
3. clique em **Conectar** e faça login diretamente na plataforma;
4. use **Validar sessão** — essa ação não pesquisa vagas nem clica em candidatura;
5. abra **Central IA → Candidatura assistida**;
6. pesquise com Tavily e revise o score produzido por Gemini + RAG;
7. use **Candidatar manualmente** para validar o fluxo sem automação;
8. somente use **Tentar candidatura** depois de revisar e aprovar o rascunho.

### Estados e falhas controladas

Os estágios são registrados como `STARTING`, `OPENING_BROWSER`, `OPENING_JOB`,
`READING_FORM`, `FILLING_FIELDS`, `UPLOADING_RESUME`, `SUBMITTING`,
`VERIFYING_SUBMISSION`, `SUBMITTED`, `MANUAL_REQUIRED` ou `FAILED`.

Falhas como `CAPTCHA_REQUIRED`, `TWO_FACTOR_REQUIRED`, `SESSION_EXPIRED`,
`UNKNOWN_QUESTION`, `FORM_NOT_SUPPORTED`, `RESUME_UPLOAD_FAILED` e
`SUBMISSION_NOT_CONFIRMED` permanecem visíveis para resolução manual. Nenhuma
dessas proteções é contornada.

### Limitações atuais

- A busca Tavily depende da qualidade e disponibilidade do conteúdo público.
- O runner genérico não garante compatibilidade com formulários de todas as plataformas.
- Adaptadores específicos para LinkedIn, Gupy, Indeed, Vagas.com, Catho e InfoJobs ainda precisam ser validados separadamente antes de uso real.
- Não existe fila persistente: a tentativa assistida é executada pelo processo local do backend.
- Screenshots de falha não são capturados por padrão para reduzir risco de armazenar dados pessoais.
