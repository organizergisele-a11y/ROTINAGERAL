// Medidor de consumo: conta pedidos, tempo, tráfego e pessoas ao mesmo tempo, sem atrasar quem usa o aplicativo.
// Cada cópia da função guarda a própria contagem e grava um documento só dela (sem disputa), no máximo a cada 30 segundos,
// enquanto atende outro pedido. Uma falha aqui nunca chega à pessoa: no pior caso, perde-se meio minuto de contagem.
//   gestão: uso/{data}/{cópia}   parciais do dia, somadas e apagadas pela rotina automática (plataforma.mjs)
import crypto from "node:crypto";
import { diaBR, faixa } from "./calculo.mjs";

export const INTERVALO = 30000, JANELA = 300000; // pessoas simultâneas: quem apareceu na mesma janela de 5 minutos
const janelaBR = ms => Math.floor(((ms - 3 * 36e5) % 864e5) / JANELA);

export function criarMedidor(abrir){
  const copia = crypto.randomBytes(9).toString("base64url"), estados = new Map();
  const novo = data => ({v: 1, data, n: 0, ms: 0, bytes: 0, sobe: 0, e4: 0, e5: 0, rotas: {}, casas: {}, hist: Array(9).fill(0), pessoas: [], janelas: {}, deploys: {}});
  const estado = producao => { let e = estados.get(producao); if (!e) estados.set(producao, e = {doc: null, em: 0, sujo: false, gravando: null, nivel: null, nivelAte: 0}); return e; };
  const gravar = (producao, e, doc) => { e.em = Date.now(); e.sujo = false; const texto = JSON.parse(JSON.stringify(doc)); return e.gravando = (async () => { try { await abrir(producao).setJSON(`uso/${doc.data}/${copia}`, texto); } catch { e.sujo = true; } })(); };
  // antes de atender: se há contagem guardada há tempo, grava em paralelo com o pedido (não soma tempo)
  const antes = producao => { const e = estado(producao); return e.sujo && e.doc && Date.now() - e.em >= INTERVALO ? gravar(producao, e, e.doc) : null; };
  function depois(producao, {rota, status, ms, bytes, sobe, casa, pessoa, deploy}){
    const agora = Date.now(), data = diaBR(agora), e = estado(producao); let p = null;
    if (e.doc && e.doc.data !== data) { if (e.sujo) p = gravar(producao, e, e.doc); e.doc = null; }
    const d = e.doc ||= novo(data), r = status === 404 || !/^[a-z]{1,20}$/.test(rota || "") ? "outra" : rota;
    d.n++; d.ms += ms; d.bytes += bytes; d.sobe += sobe; if (status >= 500) d.e5++; else if (status >= 400) d.e4++; d.hist[faixa(ms)]++;
    const t = d.rotas[r] ||= [0, 0]; t[0]++; t[1] += ms;
    if (casa) { const c = d.casas[casa] ||= [0, 0]; c[0]++; c[1] += ms; }
    if (casa && pessoa) { const id = casa + ":" + pessoa; let i = d.pessoas.indexOf(id); if (i < 0) i = d.pessoas.push(id) - 1; const j = d.janelas[janelaBR(agora)] ||= []; if (!j.includes(i)) j.push(i); }
    if (deploy && !d.deploys[deploy]) d.deploys[deploy] = agora;
    e.sujo = true; if (!e.em) p = gravar(producao, e, d); // o primeiro pedido desta cópia já fica registrado
    return p;
  }
  return {
    envolver: (atender, emProducao) => async (req, ctx) => {
      const producao = emProducao(ctx), info = {}, ini = performance.now(), segura = p => { if (p && ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p); };
      try { segura(antes(producao)); } catch {}
      const r = await atender(req, ctx, info);
      try { segura(depois(producao, {rota: info.rota, status: r.status, ms: Math.round(performance.now() - ini), bytes: r.tam || 0, sobe: Number(req.headers.get("content-length")) || 0, casa: info.casa, pessoa: info.pessoa, deploy: ctx && ctx.deploy && ctx.deploy.id})); } catch {}
      return r;
    },
    // cor do nível de capacidade, para o endereço público de saúde: só a palavra, relida no máximo a cada 5 minutos
    async nivel(producao){
      const e = estado(producao); if (e.nivelAte > Date.now()) return e.nivel;
      let v = "iniciando"; try { const d = await abrir(producao).get("nivel", {type: "json"}); if (d) v = Date.now() - d.em > 864e5 ? "parada" : d.nivel; } catch { return "sem-leitura"; }
      e.nivel = v; e.nivelAte = Date.now() + 300000; return v;
    },
    pronto: async () => { for (const [producao, e] of estados) { if (e.sujo && e.doc) gravar(producao, e, e.doc); await e.gravando; } },
  };
}
