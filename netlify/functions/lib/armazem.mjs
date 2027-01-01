// Apoio comum da gestão: nomes dos armazéns, gravação sem sobrepor e leituras em lote.
import { getStore } from "@netlify/blobs";
export const abrirCasas = producao => getStore({name: "rotina-geral" + (producao ? "" : "-previa"), consistency: "strong"});
export const abrirGestao = producao => getStore({name: "rotina-geral-gestao" + (producao ? "" : "-previa"), consistency: "strong"});
export const abrirCopias = producao => getStore({name: "rotina-geral-copias" + (producao ? "" : "-previa"), consistency: "strong"});
// igual à regra da API: qualquer publicação que não seja a de produção usa armazéns à parte
export const emProducao = ctx => { const a = ctx && ctx.deploy && ctx.deploy.context; return !a || a === "production"; };
export const ler = (s, k) => s.get(k, {type: "json"});
export async function atualizar(s, chave, fn){
  for (let i = 0; i < 12; i++) {
    const cur = await s.getWithMetadata(chave, {type: "json"}), prox = await fn(cur ? structuredClone(cur.data) : null);
    if (prox === undefined) return cur ? cur.data : null;
    const r = cur ? await s.setJSON(chave, prox, {onlyIfMatch: cur.etag}) : await s.setJSON(chave, prox, {onlyIfNew: true}); if (r.modified) return prox;
    await new Promise(ok => setTimeout(ok, Math.random() * 50 * (i + 1)));
  }
  throw new Error("Muitas alterações ao mesmo tempo em " + chave);
}
export const emLotes = async (lista, n, fn) => { const out = []; for (let i = 0; i < lista.length; i += n) out.push(...await Promise.all(lista.slice(i, i + n).map(fn))); return out; };
export const casasExistentes = async s => (await s.list({prefix: "h/", directories: true})).directories.map(d => d.split("/")[1]).filter(c => /^[A-Z2-9]{12}$/.test(c)).sort();
