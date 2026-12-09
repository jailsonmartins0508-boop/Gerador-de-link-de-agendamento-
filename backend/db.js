const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dbPath = path.join(__dirname, "database.sqlite");
const db = new DatabaseSync(dbPath);

// Garante integridade referencial
db.exec("PRAGMA foreign_keys = ON");

// Cria o schema completo (idempotente)
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('cliente', 'admin')) DEFAULT 'cliente'
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  preco INTEGER NOT NULL,
  duracao_min INTEGER NOT NULL,
  grupo TEXT NOT NULL CHECK (grupo IN ('rapido', 'longo')),
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('agendado', 'concluido', 'cancelado', 'faltou')) DEFAULT 'agendado',
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointment_services (
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id),
  PRIMARY KEY (appointment_id, service_id)
);

CREATE TABLE IF NOT EXISTS schedule (
  dia_semana INTEGER PRIMARY KEY,
  hora_inicio TEXT,
  hora_fim TEXT,
  pausa_inicio TEXT,
  pausa_fim TEXT
);

CREATE TABLE IF NOT EXISTS blocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  motivo TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  preco INTEGER NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantidade INTEGER NOT NULL DEFAULT 1,
  valor INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento', 'pago')) DEFAULT 'aguardando_pagamento',
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// Migração: agendamentos de visitantes guardam o nome e o telefone
// informados na hora de agendar (sem criar conta).
for (const coluna of ["cliente_nome TEXT", "cliente_telefone TEXT"]) {
  const nomeColuna = coluna.split(" ")[0];
  const existe = db
    .prepare("PRAGMA table_info(appointments)")
    .all()
    .some((c) => c.name === nomeColuna);
  if (!existe) db.exec(`ALTER TABLE appointments ADD COLUMN ${coluna}`);
}

module.exports = db;
