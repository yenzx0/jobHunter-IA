# JobHunter AI

O JobHunter AI é uma plataforma para organizar a busca por emprego de maneira
clara, acolhedora e segura. O projeto reúne um painel Vue, uma API Node.js,
autenticação e persistência em MySQL.

## Resumo executivo

| Item | Situação atual |
| --- | --- |
| Produto | Painel pessoal para acompanhar candidaturas |
| Frontend | Vue 3, TypeScript e Vite |
| Backend | Node.js, Express e TypeScript |
| Banco | MySQL com Prisma ORM |
| Autenticação | Cadastro, login, bcrypt e JWT |
| Idiomas | Português e inglês |
| Aparência | Temas claro e escuro |
| Testes | API, autenticação, CRUD e isolamento por usuário |
| Automação de sites | Planejada, ainda não implementada |
| Inteligência artificial | Integração com a OpenAI pronta; geração depende dos créditos da conta |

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
- páginas próprias para candidaturas, vagas salvas, análise IA e perfil;
- barra de navegação inferior fixa no celular;
- temas claro e escuro com transição animada;
- interface em português e inglês;
- cadastro e login de usuários;
- cadastro de data de nascimento, cálculo de idade e edição no perfil;
- perfil profissional com objetivos, localização, habilidades, experiência e links;
- envio protegido de um currículo PDF de até 5 MB por usuário;
- análise autenticada de vagas com o perfil profissional e currículo;
- pontuação estimada, pontos fortes, lacunas e informações ausentes;
- recomendações, melhorias no currículo e mensagem de candidatura para revisão;
- senhas protegidas com hash bcrypt;
- sessão autenticada com JWT;
- criação, listagem, edição e exclusão de candidaturas;
- dados persistidos no MySQL por meio do Prisma;
- separação das candidaturas por usuário;
- busca e filtros por status;
- validação dos dados no frontend e no backend;
- testes automatizados da API.

A integração com a OpenAI está implementada e só é chamada quando o usuário
solicita uma análise. A geração depende de créditos disponíveis na conta da API.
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
26. Criação da aba Análise IA e da fila persistente de vagas.
27. Configuração segura da chave da OpenAI somente no backend.
28. Integração com a Responses API e envio direto do currículo PDF em Base64.
29. Criação de uma resposta estruturada, validada e persistida no MySQL.
30. Exibição do relatório completo em português ou inglês no frontend.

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
   |
   v
Prisma ORM
   |
   v
  MySQL — banco jobhunter_ai
```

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

O banco possui quatro entidades principais:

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
├── userId
└── createdAt
```

Os relacionamentos utilizam a chave estrangeira `userId`. Cada usuário possui
no máximo um currículo e pode ter várias candidaturas e análises. A exclusão do
usuário também remove seus dados relacionados por `ON DELETE CASCADE`.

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
│       ├── config/           # Ambiente e conexão Prisma
│       ├── controllers/      # Entrada e saída HTTP
│       ├── middleware/       # Verificação do JWT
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

No arquivo `backend/.env`, informe a senha verdadeira do MySQL e uma chave JWT
longa:

```env
DATABASE_HOST="localhost"
DATABASE_PORT="3306"
DATABASE_USER="root"
DATABASE_PASSWORD="SUA_SENHA_REAL"
DATABASE_NAME="jobhunter_ai"
JWT_SECRET="UMA_CHAVE_LONGA_E_SECRETA"
OPENAI_API_KEY="SUA_CHAVE_DA_OPENAI"
OPENAI_MODEL="gpt-5.6-sol"
PORT="3333"
```

Nunca publique o `.env` nem compartilhe suas senhas. Esse arquivo é ignorado
pelo Git. `OPENAI_API_KEY` também deve existir somente no backend; ela nunca é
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
| Meu perfil | `/perfil` | Edição de nome/data de nascimento, idade calculada e encerramento da sessão |

Todas essas páginas exigem uma sessão válida. Sem token, o Vue redireciona para
`/entrar`, e o backend continua validando o JWT nas operações de dados.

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

O corpo do `POST /api/analyses` contém cargo, empresa, link opcional, descrição
da vaga e idioma. Durante o processamento, o registro usa o status
`PROCESSING`. Ao terminar, ele recebe `COMPLETED` e um resultado JSON com:

- compatibilidade estimada de `0` a `100`;
- resumo, pontos fortes, lacunas e informações ausentes;
- recomendações para a candidatura;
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
Responses API recebe vaga + dados profissionais + PDF
               |
               v
JSON estruturado é validado com Zod
               |
               v
Resultado fica salvo e aparece no histórico do usuário
```

O PDF é enviado diretamente na requisição em Base64 com `store: false`. O
JobHunter AI não cria um arquivo permanente na Files API para esse fluxo.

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
  "notes": "Entrevista marcada para segunda-feira."
}
```

Resposta esperada: `200 OK`.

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
- a chave da OpenAI existe somente no backend e nunca entra no bundle Vue;
- respostas da OpenAI usam `store: false`;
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

### A análise retorna `429` ou informa limite da OpenAI

Um erro `429` com o código `insufficient_quota` significa que a chave foi
reconhecida, mas a organização está sem créditos ou atingiu seu limite de
gastos. Revise o uso, os créditos e os limites na conta da OpenAI. Reiniciar o
backend não resolve falta de cota.

## Testes e validações realizadas

O backend possui quatro cenários automatizados:

1. a rota `/api/health` responde corretamente;
2. uma candidatura pode ser criada, listada, editada e excluída;
3. as rotas de candidaturas exigem login e isolam dados por usuário;
4. cadastro com data de nascimento, login, senha incorreta, consulta e edição do perfil funcionam.

Executar:

```powershell
cd backend
npm.cmd test
```

Resultado verificado:

```text
tests 4
pass 4
fail 0
```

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
- resposta estruturada da análise salva no MySQL com provedor simulado nos testes;
- autenticação da chave da OpenAI e disponibilidade do modelo `gpt-5.6-sol`;
- tratamento da resposta `429 insufficient_quota` quando não há créditos;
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
- [x] integração entre frontend e backend;
- [x] testes de autenticação e isolamento por usuário;
- [x] perfil profissional;
- [x] currículo PDF protegido por usuário;
- [x] aba Análise IA e fila persistente de vagas;
- [x] processamento das vagas e currículos pela OpenAI;
- [x] relatório estruturado em português e inglês;
- [ ] recuperação de senha;
- [ ] histórico das mudanças de etapa;
- [ ] automações responsáveis com Playwright;
- [ ] publicação em ambiente de produção.

## Próximas etapas

1. adicionar um botão para transformar uma análise aprovada em candidatura;
2. criar controle de consumo, limites por usuário e histórico de custos da IA;
3. adicionar recuperação de senha e sessões mais completas;
4. criar histórico e métricas reais do funil;
5. planejar automações com Playwright com confirmação antes de cada envio;
6. preparar a publicação com banco, arquivos e segredos de produção.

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
> Express. A API usa Prisma para salvar os dados no MySQL e a Responses API para
> comparar a vaga com o perfil e o currículo, devolvendo um JSON validado.”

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

> “A base completa já funciona: frontend, backend, autenticação e banco. As
> próximas etapas são o perfil profissional, métricas reais, integração
> transparente com IA e, futuramente, automações autorizadas com Playwright.”
