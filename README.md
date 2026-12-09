# Império Barber — Agendamento

Aplicativo web de agendamento da barbearia Império Barber
(Rua Belo Leão, 1545, Matadouro, Matões-MA).

**Link público (app de verdade, no ar): https://imperio-barber-4ipu.onrender.com**
**Repositório:** https://github.com/jailsonmartins0508-boop/Gerador-de-link-de-agendamento-

**Stack:** React + Vite no front, Node/Express + SQLite no back — a opção
mais simples que atende, roda toda local, sem depender de serviço externo.

**Status: Etapas 1, 2, 3 e 4 concluídas + agendamento sem login com botão de WhatsApp.**
Base + login e cadastro + agendamento + área do admin (agenda do dia com
nome, telefone, serviços e status; mudar status para concluído, cancelado
ou faltou). Vários serviços rápidos podem ser
marcados juntos (preço soma, duração vale o tempo do serviço mais longo);
serviços longos vão sempre sozinhos. Tempos: Social 25 min, Sobrancelha
5 min, Barba 15 min, Pigmentação 25 min. Bloqueio de horários pela área
do admin, visão da semana e relatórios ficam para as próximas etapas.

## Agendamento sem login (nome + WhatsApp)

O cliente agenda sem criar conta: informa só nome e telefone na página
`/agendar`. O agendamento fica salvo no banco (usuário "Visitante") e a
tela de confirmação mostra o botão **Enviar no WhatsApp**, que abre a
conversa com a barbearia (`BARBEARIA_WHATSAPP`, padrão 5549988949185)
com a mensagem pronta: nome, telefone, serviços, data, horário e total.
Quem já tem conta agenda com os dados dela e também recebe o botão.
Rota pública: `POST /api/agendamentos/publico`
`{ nome, telefone, servico_ids, data, hora_inicio }` → 201 com
`agendamento` e `whatsapp_url`. Sem login, o cliente não cancela sozinho
no app — o cancelamento é combinado com a barbearia no WhatsApp.

## Área do admin (Etapa 4)

Rota `/admin`, só para o login admin. Agenda do dia com nome, telefone
(com link para o WhatsApp), serviços, horário, valor e status; navegação
entre os dias e resumo (quantos agendamentos, valor previsto e concluído).
O admin muda o status para concluído, cancelado ou faltou.
Rotas da API (exigem token de admin): `GET /api/admin/agendamentos?data=AAAA-MM-DD`
e `POST /api/admin/agendamentos/:id/status` `{ status }`. Cliente comum
recebe 403 e sem token recebe 401.

## Estrutura de pastas

```
imperio-barber-agendamento/
├── README.md
├── backend/
│   ├── server.js          # API Express (GET /api/saude, /api/auth)
│   ├── db.js              # Conexão SQLite + schema das tabelas
│   ├── seed.js            # Serviços, horários, produto e admin
│   ├── auth.js            # JWT + middlewares autenticar / soAdmin
│   ├── validacao.js       # Validações de cadastro (nome, telefone, e-mail, senha)
│   ├── disponibilidade.js # Regras de horários (grade, almoço, sobreposição)
│   ├── routes/auth.js     # POST /cadastro, POST /login, GET /eu
│   ├── routes/servicos.js # GET /api/servicos
│   ├── routes/agendamentos.js # GET /disponibilidade, POST /agendamentos, GET /meus, POST /:id/cancelar
│   ├── .env.example       # Modelo de variáveis (sem valores reais)
│   ├── .gitignore         # node_modules, .env, database.sqlite
│   └── database.sqlite    # Criado pelo seed (não versionado)
└── frontend/
    ├── src/
    │   ├── api.js                 # Cliente HTTP da API
    │   ├── validacao.js           # Validações + máscara de telefone
    │   ├── context/AuthContext.jsx # Sessão (token no localStorage)
    │   ├── components/RotaProtegida.jsx
    │   └── pages/                 # Login, Cadastro, Inicio, Agendar, MeusAgendamentos
    ├── .env.example       # VITE_API_URL (padrão http://localhost:3001)
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## Regras já registradas no seed

- Funcionamento: segunda a sábado, 8h às 18h, pausa de almoço 12h às 14h,
  domingo fechado.
- Grade rápidos (40 em 40 min): 8h, 8h40, 9h20, 10h, 10h40, 11h20, 14h,
  14h40, 15h20, 16h, 16h40, 17h20. Um serviço só aparece num horário se
  terminar até as 18h e não cruzar o almoço.
- Grade longos (2h): inícios às 8h, 10h, 14h e 16h.
- Cancelamento pelo cliente: mínimo de 3 horas de antecedência.
- Longos: Luzes, Nevou, Selagem e Botox — 120 minutos cada.
- Aba de produtos (Pomada modeladora) removida a pedido do dono em 09/12/2026.

## Como rodar localmente

Pré-requisitos: Node.js 20+ e npm.

**1. Backend**

```bash
cd backend
npm install
cp .env.example .env
# Edite o .env: defina JWT_SECRET e, se quiser, ADMIN_PASSWORD e PIX_CHAVE.
npm run seed
npm run dev
```

A API sobe em `http://localhost:3001`.
Teste de saúde: `curl http://localhost:3001/api/saude`
Resposta esperada: `{"ok":true}`

