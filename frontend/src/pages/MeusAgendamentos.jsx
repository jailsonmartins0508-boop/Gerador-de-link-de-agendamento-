import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { agendamentosApi, formatarData, formatarPreco, lerToken } from "../api";

const STATUS_TEXTO = {
  agendado: "Agendado",
  concluido: "Concluído",
  cancelado: "Cancelado",
  faltou: "Faltou",
};

// Mostra se ainda dá para cancelar (mínimo de 3h de antecedência).
function podeCancelar(a) {
  if (a.status !== "agendado") return { pode: false, motivo: "Esse agendamento não está mais ativo." };
  const inicioMs = new Date(`${a.data}T${a.hora_inicio}:00`).getTime();
  const diffMs = inicioMs - Date.now();
  if (diffMs < 3 * 60 * 60 * 1000) {
    return {
      pode: false,
      motivo: "O prazo de cancelamento (3 horas de antecedência) já passou.",
    };
  }
  return { pode: true, motivo: "" };
}

export default function MeusAgendamentos() {
  const navegar = useNavigate();
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [cancelandoId, setCancelandoId] = useState(null);

  function carregar() {
    setCarregando(true);
    agendamentosApi
      .meus(lerToken())
      .then(({ agendamentos }) => setLista(agendamentos))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  async function cancelar(a) {
    const nomes = (a.servicos_nomes || [a.servico]).join(" + ");
    if (!window.confirm(`Cancelar ${nomes} em ${formatarData(a.data)} às ${a.hora_inicio}?`)) {
      return;
    }
    setCancelandoId(a.id);
    setErro("");
    setSucesso("");
    try {
      await agendamentosApi.cancelar(a.id, lerToken());
      setSucesso("Agendamento cancelado.");
      carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setCancelandoId(null);
    }
  }

  return (
    <main className="pagina pagina-larga">
      <div className="cartao cartao-largo">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        <h1>Meus agendamentos</h1>
        {erro && <p className="erro">{erro}</p>}
        {sucesso && <p className="sucesso">{sucesso}</p>}

        {carregando ? (
          <p className="carregando-texto">Carregando...</p>
        ) : lista.length === 0 ? (
          <p className="subtitulo">Você ainda não tem agendamentos.</p>
        ) : (
          <ul className="lista-agendamentos">
            {lista.map((a) => {
              const regra = podeCancelar(a);
              return (
                <li key={a.id} className="item-agendamento">
                  <div className="agendamento-info">
                    <strong>{(a.servicos_nomes || [a.servico]).join(" + ")}</strong>
                    <span>
                      {formatarData(a.data)} às {a.hora_inicio} – {a.hora_fim}
                    </span>
                    <span>
                      {formatarPreco(a.preco_total ?? a.preco)} •{" "}
                      {a.duracao_total_min ?? a.duracao_min} min
                    </span>
                    <span className={`status status-${a.status}`}>{STATUS_TEXTO[a.status]}</span>
                  </div>
                  {a.status === "agendado" && (
                    <div className="agendamento-acoes">
                      <button
                        type="button"
                        className="botao botao-perigo"
                        disabled={!regra.pode || cancelandoId === a.id}
                        onClick={() => cancelar(a)}
                      >
                        {cancelandoId === a.id ? "Cancelando..." : "Cancelar"}
                      </button>
                      {!regra.pode && <p className="aviso">{regra.motivo}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" className="botao" onClick={() => navegar("/agendar")}>
          Agendar novo horário
        </button>
        <button type="button" className="botao botao-secundario" onClick={() => navegar("/")}>
          Voltar para o início
        </button>
      </div>
    </main>
  );
}
