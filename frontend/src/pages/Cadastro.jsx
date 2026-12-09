import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { mascaraTelefone, validarCadastro } from "../validacao";

export default function Cadastro() {
  const { cadastrar } = useAuth();
  const navegar = useNavigate();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(e) {
    e.preventDefault();
    setErro("");
    const erroValidacao = validarCadastro({ nome, telefone, email, senha, confirmarSenha });
    if (erroValidacao) return setErro(erroValidacao);
    setEnviando(true);
    try {
      await cadastrar({ nome: nome.trim(), telefone, email: email.trim(), senha });
      navegar("/", { replace: true });
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pagina">
      <div className="cartao">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        <h1>Criar conta</h1>
        <p className="subtitulo">Cadastre-se para agendar seu horário.</p>

        {erro && <p className="erro" role="alert">{erro}</p>}

        <form onSubmit={aoEnviar} noValidate>
          <label>
            Nome completo
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Seu nome"
              autoComplete="name"
              required
            />
          </label>
          <label>
            Telefone (com DDD)
            <input
              type="tel"
              value={telefone}
              onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
              placeholder="(99) 99999-9999"
              autoComplete="tel"
              inputMode="tel"
              required
            />
          </label>
          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              autoComplete="email"
              required
            />
          </label>
          <label>
            Senha (mínimo 6 caracteres)
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Crie uma senha"
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Confirmar senha
            <input
              type="password"
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              placeholder="Repita a senha"
              autoComplete="new-password"
              required
            />
          </label>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? "Criando conta..." : "Criar conta"}
          </button>
        </form>

        <p className="rodape">
          Já tem conta? <Link to="/login">Entrar</Link>
        </p>
      </div>
    </main>
  );
}
