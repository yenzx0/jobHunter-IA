# JobHunter AI

O JobHunter AI é uma plataforma para organizar a busca por emprego de maneira
clara, acolhedora e segura. O projeto reúne um painel Vue, uma API Node.js,
autenticação e persistência em MySQL.

## O que já funciona

- painel responsivo de candidaturas;
- temas claro e escuro com transição animada;
- interface em português e inglês;
- cadastro e login de usuários;
- senhas protegidas com hash bcrypt;
- sessão autenticada com JWT;
- criação, listagem, edição e exclusão de candidaturas;
- dados persistidos no MySQL por meio do Prisma;
- separação das candidaturas por usuário;
- busca e filtros por status;
- validação dos dados no frontend e no backend;
- testes automatizados da API.

As automações de sites e os recursos de inteligência artificial ainda não foram
implementados.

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
PORT="3333"
```

Nunca publique o `.env` nem compartilhe suas senhas. Esse arquivo é ignorado
pelo Git.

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

Neste projeto, a migração inicial já cria as tabelas `User` e `Application`,
seus índices e o relacionamento entre elas.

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
3. Informe nome, e-mail e uma senha.
4. A senha precisa ter no mínimo 8 caracteres, uma letra maiúscula e um símbolo.
5. Depois do cadastro, o sistema entra automaticamente no painel.
6. Clique em **Nova candidatura** para salvar o primeiro registro no MySQL.

O token da sessão fica somente neste navegador durante esta fase do
desenvolvimento. No futuro, a autenticação poderá evoluir para cookies seguros e
renovação de sessão.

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

### Candidaturas

| Método | Rota | Autenticação | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/api/applications` | Sim | Lista as candidaturas do usuário |
| `POST` | `/api/applications` | Sim | Cria uma candidatura |
| `PATCH` | `/api/applications/:id` | Sim | Atualiza uma candidatura do usuário |
| `DELETE` | `/api/applications/:id` | Sim | Exclui uma candidatura do usuário |

Nas rotas protegidas, o frontend envia:

```http
Authorization: Bearer SEU_TOKEN
```

O backend sempre usa o identificador do token ao consultar o banco. Assim, um
usuário não consegue listar ou alterar candidaturas de outro.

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
- [x] rotas protegidas com JWT;
- [x] senhas com hash bcrypt;
- [x] candidaturas persistidas no MySQL;
- [x] integração entre frontend e backend;
- [x] testes de autenticação e isolamento por usuário;
- [ ] recuperação de senha;
- [ ] perfil profissional;
- [ ] histórico das mudanças de etapa;
- [ ] integração com inteligência artificial;
- [ ] automações responsáveis com Playwright;
- [ ] publicação em ambiente de produção.

## Próximas etapas

1. testar cadastro e candidatura pela interface;
2. adicionar recuperação de senha e sessões mais completas;
3. modelar o perfil profissional;
4. criar histórico e métricas reais do funil;
5. integrar IA com consentimento e transparência;
6. avaliar automações com Playwright somente para ações autorizadas;
7. preparar a publicação com banco e segredos de produção.

## Princípios

- privacidade desde o início;
- controle do usuário sobre ações importantes;
- transparência no uso de IA;
- acessibilidade e linguagem simples;
- nenhuma candidatura enviada silenciosamente;
- automações responsáveis e auditáveis;
- evolução incremental com testes.
