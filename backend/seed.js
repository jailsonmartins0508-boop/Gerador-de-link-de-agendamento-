require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const bcrypt = require("bcryptjs");
const db = require("./db");

// Serviços exatos da barbearia. Preço em centavos (R$ 20 = 2000).
const SERVICES = [
  // Rápidos — grade de 40 em 40 min
  { nome: "Degradê", preco: 2000, duracao_min: 30, grupo: "rapido" },
  { nome: "Social", preco: 1500, duracao_min: 25, grupo: "rapido" },
  { nome: "Só na tesoura", preco: 2000, duracao_min: 30, grupo: "rapido" },
  { nome: "Barba", preco: 1000, duracao_min: 15, grupo: "rapido" },
  { nome: "Sobrancelha", preco: 500, duracao_min: 5, grupo: "rapido" },
  { nome: "Combo degradê + barba + sobrancelha", preco: 3000, duracao_min: 45, grupo: "rapido" },
  { nome: "Pigmentação", preco: 1500, duracao_min: 25, grupo: "rapido" },
  { nome: "Hidratação", preco: 1000, duracao_min: 20, grupo: "rapido" },
  // Longos — grade de 2 em 2 horas (inícios 8h, 10h, 14h e 16h)
  { nome: "Luzes", preco: 6000, duracao_min: 120, grupo: "longo" },
  { nome: "Nevou", preco: 7000, duracao_min: 120, grupo: "longo" },
  { nome: "Selagem", preco: 7000, duracao_min: 120, grupo: "longo" },
  { nome: "Botox", preco: 7000, duracao_min: 120, grupo: "longo" },
];

function seed() {
  // Serviços (idempotente: insere se não existir; se já existir pelo
  // nome, atualiza preço, duração e grupo — assim uma mudança aqui
  // passa a valer no próximo deploy, sem apagar os agendamentos).
  const insertService = db.prepare(
    `INSERT INTO services (nome, preco, duracao_min, grupo, ativo)
     VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(nome) DO UPDATE SET
       preco = excluded.preco,
       duracao_min = excluded.duracao_min,
       grupo = excluded.grupo`
  );
  for (const s of SERVICES) insertService.run(s.nome, s.preco, s.duracao_min, s.grupo);

  // Horários: segunda (1) a sábado (6), 8h às 18h, pausa 12h às 14h.
  // Domingo (0): fechado — sem hora de início/fim.
  const upsertSchedule = db.prepare(
    `INSERT INTO schedule (dia_semana, hora_inicio, hora_fim, pausa_inicio, pausa_fim)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(dia_semana) DO UPDATE SET
       hora_inicio = excluded.hora_inicio,
       hora_fim = excluded.hora_fim,
       pausa_inicio = excluded.pausa_inicio,
       pausa_fim = excluded.pausa_fim`
  );
  for (let dia = 1; dia <= 6; dia++) {
    upsertSchedule.run(dia, "08:00", "18:00", "12:00", "14:00");
  }
  upsertSchedule.run(0, null, null, null, null); // domingo fechado

  // Produto Pomada modeladora removido a pedido do dono em 09/12/2026
  // (aba de produtos retirada do app).

  // Admin de exemplo. Senha via .env (ADMIN_PASSWORD); padrão admin123 só
  // se a variável não existir — troque no primeiro acesso.
  // A senha do admin sempre segue o valor de ADMIN_PASSWORD: se a
  // variável mudar no Render, o próximo deploy atualiza a senha.
  const adminEmail = process.env.ADMIN_EMAIL || "admin@imperiobarber.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  if (!process.env.ADMIN_PASSWORD) {
    console.log(
      "AVISO: ADMIN_PASSWORD não definida no .env — usando a senha padrão 'admin123'. Troque-a no primeiro acesso."
    );
  }
  const senhaHash = bcrypt.hashSync(adminPassword, 10);
  db.prepare(
    `INSERT INTO users (nome, telefone, email, senha_hash, papel)
     VALUES ('Administrador', '', ?, ?, 'admin')
     ON CONFLICT(email) DO UPDATE SET senha_hash = excluded.senha_hash`
  ).run(adminEmail, senhaHash);

  // Usuário "Visitante": dono dos agendamentos feitos sem login
  // (só com nome e telefone). O nome e o telefone de cada visitante
  // ficam guardados no próprio agendamento (cliente_nome/telefone).
  db.prepare(
    `INSERT INTO users (nome, telefone, email, senha_hash, papel)
     VALUES ('Visitante', '', 'visitante@imperiobarber.com', ?, 'cliente')
     ON CONFLICT(email) DO NOTHING`
  ).run(bcrypt.hashSync("visitante-sem-login", 10));

  const counts = {
    services: db.prepare("SELECT COUNT(*) AS n FROM services").get().n,
    schedule: db.prepare("SELECT COUNT(*) AS n FROM schedule").get().n,
    products: db.prepare("SELECT COUNT(*) AS n FROM products").get().n,
    users: db.prepare("SELECT COUNT(*) AS n FROM users").get().n,
  };
  console.log("Seed concluído:", counts);
  console.log(`Admin: ${adminEmail} (troque a senha no primeiro acesso)`);
}

seed();
