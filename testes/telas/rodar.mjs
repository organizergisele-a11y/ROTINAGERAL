// Roda as suítes de tela em processos separados, ao mesmo tempo, e confere se cada botão do app foi tocado por algum teste.
//   node testes/telas/rodar.mjs [suíte ...]     variáveis: CHROME, JUNTOS (quantas ao mesmo tempo), ESPERA (ms), PASTA
import {spawn} from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import {fileURLToPath} from "node:url";
const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.join(aqui, "../.."), rel = path.join(raiz, "testes/relatorio"), pedidas = process.argv.slice(2);
const todas = fs.readdirSync(aqui).filter(f => f.endsWith(".teste.mjs")).map(f => f.slice(0, -10)), suites = pedidas.length ? todas.filter(s => pedidas.includes(s)) : todas, LIMITE = 240000;
if (!suites.length) { console.log("Nenhuma suíte com esse nome. Existem: " + todas.join(", ")); process.exit(1); }
fs.mkdirSync(rel, {recursive:true}); for (const f of fs.readdirSync(rel)) if (/^falha-.*\.png$/.test(f) && suites.some(s => f.startsWith(`falha-${s}-`))) fs.rmSync(path.join(rel, f)); for (const s of suites) fs.rmSync(path.join(rel, s + ".json"), {force:true});
fs.copyFileSync(path.join(raiz, "netlify/functions/api.mjs"), path.join(raiz, "testes/api/api.mjs"));
const ini = Date.now(), fila = [...suites].sort(s => s === "varredura" ? -1 : 0), juntos = Number(process.env.JUNTOS) || Math.max(2, Math.min(6, Math.floor(os.cpus().length/2)));
const uma = s => new Promise(ok => { let out = ""; const p = spawn(process.execPath, [path.join(aqui, s + ".teste.mjs")], {cwd:raiz}), t = setTimeout(() => { out += "\n✗ passou do tempo limite"; p.kill(); }, LIMITE); p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d); p.on("close", c => { clearTimeout(t); out = out.split("\n").filter(l => !l.startsWith('{"nivel"')).join("\n"); fs.writeFileSync(path.join(rel, s + ".log"), out); console.log(`\n== ${s}\n${out.trim()}`); ok(c === 0); }); });
const res = []; await Promise.all(Array.from({length:juntos}, async () => { while (fila.length) res.push(await uma(fila.shift())); }));
const r = suites.map(s => { try { return JSON.parse(fs.readFileSync(path.join(rel, s + ".json"), "utf8")); } catch { return {suite:s, resultados:[{nome:"execução", ok:false, erro:"a suíte não terminou"}], tocados:[]}; } });
let falhas = r.flatMap(x => x.resultados).filter(x => !x.ok).length; const certos = r.flatMap(x => x.resultados).filter(x => x.ok).length;
if (!pedidas.length) { // cobertura dos botões: os nomes vêm do próprio código do app
  const src = f => fs.readFileSync(path.join(raiz, "src/js", f), "utf8"), ac = src("90-acoes.js"), mapa = ac.slice(ac.indexOf("const ACOES = {"), ac.indexOf("\n};", ac.indexOf("const ACOES = {"))), tudo = fs.readdirSync(path.join(raiz, "src/js")).map(src).join("\n"), toc = new Set(r.flatMap(x => x.tocados));
  const usados = new Set([...tudo.matchAll(/data-act="([a-z0-9-]+)"/g)].map(m => "act:" + m[1])); for (const m of tudo.matchAll(/data-(ed|tk)="([a-zA-Z]+)"/g)) usados.add(m[1] + ":" + m[2]); for (const m of ac.slice(ac.indexOf("const TOQUES = {"), ac.indexOf("const SEL_TOQUES")).matchAll(/(?:^|,|\{)\s*([a-zA-Z]+):(?=\(?[a-z(])/gm)) if (new RegExp(`data-${m[1].replace(/[A-Z]/g, c => "-" + c.toLowerCase())}[=" ]`).test(tudo) && !["act", "ed", "tk"].includes(m[1])) usados.add(m[1]);
  const falta = [...usados].filter(x => !toc.has(x)).sort(); console.log(`\nBotões e controles do app: ${usados.size}. Tocados nos testes: ${usados.size - falta.length}.`); if (falta.length) { falhas += falta.length; console.log("✗ sem teste: " + falta.join(", ")); }
}
console.log(`\n${falhas ? "HÁ FALHAS" : "TUDO CERTO"}: ${certos} testes de tela certos, ${falhas} com falha, em ${Math.round((Date.now() - ini)/1000)} s`); process.exit(falhas || res.includes(false) ? 1 : 0);
