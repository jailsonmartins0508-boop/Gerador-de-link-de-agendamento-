import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Página inicial: aberta para todo mundo, sem precisar de login.
// Quem tem conta vê os botões de "Meus agendamentos" e "Sair";
// quem não tem agenda direto e entra só se quiser.
export default function Inicio() {
  const { usuario, sair } = useAuth();
  const navegar = useNavigate();

  function aoSair() {
    sair();
    navegar("/", { replace: true });
  }

  return (
    <main className="pagina">
      <div className="cartao">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        {usuario ? (
          <h1>Olá, {usuario?.nome?.split(" ")[0] || "cliente"}!</h1>
        ) : (
          <h1>Bem-vindo à Império Barber!</h1>
        )}
        <p className="subtitulo">
          {usuario
            ? `Você está logado${usuario?.papel === "admin" ? " como administrador" : ""}.`
            : "Agende seu horário sem criar conta: só nome e WhatsApp."}
        </p>
        <p className="info">
          📍 Rua Belo Leão, 1545 — Matadouro, Matões-MA
          <br />
          🕗 Segunda a sábado, das 8h às 18h
        </p>
        <button type="button" className="botao" onClick={() => navegar("/agendar")}>
          Agendar horário
        </button>
        {usuario?.papel === "admin" && (
          <button
            type="button"
            className="botao botao-secundario"
            onClick={() => navegar("/admin")}
          >
            Área do admin
          </button>
        )}
        {usuario ? (
          <>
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
          </>
        ) : (
          <button
            type="button"
            className="botao botao-secundario"
            onClick={() => navegar("/login")}
          >
            Entrar (clientes com conta)
          </button>
        )}
      </div>
    </main>
  );
}