**2. Frontend**

```bash
cd frontend
npm install
npm run dev
```

O site sobe em `http://localhost:5173` — abre na tela de login; sem login,
a página inicial redireciona para `/login`. Rotas: `/` (inicial pós-login),
`/login`, `/cadastro`, `/agendar` e `/meus-agendamentos`.

## Agendamento (Etapa 3)

Rotas da API:

| Rota | Método | O que faz |
| --- | --- | --- |
| `/api/servicos` | GET | Lista os serviços ativos (nome, preço, duração, grupo). Rota pública. |
| `/api/disponibilidade?servico_id=ID&data=AAAA-MM-DD` | GET | Horários de início válidos para o serviço na data. Domingo: lista vazia + "Domingo a barbearia está fechada." Erros: 400 serviço inválido ou data inválida. |
| `/api/agendamentos` | POST | Cria agendamento (cliente logado; `servico_id`, `data`, `hora_inicio`). Revalida tudo no servidor e grava dentro de uma transação (`BEGIN IMMEDIATE`): conflito devolve 409. |
| `/api/agendamentos/meus` | GET | Agendamentos do usuário logado, próximos primeiro. Exige token (401 sem ele). |
| `/api/agendamentos/:id/cancelar` | POST | Cancela o próprio agendamento ativo, com no mínimo 3h de antecedência. Fora do prazo: 400. De outro usuário: 404. |

Regras de horário (todas no servidor, em `backend/disponibilidade.js`, fuso
America/Fortaleza):
- Segunda a sábado, 8h às 18h; domingo fechado.
- Pausa de almoço 12h às 14h: nenhum agendamento pode começar, terminar ou
  cruzar esse período (ex.: Degradê de 30 min às 11h20 termina 11h50 e vale;
  Combo de 45 min às 11h20 terminaria 12h05 e não vale).
- Rápidos: grade de 40 em 40 min (8h, 8h40, 9h20, 10h, 10h40, 11h20, 14h,
  14h40, 15h20, 16h, 16h40, 17h20). Longos: só 8h, 10h, 14h e 16h.
- Um horário só vale se o serviço terminar até as 18h.
- Um agendamento ocupa todo o intervalo [início, fim); qualquer sobreposição
  com um agendamento `agendado` ou com um `block` invalida o horário.
- Horários no passado não são oferecidos (para o dia de hoje, só os futuros).

No front: página `/agendar` (serviço com preço e duração → data → horários
em botões → confirmação com data, hora e serviço) e `/meus-agendamentos`
(lista com status e botão Cancelar com confirmação; quando o prazo de 3h já
passou, o botão fica desativado e mostra o motivo). A página inicial tem
botões para as duas.

## Testes da Etapa 3

```bash
cd backend
npm run dev    # API em http://localhost:3001
# Faça login e guarde o TOKEN (veja a seção de autenticação acima)

# Serviços (esperado: 12, rápidos primeiro)
curl http://localhost:3001/api/servicos

# Disponibilidade — Degradê no sábado 12/12/2026 (esperado: 12 horários)
curl "http://localhost:3001/api/disponibilidade?servico_id=1&data=2026-12-12"
# Combo 45 min no mesmo dia (esperado: 10 horários — sem 11h20 nem 17h20)
curl "http://localhost:3001/api/disponibilidade?servico_id=6&data=2026-12-12"
# Luzes no mesmo dia (esperado: 08:00, 10:00, 14:00, 16:00)
curl "http://localhost:3001/api/disponibilidade?servico_id=9&data=2026-12-12"
# Domingo 13/12/2026 (esperado: fechado, lista vazia)
curl "http://localhost:3001/api/disponibilidade?servico_id=1&data=2026-12-13"

# Criar agendamento (esperado: 201)
curl -X POST http://localhost:3001/api/agendamentos \
  -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" \
  -d '{"servico_id":1,"data":"2026-12-12","hora_inicio":"08:00"}'
# Mesmo horário de novo (esperado: 409)
# Dois pedidos simultâneos no mesmo horário: um recebe 201 e o outro 409
# (testado com dois curl em paralelo — BEGIN IMMEDIATE serializa a escrita)

# Meus agendamentos (esperado: lista com os seus, próximos primeiro)
curl http://localhost:3001/api/agendamentos/meus -H "Authorization: Bearer TOKEN"

# Cancelar com antecedência (esperado: 200); fora do prazo de 3h (400);
# agendamento de outro usuário (404)
curl -X POST http://localhost:3001/api/agendamentos/ID/cancelar \
  -H "Authorization: Bearer TOKEN"
```

