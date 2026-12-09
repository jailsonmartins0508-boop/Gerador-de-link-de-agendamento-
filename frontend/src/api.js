// Cliente HTTP simples para a API da Império Barber.

// Em produção o site e a API estão na mesma origem, então a URL é
// relativa (vazia). Em desenvolvimento, use VITE_API_URL=http://localhost:3001.
export const API_URL = import.meta.env.VITE_API_URL || "";

export function lerToken() {
  return localStorage.getItem("imperio_token");
}

async function tratarResposta(res) {
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(dados.erro || "Algo deu errado. Tente novamente.");
  }
  return dados;
}

export async function api(path, { metodo = "GET", corpo, token } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  });
  return tratarResposta(res);
}

// Rotas de autenticação
export const authApi = {
  cadastro: (dados) => api("/api/auth/cadastro", { metodo: "POST", corpo: dados }),
  login: (dados) => api("/api/auth/login", { metodo: "POST", corpo: dados }),
  eu: (token) => api("/api/auth/eu", { token }),
};

// Rotas de serviços e agendamentos
export const servicosApi = {
  listar: () => api("/api/servicos"),
};

export const agendamentosApi = {
  // servicoIds: um id ou uma lista de ids (vários serviços rápidos juntos).
  disponibilidade: (servicoIds, data) => {
    const ids = Array.isArray(servicoIds) ? servicoIds.join(",") : servicoIds;
    return api(`/api/disponibilidade?servico_ids=${ids}&data=${data}`);
  },
  criar: (dados, token) => api("/api/agendamentos", { metodo: "POST", corpo: dados, token }),
  // Sem login: só nome e telefone. Devolve também o link do WhatsApp.
  criarPublico: (dados) => api("/api/agendamentos/publico", { metodo: "POST", corpo: dados }),
  meus: (token) => api("/api/agendamentos/meus", { token }),
  cancelar: (id, token) =>
    api(`/api/agendamentos/${id}/cancelar`, { metodo: "POST", token }),
};

// Área do admin (só o dono da barbearia)
export const adminApi = {
  agenda: (data, token) => api(`/api/admin/agendamentos?data=${data}`, { token }),
  mudarStatus: (id, status, token) =>
    api(`/api/admin/agendamentos/${id}/status`, { metodo: "POST", corpo: { status }, token }),
};

export function formatarPreco(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarData(dataIso) {
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  return new Date(ano, mes - 1, dia).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function hojeIso() {
  const agora = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}
