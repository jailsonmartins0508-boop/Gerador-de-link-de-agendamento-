const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { autenticar } = require("../auth");
const { somenteDigitos, validarTelefone } = require("../validacao");
const { linkWhatsApp, montarMensagemWhatsApp } = require("../whatsapp");
const {
  agoraFortaleza,
  buscarOcupacao,
  buscarServico,
  dataHoraParaMs,
  dataValida,
  duracaoTotal,
  haSobreposicao,
  horaValida,
  listarHorariosDisponiveis,
  minutosParaTexto,
  precoTotal,
  servicoPublico,
  textoParaMinutos,
  validarCombinacao,
  validarHorarioBase,
  CANCELAMENTO_MINIMO_MS,
} = require("../disponibilidade");

const router = express.Router();

// Resolve os ids de serviço do pedido (aceita `servico_ids` ou o
// `servico_id` antigo de um só serviço). Retorna { servicos } ou { erro }.
function resolverServicos(bodyOuQuery) {
  let ids = [];
  if (bodyOuQuery.servico_ids !== undefined) {
    ids = Array.isArray(bodyOuQuery.servico_ids)
      ? bodyOuQuery.servico_ids
      : String(bodyOuQuery.servico_ids).split(",");
  } else if (bodyOuQuery.servico_id !== undefined) {
    ids = [bodyOuQuery.servico_id];
  }
  // Remove vazios e duplicados, mantendo a ordem escolhida.
  ids = [...new Set(ids.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) {
    return { erro: "Escolha ao menos um serviço." };
  }
  const servicos = [];
  for (const id of ids) {
    const s = buscarServico(id);
    if (!s) return { erro: "Serviço não encontrado ou indisponível." };
    servicos.push(s);
  }
  return { servicos };
}

// GET /api/disponibilidade?servico_ids=1,2&data=AAAA-MM-DD (rota pública).
// Aceita também ?servico_id=ID (um só serviço, como antes).
router.get("/disponibilidade", (req, res) => {
  const { data } = req.query;
  const resolvido = resolverServicos(req.query);
  if (resolvido.erro) {
    return res.status(400).json({ erro: resolvido.erro });
  }
  const combinacao = validarCombinacao(resolvido.servicos);
  if (!combinacao.valido) {
    return res.status(400).json({ erro: combinacao.erro });
  }
  if (!dataValida(data)) {
    return res.status(400).json({ erro: "Informe uma data válida (AAAA-MM-DD)." });
  }
  const resultado = listarHorariosDisponiveis(resolvido.servicos, data);
  return res.json({
    servicos: resolvido.servicos.map(servicoPublico),
    servico: servicoPublico(resolvido.servicos[0]),
    duracao_total_min: duracaoTotal(resolvido.servicos),
    preco_total: precoTotal(resolvido.servicos),
    data,
    fechado: resultado.fechado,
    mensagem: resultado.mensagem,
    horarios: resultado.horarios,
    slots: resultado.slots,
  });
});

// Anexa a lista de serviços de cada agendamento (tabela appointment_services).
function anexarServicos(lista) {
  if (lista.length === 0) return lista;
  const ids = lista.map((a) => a.id);
  const marcadores = ids.map(() => "?").join(",");
  const linhas = db
    .prepare(
      `SELECT aps.appointment_id AS agendamento_id, s.id, s.nome, s.preco, s.duracao_min, s.grupo
       FROM appointment_services aps
       JOIN services s ON s.id = aps.service_id
       WHERE aps.appointment_id IN (${marcadores})
       ORDER BY s.id`
    )
    .all(...ids);
  const porAgendamento = new Map();
  for (const linha of linhas) {
    if (!porAgendamento.has(linha.agendamento_id)) porAgendamento.set(linha.agendamento_id, []);
    porAgendamento.get(linha.agendamento_id).push(servicoPublico(linha));
  }
  for (const a of lista) {
    a.servicos = porAgendamento.get(a.id) || [
      { id: a.service_id, nome: a.servico_nome, preco: a.preco, preco_reais: a.preco / 100, duracao_min: a.duracao_min, grupo: a.grupo },
    ];
    a.preco_total = a.servicos.reduce((t, s) => t + s.preco, 0);
    // Duração combinada: vale o tempo do serviço mais longo, não a soma.
    a.duracao_total_min = Math.max(...a.servicos.map((s) => s.duracao_min));
  }
  return lista;
}

function agendamentoPublico(a) {
  return {
    id: a.id,
    servico_id: a.service_id,
    servico: a.servico_nome,
    servicos: a.servicos || [],
    servicos_nomes: (a.servicos || []).map((s) => s.nome),
    preco: a.preco,
    preco_reais: a.preco / 100,
    preco_total: a.preco_total ?? a.preco,
    preco_total_reais: (a.preco_total ?? a.preco) / 100,
    duracao_min: a.duracao_min,
    duracao_total_min: a.duracao_total_min ?? a.duracao_min,
    grupo: a.grupo,
    data: String(a.inicio).slice(0, 10),
    hora_inicio: String(a.inicio).slice(11, 16),
    hora_fim: String(a.fim).slice(11, 16),
    inicio: a.inicio,
    fim: a.fim,
    status: a.status,
    criado_em: a.criado_em,
    cliente_nome: a.cliente_nome || null,
    cliente_telefone: a.cliente_telefone || null,
  };
}

const SELECT_AGENDAMENTO = `
  SELECT a.id, a.service_id, a.inicio, a.fim, a.status, a.criado_em,
         a.cliente_nome, a.cliente_telefone,
         s.nome AS servico_nome, s.preco, s.duracao_min, s.grupo
  FROM appointments a
  JOIN services s ON s.id = a.service_id
`;

// Cria um agendamento dentro de uma transação (BEGIN IMMEDIATE), com
// revalidação de todas as regras no servidor. Usado tanto pelo cliente
// logado quanto pelo visitante (sem login). Retorna { status, agendamento }
// ou { status, erro }.
function criarAgendamento({ userId, clienteNome, clienteTelefone, servicos, data, hora_inicio }) {
  const combinacao = validarCombinacao(servicos);
  if (!combinacao.valido) {
    return { status: 400, erro: combinacao.erro };
  }
  if (!dataValida(data)) {
    return { status: 400, erro: "Informe uma data válida (AAAA-MM-DD)." };
  }
  if (!horaValida(hora_inicio)) {
    return { status: 400, erro: "Informe um horário válido (HH:MM)." };
  }

  const duracao = duracaoTotal(servicos);
  const inicio = `${data} ${hora_inicio}`;
  const fimMin = textoParaMinutos(hora_inicio) + duracao;
  const fim = `${data} ${minutosParaTexto(fimMin)}`;
  const inicioMs = dataHoraParaMs(inicio);
  const fimMs = dataHoraParaMs(fim);

  // A verificação de conflito acontece dentro da transação, com
  // BEGIN IMMEDIATE: enquanto uma escrita está em curso, a outra espera;
  // ao entrar, ela vê o agendamento já gravado e recebe 409.
  try {
    db.exec("BEGIN IMMEDIATE");
    const base = validarHorarioBase(servicos, data, hora_inicio);
    if (!base.valido) {
      db.exec("ROLLBACK");
      return { status: 400, erro: base.erro };
    }
    const ocupacao = buscarOcupacao(data);
    const conflito = haSobreposicao(inicioMs, fimMs, ocupacao);
    if (conflito) {
      db.exec("ROLLBACK");
      return { status: 409, erro: "Esse horário acabou de ser ocupado. Escolha outro horário." };
    }
    const resultado = db
      .prepare(
        "INSERT INTO appointments (user_id, service_id, inicio, fim, status, cliente_nome, cliente_telefone) VALUES (?, ?, ?, ?, 'agendado', ?, ?)"
      )
      .run(userId, servicos[0].id, inicio, fim, clienteNome || null, clienteTelefone || null);
    const inserirServico = db.prepare(
      "INSERT INTO appointment_services (appointment_id, service_id) VALUES (?, ?)"
    );
    for (const s of servicos) {
      inserirServico.run(resultado.lastInsertRowid, s.id);
    }
    db.exec("COMMIT");
    const criado = anexarServicos(
      db.prepare(`${SELECT_AGENDAMENTO} WHERE a.id = ?`).all(resultado.lastInsertRowid)
    )[0];
    return { status: 201, agendamento: agendamentoPublico(criado) };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Já estava fora da transação.
    }
    console.error(err);
    return { status: 500, erro: "Erro interno do servidor. Tente novamente." };
  }
}

