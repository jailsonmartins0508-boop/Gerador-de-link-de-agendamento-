// Validações de cadastro/login (espelham as do frontend).
// Telefone: aceita com ou sem máscara; guarda só os dígitos.

function somenteDigitos(valor) {
  return String(valor || "").replace(/\D/g, "");
}

function validarEmail(email) {
  const valor = String(email || "").trim().toLowerCase();
  // E-mail simples e suficiente para cadastro local.
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor);
}

// Telefone brasileiro: DDD (11 a 99) + 8 dígitos (fixo) ou 9 dígitos
// (celular, começando com 9). Total: 10 ou 11 dígitos.
function validarTelefone(telefone) {
  const digitos = somenteDigitos(telefone);
  if (digitos.length !== 10 && digitos.length !== 11) return false;
  const ddd = Number(digitos.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  if (digitos.length === 11 && digitos[2] !== "9") return false;
  return true;
}

function validarCadastro({ nome, telefone, email, senha }) {
  const erros = [];
  if (!nome || String(nome).trim().length < 2) {
    erros.push("Informe o nome completo (mínimo 2 caracteres).");
  }
  if (!validarTelefone(telefone)) {
    erros.push("Informe um telefone válido com DDD, ex.: (99) 99999-9999.");
  }
  if (!validarEmail(email)) {
    erros.push("Informe um e-mail válido.");
  }
  if (!senha || String(senha).length < 6) {
    erros.push("A senha precisa ter no mínimo 6 caracteres.");
  }
  return erros;
}

// Retorna o usuário sem campos sensíveis.
function usuarioPublico(u) {
  if (!u) return null;
  return {
    id: u.id,
    nome: u.nome,
    telefone: u.telefone,
    email: u.email,
    papel: u.papel,
  };
}

module.exports = { somenteDigitos, validarEmail, validarTelefone, validarCadastro, usuarioPublico };
