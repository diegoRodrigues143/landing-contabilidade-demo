// Versão online (Vercel) do POST /api/contato. Mesma validação, limite e proteção contra robôs do servidor local,
// mas SEM gravar nada: é uma demonstração com empresa fictícia, e ninguém deve deixar dados reais aqui.
import { SEGURANCA, limitado, validar } from "../lib/contato.mjs";

const json = (st, obj) => new Response(JSON.stringify(obj), { status: st, headers: { "content-type": "application/json; charset=utf-8", ...SEGURANCA } });

export async function POST(req) {
  if (!String(req.headers.get("content-type") || "").startsWith("application/json")) return json(415, { erro: "Formato não aceito." });
  const corpo = await req.text();
  if (corpo.length > 5000) return json(413, { erro: "Mensagem grande demais." });
  let b; try { b = JSON.parse(corpo); } catch { return json(400, { erro: "Dados inválidos." }); }
  const ip = String(req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "desconhecido";
  if (limitado(ip)) return json(429, { erro: "Muitos envios seguidos. Tente de novo em alguns minutos." });
  if (b.site || Number(b.tempo_ms) < 2500) return json(201, { numero: "recebido" });
  const { erros } = validar(b);
  if (Object.keys(erros).length) return json(422, { erros });
  return json(201, { numero: `DEMO-${String(Math.floor(Math.random() * 1e5)).padStart(5, "0")} (demonstração: nada foi gravado)` });
}
