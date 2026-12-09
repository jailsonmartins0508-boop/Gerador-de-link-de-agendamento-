const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
require("./db"); // cria o banco e o schema, se ainda não existirem

const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth");
const servicosRoutes = require("./routes/servicos");
const agendamentosRoutes = require("./routes/agendamentos");
const adminRoutes = require("./routes/admin");

const app = express();
const PORT = process.env.PORT || 3001;

// Em produção (Render) o site e a API rodam na mesma origem, então o
// navegador não precisa de CORS. Em desenvolvimento, libera o Vite local.
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

// Saúde da API
app.get("/api/saude", (req, res) => {
  res.json({ ok: true });
});

// Autenticação (Etapa 2)
app.use("/api/auth", authRoutes);

// Serviços e agendamentos (Etapa 3)
app.use("/api/servicos", servicosRoutes);
app.use("/api", agendamentosRoutes);

// Área do admin (Etapa 4) — só o dono da barbearia
app.use("/api/admin", adminRoutes);

// Em produção (Render), o próprio backend serve o site já construído
// (frontend/dist). Só vale para rotas fora da API; a API continua em /api.
const fs = require("fs");
const FRONTEND_DIST = path.join(__dirname, "..", "frontend", "dist");
if (fs.existsSync(path.join(FRONTEND_DIST, "index.html"))) {
  app.use(express.static(FRONTEND_DIST));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, "index.html"));
  });
}

// Rota não encontrada
app.use((req, res) => {
  res.status(404).json({ erro: "Rota não encontrada." });
});

// Tratamento de erro em português
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor. Tente novamente." });
});

app.listen(PORT, () => {
  console.log(`API da Império Barber rodando em http://localhost:${PORT}`);
});
