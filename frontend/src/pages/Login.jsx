import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { validarEmail } from "../validacao";

export default function Login() {
  const { entrar } = useAuth();
  const navegar = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(e) {
    e.preventDefault();
    setErro("");
    if (!validarEmail(email)) return setErro("Informe um e-mail válido.");
    if (!senha) return setErro("Informe a senha.");
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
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
        <h1>Entrar</h1>
        <p className="subtitulo">Acesse sua conta para ver seus agendamentos.</p>

        {erro && <p className="erro" role="alert">{erro}</p>}

        <form onSubmit={aoEnviar} noValidate>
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
            Senha
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Sua senha"
              autoComplete="current-password"
              required
            />
          </label>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? "Entrando..." : "Entrar"}
          </button>
        </form>

        <p className="rodape">
          Ainda não tem conta? <Link to="/cadastro">Cadastre-se</Link>
        </p>
        <p className="rodape">
          Prefere sem conta? <Link to="/agendar">Agendar só com nome e WhatsApp</Link>
        </p>
      </div>
    </main>
  );
}
