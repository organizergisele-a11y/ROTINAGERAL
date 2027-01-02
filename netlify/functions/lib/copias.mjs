// Cópias automáticas das casas, dentro do próprio Netlify, e a volta de uma casa a uma cópia.
// Só o que mudou é copiado de novo. Protege contra erro de uso ou do aplicativo; contra perda da conta, vale a cópia baixada no computador.
//   copias: m/{casa}/{rótulo}        índice da cópia: qual versão de cada documento vale
//           m/{casa}/ultimo          índice da cópia mais recente
//           d/{casa}/{rótulo}/{doc}  conteúdo que mudou naquela cópia
//           g/{rótulo}               contratos, despesas, leituras e ajustes da gestão
// Ficam 30 cópias diárias e a primeira de cada mês, por 12 meses. As fotos das atividades não entram; as da Central de Instruções, sim.
import crypto from "node:crypto";
import { atualizar, emLotes, ler } from "./armazem.mjs";
import { somaMeses, mesDe, somaDias } from "./calculo.mjs";
const DOCS = ["meta", "rotina", "audit", "central"];
export const horaRotulo = (mais = 0) => new Date(Date.now() - 3 * 36e5 + mais * 1000).toISOString().slice(11, 19).replace(/:/g, "");
// nome livre para a cópia feita antes de uma volta: duas voltas no mesmo segundo não podem gravar uma sobre a outra
const rotuloAntes = async (copias, pasta, hoje) => { const r = new Set((await copias.list({prefix: `${pasta}${hoje}-antes-`})).blobs.map(b => b.key.slice(pasta.length))); let i = 0; while (r.has(`${hoje}-antes-${horaRotulo(i)}`)) i++; return `${hoje}-antes-${horaRotulo(i)}`; };

export async function copiarCasa(casas, copias, casa, rotulo, {minimo = false} = {}){
  const base = `h/${casa}/`, [fixos, dias, midias, ultimo] = await Promise.all([Promise.all(DOCS.map(d => casas.getWithMetadata(base + d, {type: "json"}))), casas.list({prefix: base + "dia/"}), casas.list({prefix: base + "midia/"}), ler(copias, `m/${casa}/ultimo`)]), blobs = [...dias.blobs, ...midias.blobs];
  const antes = (ultimo && ultimo.itens) || {}, itens = {}, novos = [];
  const nota = (doc, etag, dados) => { const a = antes[doc]; if (a && a.e === etag) itens[doc] = a; else novos.push({doc, etag, dados}); };
  DOCS.forEach((d, i) => { if (fixos[i]) nota(d, fixos[i].etag, fixos[i].data); }); for (const b of blobs) nota(b.key.slice(base.length), b.etag, null);
  if (!fixos[0] && !fixos[1]) return null;
  if (!novos.length && minimo && ultimo) return {rotulo, mudou: 0};
  await emLotes(novos, 20, async x => {
    let {dados, etag} = x; if (dados === null) { const r = await casas.getWithMetadata(base + x.doc, {type: "json"}); if (!r) return; dados = r.data; etag = r.etag; }
    await copias.setJSON(`d/${casa}/${rotulo}/${x.doc}`, dados); itens[x.doc] = {e: etag, v: rotulo};
  });
  const indice = {rotulo, em: Date.now(), itens}; await copias.setJSON(`m/${casa}/${rotulo}`, indice); await copias.setJSON(`m/${casa}/ultimo`, indice);
  return {rotulo, mudou: novos.length};
}
export const rotulosDe = async (copias, casa) => (await copias.list({prefix: `m/${casa}/`})).blobs.map(b => b.key.split("/")[2]).filter(r => r !== "ultimo").sort().reverse();
// apaga cópias vencidas e o conteúdo que nenhuma cópia restante usa
export async function limparCopias(copias, casa, hoje){
  const todos = await rotulosDe(copias, casa), mensais = new Set(), limite = somaDias(hoje, -30), mesLimite = somaMeses(mesDe(hoje), -12);
  for (const r of [...todos].reverse()) { const m = r.slice(0, 7); if (r.length === 10 && m >= mesLimite && ![...mensais].some(x => x.startsWith(m))) mensais.add(r); }
  const fora = todos.filter((r, i) => i && r.slice(0, 10) < limite && !mensais.has(r)); if (!fora.length) return 0; // a mais nova nunca sai
  const fica = await emLotes([...todos.filter(r => !fora.includes(r)), "ultimo"], 20, r => ler(copias, `m/${casa}/${r}`)), usados = new Set(fica.filter(Boolean).flatMap(m => Object.entries(m.itens).map(([doc, x]) => `d/${casa}/${x.v}/${doc}`)));
  await emLotes(fora, 20, r => copias.delete(`m/${casa}/${r}`)); await emLotes((await copias.list({prefix: `d/${casa}/`})).blobs.filter(b => !usados.has(b.key)), 20, b => copias.delete(b.key));
  return fora.length;
}
// volta a rotina e os registros a uma cópia. Antes, guarda como a casa está agora. Pessoas e PINs só voltam se o cadastro tiver sumido.
export async function restaurarCasa(casas, copias, casa, rotulo, {data, quem}){
  const m = await ler(copias, `m/${casa}/${rotulo}`); if (!m) return null;
  const temMeta = !!await casas.getWithMetadata(`h/${casa}/meta`, {type: "json"}), antes = await copiarCasa(casas, copias, casa, await rotuloAntes(copias, `m/${casa}/`, data)); let mudou = 0;
  await emLotes(Object.entries(m.itens).filter(([doc]) => doc !== "audit" && (doc !== "meta" || !temMeta)), 10, async ([doc, x]) => {
    const conteudo = await ler(copias, `d/${casa}/${x.v}/${doc}`); if (!conteudo) throw new Error("Cópia incompleta: falta " + doc);
    const semRev = o => { const {rev, atualizado, por, verif, ...r} = o || {}; return JSON.stringify(r); };
    await atualizar(casas, `h/${casa}/${doc}`, cur => { if (cur && semRev(cur) === semRev(conteudo)) return undefined; mudou++; return "rev" in conteudo ? {...conteudo, rev: Math.max(Number(cur && cur.rev) || 0, Number(conteudo.rev) || 0) + 1} : conteudo; }); // revisão sempre maior: os aparelhos percebem a troca
  });
  // os aparelhos sabem pelo cadastro da casa que a Central mudou
  const central = m.itens.central && await ler(casas, `h/${casa}/central`);
  if (central) await atualizar(casas, `h/${casa}/meta`, cur => !cur || cur.central === central.rev ? undefined : {...cur, central: central.rev});
  await atualizar(casas, `h/${casa}/audit`, cur => { cur = cur || {itens: []}; cur.itens.unshift({id: crypto.randomBytes(6).toString("hex").toUpperCase(), em: Date.now(), por: "", nome: "Suporte ROTINA GERAL", acao: "restauracao", resumo: `Rotina e registros voltaram à cópia de ${rotulo.slice(0, 10).split("-").reverse().join("/")}, a pedido do suporte (${quem})`}); return cur; });
  return {mudou, antes: antes && antes.rotulo};
}

