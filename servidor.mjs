// Servidor da landing: arquivos estáticos com compressão e cabeçalhos de segurança + POST /api/contato.
// Rodar: npm start -> http://localhost:4300   ·   Contatos recebidos: node scripts/contatos.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import { SEGURANCA, limitado, validar } from "./lib/contato.mjs";

const PORTA = Number(process.env.PORTA || 4300);
const RAIZ = dirname(fileURLToPath(import.meta.url));
const PUBLICO = join(RAIZ, "public");
mkdirSync(join(RAIZ, "dados"), { recursive: true });
const db = new DatabaseSync(process.env.LEADS_DB || join(RAIZ, "dados", "contatos.db"));
db.exec(`PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS contatos (id INTEGER PRIMARY KEY AUTOINCREMENT, criado_em TEXT NOT NULL, nome TEXT NOT NULL, email TEXT NOT NULL,
    telefone TEXT NOT NULL, perfil TEXT NOT NULL, plano TEXT, mensagem TEXT, origem TEXT)`);

const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };

const cache = new Map();

async function servirArquivo(req, res, caminho) {
  const arq = normalize(join(PUBLICO, caminho === "/" ? "index.html" : caminho));
  if (!arq.startsWith(PUBLICO)) { res.writeHead(403); return res.end(); }
  let item = cache.get(arq);
  if (!item) {
    let bruto = await readFile(arq);
    // INDEXAVEL=1: como ficaria num cliente real (sem o bloqueio de buscadores desta demonstração).
    if (process.env.INDEXAVEL === "1" && arq.endsWith("index.html")) bruto = Buffer.from(bruto.toString().replace(/\s*<!-- Demonstração[^>]*-->\s*<meta name="robots"[^>]*>/, ""));
    if (process.env.INDEXAVEL === "1" && arq.endsWith("robots.txt")) bruto = Buffer.from("User-agent: *\nAllow: /\n");
    const tipo = TIPOS[extname(arq)] || "application/octet-stream";
    const texto = /text|svg|xml|javascript/.test(tipo);
    item = { tipo, bruto, br: texto ? brotliCompressSync(bruto) : null, gz: texto ? gzipSync(bruto) : null };
    if (process.env.NODE_ENV === "production") cache.set(arq, item);
  }
  const aceita = req.headers["accept-encoding"] || "";
  const corpo = item.br && /\bbr\b/.test(aceita) ? ["br", item.br] : item.gz && /gzip/.test(aceita) ? ["gzip", item.gz] : [null, item.bruto];
  res.writeHead(200, {
    "content-type": item.tipo, ...SEGURANCA, vary: "accept-encoding",
    "cache-control": item.tipo.startsWith("text/html") ? "no-cache" : "public, max-age=86400",
    ...(corpo[0] ? { "content-encoding": corpo[0] } : {}),
  });
  res.end(corpo[1]);
}

const json = (res, st, obj) => { res.writeHead(st, { "content-type": "application/json; charset=utf-8", ...SEGURANCA }); res.end(JSON.stringify(obj)); };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (req.method === "POST" && url.pathname === "/api/contato") {
      if (!String(req.headers["content-type"] || "").startsWith("application/json")) return json(res, 415, { erro: "Formato não aceito." });
      let corpo = ""; for await (const p of req) { corpo += p; if (corpo.length > 5000) return json(res, 413, { erro: "Mensagem grande demais." }); }
      let b; try { b = JSON.parse(corpo); } catch { return json(res, 400, { erro: "Dados inválidos." }); }
      const ip = req.socket.remoteAddress;
      if (limitado(ip)) return json(res, 429, { erro: "Muitos envios seguidos. Tente de novo em alguns minutos." });
      // Robôs: campo-isca preenchido ou envio rápido demais. Responde "ok" sem gravar, para não ensinar o robô.
      if (b.site || Number(b.tempo_ms) < 2500) return json(res, 201, { numero: "recebido" });
      const { erros, dados } = validar(b);
      if (Object.keys(erros).length) return json(res, 422, { erros });
      const r = db.prepare(`INSERT INTO contatos (criado_em, nome, email, telefone, perfil, plano, mensagem, origem) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(new Date().toISOString(), dados.nome, dados.email, dados.telefone, dados.perfil, dados.plano, dados.mensagem, String(req.headers.referer || "").slice(0, 200));
      return json(res, 201, { numero: `CC-${String(r.lastInsertRowid).padStart(5, "0")}` });
    }
    if (req.method === "GET" || req.method === "HEAD") return await servirArquivo(req, res, decodeURIComponent(url.pathname));
    json(res, 405, { erro: "Método não aceito." });
  } catch (e) {
    if (e.code === "ENOENT") { res.writeHead(404, { "content-type": "text/plain; charset=utf-8", ...SEGURANCA }); return res.end("Página não encontrada"); }
    console.error(e); json(res, 500, { erro: "Erro interno." });
  }
}).listen(PORTA, "127.0.0.1", () => console.log(`Landing em http://localhost:${PORTA}`));
