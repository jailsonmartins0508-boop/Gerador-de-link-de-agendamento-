// WhatsApp da barbearia: número que recebe os agendamentos.
// Só dígitos, com DDI 55. Pode ser trocado pela variável de ambiente
// BARBEARIA_WHATSAPP no Render; o valor abaixo é o número público da
// barbearia, o mesmo que os clientes usam para chamar no WhatsApp.
const NUMERO = (process.env.BARBEARIA_WHATSAPP || "5549988949185").replace(/\D/g, "");

// Monta o texto que o cliente envia para a barbearia ao confirmar
// o agendamento (nome, telefone, serviços, data, horário e total).
function montarMensagemWhatsApp({ nome, telefone, servicos, data, horaInicio, horaFim, precoTotal }) {
  const [ano, mes, dia] = String(data).split("-");
  const total = (precoTotal / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  return [
    "Novo agendamento — Império Barber 💈",
    "",
    `Nome: ${nome}`,
    `Telefone: ${telefone}`,
    `Serviços: ${servicos.join(" + ")}`,
    `Data: ${dia}/${mes}/${ano}`,
    `Horário: ${horaInicio} às ${horaFim}`,
    `Total: ${total}`,
  ].join("\n");
}

// Link wa.me que abre a conversa com a barbearia e a mensagem já pronta.
function linkWhatsApp(mensagem) {
  return `https://wa.me/${NUMERO}?text=${encodeURIComponent(mensagem)}`;
}

module.exports = { montarMensagemWhatsApp, linkWhatsApp, NUMERO };
