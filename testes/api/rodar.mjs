// Roda toda a bateria da API: node testes/api/rodar.mjs [--tudo]
// 1) copia a API de verdade para cá; 2) roda os grupos ao mesmo tempo; 3) confirma que os testes de segurança pegam as falhas da 3.1.3.
// O teste de desempenho roda sozinho, no fim: medir tempo com a máquina ocupada daria número errado.
import {copyFileSync, readFileSync, existsSync} from "node:fs"; import {spawn} from "node:child_process"; import path from "node:path"; import {fileURLToPath} from "node:url";
const aqui = path.dirname(fileURLToPath(import.meta.url)), detalhe = process.argv.includes("--tudo"), de = path.join(aqui, "../../netlify/functions/api.mjs"), para = path.join(aqui, "api.mjs");
if (!existsSync(para) || readFileSync(para, "utf8") !== readFileSync(de, "utf8")) copyFileSync(de, para);
const roda = (arq, ...args) => new Promise(ok => { const p = spawn(process.execPath, [path.join(aqui, arq), ...args]); let saida = "", erro = ""; p.stdout.on("data", d => saida += d); p.stderr.on("data", d => erro += d); p.on("close", cod => ok({cod, saida, erro})); });
let total = 0, ruins = 0;
const mostra = (arq, r) => {
  const m = /(\d+) verificações ok, (\d+) falha/.exec(r.saida), ok = r.cod === 0 && m && m[2] === "0"; if (!ok) ruins++; if (m) total += +m[1];
  console.log(`${ok ? "PASSOU " : "FALHOU "} ${arq.padEnd(24)} ${m ? `${m[1]} ok, ${m[2]} falha(s)` : "não terminou"}`);
  if (arq.startsWith("desempenho")) console.log(r.saida.split("\n").filter(l => l.includes("4.0:")).join("\n"));
  if (detalhe || !ok) console.log(r.saida.split("\n").filter(l => detalhe || l.includes("FALHOU")).join("\n") + (ok ? "" : "\n" + r.erro.slice(0, 3000)));
};
const grupos = ["api.test.mjs", "seguranca.test.mjs", "api4.test.mjs", "compat.test.mjs", "previa.test.mjs"];
const [v, ...rs] = await Promise.all([roda("seguranca.test.mjs", "antiga"), ...grupos.map(g => roda(g))]); grupos.forEach((g, i) => mostra(g, rs[i]));
const pegas = v.saida.split("\n").filter(l => l.includes("FALHOU")), prova = v.cod === 1 && pegas.length >= 20; if (!prova) ruins++;
console.log(`${prova ? "PASSOU " : "FALHOU "} prova na versão 3.1.3      ${pegas.length} das verificações de segurança falham na versão antiga (é o esperado)`);
if (detalhe) console.log(pegas.join("\n"));
mostra("desempenho.test.mjs", await roda("desempenho.test.mjs"));
console.log(`\n${ruins ? "HÁ FALHAS" : "TUDO CERTO"} · ${total} verificações ok`);
process.exitCode = ruins ? 1 : 0;
