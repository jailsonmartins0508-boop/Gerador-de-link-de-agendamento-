const jwt = require("jsonwebtoken");
const db = require("./db");

const SEGREDO = process.env.JWT_SECRET || "imperio-barber-dev-apenas-local";
if (!process.env.JWT_SECRET) {
  console.warn(
    "AVISO: JWT_SECRET não definido no .env — usando segredo temporário. " +
      "Defina um valor longo e aleatório no .env para sessões estáveis."
  );
}

function gerarToken(usuario) {
  return jwt.sign(
    { id: usuario.id, papel: usuario.papel },
    SEGREDO,
    { expiresIn: "7d" }
  );
}

// Exige token válido no header Authorization: Bearer <token>.
// Anexa req.usuario com { id, nome, telefone, email, papel }.
function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization || "";
  const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  if (!token) {
    return res.status(401).json({ erro: "Você precisa entrar para acessar." });
  }
  let dados;
  try {
    dados = jwt.verify(token, SEGREDO);
  } catch {
    return res.status(401).json({ erro: "Sessão expirada ou inválida. Entre novamente." });
  }
  const usuario = db
    .prepare("SELECT id, nome, telefone, email, papel FROM users WHERE id = ?")
    .get(dados.id);
  if (!usuario) {
    return res.status(401).json({ erro: "Usuário não encontrado. Entre novamente." });
  }
  req.usuario = usuario;
  return next();
}

// Uso nas próximas etapas: só permite o dono (admin).
function soAdmin(req, res, next) {
  if (!req.usuario || req.usuario.papel !== "admin") {
    return res.status(403).json({ erro: "Acesso restrito ao administrador." });
  }
  return next();
}

module.exports = { gerarToken, autenticar, soAdmin };
