// PAINEL DA GESTÃO · API de quem administra a plataforma (custos, capacidade, clientes e cópias).
//
// É separada da API das casas: outro endereço, outro armazém e outra chave de sessão. PIN de casa não entra aqui,
// nem o de administradora. Sem um código de ativação publicado, ninguém entra (fecha por padrão).
//
// Chaves no armazenamento (store "rotina-geral-gestao"; nas prévias, "-previa"):
//   _cfg/segredo   assinatura das sessões       acesso      quem administra (só o resumo de cada chave de acesso)
//   config         plano, ciclo, cotação…       leituras    números oficiais lidos no painel do Netlify
//   contratos      clientes e valores           despesas    serviços contratados
//   historico      registro de alterações       (e o que a rotina automática grava: veja lib/plataforma.mjs)
import crypto from "node:crypto";
import { abrirCasas, abrirCopias, abrirGestao, atualizar, emProducao, ler } from "./lib/armazem.mjs";
import { ATIVACAO } from "./lib/ativacao.mjs";
import { diaBR, PLANOS, valorEm } from "./lib/calculo.mjs";
import { horaRotulo, parteExterna, restaurarCasa, restaurarGestao, rotulosDe, rotulosGestao } from "./lib/copias.mjs";
import { lerTudo, rodarPlataforma } from "./lib/plataforma.mjs";

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", DIA = 864e5, SESSAO = 30 * DIA, LIM_CORPO = 5_500_000;
class Falha extends Error { constructor(status, msg){ super(msg); this.status = status; } }
const falhar = (status, msg) => { throw new Falha(status, msg); };
const json = (dados, status = 200) => new Response(JSON.stringify(dados), {status, headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Strict-Transport-Security": "max-age=63072000", "Referrer-Policy": "no-referrer", "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"}});
const rid = n => [...crypto.randomBytes(n)].map(x => ALPHA[x % 32]).join("");
const sha = v => crypto.createHash("sha256").update(String(v)).digest("hex");
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const txt = (v, max) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const limpaChave = v => String(v ?? "").toUpperCase().replace(/[^A-Z2-9]/g, "");
const ehData = s => typeof s === "string" && /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s + "T12:00:00Z")) && new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
const data = (v, nome) => ehData(v) ? v : falhar(400, `Informe ${nome}.`);
const numero = (v, min, max, nome) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : falhar(400, `Confira ${nome}.`);
const centavos = (v, nome, min = 0) => Math.round(numero(v, min, 1e10, nome));
const ROTULO = /^\d{4}-\d\d-\d\d(-(antes|arquivo)-\d{6})?$/, CASA = /^[A-Z2-9]{12}$/, DOC = /^(meta|rotina|audit|central|dia\/\d{4}-\d\d-\d\d|midia\/[A-Z2-9]{16})$/;
const dataBR = d => d.split("-").reverse().join("/"), dolar = c => "US$ " + (c / 100).toLocaleString("pt-BR", {minimumFractionDigits: 2}), reais = c => (c / 100).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});