No front: abra `http://localhost:5173`, entre, clique em "Agendar horário",
escolha serviço, data e horário, confirme e veja o agendamento em "Meus
agendamentos" — e cancele-o por lá. As rotas `/`, `/agendar`,
`/meus-agendamentos` e `/login` respondem 200 e o `npm run build` passa.

## Autenticação (Etapa 2)

Rotas da API (todas em português, sem devolver `senha_hash`):

| Rota | Método | O que faz |
| --- | --- | --- |
| `/api/auth/cadastro` | POST | Cria cliente (nome, telefone com DDD, e-mail único, senha mín. 6). Erros: 400 validação, 409 e-mail já cadastrado. Devolve token JWT (7 dias) + usuário. |
| `/api/auth/login` | POST | E-mail + senha (vale para cliente e admin). Erro: 401 e-mail ou senha incorretos. |
| `/api/auth/eu` | GET | Usuário logado. Exige `Authorization: Bearer <token>`. Sem token ou token inválido: 401. |

Regras: telefone aceito com ou sem máscara, guardado só com dígitos;
e-mail normalizado em minúsculas; senha com hash bcrypt. O middleware
`soAdmin` (em `backend/auth.js`) já existe para as rotas de admin das
próximas etapas.

## Testes da Etapa 2

```bash
cd backend
npm run seed
npm run dev    # API em http://localhost:3001

# Cadastro de cliente novo (esperado: 201)
curl -X POST http://localhost:3001/api/auth/cadastro \
  -H "Content-Type: application/json" \
  -d '{"nome":"Maria Silva","telefone":"(99) 99999-9999","email":"maria@email.com","senha":"senha123"}'

# Mesmo e-mail de novo (esperado: 409)
# Login com senha errada (esperado: 401)
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria@email.com","senha":"errada"}'

# Login do admin (esperado: 200)
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@imperiobarber.com","senha":"admin123"}'

# Usuário logado (troque TOKEN pelo token do login; esperado: 200)
curl http://localhost:3001/api/auth/eu -H "Authorization: Bearer TOKEN"
# Sem token (esperado: 401)
curl http://localhost:3001/api/auth/eu
```

No front: abra `http://localhost:5173`, cadastre um cliente novo, faça
login, veja o "Olá, {nome}", clique em Sair e tente abrir `/` sem login
(redireciona para `/login`).

## Variáveis de ambiente (backend/.env)

| Variável | Para que serve |
| --- | --- |
| `PORT` | Porta da API (padrão 3001) |
| `JWT_SECRET` | Segredo do login (gere um valor longo e aleatório) |
| `PIX_CHAVE` | Chave Pix da barbearia (só será usada na etapa da loja) |
| `ADMIN_EMAIL` | E-mail do admin criado pelo seed |
| `ADMIN_PASSWORD` | Senha do admin criado pelo seed |

**Nunca** coloque a chave Pix real no código nem no `.env.example`.
O `.env` não é versionado.

## Admin de exemplo

- E-mail: `admin@imperiobarber.com`
- Senha: a de `ADMIN_PASSWORD` no `.env` (padrão `admin123` se a variável
  não existir — **troque-a no primeiro acesso**).

## Testes da Etapa 1

```bash
cd backend
npm run seed   # pode rodar 2x: não duplica nada
npm run dev    # em outro terminal, depois: curl http://localhost:3001/api/saude
```

## Publicar no Render (plano grátis)

O projeto já está pronto para o Render: o backend serve o site pronto
(`frontend/dist`) na mesma origem, e o arquivo `render.yaml` na raiz
descreve o serviço.

1. Crie uma conta no GitHub e um repositório novo (ex.: `imperio-barber`).
2. Envie este código para o repositório (`git push`).
3. Crie uma conta no Render (render.com) e conecte o GitHub.
4. No Render: New > Blueprint > escolha o repositório. O `render.yaml`
   cria o serviço `imperio-barber` sozinho (plano grátis).
5. Quando terminar, o Render mostra o link público, ex.:
   `https://imperio-barber.onrender.com` — é esse link que vai na bio
   do Instagram e no WhatsApp.

Detalhes do plano grátis:
- O serviço "dorme" após 15 minutos sem acesso; o primeiro visitante
  espera cerca de 1 minuto até ele acordar.
- O banco SQLite fica no disco do serviço, que é temporário no plano
  grátis: os agendamentos podem se perder se o serviço reiniciar ou
  for republicado. Para valer mesmo, o passo seguinte é o plano pago
  (a partir de US$ 7/mês, sempre ligado) com disco persistente ou um
  banco Postgres.
- A senha do admin é gerada pelo Render (`ADMIN_PASSWORD` nas
  variáveis de ambiente do serviço). Veja o valor no painel do Render
  e troque-a no primeiro acesso.

## Melhorias futuras (não implementadas)

- Lembrete por WhatsApp
- Pagamento Pix automático
- Controle de estoque
