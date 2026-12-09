const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { gerarToken, autenticar } = require("../auth");
const { somenteDigitos, validarEmail, validarCadastro, usuarioPublico } = require("../validacao");

const router = express.Router();

// POST /api/auth/cadastro — cria um cliente e já devolve o token.
router.post("/cadastro", (req, res) => {
  const { nome, telefone, email, senha } = req.body || {};
  const erros = validarCadastro({ nome, telefone, email, senha });
  if (erros.length > 0) {
    return res.status(400).json({ erro: erros[0], erros });
  }

  const emailNormalizado = String(email).trim().toLowerCase();
  const existente = db.prepare("SELECT id FROM users WHERE email = ?").get(emailNormalizado);
  if (existente) {
    return res.status(409).json({ erro: "Este e-mail já está cadastrado. Tente entrar." });
  }

  const senhaHash = bcrypt.hashSync(String(senha), 10);
  const resultado = db
    .prepare(
      "INSERT INTO users (nome, telefone, email, senha_hash, papel) VALUES (?, ?, ?, ?, 'cliente')"
    )
    .run(String(nome).trim(), somenteDigitos(telefone), emailNormalizado, senhaHash);

  const usuario = db
    .prepare("SELECT id, nome, telefone, email, papel FROM users WHERE id = ?")
    .get(resultado.lastInsertRowid);
  return res.status(201).json({
    mensagem: "Cadastro realizado com sucesso. Bem-vindo à Império Barber!",
    token: gerarToken(usuario),
    usuario: usuarioPublico(usuario),
  });
});

// POST /api/auth/login — e-mail + senha (vale também para o admin do seed).
router.post("/login", (req, res) => {
  const { email, senha } = req.body || {};
  if (!validarEmail(email) || !senha) {
    return res.status(400).json({ erro: "Informe um e-mail válido e a senha." });
  }

  const emailNormalizado = String(email).trim().toLowerCase();
  const usuario = db.prepare("SELECT * FROM users WHERE email = ?").get(emailNormalizado);
  if (!usuario || !bcrypt.compareSync(String(senha), usuario.senha_hash)) {
    return res.status(401).json({ erro: "E-mail ou senha incorretos." });
  }

  return res.json({
    mensagem: "Login realizado com sucesso.",
    token: gerarToken(usuario),
    usuario: usuarioPublico(usuario),
  });
});

// GET /api/auth/eu — usuário logado (rota protegida).
router.get("/eu", autenticar, (req, res) => {
  return res.json({ usuario: usuarioPublico(req.usuario) });
});

module.exports = router;