export function criarGestor({casas, gestao, copias, ativacao = ATIVACAO, buscar = null}){
  const segredos = {};
  async function segredo(g, producao){
    if (segredos[producao]) return segredos[producao];
    let s = await g.get("_cfg/segredo", {type: "text"});
    if (!s) { const novo = crypto.randomBytes(32).toString("base64url"), r = await g.set("_cfg/segredo", novo, {onlyIfNew: true}); s = r.modified ? novo : await g.get("_cfg/segredo", {type: "text"}); }
    return segredos[producao] = s;
  }
  const mac = (s, p) => crypto.createHmac("sha256", s).update("gestor." + p).digest("base64url");
  return async function gestor(req, ctx){
    const producao = emProducao(ctx), M = req.method, rota = new URL(req.url).pathname.replace(/^\/gestor-api\/?/, "").replace(/\/$/, ""), q = k => new URL(req.url).searchParams.get(k) || "", hoje = diaBR(Date.now());
    try {
      const g = gestao(producao), ambiente = producao ? "producao" : "previa";
      const corpo = async () => { const t = await req.text(); if (t.length > LIM_CORPO) falhar(413, "Dados grandes demais."); let o = null; try { o = JSON.parse(t, (k, v) => k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : v); } catch { falhar(400, "Dados inválidos."); } return o && typeof o === "object" && !Array.isArray(o) ? o : falhar(400, "Dados inválidos."); };
      const emitir = async u => { const p = Buffer.from(JSON.stringify({g: u.id, tv: u.tv, exp: Date.now() + SESSAO})).toString("base64url"); return p + "." + mac(await segredo(g, producao), p); };
      const registrar = (quem, acao, resumo, antes) => atualizar(g, "historico", cur => { cur = cur || {itens: []}; cur.itens.unshift({id: rid(8), em: Date.now(), quem, acao, resumo, ...(antes ? {antes} : {})}); cur.itens.length = Math.min(cur.itens.length, 1000); return cur; });
      const ativos = a => Object.values((a && a.gestores) || {}).filter(u => u.ativo);
      const nomeValido = b => { const n = txt(b.nome, 40); return n.length >= 2 ? n : falhar(400, "Informe o seu nome."); };
      // a chave só aparece uma vez; no servidor fica o resumo. São 20 letras e números sorteados: impossível de adivinhar
      const novaPessoa = (a, nome) => { const chave = rid(20), id = rid(8); a.gestores[id] = {id, nome, h: sha(chave), ativo: true, tv: 1, criado: Date.now()}; return {u: a.gestores[id], chave: chave.match(/.{4}/g).join("-")}; };

      if (rota === "situacao" && M === "GET") { const a = await ler(g, "acesso"); return json({ambiente, ativado: ativos(a).length > 0}); }
      if (rota === "ativar" && M === "POST") {
        const b = await corpo(), nome = nomeValido(b), h = sha(limpaChave(b.codigo)), certo = ativacao[ambiente]; let feito;
        if (!/^[a-f0-9]{64}$/.test(certo || "") || !igual(h, certo)) falhar(403, "Este link de ativação não vale. Peça um novo ao agente.");
        await atualizar(g, "acesso", a => { a = a || {gestores: {}, usados: []}; if (a.usados.includes(h)) falhar(403, "Este link de ativação já foi usado. Entre com a sua chave de acesso."); a.usados.push(h); feito = novaPessoa(a, nome); return a; });
        await registrar(nome, "acesso", `${nome} ativou o painel`); return json({token: await emitir(feito.u), nome, chave: feito.chave});
      }
      if (rota === "aceitar" && M === "POST") {
        const b = await corpo(), nome = nomeValido(b), h = sha(limpaChave(b.codigo)); let feito;
        await atualizar(g, "acesso", a => { const c = a && (a.convites || []).find(x => igual(x.h, h) && x.exp > Date.now()); if (!c) falhar(403, "Convite inválido ou vencido. Peça um novo."); a.convites = a.convites.filter(x => x !== c); feito = novaPessoa(a, nome); return a; });
        await registrar(nome, "acesso", `${nome} aceitou o convite e entrou no painel`); return json({token: await emitir(feito.u), nome, chave: feito.chave});
      }
      if (rota === "entrar" && M === "POST") {
        const b = await corpo(), h = sha(limpaChave(b.chave)), a = await ler(g, "acesso"), u = ativos(a).find(x => igual(x.h, h)); if (!u) falhar(403, "Chave de acesso não reconhecida.");
        await registrar(u.nome, "acesso", `${u.nome} entrou`); return json({token: await emitir(u), nome: u.nome});
      }

      /* daqui em diante, só com sessão de quem administra */
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""), [p, s] = token.split("."); let eu = null, sessao = null;
      if (p && s && igual(s, mac(await segredo(g, producao), p))) { try { sessao = JSON.parse(Buffer.from(p, "base64url").toString()); } catch {} }
      const acesso = await ler(g, "acesso"); if (sessao && sessao.exp > Date.now()) { const u = acesso && Object.hasOwn(acesso.gestores, sessao.g) && acesso.gestores[sessao.g]; if (u && u.ativo && u.tv === sessao.tv) eu = u; }
      if (!eu) falhar(401, "Entre de novo com a sua chave de acesso.");
      const log = (acao, resumo, antes) => registrar(eu.nome, acao, resumo, antes);

      if (rota === "painel" && M === "GET") {
        const [tudo, hist] = await Promise.all([lerTudo(g, Date.now()), ler(g, "historico")]);
        return json({...tudo, historico: ((hist && hist.itens) || []).slice(0, 100).map(({antes, ...x}) => x), eu: {id: eu.id, nome: eu.nome}, gestores: Object.values(acesso.gestores).map(u => ({id: u.id, nome: u.nome, ativo: u.ativo, criado: u.criado})), convites: (acesso.convites || []).filter(c => c.exp > Date.now()).length, ambiente, agora: Date.now(), ...(sessao.exp - Date.now() < SESSAO / 2 ? {token: await emitir(eu)} : {})});
      }
      if (rota === "atualizar" && M === "POST") { const r = await rodarPlataforma({casas: casas(producao), gestao: g, copias: copias(producao), tudo: true, limite: 15000, buscar: producao ? buscar : null}); return json({ok: true, ...r}); }

      if (rota === "config" && M === "POST") {
        const b = await corpo(), novo = {}; let antes;
        if ("plano" in b) novo.plano = PLANOS.some(x => x.id === b.plano) ? b.plano : falhar(400, "Plano desconhecido.");
        if ("cicloDia" in b) novo.cicloDia = Math.round(numero(b.cicloDia, 1, 28, "o dia em que o ciclo começa (1 a 28)"));
        if ("cotacao" in b) novo.cotacao = b.cotacao === null ? null : {valor: numero(b.cotacao, 1, 100, "a cotação do dólar"), em: hoje};
        if ("orcamento" in b) novo.orcamento = b.orcamento === null ? null : centavos(b.orcamento, "o orçamento");
        if ("vendasMes" in b) novo.vendasMes = b.vendasMes === null ? null : numero(b.vendasMes, 0, 10000, "os novos clientes por mês");
        if (!Object.keys(novo).length) falhar(400, "Nada para salvar.");
        const r = await atualizar(g, "config", cur => { antes = cur; return {...(cur || {}), ...novo}; }); await log("ajustes", "Ajustes da gestão alterados", antes); return json({config: r});
      }
      if (rota === "leitura" && M === "POST") {
        const b = await corpo(), cfg = (await ler(g, "config")) || {}, plano = PLANOS.find(x => x.id === cfg.plano) || PLANOS[0];
        if (b.op === "excluir") { let fora; const r = await atualizar(g, "leituras", cur => { fora = cur && cur.itens.find(x => x.id === b.id); if (!fora) falhar(404, "Leitura não encontrada."); cur.itens = cur.itens.filter(x => x !== fora); return cur; }); await log("leitura", `Leitura de ${dataBR(fora.data)} retirada`, fora); return json({leituras: r}); }
        const d = data(b.data, "a data da leitura"); if (d > hoje) falhar(400, "A data da leitura não pode ser no futuro.");
        const item = {id: rid(8), em: Date.now(), data: d, usados: numero(b.usados, 0, 1e6, "os créditos usados"), publicacoes: Math.round(numero(b.publicacoes ?? 0, 0, 10000, "as publicações")), plano: plano.id, por: eu.nome}; if (d < hoje) item.em = Date.parse(d + "T23:59:59-03:00");
        for (const k of ["computo", "trafego", "pedidos"]) if (b[k] !== undefined && b[k] !== null) item[k] = numero(b[k], 0, 1e6, "os detalhes da leitura");
        const r = await atualizar(g, "leituras", cur => { cur = cur || {itens: []}; cur.itens = [...cur.itens.filter(x => x.data !== d), item].sort((x, y) => x.em - y.em).slice(-400); return cur; });
        await log("leitura", `Leitura do Netlify em ${dataBR(d)}: ${item.usados.toLocaleString("pt-BR")} créditos usados`); return json({leituras: r});
      }

      /* contratos e despesas: mesmo formato, com valor que muda ao longo do tempo sem perder o passado */
      if ((rota === "contrato" || rota === "despesa") && M === "POST") {
        const b = await corpo(), contrato = rota === "contrato", doc = contrato ? "contratos" : "despesas", nomeDe = x => contrato ? x.cliente : x.servico; let antes, resumo;
        const r = await atualizar(g, doc, cur => {
          cur = cur || {itens: []}; const i = b.id ? cur.itens.findIndex(x => x.id === b.id) : -1, x = cur.itens[i]; if (b.id && !x) falhar(404, "Registro não encontrado."); antes = x && structuredClone(x);
          if (b.op === "encerrar") { const fim = data(b.fim, "a data de encerramento"); if (fim < x.inicio) falhar(400, "O encerramento não pode ser antes do início."); x.fim = fim; resumo = `${nomeDe(x)}: encerrado em ${dataBR(fim)}`; return cur; }
          if (b.op === "reabrir") { delete x.fim; resumo = `${nomeDe(x)}: voltou a valer`; return cur; }
          if (b.op === "arquivar") { x.arquivado = true; resumo = `${nomeDe(x)}: arquivado`; return cur; }
          if (b.op === "desarquivar") { delete x.arquivado; resumo = `${nomeDe(x)}: retirado do arquivo`; return cur; }
          if (b.op !== "salvar") falhar(400, "Ação desconhecida.");
          const nome = txt(contrato ? b.cliente : b.servico, 80); if (nome.length < 2) falhar(400, contrato ? "Informe o nome do cliente." : "Informe o serviço.");
          if (/\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/.test(nome + " " + txt(b.obs, 300))) falhar(400, "Não guarde CPF nem CNPJ aqui. Use só o nome.");
          const inicio = data(b.inicio, "a data de início"), valor = centavos(b.valor, "o valor"), desde = x && b.desde ? data(b.desde, "a data do novo valor") : inicio; if (desde < inicio) falhar(400, "O novo valor não pode valer antes do início.");
          const base = {inicio, obs: txt(b.obs, 300)};
          if (contrato) Object.assign(base, {cliente: nome, tipo: ["residencia", "empresa"].includes(b.tipo) ? b.tipo : falhar(400, "Escolha residência ou empresa."), casas: [...new Set(Array.isArray(b.casas) ? b.casas.filter(c => CASA.test(c)) : [])].slice(0, 500)});
          else Object.assign(base, {servico: nome, moeda: b.moeda === "USD" ? "USD" : "BRL", repete: b.repete === "unica" ? "unica" : "mensal"});
          if (contrato) { const outra = cur.itens.find(o => o !== x && !o.arquivado && !(o.fim && o.fim < hoje) && (o.casas || []).some(c => base.casas.includes(c))); if (outra) falhar(409, `Uma das casas já está ligada a ${outra.cliente}.`); }
          if (!x) { cur.itens.push({id: rid(8), criado: Date.now(), ...base, valores: [{desde: inicio, valor}]}); resumo = `${nome}: cadastrado, ${contrato || base.moeda === "BRL" ? reais(valor) : dolar(valor)}`; return cur; }
          const mudou = valorEm(x, desde) !== valor; if (x.inicio !== inicio && x.valores[0].desde === x.inicio) x.valores[0].desde = inicio;
          if (mudou) x.valores = [...x.valores.filter(v => v.desde !== desde && v.desde >= inicio), {desde, valor}].sort((m, n) => m.desde < n.desde ? -1 : 1);
          Object.assign(x, base); if (x.fim && x.fim < inicio) delete x.fim; resumo = `${nome}: alterado${mudou ? `, ${contrato || base.moeda === "BRL" ? reais(valor) : dolar(valor)} a partir de ${dataBR(desde)}` : ""}`; return cur;
        });
        await log(rota, resumo, antes); return json({[doc]: r});
      }

      if (rota === "gestor" && M === "POST") {
        const b = await corpo(); let extra = {}, resumo;
        await atualizar(g, "acesso", a => {
          const u = b.id && Object.hasOwn(a.gestores, b.id) ? a.gestores[b.id] : null;
          if (b.op === "convidar") { const codigo = rid(20); a.convites = [...(a.convites || []).filter(c => c.exp > Date.now()), {h: sha(codigo), exp: Date.now() + 2 * DIA}].slice(-10); extra = {convite: codigo}; resumo = "Convite criado para outra pessoa administrar (vale 2 dias)"; }
          else if (b.op === "desativar") { if (!u || !u.ativo) falhar(404, "Pessoa não encontrada."); if (u.id === eu.id) falhar(400, "Você não pode retirar o seu próprio acesso."); u.ativo = false; u.tv++; resumo = `Acesso de ${u.nome} retirado`; }
          else if (b.op === "nova-chave") { const chave = rid(20), m = a.gestores[eu.id]; m.h = sha(chave); m.tv++; extra = {chave: chave.match(/.{4}/g).join("-"), u: m}; resumo = `${eu.nome} trocou a chave de acesso`; }
          else if (b.op === "sair-outros") { const m = a.gestores[eu.id]; m.tv++; extra = {u: m}; resumo = `${eu.nome} saiu dos outros aparelhos`; }
          else falhar(400, "Ação desconhecida."); return a;
        });
        await log("acesso", resumo); const {u, ...resto} = extra; return json({...resto, ...(u ? {token: await emitir(u)} : {})});
      }

      /* cópias */
      const cs = casas(producao), cp = copias(producao), casaDe = v => CASA.test(v || "") ? v : falhar(400, "Casa inválida.");
      if (rota === "copias" && M === "GET") { const c = q("casa"); return json({rotulos: c === "gestao" ? await rotulosGestao(cp) : await rotulosDe(cp, casaDe(c))}); }
      if (rota === "externa" && M === "GET") return json(await parteExterna(cs, casaDe(q("casa")), Math.max(0, Number(q("desde")) || 0)));
      if (rota === "externa-feita" && M === "POST") { const em = Date.now(); await atualizar(g, "copias", cur => ({...(cur || {}), externaEm: em})); await log("copia", "Cópia completa baixada para o computador"); return json({externaEm: em}); }
      if (rota === "receber" && M === "POST") { // partes de uma cópia guardada no computador; só viram cópia disponível com a última parte
        const b = await corpo(), casa = casaDe(b.casa), rotulo = ROTULO.test(b.rotulo || "") && b.rotulo.includes("-arquivo-") ? b.rotulo : `${hoje}-arquivo-${horaRotulo()}`, docs = b.docs && typeof b.docs === "object" ? b.docs : {};
        const nomes = Object.keys(docs); if (!nomes.every(n => DOC.test(n) && docs[n] && typeof docs[n] === "object")) falhar(400, "Este arquivo não é uma cópia desta plataforma.");
        await Promise.all(nomes.map(n => cp.setJSON(`d/${casa}/${rotulo}/${n}`, docs[n])));
        if (b.fim) { const tem = new Set((await cp.list({prefix: `d/${casa}/${rotulo}/`})).blobs.map(x => x.key.slice(`d/${casa}/${rotulo}/`.length))); if (!tem.has("rotina") || !tem.has("meta")) falhar(400, "A cópia está incompleta: falta a rotina ou o cadastro."); await cp.setJSON(`m/${casa}/${rotulo}`, {rotulo, em: Date.now(), itens: Object.fromEntries([...tem].map(n => [n, {e: "", v: rotulo}]))}); await log("copia", `Cópia do computador recebida para a casa ${casa}`); }
        return json({rotulo});
      }
      if (rota === "restaurar" && M === "POST") {
        const b = await corpo(); if (!ROTULO.test(b.rotulo || "")) falhar(400, "Escolha a cópia.");
        if (b.casa === "gestao") { if (txt(b.confirmar, 20).toUpperCase() !== "GESTAO") falhar(400, "Escreva GESTAO para confirmar."); const r = await restaurarGestao(g, cp, b.rotulo, hoje); if (!r) falhar(404, "Cópia não encontrada."); await log("copia", `Contratos, despesas e ajustes voltaram à cópia de ${dataBR(b.rotulo.slice(0, 10))}`); return json(r); }
        const casa = casaDe(b.casa), meta = await ler(cs, `h/${casa}/meta`), esperado = meta ? meta.nome : casa; if (txt(b.confirmar, 80).toLowerCase() !== txt(esperado, 80).toLowerCase()) falhar(400, `Escreva ${meta ? "o nome da casa" : "o código da casa"} para confirmar.`);
        const r = await restaurarCasa(cs, cp, casa, b.rotulo, {data: hoje, quem: eu.nome}); if (!r) falhar(404, "Cópia não encontrada."); await log("copia", `Casa ${casa} voltou à cópia de ${dataBR(b.rotulo.slice(0, 10))}`); return json(r);
      }
      // só para casa recuperada de arquivo, em que ninguém tem PIN: dá o primeiro convite. Casa em uso nunca passa por aqui.
      if (rota === "convite-casa" && M === "POST") {
        const casa = casaDe((await corpo()).casa), codigo = rid(10); let nome;
        await atualizar(cs, `h/${casa}/meta`, m => { if (!m) falhar(404, "Casa não encontrada."); const us = Object.values(m.usuarios || {}); if (us.some(u => u.ativo && u.pin)) falhar(403, "Esta casa já tem pessoas com PIN. O convite é criado por quem administra a casa."); const u = us.find(x => x.ativo && x.papel === "admin"); if (!u) falhar(400, "A cópia não tem administradora ativa."); u.convite = {h: sha(codigo), exp: Date.now() + 7 * DIA}; u.tv = (u.tv || 0) + 1; nome = u.nome; return m; });
        await log("copia", `Convite de retorno criado para a casa ${casa}`); return json({convite: codigo, nome});
      }
      falhar(404, "Endereço não encontrado.");
    } catch (e) {
      if (e instanceof Falha) return json({erro: e.message}, e.status);
      const id = rid(8); console.error(JSON.stringify({nivel: "erro", evento: "gestor", rota: rota.slice(0, 40), id, msg: String(e && e.message).slice(0, 300), stack: String(e && e.stack).slice(0, 1200)}));
      return json({erro: `Erro interno no servidor. Tente de novo. (código ${id})`}, 500);
    }
  };
}
export default criarGestor({casas: abrirCasas, gestao: abrirGestao, copias: abrirCopias, buscar: fetch});
export const config = {path: "/gestor-api/*", rateLimit: {windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"]}};