/* contratos, despesas, leituras e ajustes: uma cópia inteira por dia */
export const DOCS_GESTAO = ["config", "leituras", "contratos", "despesas"];
export const rotulosGestao = async copias => (await copias.list({prefix: "g/"})).blobs.map(b => b.key.slice(2)).sort().reverse();
export async function copiarGestao(g, copias, rotulo, hoje){
  const docs = await Promise.all(DOCS_GESTAO.map(d => ler(g, d))); if (!docs.some(Boolean)) return null;
  await copias.setJSON("g/" + rotulo, Object.fromEntries(DOCS_GESTAO.map((d, i) => [d, docs[i]])));
  const limite = somaDias(hoje, -30), vistos = new Set(), fora = (await rotulosGestao(copias)).reverse().filter(r => { const m = r.slice(0, 7), primeira = !vistos.has(m); vistos.add(m); return r.slice(0, 10) < limite && !(primeira && m >= somaMeses(mesDe(hoje), -12)); });
  await emLotes(fora, 20, r => copias.delete("g/" + r)); return rotulo;
}
export async function restaurarGestao(g, copias, rotulo, hoje){
  const c = await ler(copias, "g/" + rotulo); if (!c) return null;
  const antes = await copiarGestao(g, copias, await rotuloAntes(copias, "g/", hoje), hoje);
  for (const d of DOCS_GESTAO) if (c[d]) await atualizar(g, d, () => c[d]);
  return {antes};
}

/* cópia para guardar fora do Netlify: sem PIN, convite nem código de recuperação */
export const semAcessos = meta => ({...meta, usuarios: Object.fromEntries(Object.entries(meta.usuarios || {}).map(([id, u]) => { const {pin, pinEm, convite, rec, falhas, falhasSeguidas, bloqueio, bloqueios, ...r} = u; return [id, {...r, pin: null, convite: null, falhas: 0}]; }))});
// em partes, porque cada resposta do servidor tem limite de tamanho
export async function parteExterna(casas, casa, desde, maximo = 3_500_000){
  const base = `h/${casa}/`, nomes = [...DOCS, ...(await casas.list({prefix: base + "dia/"})).blobs.map(b => b.key.slice(base.length)).sort(), ...(await casas.list({prefix: base + "midia/"})).blobs.map(b => b.key.slice(base.length)).sort()], docs = {}; let i = desde, tam = 0;
  while (i < nomes.length && tam < maximo) { const lote = nomes[i].startsWith("dia/") ? nomes.slice(i, i + 10).filter(n => n.startsWith("dia/")) : [nomes[i]], d = await Promise.all(lote.map(n => ler(casas, base + n))); lote.forEach((n, j) => { if (d[j]) { docs[n] = n === "meta" ? semAcessos(d[j]) : d[j]; tam += JSON.stringify(d[j]).length; } }); i += lote.length; }
  return {docs, prox: i < nomes.length ? i : null};
}
