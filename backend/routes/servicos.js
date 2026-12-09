const express = require("express");
const db = require("../db");
const { servicoPublico } = require("../disponibilidade");

const router = express.Router();

// GET /api/servicos — lista os serviços ativos (rota pública).
router.get("/", (req, res) => {
  const servicos = db
    .prepare(
      `SELECT id, nome, preco, duracao_min, grupo FROM services
       WHERE ativo = 1
       ORDER BY CASE grupo WHEN 'rapido' THEN 0 ELSE 1 END, nome ASC`
    )
    .all();
  return res.json({ servicos: servicos.map(servicoPublico) });
});

module.exports = router;
