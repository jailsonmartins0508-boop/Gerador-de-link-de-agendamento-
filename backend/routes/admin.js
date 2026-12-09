const express = require("express");
const db = require("../db");
const { autenticar, soAdmin } = require("../auth");
const { dataValida } = require("../disponibilidade");
const {
  anexarServicos,
  agendamentoPublico,
  SELECT_AGENDAMENTO,
} = require("./agendamentos");

const router = express.Router();

// Tudo aqui é só do administrador (o dono da barbearia).
router.use(autenticar, soAdmin);

// Nome e telefone do cliente: do agendamento (visitante) ou da conta
// (cliente logado). O COALESCE cobre os dois casos.
const SELECT_ADMIN = SELECT_AGENDAMENTO.replace(
  "s.nome AS servico_nome, s.preco, s.duracao_min, s.grupo",
  `s.nome AS servico_nome, s.preco, s.duracao_min, s.grupo,
   COALESCE(a.cliente_nome, u.nome) AS cliente_nome,
   COALESCE(a.cliente_telefone, u.telefone) AS cliente_telefone`
).replace(
  "JOIN services s ON s.id = a.service_id",
  "JOIN services s ON s.id = a.service_id\n  JOIN users u ON u.id = a.user_id"
);

// GET /api/admin/agendamentos?data=AAAA-MM-DD — agenda do dia.
// Sem data, usa o dia de hoje.
router.get("/agendamentos", (req, res) => {
  const data = req.query.data || new Date().toISOString().slice(0, 10);
  if (!dataValida(data)) {
    return res.status(400).json({ erro: "Informe uma data válida (AAAA-MM-DD)." });
  }
  const lista = anexarServicos(
    db
      .prepare(
        `${SELECT_ADMIN}
         WHERE date(a.inicio) = ?
         ORDER BY a.inicio ASC`
      )
      .all(data)
  );
  return res.json({ data, agendamentos: lista.map(agendamentoPublico) });
});

// POST /api/admin/agendamentos/:id/status — muda o status.
// Corpo: { status: "concluido" | "cancelado" | "faltou" }.
router.post("/agendamentos/:id/status", (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: "Agendamento não encontrado." });
  }
  if (!["concluido", "cancelado", "faltou"].includes(status)) {
    return res.status(400).json({ erro: "Status inválido." });
  }
  const agendamento = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id);
  if (!agendamento) {
    return res.status(404).json({ erro: "Agendamento não encontrado." });
  }
  db.prepare("UPDATE appointments SET status = ? WHERE id = ?").run(status, id);
  const atualizado = anexarServicos(
    db.prepare(`${SELECT_ADMIN} WHERE a.id = ?`).all(id)
  )[0];
  return res.json({ mensagem: "Status atualizado.", agendamento: agendamentoPublico(atualizado) });
});

module.exports = router;
