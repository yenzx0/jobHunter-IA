# JobHunter AI

O **JobHunter AI** será uma plataforma para ajudar pessoas a organizar a busca
por emprego, acompanhar candidaturas e usar inteligência artificial como apoio
durante o processo seletivo.

Este repositório está no início do desenvolvimento. No momento, existe apenas a
base técnica do frontend. Backend, banco de dados, inteligência artificial e
automações ainda não foram implementados.

## Visão do produto

Buscar emprego costuma envolver dezenas de abas, vagas repetidas, formulários,
prazos e respostas que nunca chegam. O JobHunter AI pretende reunir esse
processo em um ambiente único, claro e acolhedor.

A plataforma deverá permitir:

- encontrar e registrar oportunidades;
- acompanhar cada candidatura em um painel;
- organizar vagas por etapa, empresa, prioridade e prazo;
- armazenar currículos e informações profissionais;
- adaptar textos e materiais com apoio de IA;
- gerar resumos e indicadores sobre a busca por emprego;
- automatizar tarefas repetitivas de forma controlada no futuro.

O sistema deve auxiliar o candidato, e não tomar decisões importantes sem sua
confirmação.

## Identidade visual

O conceito visual é o **“fantasma do trabalho”**: a sensação de procurar vagas,
enviar currículos e muitas vezes não receber resposta.

A direção artística terá uma energia divertida e misteriosa, com uma paleta
inspirada nas cores associadas ao Gengar, mas sem copiar o personagem, sua forma,
seus símbolos ou elementos protegidos da franquia Pokémon.

Paleta inicial planejada:

- roxo profundo para fundos e áreas de destaque;
- violeta vibrante para ações principais;
- lavanda para superfícies e estados suaves;
- rosa-magenta para pequenos detalhes;
- azul noturno para contraste;
- tons claros e quentes para equilibrar a interface.

Para manter o produto humanizado, a interface deverá usar linguagem acolhedora,
feedback claro, cantos arredondados, ilustrações originais e mensagens que
reduzam a ansiedade do processo seletivo.

## Funcionalidades planejadas

### Painel de candidaturas

- visualização em lista ou quadro;
- etapas como “salva”, “candidatado”, “entrevista”, “proposta” e “encerrada”;
- filtros por empresa, cargo, data, modalidade e status;
- lembretes e histórico de movimentações;
- métricas do funil de candidaturas.

### Gestão de vagas

- cadastro manual de uma oportunidade;
- armazenamento do link e da descrição;
- identificação de requisitos e palavras-chave;
- comparação entre a vaga e o perfil do candidato;
- prevenção de registros duplicados.

### Inteligência artificial

- resumo de descrições extensas;
- identificação de habilidades exigidas;
- apoio na adaptação de currículo e carta de apresentação;
- preparação para entrevistas;
- sugestões explicáveis, sempre sujeitas à revisão do usuário.

Nenhuma informação deverá ser enviada a um provedor de IA sem transparência e
consentimento.

### Automação com Playwright

Playwright poderá ser utilizado futuramente para tarefas autorizadas pelo
usuário. As automações deverão respeitar termos de uso, limites dos sites,
privacidade e mecanismos de segurança.

O projeto **ainda não possui automações de candidatura implementadas ou
ativadas**. O gerador do Vue adicionou apenas arquivos iniciais para futuros
testes de interface.

### Backend e banco de dados

O backend será desenvolvido em Node.js e deverá concentrar:

- API do sistema;
- autenticação e autorização;
- regras de negócio;
- integração com banco de dados;
- comunicação segura com serviços de IA;
- execução e auditoria de tarefas futuras.

O banco de dados ainda será escolhido. Ele deverá armazenar usuários, perfis,
empresas, vagas, candidaturas, documentos, eventos e configurações, com atenção
à Lei Geral de Proteção de Dados (LGPD).

## Arquitetura planejada

```text
Usuário
  |
  v
Frontend Vue 3
  |
  v
API em Node.js
  |----------------------|
  v                      v
Banco de dados      Serviços de IA
  |
  v
Fila de tarefas e automações futuras
```

Quando o backend for iniciado, a estrutura principal poderá evoluir para:

```text
jobHunter IA/
├── frontend/       # Interface Vue 3
├── backend/        # API Node.js
├── docs/           # Decisões e documentação
└── README.md       # Visão geral do projeto
```

Atualmente, `frontend/` e a base inicial de `backend/` existem.

## Tecnologias atuais

- Vue 3;
- Vue Router;
- TypeScript;
- Vite;
- ESLint e Oxlint;
- Vitest e Vue Test Utils;
- Playwright disponível apenas na configuração inicial de testes;
- Node.js, Express e CORS no backend;
- Prisma ORM e MySQL para persistência planejada;
- bcrypt para proteção de senhas;
- JWT para autenticação;
- Zod para validação dos dados da API;
- Git para controle de versão.

## Requisitos

- Node.js `22.18.0` ou superior na série 22; ou `24.12.0` ou superior;
- npm;
- Git.

O ambiente usado na criação do projeto possui:

- Node.js `24.18.0`;
- npm `11.8.0`;
- Git `2.51.2`.

## Como executar o frontend

Entre na pasta:

```powershell
cd frontend
```

Instale as dependências:

```powershell
npm.cmd install
```

Inicie o ambiente de desenvolvimento:

```powershell
npm.cmd run dev
```

O terminal mostrará um endereço local. Abra esse endereço no navegador para
visualizar a aplicação.

