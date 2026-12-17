// Regras compartilhadas pelo servidor local (servidor.mjs) e pela função da versão online (api/contato.mjs).

export const SEGURANCA = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

// Limite simples por IP: 5 envios a cada 10 minutos.
const tentativas = new Map();
export function limitado(ip) {
  const agora = Date.now(), lista = (tentativas.get(ip) || []).filter((t) => agora - t < 10 * 60_000);
  lista.push(agora); tentativas.set(ip, lista);
  return lista.length > 5;
}


export function validar(b) {
  const erros = {};
  const nome = String(b.nome || "").trim(), email = String(b.email || "").trim().toLowerCase();
  const tel = String(b.telefone || "").replace(/\D/g, "");
  if (nome.length < 2 || nome.length > 80) erros.nome = "Informe seu nome.";
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || email.length > 120) erros.email = "Informe um e-mail válido, como nome@empresa.com.";
  if (tel.length < 10 || tel.length > 13) erros.telefone = "Informe o WhatsApp com DDD.";
  if (!["mei", "simples", "abrir", "outro"].includes(b.perfil)) erros.perfil = "Escolha a sua situação.";
  if (b.aceite !== true && b.aceite !== "on") erros.aceite = "Marque para podermos responder.";
  const plano = ["mei", "essencial", "completo"].includes(b.plano) ? b.plano : null;
  return { erros, dados: { nome, email, telefone: tel, perfil: b.perfil, plano, mensagem: String(b.mensagem || "").trim().slice(0, 800) || null } };
}
