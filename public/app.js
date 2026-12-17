// Formulário de proposta: validação acessível no navegador (o servidor valida de novo) e envio sem recarregar.
const form = document.getElementById("form");
const resultado = document.getElementById("resultado");
const botao = document.getElementById("enviar");
const abertoEm = Date.now();

// Botões "Escolher plano" já preenchem o plano no formulário.
document.querySelectorAll("[data-plano]").forEach((a) => a.addEventListener("click", () => { form.plano.value = a.dataset.plano; }));

const regras = {
  nome: (v) => (v.trim().length >= 2 ? "" : "Informe seu nome."),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.trim()) ? "" : "Informe um e-mail válido, como nome@empresa.com."),
  telefone: (v) => { const d = v.replace(/\D/g, ""); return d.length >= 10 && d.length <= 13 ? "" : "Informe o WhatsApp com DDD."; },
  perfil: (v) => (v ? "" : "Escolha a sua situação."),
  aceite: (_, el) => (el.checked ? "" : "Marque para podermos responder."),
};

function validarCampo(nome) {
  const el = form.elements[nome];
  const msg = regras[nome](el.value, el);
  el.setAttribute("aria-invalid", msg ? "true" : "false");
  const p = document.getElementById(`${nome}-erro`);
  p.textContent = msg;
  if (msg) el.setAttribute("aria-describedby", p.id); else el.removeAttribute("aria-describedby");
  return !msg;
}

Object.keys(regras).forEach((n) => form.elements[n].addEventListener("blur", () => { if (form.elements[n].getAttribute("aria-invalid")) validarCampo(n); }));

// Máscara leve de telefone: (91) 98888-7777
form.telefone.addEventListener("input", (e) => {
  const d = e.target.value.replace(/\D/g, "").slice(0, 11);
  e.target.value = d.length > 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  resultado.textContent = ""; resultado.className = "largo resultado";
  const invalidos = Object.keys(regras).filter((n) => !validarCampo(n));
  if (invalidos.length) {
    // Rola até o bloco do campo (rótulo visível abaixo do topo fixo) e foca sem nova rolagem.
    const el = form.elements[invalidos[0]];
    el.closest(".campo").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
    return;
  }
  botao.disabled = true; botao.textContent = "Enviando…";
  try {
    const dados = Object.fromEntries(new FormData(form));
    dados.aceite = form.aceite.checked;
    dados.tempo_ms = Date.now() - abertoEm;
    const r = await fetch("/api/contato", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(dados) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      form.reset();
      Object.keys(regras).forEach((n) => form.elements[n].removeAttribute("aria-invalid"));
      resultado.classList.add("ok");
      resultado.textContent = `Pedido recebido! Responderemos em até 1 dia útil. Número do pedido: ${j.numero}.`;
    } else if (r.status === 422 && j.erros) {
      for (const [campo, msg] of Object.entries(j.erros)) { const p = document.getElementById(`${campo}-erro`); if (p) { p.textContent = msg; form.elements[campo]?.setAttribute("aria-invalid", "true"); } }
      resultado.classList.add("falha"); resultado.textContent = "Confira os campos destacados.";
    } else {
      resultado.classList.add("falha"); resultado.textContent = j.erro || "Não foi possível enviar agora. Tente de novo em alguns minutos.";
    }
  } catch {
    resultado.classList.add("falha"); resultado.textContent = "Sem conexão. Verifique a internet e tente de novo.";
  } finally {
    botao.disabled = false; botao.textContent = "Enviar pedido de proposta";
  }
});
