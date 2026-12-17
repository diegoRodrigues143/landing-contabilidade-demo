// Mede a página com o Lighthouse (celular com 4G lento simulado e computador), no Chrome instalado.
// Precisa do servidor no ar: npm start (em outro terminal); depois npm run lighthouse
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { mkdirSync, writeFileSync } from "node:fs";

const URL_ALVO = process.env.URL_ALVO || "http://localhost:4300/";
mkdirSync(".lighthouse", { recursive: true });
const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new"] });
const categorias = ["performance", "accessibility", "best-practices", "seo"];
const nomes = { performance: "Desempenho", accessibility: "Acessibilidade", "best-practices": "Boas práticas", seo: "SEO" };
try {
  for (const perfil of ["mobile", "desktop"]) {
    const cfg = perfil === "desktop" ? (await import("lighthouse/core/config/desktop-config.js")).default : undefined;
    const r = await lighthouse(URL_ALVO, { port: chrome.port, onlyCategories: categorias, output: "html", logLevel: "error" }, cfg);
    writeFileSync(`.lighthouse/relatorio-${perfil}.html`, r.report);
    const lhr = r.lhr, a = lhr.audits;
    console.log(`\n== ${perfil === "mobile" ? "Celular (4G lento simulado)" : "Computador"}`);
    for (const c of categorias) console.log(`${nomes[c].padEnd(15)} ${Math.round(lhr.categories[c].score * 100)}`);
    console.log(`LCP ${a["largest-contentful-paint"].displayValue} · CLS ${a["cumulative-layout-shift"].displayValue} · TBT ${a["total-blocking-time"].displayValue} · peso ${a["total-byte-weight"].displayValue}`);
    const falhas = Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== "informative" && x.scoreDisplayMode !== "notApplicable" && x.scoreDisplayMode !== "manual");
    for (const f of falhas) console.log(`  ! ${f.id}: ${f.title}${f.displayValue ? ` (${f.displayValue})` : ""}`);
  }
} finally {
  await chrome.kill();
}
