// Rotina automática da plataforma: soma o consumo, atualiza a lista de casas, faz as cópias e recalcula o nível de alerta.
// Roda a cada 3 horas (rotina-plataforma.mjs) e pelo botão "Atualizar agora" do painel. Pode parar no meio: a próxima continua.
//   gestão: mes/{AAAA-MM}   consumo por dia, por casa e publicações vistas no mês
//           residencias     casas existentes e quantas pessoas cada uma tem (sem nomes de pessoas)
//           disponibilidade conferências do vigia do GitHub por dia: [certas, com falha]
//           copias          situação das cópias automáticas · nivel: cor atual · alertas: mudanças de nível
import { atualizar, casasExistentes, emLotes, ler } from "./armazem.mjs";
import { copiarCasa, copiarGestao, limparCopias } from "./copias.mjs";
import { diaBR, mesDe, mesesAte, resumir } from "./calculo.mjs";

export function somarParciais(partes){
  const t = {n: 0, ms: 0, bytes: 0, sobe: 0, e4: 0, e5: 0, rotas: {}, hist: Array(9).fill(0)}, casas = {}, deploys = {}, pessoas = new Set(), janelas = {};
  for (const p of partes.filter(Boolean)) {
    for (const k of ["n", "ms", "bytes", "sobe", "e4", "e5"]) t[k] += p[k] || 0; (p.hist || []).forEach((v, i) => t.hist[i] += v);
    for (const [r, [n, ms]] of Object.entries(p.rotas || {})) { const x = t.rotas[r] ||= [0, 0]; x[0] += n; x[1] += ms; }
    for (const [c, [n, ms]] of Object.entries(p.casas || {})) { const x = casas[c] ||= [0, 0]; x[0] += n; x[1] += ms; }
    for (const [d, em] of Object.entries(p.deploys || {})) deploys[d] = Math.min(em, deploys[d] || em);
    for (const id of p.pessoas || []) pessoas.add(id); for (const [j, l] of Object.entries(p.janelas || {})) for (const i of l) (janelas[j] ||= new Set()).add(p.pessoas[i]);
  }
  let pico = 0, picoSlot = null, picoCasa = 0, picoCasaId = null;
  for (const [j, s] of Object.entries(janelas)) { if (s.size > pico) { pico = s.size; picoSlot = Number(j); } const por = {}; for (const id of s) { const c = id.split(":")[0]; por[c] = (por[c] || 0) + 1; if (por[c] > picoCasa) { picoCasa = por[c]; picoCasaId = c; } } }
  return {dia: {...t, pessoas: pessoas.size, casasAtivas: Object.keys(casas).length, pico, picoSlot, picoCasa, picoCasaId}, casas, deploys};
}
async function consolidar(g, agora){
  const hoje = diaBR(agora), {blobs} = await g.list({prefix: "uso/"}), por = {}; for (const b of blobs) (por[b.key.split("/")[1]] ||= []).push(b.key);
  const vistas = {};
  for (const data of Object.keys(por).sort()) {
    const s = somarParciais(await emLotes(por[data], 40, k => ler(g, k))), fecha = data < hoje && diaBR(agora - 6 * 36e5) > data; // espera 6 horas para as últimas contagens chegarem
    await atualizar(g, "mes/" + mesDe(data), cur => {
      cur = cur || {dias: {}, casas: {}, deploys: {}}; if (cur.dias[data] && cur.dias[data].fechado) return undefined;
      cur.dias[data] = {...s.dia, ...(fecha ? {fechado: true} : {})}; for (const [d, em] of Object.entries(s.deploys)) cur.deploys[d] = Math.min(em, cur.deploys[d] || em);
      if (fecha) for (const [c, [n, ms]] of Object.entries(s.casas)) { const x = cur.casas[c] ||= [0, 0]; x[0] += n; x[1] += ms; }
      return cur;
    });
    for (const c of Object.keys(s.casas)) vistas[c] = data;
    if (fecha) await emLotes(por[data], 40, k => g.delete(k));
  }
  return vistas;
}
async function contarCasas(casas, g, agora, vistas, tudo){
  const atual = await ler(g, "residencias"), velho = !atual || agora - atual.em > 20 * 36e5;
  if (!velho && !tudo) { if (Object.keys(vistas).length) await atualizar(g, "residencias", cur => { for (const [c, d] of Object.entries(vistas)) if (cur.casas[c] && !(cur.casas[c].ultimo >= d)) cur.casas[c].ultimo = d; return cur; }); return; }
  const ids = await casasExistentes(casas), metas = await emLotes(ids, 40, c => ler(casas, `h/${c}/meta`)), novo = {};
  ids.forEach((c, i) => { const m = metas[i]; if (!m) return; const u = Object.values(m.usuarios || {}).filter(x => x.ativo && x.pin), a = atual && atual.casas[c]; novo[c] = {nome: m.nome, criado: m.criado || null, pessoas: u.length, colaboradoras: u.filter(x => x.papel !== "admin").length, ultimo: vistas[c] || (a && a.ultimo) || null}; });
  await g.setJSON("residencias", {em: agora, casas: novo});
}
async function copiarTudo(casas, g, copias, agora, ate){
  const hoje = diaBR(agora); let e = (await ler(g, "copias")) || {}; if (e.data === hoje) return 0;
  const ids = await casasExistentes(casas), de = e.andamento === hoje ? e.cursor || "" : ""; let n = 0, falhas = e.andamento === hoje ? e.falhas || 0 : 0, cursor = de; const fila = ids.filter(c => c > de);
  // pelo menos um grupo por rodada, mesmo sem tempo: assim as cópias sempre avançam
  for (let primeiro = true; fila.length && (primeiro || Date.now() < ate); primeiro = false) { const lote = fila.splice(0, 8); await Promise.all(lote.map(async c => { try { await copiarCasa(casas, copias, c, hoje, {minimo: true}); await limparCopias(copias, c, hoje); n++; } catch (x) { falhas++; console.error(JSON.stringify({nivel: "erro", evento: "copia", casa: c, msg: String(x && x.message).slice(0, 200)})); } })); cursor = lote.at(-1); }
  if (!fila.length) { try { await copiarGestao(g, copias, hoje, hoje); } catch (x) { falhas++; console.error(JSON.stringify({nivel: "erro", evento: "copia-gestao", msg: String(x && x.message).slice(0, 200)})); } }
  await atualizar(g, "copias", cur => fila.length ? {...cur, andamento: hoje, cursor, falhas} : {...cur, andamento: null, cursor: null, falhas, ...(falhas ? {} : {data: hoje}), em: agora, casas: ids.length});
  return n;
}
/* disponibilidade de verdade, vista de fora: o resultado do vigia do GitHub, que é público. Sem resposta, mantém o que já tinha. */
const VIGIA = "https://api.github.com/repos/organizergisele-a11y/ROTINAGERAL/actions/";
async function contarDisponibilidade(g, buscar){
  const pega = async u => { const r = await buscar(u, {headers: {Accept: "application/vnd.github+json", "User-Agent": "rotina-geral-gestao"}, signal: AbortSignal.timeout(6000)}); if (!r.ok) throw new Error("GitHub respondeu " + r.status); return r.json(); };
  try {
    const atual = await ler(g, "disponibilidade"), desde = (atual && atual.ultimo) || 0, {workflow_runs: l} = await pega(VIGIA + "workflows/vigia.yml/runs?per_page=100&event=schedule"), novas = l.filter(x => x.id > desde && x.status === "completed").sort((a, b) => a.id - b.id), aberta = Math.min(...l.filter(x => x.status !== "completed").map(x => x.id)), contadas = [];
    for (const x of novas.filter(x => x.id < aberta)) { let ok = x.conclusion === "success"; if (!ok && x.conclusion !== "failure") continue; if (!ok) { const {jobs} = await pega(VIGIA + `runs/${x.id}/jobs`), j = jobs.find(j => j.name === "Site no ar"); ok = !j || j.conclusion === "success"; } contadas.push([diaBR(Date.parse(x.created_at)), ok, x.id]); }
    if (!contadas.length) return;
    await atualizar(g, "disponibilidade", cur => { cur = cur || {dias: {}, ultimo: 0}; for (const [d, ok, id] of contadas) if (id > cur.ultimo) { (cur.dias[d] ||= [0, 0])[ok ? 0 : 1]++; cur.ultimo = id; } for (const d of Object.keys(cur.dias).sort().slice(0, -400)) delete cur.dias[d]; return cur; });
  } catch (e) { console.warn(JSON.stringify({nivel: "aviso", evento: "disponibilidade", msg: String(e && e.message).slice(0, 200)})); }
}
export async function lerTudo(g, agora, meses = 13){
  const ms = mesesAte(diaBR(agora), meses), nomes = ["config", "leituras", "contratos", "despesas", "residencias", "copias", "alertas", "nivel", "disponibilidade"];
  const [docs, m] = await Promise.all([Promise.all(nomes.map(n => ler(g, n))), Promise.all(ms.map(x => ler(g, "mes/" + x)))]);
  return {...Object.fromEntries(nomes.map((n, i) => [n, docs[i]])), meses: Object.fromEntries(ms.map((x, i) => [x, m[i]]).filter(x => x[1]))};
}
export async function rodarPlataforma({casas, gestao: g, copias, tudo = false, limite = 20000, buscar = null}){
  const agora = Date.now(), ate = agora + limite;
  const vistas = await consolidar(g, agora); await contarCasas(casas, g, agora, vistas, tudo); const copiadas = await copiarTudo(casas, g, copias, agora, ate);
  if (buscar) await contarDisponibilidade(g, buscar);
  const r = resumir(await lerTudo(g, agora, 3), agora), novo = r.nivelPublico, antes = await ler(g, "nivel");
  await g.setJSON("nivel", {nivel: novo, em: agora});
  if (!antes || antes.nivel !== novo) await atualizar(g, "alertas", cur => { cur = cur || {itens: []}; cur.itens.unshift({em: agora, de: antes ? antes.nivel : null, para: novo, motivos: r.alertas.filter(a => a.publico).map(a => a.titulo)}); cur.itens.length = Math.min(cur.itens.length, 200); return cur; });
  return {nivel: novo, copiadas, ms: Date.now() - agora};
}
