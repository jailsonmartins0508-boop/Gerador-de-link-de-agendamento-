// Validações iguais às do backend (nome, telefone, e-mail, senha).

export function somenteDigitos(valor) {
  return String(valor || "").replace(/\D/g, "");
}

// Aplica a máscara enquanto o usuário digita: (99) 99999-9999
export function mascaraTelefone(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

export function validarTelefone(telefone) {
  const d = somenteDigitos(telefone);
  if (d.length !== 10 && d.length !== 11) return false;
  const ddd = Number(d.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  if (d.length === 11 && d[2] !== "9") return false;
  return true;
}

export function validarCadastro({ nome, telefone, email, senha, confirmarSenha }) {
  if (!nome || nome.trim().length < 2) return "Informe o nome completo (mínimo 2 caracteres).";
  if (!validarTelefone(telefone)) return "Informe um telefone válido com DDD, ex.: (99) 99999-9999.";
  if (!validarEmail(email)) return "Informe um e-mail válido.";
  if (!senha || senha.length < 6) return "A senha precisa ter no mínimo 6 caracteres.";
  if (senha !== confirmarSenha) return "As senhas não conferem.";
  return null;
}
