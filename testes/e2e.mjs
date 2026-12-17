// Testes ponta a ponta no Chrome real (playwright-core, channel "chrome"). Sobe o servidor com banco temporário.
// npm run teste
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { DatabaseSync } from "node:sqlite";

const PORTA = 4399, BASE = `http://127.0.0.1:${PORTA}`;
const pasta = mkdtempSync(join(tmpdir(), "landing-")), DB = join(pasta, "t.db");
const srv = spawn(process.execPath, ["servidor.mjs"], { env: { ...process.env, PORTA: String(PORTA), LEADS_DB: DB, NODE_ENV: "production" }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }

let ok = 0, falhas = 0;
async function teste(nome, fn) {
  try { await fn(); ok++; console.log(`✔ ${nome}`); } catch (e) { falhas++; console.log(`✘ ${nome}\n   ${e.message}`); }
}
const afirmar = (c, m) => { if (!c) throw new Error(m); };
const contar = () => new DatabaseSync(DB, { readOnly: true }).prepare("SELECT COUNT(*) n FROM contatos").get().n;
const post = (corpo, h = {}) => fetch(`${BASE}/api/contato`, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(corpo) });
const valido = { nome: "Ana Souza", email: "ana@exemplo.com", telefone: "(91) 98888-7777", perfil: "mei", aceite: true, tempo_ms: 9000 };

