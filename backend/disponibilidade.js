// Regras de disponibilidade da Império Barber (servidor é a fonte da verdade).
// Horários em "HH:MM", datas em "AAAA-MM-DD", agendamentos em "AAAA-MM-DD HH:MM".
// Tudo em America/Fortaleza (UTC-3, sem horário de verão).
const db = require("./db");

const ABERTURA_MIN = 8 * 60; // 08:00
const FECHAMENTO_MIN = 18 * 60; // 18:00
const PAUSA_INICIO_MIN = 12 * 60; // 12:00
const PAUSA_FIM_MIN = 14 * 60; // 14:00
const CANCELAMENTO_MINIMO_MS = 3 * 60 * 60 * 1000; // 3 horas

// Grade dos rápidos: de 40 em 40 min a partir das 8h.
const GRADE_RAPIDO_MIN = [480, 520, 560, 600, 640, 680, 840, 880, 920, 960, 1000, 1040];
// Grade dos longos: inícios às 8h, 10h, 14h e 16h.
const GRADE_LONGO_MIN = [480, 600, 840, 960];

function minutosParaTexto(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function textoParaMinutos(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

// "AAAA-MM-DD HH:MM" -> ms (tratado como horário local ingênuo, comparações relativas).
function dataHoraParaMs(dataHora) {
  const [data, hora] = String(dataHora).split(" ");
  const [ano, mes, dia] = data.split("-").map(Number);
  const [h, m] = hora.split(":").map(Number);
  return Date.UTC(ano, mes - 1, dia, h, m);
}

// Agora em America/Fortaleza, no formato "AAAA-MM-DD HH:MM".
function agoraFortaleza() {
  const agora = new Date(Date.now() - 3 * 60 * 60 * 1000); // UTC-3
  const p = (n) => String(n).padStart(2, "0");
  return (
    `${agora.getUTCFullYear()}-${p(agora.getUTCMonth() + 1)}-${p(agora.getUTCDate())} ` +
    `${p(agora.getUTCHours())}:${p(agora.getUTCMinutes())}`
  );
}

function dataValida(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data || ""))) return false;
  const [ano, mes, dia] = String(data).split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
  );
}

