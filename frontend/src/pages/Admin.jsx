import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { adminApi, formatarData, formatarPreco, hojeIso, lerToken } from "../api";

// Área do admin: agenda do dia com os agendamentos dos clientes e
// mudança de status. Só o dono (admin) vê esta página.
const STATUS_TEXTO = {
  agendado: "Agendado",
  concluido: "Concluído",
  cancelado: "Cancelado",
  faltou: "Faltou",
};

function diaIso(direcao, base) {
  const [ano, mes, dia] = base.split("-").map(Number);
  const d = new Date(ano, mes - 1, dia + direcao);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function Admin() {
  const navegar = useNavigate();
  const { usuario } = useAuth();
  const [data, setData] = useState(hojeIso());
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [acaoId, setAcaoId] = useState(null);

  const carregar = useCallback(async (dia) => {
    setCarregando(true);
    setErro("");
    try {
      const res = await adminApi.agenda(dia, lerToken());
      setLista(res.agendamentos || []);
    } catch (e) {
      setErro(e.message);
      setLista([]);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (usuario?.papel === "admin") carregar(data);
    else setCarregando(false);
  }, [data, usuario, carregar]);

  async function mudarStatus(agendamento, status) {
    if (status === "cancelado" && !window.confirm(`Cancelar o agendamento de ${agendamento.cliente_nome}?`)) {
      return;
    }
    setAcaoId(agendamento.id);
    setErro("");
    try {
      await adminApi.mudarStatus(agendamento.id, status, lerToken());
      await carregar(data);
    } catch (e) {
      setErro(e.message);
    } finally {
      setAcaoId(null);
    }
  }

  if (usuario && usuario.papel !== "admin") {
    return (
      <main className="pagina">
        <div className="cartao">
          <p className="marca">💈 IMPÉRIO BARBER</p>
          <h1>Acesso restrito</h1>
          <p className="subtitulo">Esta área é só do administrador da barbearia.</p>
          <button type="button" className="botao" onClick={() => navegar("/")}>
            Voltar para o início
          </button>
        </div>
      </main>
    );
  }

  const ativos = lista.filter((a) => a.status !== "cancelado");
  const concluidos = lista.filter((a) => a.status === "concluido");
  const totalPrevisto = ativos.reduce((t, a) => t + (a.preco_total ?? a.preco), 0);
  const totalConcluido = concluidos.reduce((t, a) => t + (a.preco_total ?? a.preco), 0);

  return (
    <main className="pagina pagina-larga">
      <div className="cartao cartao-largo">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        <h1>Área do admin</h1>
        <p className="subtitulo">Agenda do dia — {formatarData(data)}</p>
        {erro && <p className="erro">{erro}</p>}

        <div className="navegacao-dia">
          <button type="button" className="botao botao-secundario" onClick={() => setData(diaIso(-1, data))}>
            ← Dia anterior
          </button>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          <button type="button" className="botao botao-secundario" onClick={() => setData(diaIso(1, data))}>
            Próximo dia →
          </button>
          <button type="button" className="botao botao-secundario" onClick={() => setData(hojeIso())}>
            Hoje
          </button>
        </div>

        <p className="resumo">
          {lista.length} agendamento(s) • {ativos.length} ativo(s) • Previsto:{" "}
          {formatarPreco(totalPrevisto)} • Concluído: {formatarPreco(totalConcluido)}
        </p>

        {carregando ? (
          <p className="carregando-texto">Carregando agenda...</p>
        ) : lista.length === 0 ? (
          <p className="aviso">Nenhum agendamento nesse dia.</p>
        ) : (
          <div className="lista-agendamentos">
            {lista.map((a) => (
              <div key={a.id} className={`cartao-agendamento status-${a.status}`}>
                <p className="agendamento-horario">
                  🕗 {a.hora_inicio} às {a.hora_fim}
                  <span className="etiqueta-status">{STATUS_TEXTO[a.status]}</span>
                </p>
                <p className="agendamento-cliente">
                  <strong>{a.cliente_nome || "Cliente"}</strong>
                  {a.cliente_telefone && (
                    <>
                      {" — "}
                      <a href={`https://wa.me/55${a.cliente_telefone}`} target="_blank" rel="noreferrer">
                        {a.cliente_telefone}
                      </a>
                    </>
                  )}
                </p>
                <p className="agendamento-servicos">
                  {(a.servicos_nomes || [a.servico]).join(" + ")} •{" "}
                  {formatarPreco(a.preco_total ?? a.preco)}
                </p>
                {a.status === "agendado" && (
                  <div className="acoes-agendamento">
                    <button
                      type="button"
                      className="botao botao-pequeno"
                      disabled={acaoId === a.id}
                      onClick={() => mudarStatus(a, "concluido")}
                    >
                      Concluir
                    </button>
                    <button
                      type="button"
                      className="botao botao-pequeno botao-secundario"
                      disabled={acaoId === a.id}
                      onClick={() => mudarStatus(a, "faltou")}
                    >
                      Faltou
                    </button>
                    <button
                      type="button"
                      className="botao botao-pequeno botao-secundario"
                      disabled={acaoId === a.id}
                      onClick={() => mudarStatus(a, "cancelado")}
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <button type="button" className="botao botao-secundario" onClick={() => navegar("/")}>
          Voltar para o início
        </button>
      </div>
    </main>
  );
}