const nav = await chromium.launch({ channel: "chrome" });
const erros = [];
try {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  pag.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  pag.on("pageerror", (e) => erros.push(e.message));

  await teste("página carrega com título, h1 único e aviso de demonstração", async () => {
    const r = await pag.goto(BASE);
    afirmar(r.status() === 200, `status ${r.status()}`);
    afirmar((await pag.title()).includes("Conta Clara"), "título");
    afirmar((await pag.locator("h1").count()) === 1, "h1 deve ser único");
    afirmar(await pag.getByText("empresa fictícia").first().isVisible(), "aviso de demonstração visível");
  });

  await teste("cabeçalhos de segurança e compressão", async () => {
    const r = await fetch(BASE, { headers: { "accept-encoding": "br" } });
    for (const h of ["content-security-policy", "x-content-type-options", "referrer-policy"]) afirmar(r.headers.get(h), `falta ${h}`);
    afirmar(r.headers.get("content-encoding") === "br", "sem brotli");
    for (const p of ["/%2e%2e/servidor.mjs", "/..%2fservidor.mjs", "/%2e%2e%5cservidor.mjs"]) { const t = await fetch(BASE + p); afirmar(t.status === 403 || t.status === 404, `${p} -> ${t.status}`); afirmar(!(await t.text()).includes("createServer"), `vazou código por ${p}`); }
  });

  await teste("formulário vazio: mostra erros, não envia e foca o 1º campo", async () => {
    await pag.click("#enviar");
    afirmar(await pag.locator("#nome-erro").textContent() !== "", "erro do nome");
    afirmar(await pag.locator("#email-erro").textContent() !== "", "erro do e-mail");
    afirmar(await pag.evaluate(() => document.activeElement.id) === "nome", "foco no nome");
    afirmar((await pag.getAttribute("#nome", "aria-invalid")) === "true", "aria-invalid");
    afirmar(contar() === 0, "não deveria gravar");
    const cor = await pag.$eval("#nome-erro", (e) => getComputedStyle(e).color);
    afirmar(cor === "rgb(179, 38, 30)", `erro deveria ser vermelho, está ${cor}`);
    await pag.waitForTimeout(800);
    const [rotulo, topo] = await pag.evaluate(() => [document.querySelector("label[for=nome]").getBoundingClientRect().top, document.querySelector(".topo").getBoundingClientRect().bottom]);
    afirmar(rotulo >= topo, `rótulo escondido sob o topo (${rotulo} < ${topo})`);
  });

  await teste("botão 'Escolher Essencial' preenche o plano no formulário", async () => {
    await pag.click('[data-plano="essencial"]');
    afirmar((await pag.inputValue("#plano")) === "essencial", "plano não preenchido");
  });

  await teste("envio válido grava o contato e mostra o número do pedido", async () => {
    await pag.waitForTimeout(2600); // a trava anti-robô ignora envios com menos de 2,5 s na página
    await pag.fill("#nome", "Ana Souza");
    await pag.fill("#email", "ana@exemplo.com");
    await pag.fill("#telefone", "91988887777");
    afirmar((await pag.inputValue("#telefone")) === "(91) 98888-7777", "máscara do telefone");
    await pag.selectOption("#perfil", "mei");
    await pag.check("#aceite");
    await pag.click("#enviar");
    await pag.waitForSelector(".resultado.ok");
    afirmar(/CC-\d{5}/.test(await pag.textContent("#resultado")), "número do pedido");
    afirmar(contar() === 1, `deveria ter 1 contato, tem ${contar()}`);
    const linha = new DatabaseSync(DB, { readOnly: true }).prepare("SELECT * FROM contatos").get();
    afirmar(linha.telefone === "91988887777" && linha.plano === "essencial" && linha.perfil === "mei", "dados gravados errados");
    afirmar((await pag.inputValue("#nome")) === "", "formulário deveria limpar");
  });

  await teste("servidor revalida: dados ruins voltam 422 com erro por campo", async () => {
    const r = await post({ ...valido, email: "ana@", telefone: "123", perfil: "hacker", aceite: false });
    afirmar(r.status === 422, `status ${r.status}`);
    const j = await r.json();
    for (const c of ["email", "telefone", "perfil", "aceite"]) afirmar(j.erros[c], `sem erro de ${c}`);
  });

  await teste("robôs: campo-isca ou envio instantâneo não gravam", async () => {
    const antes = contar();
    afirmar((await post({ ...valido, site: "http://spam" })).status === 201, "isca");
    afirmar((await post({ ...valido, tempo_ms: 300 })).status === 201, "rápido");
    afirmar(contar() === antes, "gravou spam");
  });

  await teste("limite por IP: 6º envio em 10 min é recusado (429)", async () => {
    let ultimo;
    for (let i = 0; i < 6; i++) ultimo = await post({ ...valido, email: `t${i}@exemplo.com` });
    afirmar(ultimo.status === 429, `status ${ultimo.status}`);
  });

  await teste("corpo grande, JSON quebrado e tipo errado são recusados", async () => {
    afirmar((await post({ ...valido, mensagem: "x".repeat(6000) })).status === 413, "413");
    afirmar((await fetch(`${BASE}/api/contato`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" })).status === 400, "400");
    afirmar((await fetch(`${BASE}/api/contato`, { method: "POST", headers: { "content-type": "text/plain" }, body: "a" })).status === 415, "415");
  });

  await teste("celular (375 px): sem rolagem lateral e botões com 44 px ou mais", async () => {
    const cel = await nav.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    await cel.goto(BASE);
    const [sw, iw] = await cel.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    afirmar(sw <= iw, `rolagem lateral: ${sw} > ${iw}`);
    const pequenos = await cel.evaluate(() => [...document.querySelectorAll("a.botao, button, input, select, summary")]
      .filter((e) => e.offsetParent && e.type !== "checkbox" && e.getBoundingClientRect().height < 44).map((e) => e.id || e.textContent.trim().slice(0, 20)));
    afirmar(pequenos.length === 0, `alvos pequenos: ${pequenos.join(", ")}`);
    await cel.close();
  });

  await teste("teclado: 'Pular para o conteúdo' é o 1º foco", async () => {
    await pag.goto(BASE);
    await pag.keyboard.press("Tab");
    afirmar(await pag.evaluate(() => document.activeElement.className) === "pular", "1º foco");
  });

  await teste("console sem erros", async () => { afirmar(erros.length === 0, erros.join(" | ")); });
} finally {
  await nav.close(); srv.kill(); await new Promise((r) => setTimeout(r, 300));
  try { rmSync(pasta, { recursive: true, force: true }); } catch {}
}
console.log(`\n${ok}/${ok + falhas} testes passaram`);
process.exit(falhas ? 1 : 0);