function horaValida(hora) {
  if (!/^\d{2}:\d{2}$/.test(String(hora || ""))) return false;
  const [h, m] = String(hora).split(":").map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

// 0 = domingo ... 6 = sábado (UTC, pois a data é ingênua).
function diaSemana(data) {
  const [ano, mes, dia] = String(data).split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

function buscarServico(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return null;
  return db.prepare("SELECT * FROM services WHERE id = ? AND ativo = 1").get(n) || null;
}

function buscarHorarioDia(diaSemanaNum) {
  return db.prepare("SELECT * FROM schedule WHERE dia_semana = ?").get(diaSemanaNum) || null;
}

// Agendamentos agendados e bloqueios que tocam o dia (para checar sobreposição).
function buscarOcupacao(data) {
  const inicioDia = `${data} 00:00`;
  const fimDia = `${data} 23:59`;
  const agendamentos = db
    .prepare(
      "SELECT inicio, fim FROM appointments WHERE status = 'agendado' AND inicio >= ? AND inicio <= ?"
    )
    .all(inicioDia, fimDia);
  const bloqueios = db
    .prepare("SELECT inicio, fim, motivo FROM blocks WHERE fim > ? AND inicio < ?")
    .all(inicioDia, fimDia);
  return { agendamentos, bloqueios };
}

function haSobreposicao(inicioMs, fimMs, ocupacao) {
  for (const item of [...ocupacao.agendamentos, ...ocupacao.bloqueios]) {
    const itemInicio = dataHoraParaMs(item.inicio);
    const itemFim = dataHoraParaMs(item.fim);
    if (inicioMs < itemFim && fimMs > itemInicio) return item;
  }
  return null;
}

// Valida a combinação de serviços: longos vão sempre sozinhos;
// rápidos podem combinar entre eles.
function validarCombinacao(servicos) {
  if (!Array.isArray(servicos) || servicos.length === 0) {
    return { valido: false, erro: "Escolha ao menos um serviço." };
  }
  const temLongo = servicos.some((s) => s.grupo === "longo");
  if (temLongo && servicos.length > 1) {
    return {
      valido: false,
      erro: "Serviços longos (Luzes, Nevou, Selagem e Botox) são agendados sozinhos, sem combinar com outros serviços.",
    };
  }
  return { valido: true };
}

// Duração combinada: vale o tempo do serviço mais longo, não a soma.
// (Ex.: degradê 30 min + barba 15 min = 30 min; social 25 min +
// sobrancelha 5 min = 25 min.)
function duracaoTotal(servicos) {
  return Math.max(...servicos.map((s) => s.duracao_min));
}

function precoTotal(servicos) {
  return servicos.reduce((total, s) => total + s.preco, 0);
}

// Valida um horário de início para um conjunto de serviços numa data,
// ignorando ocupação. Retorna { valido: true } ou { valido: false, erro }.
function validarHorarioBase(servicos, data, horaInicio) {
  const lista = Array.isArray(servicos) ? servicos : [servicos];
  const combinacao = validarCombinacao(lista);
  if (!combinacao.valido) return combinacao;
  const dia = diaSemana(data);
  const horarioDia = buscarHorarioDia(dia);
  if (!horarioDia || !horarioDia.hora_inicio || !horarioDia.hora_fim) {
    return { valido: false, erro: "Domingo a barbearia está fechada." };
  }
  const duracao = duracaoTotal(lista);
  const inicioMin = textoParaMinutos(horaInicio);
  const fimMin = inicioMin + duracao;
  const ehLongo = lista.some((s) => s.grupo === "longo");
  const grade = ehLongo ? GRADE_LONGO_MIN : GRADE_RAPIDO_MIN;
  if (!grade.includes(inicioMin)) {
    return {
      valido: false,
      erro: ehLongo
        ? "Serviços longos só começam às 8h, 10h, 14h ou 16h."
        : "Esse horário não faz parte da grade de atendimento.",
    };
  }
  if (fimMin > FECHAMENTO_MIN) {
    return { valido: false, erro: "Os serviços terminariam depois das 18h." };
  }
  // Não pode cruzar a pausa de almoço (12h às 14h).
  if (inicioMin < PAUSA_FIM_MIN && fimMin > PAUSA_INICIO_MIN) {
    return { valido: false, erro: "Esse horário cruza a pausa de almoço (12h às 14h)." };
  }
  // Não pode ser no passado.
  const inicioMs = dataHoraParaMs(`${data} ${horaInicio}`);
  if (inicioMs <= dataHoraParaMs(agoraFortaleza())) {
    return { valido: false, erro: "Esse horário já passou. Escolha outro horário." };
  }
  return { valido: true };
}

// Lista os horários de início válidos para um conjunto de serviços numa
// data. Cada item traz início e fim (o intervalo que os serviços ocupam).
function listarHorariosDisponiveis(servicos, data) {
  const lista = Array.isArray(servicos) ? servicos : [servicos];
  const dia = diaSemana(data);
  const horarioDia = buscarHorarioDia(dia);
  if (!horarioDia || !horarioDia.hora_inicio || !horarioDia.hora_fim) {
    return { fechado: true, horarios: [], slots: [], mensagem: "Domingo a barbearia está fechada." };
  }
  const duracao = duracaoTotal(lista);
  const ehLongo = lista.some((s) => s.grupo === "longo");
  const grade = ehLongo ? GRADE_LONGO_MIN : GRADE_RAPIDO_MIN;
  const ocupacao = buscarOcupacao(data);
  const agoraMs = dataHoraParaMs(agoraFortaleza());
  const horarios = [];
  const slots = [];
  for (const inicioMin of grade) {
    const fimMin = inicioMin + duracao;
    if (fimMin > FECHAMENTO_MIN) continue;
    if (inicioMin < PAUSA_FIM_MIN && fimMin > PAUSA_INICIO_MIN) continue;
    const horaInicio = minutosParaTexto(inicioMin);
    const horaFim = minutosParaTexto(fimMin);
    const inicioMs = dataHoraParaMs(`${data} ${horaInicio}`);
    if (inicioMs <= agoraMs) continue;
    if (haSobreposicao(inicioMs, inicioMs + duracao * 60000, ocupacao)) continue;
    horarios.push(horaInicio);
    slots.push({ inicio: horaInicio, fim: horaFim });
  }
  return { fechado: false, horarios, slots, mensagem: null };
}

function formatarPreco(centavos) {
  return (centavos / 100).toFixed(2);
}

function servicoPublico(s) {
  if (!s) return null;
  return {
    id: s.id,
    nome: s.nome,
    preco: s.preco,
    preco_reais: Number(formatarPreco(s.preco)),
    duracao_min: s.duracao_min,
    grupo: s.grupo,
  };
}

module.exports = {
  ABERTURA_MIN,
  FECHAMENTO_MIN,
  CANCELAMENTO_MINIMO_MS,
  minutosParaTexto,
  textoParaMinutos,
  dataHoraParaMs,
  agoraFortaleza,
  dataValida,
  horaValida,
  diaSemana,
  buscarServico,
  buscarHorarioDia,
  buscarOcupacao,
  haSobreposicao,
  validarCombinacao,
  duracaoTotal,
  precoTotal,
  validarHorarioBase,
  listarHorariosDisponiveis,
  servicoPublico,
};