// Monta o link do WhatsApp da barbearia com os dados do agendamento.
function whatsappDoAgendamento(agendamento, nome, telefone) {
  const mensagem = montarMensagemWhatsApp({
    nome,
    telefone,
    servicos: agendamento.servicos_nomes,
    data: agendamento.data,
    horaInicio: agendamento.hora_inicio,
    horaFim: agendamento.hora_fim,
    precoTotal: agendamento.preco_total,
  });
  return linkWhatsApp(mensagem);
}

// POST /api/agendamentos — cria um agendamento (cliente logado).
// Corpo: { servico_ids: [1, 4], data, hora_inicio } (ou o servico_id antigo).
router.post("/agendamentos", autenticar, (req, res) => {
  const resolvido = resolverServicos(req.body || {});
  if (resolvido.erro) {
    return res.status(400).json({ erro: resolvido.erro });
  }
  const { data, hora_inicio } = req.body || {};
  const resultado = criarAgendamento({
    userId: req.usuario.id,
    clienteNome: req.usuario.nome,
    clienteTelefone: req.usuario.telefone,
    servicos: resolvido.servicos,
    data,
    hora_inicio,
  });
  if (resultado.erro) {
    return res.status(resultado.status).json({ erro: resultado.erro });
  }
  return res.status(201).json({
    mensagem: "Agendamento confirmado!",
    agendamento: resultado.agendamento,
    whatsapp_url: whatsappDoAgendamento(resultado.agendamento, req.usuario.nome, req.usuario.telefone),
  });
});