> Neste computador, usamos `npm.cmd` porque a política do PowerShell bloqueia o
> atalho `npm.ps1`. Isso não representa um problema na instalação do npm.

## Comandos disponíveis

| Comando | Finalidade |
| --- | --- |
| `npm.cmd run dev` | Inicia o servidor local com atualização automática |
| `npm.cmd run build` | Verifica os tipos e gera a versão de produção |
| `npm.cmd run preview` | Visualiza localmente a versão de produção |
| `npm.cmd run type-check` | Verifica erros de TypeScript |
| `npm.cmd run lint` | Analisa e formata o código conforme as regras |
| `npm.cmd run test:unit` | Executa os testes unitários |
| `npm.cmd run test:e2e` | Reservado para futuros testes de interface |

## Como executar o backend

Abra outro terminal, entre na pasta:

```powershell
cd backend
```

Instale as dependências:

```powershell
npm.cmd install
```

Crie seu arquivo local de configuração a partir do exemplo:

```powershell
Copy-Item .env.example .env
```

Abra o novo `.env` e substitua `SUA_SENHA` pela senha do seu MySQL. Troque
também `JWT_SECRET` por uma chave longa e exclusiva. Esse arquivo é ignorado
pelo Git e nunca deve ser publicado.

Crie no MySQL um banco vazio chamado `jobhunter_ai`. Depois gere o cliente e
execute a primeira migração:

```powershell
npm.cmd run prisma:generate
npm.cmd run prisma:migrate -- --name init
```

Inicie a API em desenvolvimento:

```powershell
npm.cmd run dev
```

O backend ficará disponível em `http://localhost:3333`. Para confirmar que ele
está funcionando, acesse:

```text
http://localhost:3333/api/health
```

Frontend e backend devem ficar abertos em terminais separados durante o
desenvolvimento.

### Rotas atuais da API

| Método | Rota | Finalidade |
| --- | --- | --- |
| `GET` | `/api/health` | Confirma que o backend está funcionando |
| `GET` | `/api/applications` | Lista as candidaturas da API |
| `POST` | `/api/applications` | Cadastra uma candidatura |
| `PATCH` | `/api/applications/:id` | Atualiza campos de uma candidatura |
| `DELETE` | `/api/applications/:id` | Exclui uma candidatura |
| `POST` | `/api/auth/register` | Registra um usuário |
| `POST` | `/api/auth/login` | Autentica e devolve um JWT |
| `GET` | `/api/auth/me` | Retorna o usuário autenticado |

Por enquanto, a API armazena os dados apenas na memória do processo. Todos os
registros são apagados quando o backend é reiniciado. Essa limitação é
intencional até a escolha e configuração do banco de dados.

### Arquitetura do backend

O backend segue a separação em camadas usada como referência no projeto
[Velten1/auth-api](https://github.com/Velten1/auth-api):

```text
routes
  └── controllers
        └── services
              └── repositories
                    └── Prisma / MySQL
```

- rotas definem os endereços da API;
- controllers traduzem requisições e respostas HTTP;
- services concentram regras de negócio;
- repositories isolam o acesso aos dados;
- middleware protege rotas usando JWT;
- validators verificam os dados recebidos.

A implementação foi adaptada para TypeScript, Prisma moderno, Zod, testes
isolados e respostas de erro consistentes.

## Estado atual

- [x] Ambiente verificado;
- [x] repositório Git inicializado;
- [x] frontend Vue 3 criado;
- [x] dependências instaladas;
- [x] verificação de TypeScript aprovada;
- [x] build de produção aprovado;
- [x] auditoria das dependências de produção sem vulnerabilidades;
- [x] identidade visual inicial do JobHunter AI;
- [x] primeira tela responsiva do painel com dados demonstrativos;
- [x] temas claro e escuro com preferência salva no navegador;
- [x] interface em português e inglês;
- [x] cadastro de candidaturas com validação e armazenamento local provisório;
- [x] edição e exclusão de candidaturas locais com confirmação;
- [x] base do backend Node.js com Express;
- [x] rota de diagnóstico e teste automatizado da API;
- [x] API temporária de candidaturas com validação;
- [x] arquitetura em camadas inspirada no `Velten1/auth-api`;
- [x] cadastro, login e rota autenticada com testes;
- [x] modelos Prisma de usuário e candidatura;
- [ ] configuração local do MySQL e primeira migração;
- [ ] integração entre frontend e API;
- [ ] banco de dados;
- [ ] autenticação;
- [ ] integração com IA;
- [ ] automações com Playwright.

## Roadmap sugerido

1. Criar a identidade visual e a página inicial.
2. Modelar as telas e os dados do painel de candidaturas.
3. Criar o backend em Node.js.
4. Configurar e integrar o banco de dados MySQL.
5. Conectar a autenticação ao frontend.
6. Integrar recursos de inteligência artificial.
7. Criar testes automatizados.
8. Avaliar automações de sites caso a caso.

## Princípios do projeto

- controle do usuário sobre ações importantes;
- privacidade desde o início;
- transparência no uso de IA;
- acessibilidade e linguagem simples;
- automações responsáveis e auditáveis;
- nenhuma candidatura enviada silenciosamente;
- evolução incremental, com testes a cada etapa.

## Observação

Este projeto está em desenvolvimento e ainda não deve ser usado para armazenar
dados pessoais reais ou executar candidaturas.

As candidaturas adicionadas nesta fase são armazenadas somente no navegador
atual, como recurso provisório para o protótipo. Elas não são sincronizadas,
possuem autenticação ou substituem o banco de dados planejado.
