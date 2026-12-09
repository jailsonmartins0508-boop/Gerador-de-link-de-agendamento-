import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  agendamentosApi,
  formatarData,
  formatarPreco,
  hojeIso,
  lerToken,
  servicosApi,
} from "../api";
import { mascaraTelefone, somenteDigitos, validarTelefone } from "../validacao";

// Página de agendamento: seus dados -> serviços -> data -> horário -> confirmação.
// Sem login: só nome e telefone. Rápidos podem combinar entre eles;
// longos vão sempre sozinhos.
export default function Agendar() {
  const navegar = useNavigate();
  const { usuario } = useAuth();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [servicos, setServicos] = useState([]);
  const [servicoIds, setServicoIds] = useState([]);
  const [data, setData] = useState(hojeIso());
  const [slots, setSlots] = useState([]);
  const [fechado, setFechado] = useState(false);
  const [mensagemDia, setMensagemDia] = useState("");
  const [horaEscolhida, setHoraEscolhida] = useState("");
  const [carregandoServicos, setCarregandoServicos] = useState(true);
  const [carregandoHorarios, setCarregandoHorarios] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const selecionados = useMemo(
    () => servicos.filter((s) => servicoIds.includes(s.id)),
    [servicos, servicoIds]
  );
  const precoTotal = selecionados.reduce((t, s) => t + s.preco, 0);
  // Duração combinada: vale o tempo do serviço mais longo, não a soma.
  const duracaoTotal =
    selecionados.length > 0 ? Math.max(...selecionados.map((s) => s.duracao_min)) : 0;
  const slotEscolhido = slots.find((s) => s.inicio === horaEscolhida) || null;

  // Longo selecionado sozinho; rápido combina com outros rápidos.
  function alternarServico(servico) {
    setServicoIds((atuais) => {
      if (servico.grupo === "longo") {
        return atuais.includes(servico.id) ? [] : [servico.id];
      }
      const semLongos = atuais.filter((id) => {
        const s = servicos.find((x) => x.id === id);
        return s && s.grupo !== "longo";
      });
      return semLongos.includes(servico.id)
        ? semLongos.filter((id) => id !== servico.id)
        : [...semLongos, servico.id];
    });
  }

  useEffect(() => {
    servicosApi
      .listar()
      .then(({ servicos: lista }) => setServicos(lista))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregandoServicos(false));
  }, []);

  // Quem já tem conta agenda com os dados dela (só leitura);
  // quem não tem informa nome e telefone.
  useEffect(() => {
    if (usuario) {
      setNome(usuario.nome || "");
      setTelefone(mascaraTelefone(usuario.telefone || ""));
    }
  }, [usuario]);

  // Sempre que os serviços ou a data mudam, busca os horários disponíveis.
  useEffect(() => {
    setHoraEscolhida("");
    setSucesso(null);
    if (servicoIds.length === 0 || !data) {
      setSlots([]);
      setFechado(false);
      setMensagemDia("");
      return;
    }
    setCarregandoHorarios(true);
    setErro("");
    agendamentosApi
      .disponibilidade(servicoIds, data)
      .then((res) => {
        setSlots(res.slots || (res.horarios || []).map((h) => ({ inicio: h, fim: h })));
        setFechado(Boolean(res.fechado));
        setMensagemDia(res.mensagem || "");
      })
      .catch((e) => {
        setErro(e.message);
        setSlots([]);
      })
      .finally(() => setCarregandoHorarios(false));
  }, [servicoIds, data]);

  const ehDomingo = (() => {
    if (!data) return false;
    const [ano, mes, dia] = data.split("-").map(Number);
    return new Date(ano, mes - 1, dia).getDay() === 0;
  })();

  async function confirmar(e) {
    e.preventDefault();
    if (selecionados.length === 0 || !data || !horaEscolhida) return;
    const nomeLimpo = nome.trim();
    if (nomeLimpo.length < 2) {
      setErro("Informe seu nome (mínimo 2 caracteres).");
      return;
    }
    if (!validarTelefone(telefone)) {
      setErro("Informe um telefone válido com DDD, ex.: (99) 99999-9999.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const token = lerToken();
      const res = token
        ? await agendamentosApi.criar(
            { servico_ids: servicoIds, data, hora_inicio: horaEscolhida },
            token
          )
        : await agendamentosApi.criarPublico({
            nome: nomeLimpo,
            telefone: somenteDigitos(telefone),
            servico_ids: servicoIds,
            data,
            hora_inicio: horaEscolhida,
          });
      setSucesso({ ...res.agendamento, whatsapp_url: res.whatsapp_url });
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  function outroAgendamento() {
    setSucesso(null);
    setServicoIds([]);
    setHoraEscolhida("");
    if (!usuario) {
      setNome("");
      setTelefone("");
    }
  }

  if (sucesso) {
    return (
      <main className="pagina">
        <div className="cartao">
          <p className="marca">💈 IMPÉRIO BARBER</p>
          <h1>Agendamento confirmado!</h1>
          <p className="subtitulo">
            {(sucesso.servicos_nomes || [sucesso.servico]).join(" + ")} —{" "}
            {formatarPreco(sucesso.preco_total ?? sucesso.preco)}
          </p>
          <p className="info">
            📅 {formatarData(sucesso.data)}
            <br />
            🕗 {sucesso.hora_inicio} às {sucesso.hora_fim}
            <br />
            📍 Rua Belo Leão, 1545 — Matadouro, Matões-MA
          </p>
          {sucesso.whatsapp_url && (
            <a
              className="botao"
              href={sucesso.whatsapp_url}
              target="_blank"
              rel="noreferrer"
            >
              Enviar no WhatsApp
            </a>
          )}
          <p className="ajuda">
            Toque no botão acima para avisar a barbearia no WhatsApp com os
            dados do seu agendamento.
          </p>
          {usuario ? (
            <button type="button" className="botao botao-secundario" onClick={() => navegar("/meus-agendamentos")}>
              Ver meus agendamentos
            </button>
          ) : (
            <button type="button" className="botao botao-secundario" onClick={outroAgendamento}>
              Fazer outro agendamento
            </button>
          )}
          <button
            type="button"
            className="botao botao-secundario"
            onClick={() => navegar("/")}
          >
            Voltar para o início
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="pagina pagina-larga">
      <div className="cartao cartao-largo">
        <p className="marca">💈 IMPÉRIO BARBER</p>
        <h1>Agendar horário</h1>
        {erro && <p className="erro">{erro}</p>}

        {carregandoServicos ? (
          <p className="carregando-texto">Carregando serviços...</p>
        ) : (
          <form onSubmit={confirmar}>
            <fieldset>
              <legend>1. Seus dados</legend>
              <p className="ajuda">
                Sem criar conta: só o nome e o WhatsApp para a barbearia confirmar seu horário.
              </p>
              <label>
                Nome
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Seu nome"
                  autoComplete="name"
                  disabled={Boolean(usuario)}
                  required
                />
              </label>
              <label>
                WhatsApp
                <input
                  type="tel"
                  value={telefone}
                  onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                  placeholder="(99) 99999-9999"
                  autoComplete="tel"
                  disabled={Boolean(usuario)}
                  required
                />
              </label>
              {usuario && (
                <p className="ajuda">Dados da sua conta. Para mudar, edite seu cadastro.</p>
              )}
            </fieldset>

            <fieldset>
              <legend>2. Escolha os serviços</legend>
              <p className="ajuda">
                Pode marcar vários serviços rápidos juntos. Serviços longos vão sozinhos.
              </p>
              <div className="lista-servicos">
                {servicos.map((s) => {
                  const marcado = servicoIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`opcao-servico ${marcado ? "selecionado" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternarServico(s)}
                      />
                      <span className="servico-nome">{s.nome}</span>
                      <span className="servico-detalhe">
                        {formatarPreco(s.preco)} • {s.duracao_min} min
                        {s.grupo === "longo" ? " • 2 horas • sozinho" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
              {selecionados.length > 0 && (
                <p className="resumo">
                  {selecionados.map((s) => s.nome).join(" + ")} — {duracaoTotal} min •{" "}
                  {formatarPreco(precoTotal)}
                </p>
              )}
            </fieldset>

            <fieldset>
              <legend>3. Escolha a data</legend>
              <input
                type="date"
                value={data}
                min={hojeIso()}
                onChange={(e) => setData(e.target.value)}
              />
              {ehDomingo && (
                <p className="aviso">Domingo a barbearia está fechada.</p>
              )}
              <p className="ajuda">Segunda a sábado, das 8h às 18h, com pausa de almoço das 12h às 14h.</p>
            </fieldset>

            {servicoIds.length > 0 && data && (
              <fieldset>
                <legend>4. Escolha o horário</legend>
                {carregandoHorarios ? (
                  <p className="carregando-texto">Buscando horários...</p>
                ) : fechado ? (
                  <p className="aviso">{mensagemDia || "Fechado nesse dia."}</p>
                ) : slots.length === 0 ? (
                  <p className="aviso">
                    Não há mais horários disponíveis para esses serviços nessa data. Tente outro dia.
                  </p>
                ) : (
                  <div className="grade-horarios">
                    {slots.map((slot) => (
                      <button
                        key={slot.inicio}
                        type="button"
                        className={`botao-horario ${horaEscolhida === slot.inicio ? "selecionado" : ""}`}
                        onClick={() => setHoraEscolhida(slot.inicio)}
                      >
                        {slot.inicio} – {slot.fim}
                      </button>
                    ))}
                  </div>
                )}
                {slotEscolhido && (
                  <p className="resumo">
                    {selecionados.map((s) => s.nome).join(" + ")} — {formatarData(data)} das{" "}
                    {slotEscolhido.inicio} às {slotEscolhido.fim} • {formatarPreco(precoTotal)}
                  </p>
                )}
              </fieldset>
            )}

            <button
              type="submit"
              className="botao"
              disabled={
                selecionados.length === 0 ||
                !data ||
                !horaEscolhida ||
                nome.trim().length < 2 ||
                !validarTelefone(telefone) ||
                enviando
              }
            >
              {enviando ? "Confirmando..." : "Confirmar agendamento"}
            </button>
            <button
              type="button"
              className="botao botao-secundario"
              onClick={() => navegar("/")}
            >
              Voltar
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
