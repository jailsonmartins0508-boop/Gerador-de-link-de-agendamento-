import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Página inicial pós-login (placeholder das próximas etapas).
export default function Inicio() {
  const { usuario, sair } = useAuth();
  const navegar = useNavigate();

  function aoSair() {
    sair();
    navegar("/login", { replace: true });
  }

  return (
    <main className="pagina">
      <div className="cartao">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        <h1>Olá, {usuario?.nome?.split(" ")[0] || "cliente"}!</h1>
        <p className="subtitulo">
          Você está logado{usuario?.papel === "admin" ? " como administrador" : ""}.
          Em breve, aqui você vai agendar seu horário e ver seus agendamentos.
        </p>
        <p className="info">
          📍 Rua Belo Leão, 1545 — Matadouro, Matões-MA
          <br />
          🕗 Segunda a sábado, das 8h às 18h
        </p>
        <button type="button" className="botao" onClick={() => navegar("/agendar")}>
          Agendar horário
        </button>
        <button
          type="button"
          className="botao botao-secundario"
          onClick={() => navegar("/meus-agendamentos")}
        >
          Meus agendamentos
        </button>
        <button type="button" className="botao botao-secundario" onClick={aoSair}>
          Sair
        </button>
      </div>
    </main>
  );
}