// Usuário "Visitante": dono dos agendamentos feitos sem login.
function buscarVisitante() {
  let visitante = db
    .prepare("SELECT id FROM users WHERE email = 'visitante@imperiobarber.com'")
    .get();
  if (!visitante) {
    const hash = bcrypt.hashSync("visitante-sem-login", 10);
    const r = db
      .prepare(
        "INSERT OR IGNORE INTO users (nome, telefone, email, senha_hash, papel) VALUES ('Visitante', '', 'visitante@imperiobarber.com', ?, 'cliente')"
      )
      .run(hash);
    visitante = { id: r.lastInsertRowid };
  }
  return visitante;
}

// POST /api/agendamentos/publico — cria um agendamento sem login,
// só com nome e telefone (rota pública).
// Corpo: { nome, telefone, servico_ids: [1, 4], data, hora_inicio }.
router.post("/agendamentos/publico", (req, res) => {
  const { nome, telefone, data, hora_inicio } = req.body || {};
  const nomeLimpo = String(nome || "").trim();
  if (nomeLimpo.length < 2) {
    return res.status(400).json({ erro: "Informe seu nome (mínimo 2 caracteres)." });
  }
  if (!validarTelefone(telefone)) {
    return res.status(400).json({ erro: "Informe um telefone válido com DDD, ex.: (99) 99999-9999." });
  }
  const resolvido = resolverServicos(req.body || {});
  if (resolvido.erro) {
    return res.status(400).json({ erro: resolvido.erro });
  }
  const telefoneDigitos = somenteDigitos(telefone);
  const resultado = criarAgendamento({
    userId: buscarVisitante().id,
    clienteNome: nomeLimpo,
    clienteTelefone: telefoneDigitos,
    servicos: resolvido.servicos,
    data,
    hora_inicio,
  });
  if (resultado.erro) {
    return res.status(resultado.status).json({ erro: resultado.erro });
  }
  return res.status(201).json({
    mensagem: "Agendamento confirmado!",
    agendamento: resultado.agendamento,
    whatsapp_url: whatsappDoAgendamento(resultado.agendamento, nomeLimpo, telefoneDigitos),
  });
});

// GET /api/agendamentos/meus — agendamentos do usuário logado.
router.get("/agendamentos/meus", autenticar, (req, res) => {
  const agora = agoraFortaleza();
  const agendamentos = anexarServicos(
    db
      .prepare(
        `${SELECT_AGENDAMENTO}
         WHERE a.user_id = ?
         ORDER BY (a.inicio < ?) ASC, a.inicio ASC`
      )
      .all(req.usuario.id, agora)
  );
  return res.json({ agendamentos: agendamentos.map(agendamentoPublico) });
});

// POST /api/agendamentos/:id/cancelar — cancela com no mínimo 3h de antecedência.
router.post("/agendamentos/:id/cancelar", autenticar, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "Agendamento não encontrado." });
  }
  const agendamento = db
    .prepare("SELECT * FROM appointments WHERE id = ?")
    .get(id);
  if (!agendamento || agendamento.user_id !== req.usuario.id) {
    return res.status(404).json({ erro: "Agendamento não encontrado." });
  }
  if (agendamento.status !== "agendado") {
    return res.status(400).json({ erro: "Só é possível cancelar um agendamento ativo." });
  }
  const inicioMs = dataHoraParaMs(agendamento.inicio);
  const agoraMs = dataHoraParaMs(agoraFortaleza());
  if (inicioMs - agoraMs < CANCELAMENTO_MINIMO_MS) {
    return res.status(400).json({
      erro: "O cancelamento precisa ser feito com no mínimo 3 horas de antecedência.",
    });
  }
  db.prepare("UPDATE appointments SET status = 'cancelado' WHERE id = ?").run(id);
  return res.json({ mensagem: "Agendamento cancelado." });
});

module.exports = router;
// Compartilhado com as rotas do admin (área do barbeiro).
module.exports.anexarServicos = anexarServicos;
module.exports.agendamentoPublico = agendamentoPublico;
module.exports.SELECT_AGENDAMENTO = SELECT_AGENDAMENTO;
