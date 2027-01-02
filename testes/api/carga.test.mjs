// Capacidade: muitas residências e pessoas ao mesmo tempo, com a demora de um armazenamento de verdade. Nada se perde e nada se mistura.
import {HOJE, TZ, wd, check, aid, fim, cliente, casaNova, rotina, titulo} from "./comum.mjs";
import {criarApi} from "./api.mjs"; import {abrirCasas} from "./lib/armazem.mjs";
console.warn = console.error = () => {};
const CASAS = 30, PESSOAS = 3, TAREFAS = 4, demora = () => new Promise(ok => setTimeout(ok, 2 + Math.random() * 10));
const lento = (...a) => { const s = abrirCasas(...a); return new Proxy(s, {get: (o, k) => typeof o[k] !== "function" ? o[k] : async (...x) => { await demora(); return o[k](...x); }}); };
const call = cliente(criarApi(lento)), dia = wd(HOJE), base = rotina(); base.days.forEach(d => { d.blocks = [{id: "b1", name: "Dia", time: "", tasks: Array.from({length: PESSOAS * TAREFAS}, (_, i) => ({id: `${d.id}-k${i}`, t: "Tarefa " + i, nivel: 1}))}]; });
titulo(`C1 · ${CASAS} residências, ${CASAS * (PESSOAS + 1)} pessoas`);
const casas = []; for (let i = 0; i < CASAS; i += 6) casas.push(...await Promise.all(Array.from({length: Math.min(6, CASAS - i)}, async (_, j) => { const c = await casaNova(call, `Casa ${i + j}`, {rotina: base}); c.nome = `Casa ${i + j}`; c.gente = []; for (let p = 0; p < PESSOAS; p++) c.gente.push(await c.novaPessoa(`Pessoa ${p}`)); return c; })));
const tempos = [], respostas = [], mede = async p => { const t = performance.now(), r = await p; tempos.push(performance.now() - t); respostas.push(r.status); return r; };
await Promise.all(casas.flatMap(c => [c.adm, ...c.gente.map(g => g.token)].map(async (tk, p) => {
  await mede(call("GET", `estado?data=${HOJE}`, undefined, tk));
  if (p) await Promise.all(Array.from({length: TAREFAS}, (_, i) => mede(call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: `${dia}-k${(p - 1) * TAREFAS + i}`}, tk))));
  for (let i = 0; i < 3; i++) await mede(call("GET", `estado?data=${HOJE}&rr=1&dr=${i}`, undefined, tk));
})));
tempos.sort((a, b) => a - b); console.log(`  ${respostas.length} pedidos ao mesmo tempo; metade em até ${Math.round(tempos[tempos.length >> 1])} ms e 95% em até ${Math.round(tempos[Math.floor(tempos.length * .95)])} ms neste computador, com armazenamento simulado`);
const maus = respostas.filter(s => s !== 200); check(!maus.length, `todos os ${respostas.length} pedidos atendidos${maus.length ? " (falharam " + maus.length + ": " + [...new Set(maus)].join(", ") + ")" : ""}`);
const fins = await Promise.all(casas.map(c => call("GET", `estado?data=${HOJE}`, undefined, c.adm))), feitas = fins.map(r => Object.values(r.data.dia.tarefas).filter(t => t.status === "concluida").length);
check(feitas.every(n => n === PESSOAS * TAREFAS), `nenhum registro se perde com ${PESSOAS} pessoas registrando juntas em cada casa (${feitas.reduce((a, b) => a + b, 0)} de ${CASAS * PESSOAS * TAREFAS})`);
check(fins.every((r, i) => r.data.residencia.nome === casas[i].nome && !casas.some((o, j) => j !== i && r.texto.includes(o.casa))), "cada residência só recebe os próprios dados");
const ids = new Set(casas.flatMap(c => [c.admId, ...c.gente.map(g => g.id)])); check(fins.every((r, i) => { const meus = new Set([casas[i].admId, ...casas[i].gente.map(g => g.id)]); return [...ids].every(x => meus.has(x) || !r.texto.includes(x)); }), "nenhuma pessoa aparece na residência de outra");
titulo("C2 · a mesma casa, todo mundo no mesmo instante");
{ const c = casas[0], tks = c.gente.map(g => g.token), dados = Array.from({length: 24}, (_, i) => ({id: aid(), tipo: "obs", data: HOJE, tarefa: `${dia}-k${i % (PESSOAS * TAREFAS)}`, txt: "Texto " + i, forcar: true}));
  const rs = await Promise.all(dados.map((d, i) => call("POST", "acao", d, tks[i % tks.length]))), ruins = rs.filter(r => r.status !== 200);
  check(!ruins.length, `24 gravações juntas no mesmo dia da mesma casa, todas aceitas${ruins.length ? " (" + ruins.map(r => r.status + " " + r.data.erro).join("; ").slice(0, 200) + ")" : ""}`);
  globalThis.__DISPUTA__ = "/dia/"; const r = await call("POST", "acao", {...dados[0], id: aid(), txt: "Mais um"}, tks[0]); globalThis.__DISPUTA__ = "";
  check(r.status === 429, `se a disputa não acaba, responde "ocupado" (${r.status}), que o aparelho guarda e reenvia`); }
fim("carga");
