// ROTINA GERAL · API da residência conectada (Netlify Functions + Netlify Blobs)
//
// Perfis: "admin" (responsável pela residência) e "colaboradora".
// Toda permissão é conferida aqui no servidor; o app só esconde botões por conveniência.
//
// Chaves no armazenamento (store "rotina-geral"):
//   _cfg/segredo                 segredo de assinatura das sessões (criado no primeiro uso)
//   h/{casa}/meta                residência, usuários (PIN com hash), convites
//   h/{casa}/rotina              rotina completa (dias, tarefas, instruções, frases) + revisão
//   h/{casa}/dia/{data}          execução do dia: estado de cada tarefa e histórico de eventos
//   h/{casa}/foto/{data}/{id}    fotografias (evidências)
//   h/{casa}/hash/{sha256}       índice para identificar a reutilização de uma mesma foto
//   h/{casa}/notif/{usuario}     notificações internas
//   h/{casa}/audit               histórico de alterações de rotina, de usuários e de acessos
//   h/{casa}/versoes             índice das últimas versões da rotina (30 mais novas)
//   h/{casa}/versao/{rev}        conteúdo de cada versão guardada
//   h/{casa}/erros               últimos erros informados pelos aparelhos
//   h/{casa}/rec                 tentativas erradas de recuperação de PIN
//   h/{casa}/central             o que a casa mudou na Central de Instruções (o conteúdo de fábrica está em lib/central-base.mjs)
//   h/{casa}/midia/{id}          fotografias da Central enviadas pela administradora
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { abrirGestao } from "./lib/armazem.mjs";
import { criarMedidor } from "./lib/medidor.mjs";
import { BASE, alterar, montar } from "./lib/central.mjs";

const VERSAO = "4.3.0";
const STORE = "rotina-geral";
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DIA = 86400000;
const SESSAO_DIAS = 180, RENOVAR_DIAS = 90;
const LIM_CORPO = 5_800_000, LIM_ROTINA = 4_500_000, LIM_LEGADO = 400, LIM_VERSOES = 30, LIM_ERROS_DIA = 40, LIM_FOTOS = 60, LIM_MIDIA = 600_000, LIM_MIDIAS = 300;
const BLOQUEIOS = [15, 30, 60]; // minutos: 1º, 2º e a partir do 3º bloqueio seguido
const LIM_FALHAS = 100;         // falhas seguidas até o PIN deixar de valer (NIST SP 800-63B)
const ITER = 600_000, ITER_ANTIGO = 120_000; // PBKDF2: PINs criados até a versão 3.1 não guardavam o número de iterações
const LABEL = {pendente:"pendente", andamento:"em andamento", pausada:"pausada", aguardando:"aguardando verificação",
  concluida:"concluída", aprovada:"aprovada", correcao:"em correção", impossivel:"não realizada"};
const FEITOS = ["aguardando", "concluida", "aprovada", "impossivel"];

class HttpError extends Error { constructor(status, msg, extra){ super(msg); this.status = status; this.extra = extra; } }
const fail = (status, msg, extra) => { throw new HttpError(status, msg, extra); };
// cabeçalhos de segurança de toda resposta da API (ela nunca devolve página nem script)
const SEGUROS = {"X-Content-Type-Options": "nosniff", "Strict-Transport-Security": "max-age=63072000", "Referrer-Policy": "no-referrer", "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"};
const json = (data, status = 200) => { const txt = JSON.stringify(data); return Object.assign(new Response(txt, {status,
  headers: {...SEGUROS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store"}}), {tam: Buffer.byteLength(txt)}); }; // "tam": tamanho, para o medidor de consumo
// registro estruturado: uma linha em JSON, sem PIN, sessão, códigos nem textos digitados pelas pessoas
const logar = (nivel, o) => (nivel === "erro" ? console.error : console.warn)(JSON.stringify({nivel, em: new Date().toISOString(), ...o}));

const rid = (n = 12) => { let s = ""; for (const x of crypto.randomBytes(n)) s += ALPHA[x % 32]; return s; };
const b64u = buf => Buffer.from(buf).toString("base64url");
const sha256 = data => crypto.createHash("sha256").update(data).digest("hex");
const str = (v, max = 1000) => String(v ?? "").trim().slice(0, max);
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
// identificadores vindos de fora nunca alcançam propriedades internas dos objetos ("__proto__", "constructor"…)
const interna = id => id === "prototype" || id in Object.prototype;
const achar = (obj, id) => obj && typeof id === "string" && Object.hasOwn(obj, id) ? obj[id] : undefined;
const casaValida = v => { const c = str(v, 40).toUpperCase(); return /^[A-Z2-9]{12}$/.test(c) ? c : ""; };
const instante = (v, agora) => { const n = Number(v); return n > 0 && n <= agora ? n : agora; };

/* ---------- datas (a residência tem fuso horário próprio) ---------- */
const WEEK = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
const isDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
const todayIn = tz => new Intl.DateTimeFormat("en-CA", {timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());
const horaIn = (tz, ms) => new Intl.DateTimeFormat("pt-BR", {timeZone: tz, hour: "2-digit", minute: "2-digit"}).format(new Date(ms));
const dataHoraIn = (tz, ms) => ms && !isNaN(new Date(ms)) ? new Intl.DateTimeFormat("pt-BR", {timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}).format(new Date(ms)).replace(",", "") : "";
const minutesIn = tz => { const [h, m] = new Intl.DateTimeFormat("en-GB", {timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23"}).format(new Date()).split(":").map(Number); return h * 60 + m; };
const weekdayOf = d => WEEK[(new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7];
const addDaysISO = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const validTz = tz => { try { new Intl.DateTimeFormat("en", {timeZone: tz}); return true; } catch { return false; } };

/* ---------- armazenamento com escrita condicional (evita que um aparelho apague o registro de outro) ---------- */
const getJSON = (store, key) => store.get(key, {type: "json"});
async function update(store, key, fn){
  for (let i = 0; i < 16; i++) {
    const cur = await store.getWithMetadata(key, {type: "json"});
    const data = cur ? cur.data : null;
    const next = await fn(data === null ? null : structuredClone(data));
    if (next === undefined) return data;
    const res = cur ? await store.setJSON(key, next, {onlyIfMatch: cur.etag}) : await store.setJSON(key, next, {onlyIfNew: true});
    if (res.modified) return next;
    await new Promise(r => setTimeout(r, Math.random() * Math.min(400, 25 * 2 ** i))); // disputa: espera cada vez mais antes de repetir
  }
  fail(429, "Muitas alterações ao mesmo tempo. Tente novamente em instantes."); // 429 e não 409: com 409 o aparelho entende como recusa e tira o registro da fila
}

// a rotina é grande e muda pouco: se o ETag não mudou, usa a cópia em memória em vez de baixar tudo de novo
async function lerRotina(store, memo, casa){
  const chave = `h/${casa}/rotina`, g = memo.rotinas.get(casa);
  let r = null;
  if (g) { try { r = await store.getWithMetadata(chave, {type: "json", etag: g.etag}); } catch { r = null; } }
  if (r && r.etag === g.etag) return g.doc;
  if (!r || r.data === null) r = await store.getWithMetadata(chave, {type: "json"});
  if (!r || !r.data) throw new Error("Rotina da residência ausente no armazenamento.");
  memo.rotinas.delete(casa);
  if (r.etag) { memo.rotinas.set(casa, {etag: r.etag, doc: r.data}); if (memo.rotinas.size > 20) memo.rotinas.delete(memo.rotinas.keys().next().value); }
  return r.data;
}

/* ---------- sessões assinadas e PIN ---------- */
async function segredo(store, memo){
  const env = (globalThis.Netlify?.env?.get?.("ROTINA_SEGREDO")) || process.env.ROTINA_SEGREDO;
  if (env) return env;
  if (memo.seg && memo.segAte > Date.now()) return memo.seg;
  memo.seg = await lerSegredo(store); memo.segAte = Date.now() + 300000;
  return memo.seg;
}
async function lerSegredo(store){
  let s = await store.get("_cfg/segredo", {type: "text"});
  if (!s) {
    const novo = b64u(crypto.randomBytes(32));
    const r = await store.set("_cfg/segredo", novo, {onlyIfNew: true});
    s = r.modified ? novo : await store.get("_cfg/segredo", {type: "text"});
  }
  return s;
}
const assinar = (sec, payload) => { const p = b64u(JSON.stringify(payload)); return p + "." + b64u(crypto.createHmac("sha256", sec).update(p).digest()); };
function conferir(sec, token){
  const [p, s] = String(token || "").split(".");
  if (!p || !s) return null;
  if (!igual(s, b64u(crypto.createHmac("sha256", sec).update(p).digest()))) return null;
  try { const o = JSON.parse(Buffer.from(p, "base64url").toString()); return o.exp > Date.now() ? o : null; } catch { return null; }
}
const pinValido = p => /^\d{6}$/.test(String(p || ""));
const hashPin = (pin, salt, it) => new Promise((ok, erro) => crypto.pbkdf2(String(pin), salt, it, 32, "sha256", (e, k) => e ? erro(e) : ok(k.toString("base64url"))));
const novoPin = async pin => { const salt = b64u(crypto.randomBytes(16)); return {salt, hash: await hashPin(pin, salt, ITER), it: ITER}; };
const pinConfere = async (pin, reg) => !!reg && igual(await hashPin(pin, reg.salt, reg.it || ITER_ANTIGO), reg.hash);
// grava um PIN novo (já com hash): encerra as sessões antigas e zera bloqueios e falhas
function definirPin(u, reg){
  u.pin = reg; u.pinEm = Date.now(); u.tv = (u.tv || 0) + 1; u.falhas = 0;
  delete u.bloqueio; delete u.bloqueios; delete u.falhasSeguidas;
}
const emitir = async (store, memo, casa, u) => assinar(await segredo(store, memo), {h: casa, u: u.id, tv: u.tv, exp: Date.now() + SESSAO_DIAS * DIA});

/* confere o PIN com bloqueio progressivo. A tentativa é contada ANTES da conferência: assim, muitas
   tentativas enviadas ao mesmo tempo não escapam do limite. "acertou" altera o cadastro na mesma gravação. */
async function conferirPin(store, casa, id, pin, acertou){
  const chave = `h/${casa}/meta`;
  const ativo = cur => { if (!cur) fail(404, "Residência não encontrada."); const u = achar(cur.usuarios, id); return u && u.ativo && u.pin ? u : fail(404, "Usuário não encontrado nesta residência."); };
  const travado = u => (u.falhasSeguidas || 0) >= LIM_FALHAS;
  const avisoTrava = u => fail(403, `Por segurança, este PIN deixou de valer depois de ${LIM_FALHAS} tentativas erradas. ${u.papel === "admin" ? "Use o seu código de recuperação ou peça um novo convite a outra administradora." : "Peça um novo convite à responsável pela casa."}`, {travado: true});
  let u, espera, minutos;
  const contado = await update(store, chave, cur => {
    const agora = Date.now(); u = ativo(cur); espera = minutos = 0;
    if (travado(u)) avisoTrava(u);
    if (u.bloqueio && u.bloqueio > agora) { espera = u.bloqueio - agora; return undefined; }
    u.falhas = (u.falhas || 0) + 1; u.falhasSeguidas = (u.falhasSeguidas || 0) + 1;
    if (u.falhas >= 5) { u.bloqueios = (u.bloqueios || 0) + 1; minutos = BLOQUEIOS[Math.min(u.bloqueios, BLOQUEIOS.length) - 1]; u.bloqueio = agora + minutos * 60000; u.falhas = 0; }
    return cur;
  });
  if (espera) fail(429, `Muitas tentativas. Tente novamente em ${Math.ceil(espera / 60000)} minutos.`);
  const reg = u.pin, nome = u.nome;
  if (!await pinConfere(pin, reg)) {
    if (travado(u)) {
      logar("aviso", {evento: "pin-desativado", casa, usuario: id});
      await auditar(store, casa, {por: id, nome, acao: "acesso", resumo: `PIN de ${nome} desativado depois de ${LIM_FALHAS} tentativas erradas seguidas`});
      await notificar(store, {casa, meta: contado}, admins(contado), {tipo: "acesso", texto: `O PIN de ${nome} deixou de valer depois de ${LIM_FALHAS} tentativas erradas. É preciso gerar um novo convite.`});
      avisoTrava(u);
    }
    if (!minutos) return null;
    logar("aviso", {evento: "bloqueio-login", casa, usuario: id, minutos});
    await auditar(store, casa, {por: id, nome, acao: "acesso", resumo: `Acesso de ${nome} bloqueado por ${minutos} minutos depois de 5 PINs errados`});
    fail(429, `PIN incorreto. Por segurança, o acesso ficou bloqueado por ${minutos} minutos.`);
  }
  // PIN guardado no formato antigo: refaz o hash com mais iterações, sem encerrar nenhuma sessão
  const reforcado = (reg.it || ITER_ANTIGO) < ITER ? await novoPin(pin) : null;
  let user;
  const meta = await update(store, chave, cur => {
    user = ativo(cur);
    if (user.pin.hash !== reg.hash) fail(409, "O PIN foi alterado agora há pouco. Tente novamente.");
    user.falhas = 0; delete user.bloqueio; delete user.bloqueios; delete user.falhasSeguidas;
    if (reforcado) user.pin = reforcado;
    if (acertou) acertou(user, cur);
    return cur;
  });
  return {user, meta};
}

async function autenticar(req, store, memo){
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const p = conferir(await segredo(store, memo), token);
  if (!p) fail(401, "Sessão expirada. Entre novamente com o seu PIN.");
  const meta = await getJSON(store, `h/${p.h}/meta`);
  const user = meta && achar(meta.usuarios, p.u);
  if (!user || !user.ativo || user.tv !== p.tv) fail(401, "Acesso encerrado neste aparelho. Entre novamente com o seu PIN.");
  return {casa: p.h, U: p.u, user, meta, admin: user.papel === "admin", exp: p.exp};
}
// dados da própria pessoa (nunca PIN, convite ou código de recuperação)
const euDe = u => ({id: u.id, nome: u.nome, papel: u.papel, prefs: u.prefs || {}, ...(u.pinEm ? {pinEm: u.pinEm} : {}), ...(u.papel === "admin" ? {recuperacaoEm: (u.rec && u.rec.em) || null} : {})});
// código de recuperação: 16 caracteres (80 bits); só o resumo criptográfico fica guardado
const novaRecuperacao = u => { const codigo = rid(16); u.rec = {h: sha256(codigo), em: Date.now()}; return codigo; };
const exigirAdmin = c => { if (!c.admin) fail(403, "Somente a administradora da residência pode fazer isso."); };
const usuariosPublicos = meta => Object.values(meta.usuarios).map(u => ({id: u.id, nome: u.nome, papel: u.papel, ativo: u.ativo, pendente: !u.pin}));
// versão da Central que o aparelho deve ter: conteúdo de fábrica + alterações da casa + o que o perfil pode ver
const versaoCentral = (rev, admin) => `${BASE.versao}.${rev || 0}${admin ? "a" : ""}`;
const admins = meta => Object.values(meta.usuarios).filter(u => u.ativo && u.papel === "admin").map(u => u.id);

/* ---------- rotina: tarefas de uma data ---------- */
function tarefasDoDia(rot, data){
  const wd = weekdayOf(data), dia = (rot.days || []).find(d => d.id === wd), out = [];
  if (dia && dia.active) {
    for (const b of dia.blocks || []) for (const t of b.tasks || []) if (str(t.t) && !interna(t.id)) out.push({...t, bloco: {name: b.name, time: b.time || ""}});
    for (const c of rot.closing || []) if (str(c.t) && !interna(c.id)) out.push({...c, id: `${wd}-${c.id}`, nivel: 1, bloco: {name: "Conferência final", time: ""}});
  }
  for (const x of rot.extras || []) if (x.data === data && str(x.t) && !interna(x.id)) out.push({...x, bloco: {name: "Atividades extraordinárias", time: x.hora || ""}});
  return out;
}
// prazo em minutos do dia: fim do horário do bloco ("08:00 – 08:40") ou início + 60 min
function prazo(t){
  const hs = String(t.bloco.time || "").match(/\d{1,2}[:h]\d{2}/g);
  if (!hs) return null;
  const m = hs.map(x => { const [h, mm] = x.split(/[:h]/).map(Number); return h * 60 + mm; });
  return m.length > 1 ? m[m.length - 1] : m[0] + 60;
}
const novoRegistro = id => ({id, status: "pendente", ciclo: 1, v: 0, checklist: {}, fotos: [], eventos: []});
// retrato do título e do bloco: o histórico continua legível se a tarefa for renomeada ou sair da rotina
const retratar = (rec, t) => { rec.t = str(t.t, 300); rec.bloco = str(t.bloco && t.bloco.name, 120); };
const ABERTOS = ["pendente", "andamento", "pausada"];

// confere a estrutura antes de guardar: uma rotina malformada derrubaria a consulta de todos os aparelhos
function conferirRotina(r){
  const ruim = m => fail(400, `Rotina inválida: ${m}.`);
  if (!r || typeof r !== "object" || !Array.isArray(r.days)) fail(400, "Rotina inválida.");
  if (JSON.stringify(r).length > LIM_ROTINA) fail(413, "A rotina ficou grande demais (reduza as imagens das instruções).");
  const lista = (v, nome, max) => {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v) || v.length > max) ruim(nome);
    for (const x of v) {
      if (!x || typeof x !== "object" || Array.isArray(x)) ruim(nome);
      if (x.id !== undefined && x.id !== null && (!["string", "number"].includes(typeof x.id) || String(x.id).length > 80 || /[<>"'&\s]/.test(x.id) || interna(String(x.id)))) ruim("identificador não permitido em " + nome);
    }
    return v;
  };
  for (const d of lista(r.days, "dias", 14)) for (const b of lista(d.blocks, "blocos", 200)) for (const t of lista(b.tasks, "tarefas", 500)) if (t.checklist !== undefined && t.checklist !== null && !Array.isArray(t.checklist)) ruim("checklist");
  lista(r.closing, "conferência final", 200); lista(r.extras, "atividades extraordinárias", 5000); lista(r.guides, "orientações", 2000);
  if (r.instr !== undefined && r.instr !== null) {
    if (typeof r.instr !== "object") ruim("instruções");
    for (const c of lista(r.instr.cats, "categorias", 200)) lista(c.subs, "subcategorias", 200);
    lista(r.instr.procs, "procedimentos", 2000);
  }
}
const resumoRotina = r => {
  const ativos = (r.days || []).filter(d => d.active);
  return {dias: ativos.length, tarefas: ativos.reduce((n, d) => n + (d.blocks || []).reduce((m, b) => m + (b.tasks || []).filter(t => str(t.t)).length, 0), 0)};
};
const nomeDe = (meta, id) => (achar(meta.usuarios, id) || {}).nome || "";

/* ---------- versões da rotina ---------- */
// o app grava a cada 1,5 s durante a edição: guarda uma cópia por pessoa a cada 10 minutos (ou sempre, ao restaurar)
async function guardarVersao(store, c, doc, sempre){
  const chave = `h/${c.casa}/versoes`, agora = Date.now();
  const itens = ((await getJSON(store, chave)) || {itens: []}).itens, ult = itens[0];
  if (itens.some(v => v.rev === doc.rev)) return;
  if (!sempre && ult && doc.por === c.U && agora - (ult.guardadoEm || 0) < 600000) return;
  const v = {rev: doc.rev, em: doc.atualizado, por: doc.por};
  await store.setJSON(`h/${c.casa}/versao/${doc.rev}`, {...v, rotina: doc.rotina});
  let sairam = [];
  await update(store, chave, cur => {
    sairam = []; cur = cur || {itens: []};
    if (cur.itens.some(x => x.rev === doc.rev)) return undefined;
    cur.itens.push({...v, nome: nomeDe(c.meta, doc.por), ...resumoRotina(doc.rotina), guardadoEm: agora});
    cur.itens.sort((a, b) => b.rev - a.rev);
    sairam = cur.itens.slice(LIM_VERSOES); cur.itens = cur.itens.slice(0, LIM_VERSOES);
    return cur;
  });
  await Promise.all(sairam.map(x => store.delete(`h/${c.casa}/versao/${x.rev}`)));
}
async function gravarRotina(store, c, nova, base, restaurar){
  const chave = `h/${c.casa}/rotina`, conflito = "A rotina foi alterada em outro aparelho e foi recarregada. Refaça a última alteração.";
  const atual = await store.getWithMetadata(chave, {type: "json"});
  if (!atual || atual.data.rev !== base) fail(409, conflito);
  const antiga = atual.data;
  try { await guardarVersao(store, c, antiga, restaurar); }
  catch (e) { if (restaurar) throw e; logar("erro", {evento: "versao-nao-guardada", casa: c.casa, rev: antiga.rev, msg: e.message}); }
  const rev = antiga.rev + 1;
  const r = await store.setJSON(chave, {rev, atualizado: Date.now(), por: c.U, rotina: nova}, {onlyIfMatch: atual.etag});
  if (!r.modified) fail(409, conflito);
  await auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao: "rotina", rev, resumo: restaurar ? `Rotina restaurada a partir da revisão ${restaurar} (nova revisão ${rev})` : `Rotina atualizada (revisão ${rev})`}, !restaurar);
  // novas atribuições e aviso de alteração para as colaboradoras
  const resp = r => { const m = new Map(); for (const d of r.days || []) for (const bl of d.blocks || []) for (const t of bl.tasks || []) if (t.resp) m.set(t.id, {resp: t.resp, t: t.t}); for (const x of r.extras || []) if (x.resp) m.set(x.id, {resp: x.resp, t: x.t}); return m; };
  const antes = resp(antiga.rotina), novas = new Map();
  for (const [id, v] of resp(nova)) if (!antes.has(id) || antes.get(id).resp !== v.resp) novas.set(v.resp, [...(novas.get(v.resp) || []), v.t]);
  for (const [U, lista] of novas) await notificar(store, c, [U], {tipo: "atribuida", texto: lista.length === 1 ? `Nova tarefa atribuída a você: ${str(lista[0], 300)}` : `${lista.length} tarefas novas atribuídas a você.`});
  await Promise.all(Object.values(c.meta.usuarios).filter(u => u.ativo && u.papel !== "admin" && !novas.has(u.id)).map(async u => {
    const ultimo = ((await getJSON(store, `h/${c.casa}/notif/${u.id}`)) || {itens: []}).itens.find(x => x.tipo === "rotina");
    if (!ultimo || Date.now() - ultimo.em > 30 * 60000) await notificar(store, c, [u.id], {tipo: "rotina", texto: "A rotina da casa foi atualizada."});
  }));
  return rev;
}

/* ---------- notificações e auditoria ---------- */
async function notificar(store, c, para, n){
  const ids = [...new Set(para)].filter(id => (achar(c.meta.usuarios, id) || {}).ativo && !((c.meta.usuarios[id].prefs || {}).off || []).includes(n.tipo));
  await Promise.all(ids.map(id =>
    update(store, `h/${c.casa}/notif/${id}`, cur => {
      cur = cur || {itens: []};
      cur.itens.unshift({id: rid(8), em: Date.now(), lida: false, ...n});
      cur.itens = cur.itens.slice(0, 100);
      return cur;
    })));
}
// "juntar": as gravações seguidas da mesma edição de rotina viram uma linha só, para não empurrar o resto do histórico
async function auditar(store, casa, item, juntar){
  await update(store, `h/${casa}/audit`, cur => {
    cur = cur || {itens: []};
    const u = cur.itens[0], agora = Date.now();
    if (juntar && u && u.acao === item.acao && u.por === item.por && u.rev && !u.fixo && agora - u.em < 600000) {
      const de = u.revDe || u.rev;
      cur.itens[0] = {...u, ...item, em: agora, desde: u.desde || u.em, revDe: de, resumo: `Rotina atualizada (revisões ${de} a ${item.rev})`};
      return cur;
    }
    cur.itens.unshift({em: agora, ...item, ...(juntar ? {} : item.rev ? {fixo: true} : {})});
    cur.itens = cur.itens.slice(0, 500);
    return cur;
  });
}

/* ---------- regras do fluxo de verificação ---------- */
function aplicar(rec, task, a, c, avisos){
  const agora = Date.now(), st = rec.status, nivel = Math.min(4, Math.max(1, +task.nivel || 1));
  const txt = str(a.txt);
  const ev = {id: a.id, tipo: a.tipo, por: c.U, nome: c.user.nome, em: agora};
  // quando outra pessoa mexeu na atividade antes, o aviso diz quem foi e quando
  const quem = () => rec.alteradoPor && rec.alteradoPor !== c.U && achar(c.meta.usuarios, rec.alteradoPor)
    ? ` Última alteração feita por ${c.meta.usuarios[rec.alteradoPor].nome} às ${horaIn(c.meta.tz, rec.alteradoEm)}.` : "";
  const exigir = (ok, msg) => { if (!ok) fail(409, msg + quem()); };
  const checklist = task.checklist || [];
  retratar(rec, task);
  switch (a.tipo) {
    case "iniciar":
      exigir(["pendente", "correcao"].includes(st), `Esta atividade não pode ser iniciada agora (${LABEL[st]}).`);
      if (task.procObrig) exigir(a.leu === true, "Abra e confirme a leitura das instruções antes de iniciar.");
      rec.status = "andamento"; rec.iniciadoEm = agora; rec.iniciadoPor = c.U; if (a.leu) ev.leu = true;
      break;
    case "pausar":
      exigir(st === "andamento", "Só é possível pausar uma atividade em andamento.");
      rec.status = "pausada"; if (txt) ev.txt = txt;
      break;
    case "retomar":
      exigir(st === "pausada", "Esta atividade não está pausada.");
      rec.status = "andamento";
      break;
    case "check": {
      exigir(["andamento", "pausada"].includes(st), "Inicie a atividade para marcar o checklist.");
      const i = Number(a.item);
      exigir(Number.isInteger(i) && i >= 0 && i < checklist.length, "Item de checklist inválido.");
      rec.checklist[i] = !!a.valor; rec.v++; carimbar(rec, c, agora);
      return; // marcação de item não gera evento: o estado final vai junto com o envio
    }
    case "obs": {
      // não sobrescreve em silêncio a observação de outra pessoa feita depois da versão que esta pessoa viu
      const atual = rec.obs || "";
      const deOutra = atual && rec.obsPor && rec.obsPor !== c.U && atual !== txt;
      if (deOutra && !a.forcar && (rec.obsEm || 0) > (Number(a.base) || 0))
        fail(409, `${rec.obsNome || "Outra pessoa"} alterou esta observação às ${horaIn(c.meta.tz, rec.obsEm)}. Confira antes de salvar.`, {conflito: {txt: atual, nome: rec.obsNome || "", em: rec.obsEm}});
      if (deOutra && a.forcar) avisos.push({para: rec.obsPor, tipo: "alteracao", texto: `${c.user.nome} substituiu a sua observação em "${task.t}".`});
      rec.obs = txt; rec.obsPor = c.U; rec.obsNome = c.user.nome; rec.obsEm = agora; ev.txt = txt;
      break;
    }
    case "registrar": {
      const permitido = nivel === 1 ? ["pendente", "andamento", "pausada", "correcao"] : ["andamento", "pausada"];
      exigir(permitido.includes(st), nivel === 1 ? `Esta atividade não pode ser registrada agora (${LABEL[st]}).` : "Inicie a atividade antes de enviar.");
      if (task.procObrig && ["pendente", "correcao"].includes(st)) exigir(a.leu === true, "Abra e confirme a leitura das instruções antes de registrar.");
      if (nivel === 2 || nivel === 4) exigir(checklist.every((_, i) => rec.checklist[i]), "Confirme todos os itens do checklist antes de enviar.");
      if (nivel >= 3) {
        const f = rec.fotos.filter(x => x.ciclo === rec.ciclo);
        exigir(f.some(x => x.tipo === "depois"), "Envie a foto DEPOIS antes de enviar para verificação.");
        if (task.fotoAntes) exigir(f.some(x => x.tipo === "antes"), "Envie a foto ANTES antes de enviar para verificação.");
      }
      if (["pendente", "correcao"].includes(st)) { rec.iniciadoEm = agora; rec.iniciadoPor = c.U; }
      if (a.leu) ev.leu = true;
      rec.status = nivel >= 3 ? "aguardando" : "concluida";
      rec.enviadoEm = agora; rec.enviadoPor = c.U;
      if (checklist.length) ev.checklist = checklist.map((_, i) => !!rec.checklist[i]);
      if (rec.status === "aguardando") avisos.push({para: "admins", tipo: "verificacao", texto: `${c.user.nome} enviou para verificação: ${task.t}`});
      break;
    }
    case "aprovar":
      exigir(["aguardando", "concluida"].includes(st), "Esta atividade não está aguardando verificação.");
      if (rec.enviadoPor === c.U) fail(403, "Quem executou a atividade não pode aprová-la.");
      rec.status = "aprovada"; rec.aprovadoEm = agora; rec.aprovadoPor = c.U;
      avisos.push({para: rec.enviadoPor, tipo: "aprovada", texto: `Atividade aprovada: ${task.t}`});
      break;
    case "devolver":
      exigir(["aguardando", "concluida", "aprovada"].includes(st), "Esta atividade ainda não foi registrada.");
      exigir(txt.length >= 5, "Descreva objetivamente o que precisa ser corrigido.");
      rec.status = "correcao"; rec.motivo = txt; ev.txt = txt;
      rec.ciclo++; rec.checklist = {}; rec.correcoes = (rec.correcoes || 0) + 1;
      delete rec.aprovadoEm; delete rec.aprovadoPor;
      avisos.push({para: rec.enviadoPor, tipo: "correcao", texto: `Correção solicitada em "${task.t}": ${txt}`});
      break;
    case "reabrir": {
      const proprio = rec.enviadoPor === c.U && st === "concluida";
      exigir(c.admin ? ["concluida", "aprovada", "impossivel", "aguardando"].includes(st) : proprio,
        c.admin ? "Esta atividade não pode ser reaberta." : "Só é possível desfazer um registro próprio que ainda não foi verificado.");
      rec.status = "pendente"; delete rec.enviadoEm; delete rec.aprovadoEm; delete rec.aprovadoPor;
      if (txt) ev.txt = txt;
      break;
    }
    case "impossivel":
      exigir(!["aprovada", "concluida", "aguardando"].includes(st), "Esta atividade já foi registrada.");
      exigir(txt.length >= 3, "Explique por que não foi possível realizar a atividade.");
      rec.status = "impossivel"; rec.motivoImp = txt; ev.txt = txt;
      avisos.push({para: "admins", tipo: "impossivel", texto: `${c.user.nome} não conseguiu realizar "${task.t}": ${txt}`});
      break;
    case "duvida":
      exigir(txt.length >= 3, "Escreva a sua dúvida.");
      ev.txt = txt;
      avisos.push({para: "admins", tipo: "orientacao", texto: `${c.user.nome} pediu orientação sobre "${task.t}": ${txt}`});
      break;
    default:
      fail(400, "Ação desconhecida.");
  }
  rec.v++; carimbar(rec, c, agora);
  rec.eventos.push(ev);
  if (rec.eventos.length > 200) rec.eventos = rec.eventos.slice(-200);
}
// quem criou o registro e quando; quem fez a última alteração e quando (horário do servidor)
function carimbar(rec, c, agora){
  if (!rec.criadoEm) { rec.criadoEm = agora; rec.criadoPor = c.U; }
  rec.alteradoEm = agora; rec.alteradoPor = c.U;
}

// a colaboradora registra apenas hoje e os últimos 7 dias, e só tarefas dela (ou sem responsável)
function conferirAcesso(c, rot, data, tarefaId){
  if (!isDate(data)) fail(400, "Data inválida.");
  const task = tarefasDoDia(rot, data).find(t => t.id === tarefaId);
  if (!task) fail(404, "Atividade não encontrada na rotina deste dia.");
  if (!c.admin) {
    const hoje = todayIn(c.meta.tz);
    if (data > hoje || data < addDaysISO(hoje, -7)) fail(403, "Registros só podem ser feitos para hoje ou para os últimos 7 dias.");
    if (task.resp && task.resp !== c.U) fail(403, "Esta atividade foi atribuída a outra pessoa.");
  }
  return task;
}

async function avisar(store, c, avisos){
  for (const n of avisos) {
    const para = n.para === "admins" ? admins(c.meta) : [n.para];
    await notificar(store, c, para, {tipo: n.tipo, texto: n.texto, data: n.data, tarefa: n.tarefa});
  }
}

// quando tudo do dia foi registrado, avisa a administradora (uma única vez)
async function conferirDiaCompleto(store, c, rot, data, doc){
  if (doc.avisoTodas) return;
  const ts = tarefasDoDia(rot, data);
  if (!ts.length || !ts.every(t => FEITOS.includes((doc.tarefas[t.id] || {}).status))) return;
  let marcou = false;
  await update(store, `h/${c.casa}/dia/${data}`, cur => { if (!cur || cur.avisoTodas) return undefined; cur.avisoTodas = true; marcou = true; return cur; });
  if (marcou) await notificar(store, c, admins(c.meta), {tipo: "dia", texto: `Todas as atividades de ${data.split("-").reverse().join("/")} foram registradas.`, data});
}

// atrasos: verificados quando alguém consulta o dia de hoje (no máximo a cada 5 minutos)
async function conferirAtrasos(store, c, rot, data){
  const agoraMin = minutesIn(c.meta.tz); let novos = [];
  const doc = await update(store, `h/${c.casa}/dia/${data}`, cur => {
    novos = []; cur = cur || {rev: 0, data, tarefas: {}};
    if (cur.verif && Date.now() - cur.verif < 300000) return undefined;
    cur.verif = Date.now(); cur.atraso = cur.atraso || {};
    for (const t of tarefasDoDia(rot, data)) {
      const p = prazo(t), st = (cur.tarefas[t.id] || {}).status || "pendente";
      if (p !== null && agoraMin > p && ABERTOS.includes(st) && !cur.atraso[t.id]) { cur.atraso[t.id] = true; novos.push(t); }
    }
    return cur;
  });
  if (novos.length) {
    const texto = novos.length === 1 ? `Atividade atrasada: ${novos[0].t}` : `${novos.length} atividades atrasadas: ${novos.slice(0, 3).map(t => t.t).join("; ")}${novos.length > 3 ? "…" : ""}`;
    await notificar(store, c, admins(c.meta), {tipo: "atraso", texto, data});
  }
  return {doc, avisou: novos.length > 0};
}

// retenção das fotografias (LGPD): apaga as pastas de datas mais antigas que o prazo, uma vez por dia
async function limparFotos(store, c){
  const dias = c.meta.retencaoDias || 180;
  let rodar = false;
  await update(store, `h/${c.casa}/meta`, cur => { if (!cur || (cur.limpeza && Date.now() - cur.limpeza < DIA)) return undefined; cur.limpeza = Date.now(); rodar = true; return cur; });
  if (!rodar) return;
  const limite = addDaysISO(todayIn(c.meta.tz), -dias);
  const {blobs} = await store.list({prefix: `h/${c.casa}/foto/`});
  const velhas = blobs.filter(b => { const d = b.key.split("/")[3]; return d && d < limite; });
  for (let i = 0; i < velhas.length; i += 20) await Promise.all(velhas.slice(i, i + 20).map(b => store.delete(b.key)));
}
// confere o conteúdo da imagem pelos primeiros bytes (o tipo declarado pelo aparelho não basta)
function tipoImagem(b){
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return "image/png";
  if (b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}
const emLotes = async (lista, n, fn) => { const out = []; for (let i = 0; i < lista.length; i += n) out.push(...await Promise.all(lista.slice(i, i + n).map(fn))); return out; };
const lerDias = (store, casa, datas) => emLotes(datas, 40, d => getJSON(store, `h/${casa}/dia/${d}`));
function periodo(de, ate, max){
  if (!isDate(de) || !isDate(ate) || de > ate) fail(400, "Período inválido.");
  const datas = []; for (let d = de; d <= ate; d = addDaysISO(d, 1)) { datas.push(d); if (datas.length > max) fail(400, `O período máximo é de ${max} dias.`); }
  return datas;
}

/* ---------- rotas ---------- */
// Netlify: as prévias (Deploy Previews) enxergam o mesmo armazenamento do site publicado. Para um teste nunca tocar nos dados
// reais, qualquer publicação que não seja a de produção usa um armazenamento à parte.
const emProducao = ctx => { const a = ctx && ctx.deploy && ctx.deploy.context; return !a || a === "production"; };
export function criarApi(abrirStore, {nivel} = {}){
  const memo = {seg: null, segAte: 0, rotinas: new Map()}; // só dados que podem ser relidos a qualquer momento
  return async function api(req, ctx, info = {}){ // "info" leva ao medidor a rota, a casa e a pessoa do pedido
    const M = req.method, producao = emProducao(ctx);
    let rota = "", casaLog = "";
    try {
      const store = abrirStore(producao);
      const url = new URL(req.url);
      rota = info.rota = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
      const q = k => url.searchParams.get(k) || "";
      const corpo = async () => {
        if (Number(req.headers.get("content-length")) > LIM_CORPO) fail(413, "Dados grandes demais.");
        const txt = await req.text();
        if (txt.length > LIM_CORPO) fail(413, "Dados grandes demais.");
        let o = null;
        // chaves internas do JavaScript são descartadas na leitura
        try { o = JSON.parse(txt, (k, v) => k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : v); } catch { fail(400, "Dados inválidos."); }
        return o && typeof o === "object" && !Array.isArray(o) ? o : fail(400, "Dados inválidos.");
      };

      /* disponibilidade: faz uma leitura real no armazenamento */
      if (rota === "saude" && M === "GET") {
        try { await store.get("_cfg/segredo", {type: "text"}); }
        catch (e) { logar("erro", {rota, metodo: M, evento: "armazenamento-indisponivel", msg: str(e && e.message, 300)}); return json({ok: false, erro: "Armazenamento indisponível."}, 503); }
        return json({ok: true, versao: VERSAO, ambiente: producao ? "producao" : "previa", agora: Date.now(), armazenamento: "ok", ...(nivel ? {capacidade: await nivel(producao)} : {})});
      }

      /* criar residência (a primeira pessoa vira administradora) */
      if (rota === "residencia" && M === "POST") {
        const b = await corpo();
        const chave = (globalThis.Netlify?.env?.get?.("ROTINA_CHAVE")) || process.env.ROTINA_CHAVE || "";
        if (chave && !igual(sha256(str(b.chave)), sha256(chave))) fail(403, "Código de ativação inválido. Peça o código à Gisele Oliveira.");
        const nome = str(b.nome, 80), adminNome = str(b.adminNome, 40), tz = validTz(b.tz) ? b.tz : "America/Sao_Paulo";
        if (nome.length < 2 || adminNome.length < 2) fail(400, "Informe o nome da residência e o seu nome.");
        if (!pinValido(b.pin)) fail(400, "O PIN deve ter 6 números.");
        conferirRotina(b.rotina);
        const casa = rid(12), U = rid(8), agora = Date.now();
        const user = {id: U, nome: adminNome, papel: "admin", ativo: true, pin: await novoPin(b.pin), pinEm: agora, convite: null, tv: 1, falhas: 0};
        const recuperacao = novaRecuperacao(user);
        const meta = {id: casa, nome, tz, criado: agora, retencaoDias: 180, usuarios: {[U]: user}};
        // a rotina é gravada antes do cadastro: se algo falhar no meio, não sobra residência sem rotina
        await store.setJSON(`h/${casa}/rotina`, {rev: 1, atualizado: agora, por: U, rotina: limparRotina(b.rotina)}, {onlyIfNew: true});
        await store.setJSON(`h/${casa}/meta`, meta, {onlyIfNew: true});
        casaLog = casa;
        // migração: marcações feitas antes da conexão viram registros "concluída" com evento de migração
        let migrados = 0;
        const {dias, ignorados} = diasLegado(b.legado);
        await emLotes(dias, 20, async ([data, v]) => {
          const tarefas = {}, titulos = new Map(tarefasDoDia(b.rotina, data).map(t => [t.id, t])), quando = instante(v.updated, agora);
          for (const id of Object.keys(v.done || {}).filter(id => v.done[id] && !interna(id) && id.length <= 80).slice(0, 500)) {
            const r = novoRegistro(id);
            Object.assign(r, {status: "concluida", enviadoPor: U, enviadoEm: quando, origem: "migracao", criadoPor: U, criadoEm: quando, alteradoPor: U, alteradoEm: agora});
            if (titulos.has(id)) retratar(r, titulos.get(id));
            r.eventos.push({id: rid(8), tipo: "migracao", por: U, nome: adminNome, em: agora}); tarefas[id] = r; migrados++;
          }
          await update(store, `h/${casa}/dia/${data}`, cur => { cur = cur || {rev: 0, data, tarefas: {}}; Object.assign(cur.tarefas, tarefas); if (str(v.obs)) cur.obs = {txt: str(v.obs, 3000), por: U, nome: adminNome, em: agora, criadoPor: U, criadoEm: quando, origem: "migracao"}; cur.rev++; return cur; });
        });
        await auditar(store, casa, {por: U, nome: adminNome, acao: "residencia", resumo: `Residência criada${migrados ? ` · ${migrados} marcações anteriores migradas` : ""}${ignorados ? ` · ${ignorados} dias antigos além do limite não foram migrados` : ""}`});
        return json({token: await emitir(store, memo, casa, user), casa, eu: euDe(user), recuperacao, ...(ignorados ? {legadoIgnorados: ignorados} : {})});
      }

      /* login: lista de nomes (sem dados sensíveis) e entrada com PIN */
      if (rota === "usuarios" && M === "GET") {
        const casa = casaValida(q("casa")), meta = casa && await getJSON(store, `h/${casa}/meta`);
        if (!meta) fail(404, "Residência não encontrada. Confira o código.");
        return json({residencia: meta.nome, usuarios: Object.values(meta.usuarios).filter(u => u.ativo && u.pin).map(u => ({id: u.id, nome: u.nome}))});
      }
      if (rota === "entrar" && M === "POST") {
        const b = await corpo(), casa = casaLog = casaValida(b.casa);
        if (!casa) fail(404, "Residência não encontrada.");
        const r = await conferirPin(store, casa, str(b.usuario, 20), b.pin);
        if (!r) fail(401, "PIN incorreto.");
        await auditar(store, casa, {por: r.user.id, nome: r.user.nome, acao: "acesso", resumo: `${r.user.nome} entrou no aplicativo`});
        return json({token: await emitir(store, memo, casa, r.user), casa, eu: euDe(r.user), residencia: r.meta.nome});
      }

      /* convite: a pessoa convidada cria o próprio PIN */
      const porConvite = (meta, codigo) => { const h = sha256(str(codigo, 40)); return meta && Object.values(meta.usuarios).find(x => x.ativo && x.convite && igual(x.convite.h, h) && x.convite.exp > Date.now()); };
      const SEM_CONVITE = "Convite inválido ou expirado. Peça um novo convite à responsável pela casa.";
      if (rota === "convite" && M === "GET") {
        const casa = casaValida(q("casa")), meta = casa && await getJSON(store, `h/${casa}/meta`), u = porConvite(meta, q("codigo"));
        if (!u) fail(404, SEM_CONVITE);
        return json({residencia: meta.nome, nome: u.nome, papel: u.papel});
      }
      if (rota === "convite" && M === "POST") {
        const b = await corpo(), casa = casaLog = casaValida(b.casa);
        if (!pinValido(b.pin)) fail(400, "O PIN deve ter 6 números.");
        if (!casa || !porConvite(await getJSON(store, `h/${casa}/meta`), b.codigo)) fail(404, SEM_CONVITE);
        const pin = await novoPin(b.pin);
        let user = null;
        const meta = await update(store, `h/${casa}/meta`, cur => {
          user = porConvite(cur, b.codigo) || fail(404, SEM_CONVITE);
          definirPin(user, pin); user.convite = null;
          return cur;
        });
        await auditar(store, casa, {por: user.id, nome: user.nome, acao: "usuario", resumo: `${user.nome} aceitou o convite e criou o PIN`});
        return json({token: await emitir(store, memo, casa, user), casa, eu: euDe(user), residencia: meta.nome});
      }

      /* administradora que esqueceu o PIN: código de recuperação de uso único */
      if (rota === "recuperar" && M === "POST") {
        const b = await corpo(), casa = casaValida(b.casa), h = sha256(str(b.codigo, 60).toUpperCase().replace(/[^A-Z2-9]/g, ""));
        if (!pinValido(b.pin)) fail(400, "O PIN deve ter 6 números.");
        const INVALIDO = "Código de recuperação inválido.";
        const dona = meta => { let d = null; for (const u of Object.values((meta && meta.usuarios) || {})) if (u.rec && igual(u.rec.h, h) && u.ativo && u.papel === "admin") d = u; return d; };
        const antes = casa && await getJSON(store, `h/${casa}/meta`);
        if (!antes) fail(404, INVALIDO);
        casaLog = casa;
        // limite próprio, separado do login: 10 erros pausam só a recuperação por 15 minutos
        const chaveRec = `h/${casa}/rec`, t = await getJSON(store, chaveRec);
        if (t && t.bloqueio > Date.now()) fail(429, `Muitas tentativas de recuperação. Tente novamente em ${Math.ceil((t.bloqueio - Date.now()) / 60000)} minutos.`);
        if (!dona(antes)) {
          let bloqueou = false;
          await update(store, chaveRec, cur => { cur = cur || {n: 0}; bloqueou = false; cur.n++; if (cur.n >= 10) { cur.n = 0; cur.bloqueio = Date.now() + 15 * 60000; bloqueou = true; } return cur; });
          if (bloqueou) { logar("aviso", {evento: "bloqueio-recuperacao", casa}); await auditar(store, casa, {por: "", nome: "", acao: "acesso", resumo: "Recuperação de PIN pausada por 15 minutos depois de 10 códigos errados"}); }
          fail(404, INVALIDO);
        }
        const pin = await novoPin(b.pin);
        let user = null, recuperacao = "";
        const meta = await update(store, `h/${casa}/meta`, cur => {
          user = dona(cur) || fail(404, INVALIDO);
          definirPin(user, pin); user.convite = null; recuperacao = novaRecuperacao(user);
          return cur;
        });
        if (t) await store.delete(chaveRec);
        await auditar(store, casa, {por: user.id, nome: user.nome, acao: "acesso", resumo: `${user.nome} criou um novo PIN com o código de recuperação`});
        await notificar(store, {casa, meta}, admins(meta).filter(id => id !== user.id), {tipo: "acesso", texto: `${user.nome} criou um novo PIN usando o código de recuperação.`});
        return json({token: await emitir(store, memo, casa, user), casa, eu: euDe(user), residencia: meta.nome, recuperacao});
      }

      /* daqui em diante, somente com sessão válida */
      const c = await autenticar(req, store, memo);
      casaLog = info.casa = c.casa; info.pessoa = c.U;
      const meuPin = async (pin, acertou) => (await conferirPin(store, c.casa, c.U, pin, acertou)) || fail(403, "PIN atual incorreto."); // 403: a sessão continua válida
      const auditarEu = (acao, resumo) => auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao, resumo});

      if (rota === "estado" && M === "GET") {
        const tz = c.meta.tz, hoje = todayIn(tz), data = q("data") || hoje, agora = Date.now();
        if (!isDate(data)) fail(400, "Data inválida.");
        const lerNotif = () => getJSON(store, `h/${c.casa}/notif/${c.U}`);
        let [rotDoc, dia, notif] = await Promise.all([lerRotina(store, memo, c.casa), getJSON(store, `h/${c.casa}/dia/${data}`), lerNotif()]);
        if (data === hoje && !(dia && dia.verif && agora - dia.verif < 300000)) {
          const r = await conferirAtrasos(store, c, rotDoc.rotina, data);
          dia = r.doc; if (r.avisou && c.admin) notif = await lerNotif();
        }
        if (c.admin && !(c.meta.limpeza && agora - c.meta.limpeza < DIA)) await limparFotos(store, c);
        dia = dia || {rev: 0, tarefas: {}}; notif = notif || {itens: []};
        const out = {
          eu: euDe(c.user),
          residencia: {id: c.casa, nome: c.meta.nome, tz, criado: c.meta.criado || null, retencaoDias: c.meta.retencaoDias || 180, usuarios: usuariosPublicos(c.meta), ...(c.admin ? {backupEm: c.meta.backupEm || null} : {})},
          rotinaRev: rotDoc.rev, diaRev: dia.rev, data, agora: Date.now(), hoje, centralV: versaoCentral(c.meta.central, c.admin),
          notif: {naoLidas: notif.itens.filter(n => !n.lida).length, itens: notif.itens.slice(0, 40)},
        };
        if (String(rotDoc.rev) !== q("rr")) out.rotina = rotDoc.rotina;
        if (String(dia.rev) !== q("dr")) out.dia = {tarefas: dia.tarefas, obs: dia.obs || null};
        // quem usa o app não precisa entrar de novo: a sessão é renovada antes de vencer
        if (c.exp - agora < RENOVAR_DIAS * DIA) out.token = await emitir(store, memo, c.casa, c.user);
        return json(out);
      }

      /* a própria conta: trocar o PIN e encerrar as sessões dos outros aparelhos */
      if (rota === "sessao" && M === "POST") {
        const b = await corpo();
        let r;
        if (b.op === "pin") {
          if (!pinValido(b.novo)) fail(400, "O novo PIN deve ter 6 números.");
          if (String(b.novo) === String(b.atual)) fail(400, "O novo PIN deve ser diferente do atual.");
          const pin = await novoPin(b.novo);
          r = await meuPin(b.atual, u => definirPin(u, pin));
          await auditarEu("acesso", `${c.user.nome} trocou o próprio PIN`);
        } else if (b.op === "sair-outros") {
          r = await meuPin(b.pin, u => { u.tv = (u.tv || 0) + 1; });
          await auditarEu("acesso", `${c.user.nome} encerrou o acesso nos outros aparelhos`);
        } else fail(400, "Operação desconhecida.");
        return json({token: await emitir(store, memo, c.casa, r.user), eu: euDe(r.user)});
      }
      if (rota === "recuperacao" && M === "POST") {
        exigirAdmin(c);
        const b = await corpo();
        let codigo = "";
        const r = await meuPin(b.pin, u => { codigo = novaRecuperacao(u); });
        await auditarEu("acesso", `${c.user.nome} gerou um novo código de recuperação`);
        return json({codigo, em: r.user.rec.em});
      }

      /* versões anteriores da rotina: consultar e restaurar */
      if (rota === "versoes") {
        exigirAdmin(c);
        const ler = async rev => (Number.isInteger(rev) && rev > 0 && await getJSON(store, `h/${c.casa}/versao/${rev}`)) || fail(404, "Esta versão da rotina não está mais guardada.");
        if (M === "GET" && q("rev")) { const v = await ler(Number(q("rev"))); return json({rev: v.rev, rotina: v.rotina}); }
        if (M === "GET") {
          const [idx, d] = await Promise.all([getJSON(store, `h/${c.casa}/versoes`), lerRotina(store, memo, c.casa)]);
          return json({itens: (idx || {itens: []}).itens, atual: {rev: d.rev, em: d.atualizado, por: d.por, nome: nomeDe(c.meta, d.por), ...resumoRotina(d.rotina)}});
        }
        if (M === "POST") { const b = await corpo(), v = await ler(Number(b.rev)); return json({rev: await gravarRotina(store, c, v.rotina, Number(b.base), v.rev)}); }
      }

      /* cópia de segurança para guardar fora do servidor (sem PIN, convites nem códigos) */
      if (rota === "backup" && M === "GET") {
        exigirAdmin(c);
        if (q("parte") === "base") {
          const agora = Date.now();
          await update(store, `h/${c.casa}/meta`, cur => { cur.backupEm = agora; return cur; });
          await auditarEu("backup", "Cópia de segurança gerada");
          const [d, a] = await Promise.all([lerRotina(store, memo, c.casa), getJSON(store, `h/${c.casa}/audit`)]);
          return json({tipo: "rotina-geral/backup-servidor", v: 1, gerado: agora,
            residencia: {id: c.casa, nome: c.meta.nome, tz: c.meta.tz, criado: c.meta.criado || null, retencaoDias: c.meta.retencaoDias || 180},
            usuarios: usuariosPublicos(c.meta), rotina: d.rotina, rotinaRev: d.rev, audit: (a || {itens: []}).itens});
        }
        if (q("parte") === "central") return json({central: await getJSON(store, `h/${c.casa}/central`)});
        const datas = periodo(q("de"), q("ate"), 31), docs = await lerDias(store, c.casa, datas), dias = {};
        datas.forEach((d, i) => { if (docs[i]) dias[d] = docs[i]; });
        return json({dias});
      }

      /* erros do aplicativo nos aparelhos: vão para o registro do servidor e para a administradora consultar */
      if (rota === "erro" && M === "POST") {
        const b = await corpo(), limpo = (v, n) => str(v, 2000).replace(/[\w.-]{24,}/g, "…").slice(0, n); // sequências longas podem ser sessões ou códigos
        const item = {em: Date.now(), por: c.U, nome: c.user.nome, msg: limpo(b.msg, 300), onde: limpo(b.onde, 160), versao: str(b.versao, 20)}, hoje = todayIn(c.meta.tz);
        if (!item.msg) fail(400, "Informe o erro.");
        let guardado = false;
        await update(store, `h/${c.casa}/erros`, cur => {
          cur = cur || {itens: []}; guardado = false;
          if (cur.dia !== hoje) { cur.dia = hoje; cur.n = 0; }
          if (cur.n >= LIM_ERROS_DIA) return undefined;
          cur.n++; cur.itens.unshift(item); cur.itens = cur.itens.slice(0, 50); guardado = true;
          return cur;
        });
        if (guardado) logar("aviso", {evento: "erro-no-app", casa: c.casa, usuario: c.U, msg: item.msg, onde: item.onde, versao: item.versao});
        return json({ok: true, guardado});
      }
      if (rota === "erros" && M === "GET") { exigirAdmin(c); return json({itens: ((await getJSON(store, `h/${c.casa}/erros`)) || {itens: []}).itens}); }

      if (rota === "acao" && M === "POST") {
        const a = await corpo(); a.id = str(a.id, 60);
        if (!/^[\w-]{8,40}$/.test(a.id)) fail(400, "Identificador da ação inválido.");
        const rot = (await lerRotina(store, memo, c.casa)).rotina;
        const chave = `h/${c.casa}/dia/${a.data}`;
        // observação geral do dia
        if (a.tarefa === "_dia") {
          if (!isDate(a.data)) fail(400, "Data inválida.");
          if (!c.admin) { const hoje = todayIn(c.meta.tz); if (a.data > hoje || a.data < addDaysISO(hoje, -7)) fail(403, "Registros só podem ser feitos para hoje ou para os últimos 7 dias."); }
          let substituida = null;
          const doc = await update(store, chave, cur => {
            substituida = null;
            cur = cur || {rev: 0, data: a.data, tarefas: {}};
            const txt = str(a.txt, 3000), o = cur.obs, agora = Date.now();
            const deOutra = o && o.txt && o.por !== c.U && o.txt !== txt;
            if (deOutra && !a.forcar && (o.em || 0) > (Number(a.base) || 0))
              fail(409, `${o.nome || "Outra pessoa"} alterou a observação do dia às ${horaIn(c.meta.tz, o.em)}. Confira antes de salvar.`, {conflito: {txt: o.txt, nome: o.nome || "", em: o.em}});
            if (deOutra && a.forcar) substituida = o.por;
            cur.obs = {txt, por: c.U, nome: c.user.nome, em: agora, criadoPor: (o && o.criadoPor) || c.U, criadoEm: (o && (o.criadoEm || o.em)) || agora};
            cur.rev++; return cur;
          });
          if (substituida) await notificar(store, c, [substituida], {tipo: "alteracao", texto: `${c.user.nome} substituiu a sua observação do dia ${a.data.split("-").reverse().join("/")}.`, data: a.data});
          return json({obs: doc.obs, diaRev: doc.rev});
        }
        const task = conferirAcesso(c, rot, a.data, str(a.tarefa, 80));
        if (["aprovar", "devolver"].includes(a.tipo)) exigirAdmin(c);
        let avisos = [];
        const doc = await update(store, chave, cur => {
          avisos = [];
          cur = cur || {rev: 0, data: a.data, tarefas: {}};
          const rec = cur.tarefas[task.id] || novoRegistro(task.id);
          if (rec.eventos.some(e => e.id === a.id)) return undefined; // ação já aplicada (reenvio)
          aplicar(rec, task, a, c, avisos);
          cur.tarefas[task.id] = rec; cur.rev++;
          return cur;
        });
        await avisar(store, c, avisos.map(n => ({...n, data: a.data, tarefa: task.id})));
        if (a.tipo === "registrar" || a.tipo === "impossivel") await conferirDiaCompleto(store, c, rot, a.data, doc);
        return json({tarefa: doc.tarefas[task.id], diaRev: doc.rev});
      }

      if (rota === "foto" && M === "POST") {
        const data = req.headers.get("x-data"), tarefa = req.headers.get("x-tarefa"), tipo = req.headers.get("x-tipo"), acao = req.headers.get("x-acao") || "";
        const origem = req.headers.get("x-origem") === "galeria" ? "galeria" : "camera";
        if (!["antes", "depois"].includes(tipo)) fail(400, "Tipo de foto inválido.");
        if (!/^[\w-]{8,40}$/.test(acao)) fail(400, "Identificador da ação inválido.");
        if (!/^image\/(jpeg|png|webp)$/.test(req.headers.get("content-type") || "")) fail(415, "Envie uma imagem JPEG, PNG ou WebP.");
        if (Number(req.headers.get("content-length")) > 4 * 1024 * 1024) fail(413, "Foto grande demais.");
        const rot = (await lerRotina(store, memo, c.casa)).rotina;
        const task = conferirAcesso(c, rot, data, tarefa);
        const bytes = Buffer.from(await req.arrayBuffer());
        if (!bytes.length) fail(400, "Foto vazia.");
        if (bytes.length > 4 * 1024 * 1024) fail(413, "Foto grande demais.");
        const tipoMime = tipoImagem(bytes) || fail(415, "O arquivo enviado não é uma imagem JPEG, PNG ou WebP.");
        const chaveDia = `h/${c.casa}/dia/${data}`;
        const atual = (await getJSON(store, chaveDia)) || {tarefas: {}};
        const recAtual = atual.tarefas[task.id] || novoRegistro(task.id);
        if (recAtual.fotos.some(f => f.acao === acao)) return json({tarefa: recAtual, diaRev: atual.rev || 0});
        if (recAtual.fotos.length >= LIM_FOTOS) fail(409, `Esta atividade já tem ${LIM_FOTOS} fotos neste dia, que é o limite.`);
        const permitidos = tipo === "antes" ? ["pendente", "andamento", "pausada", "correcao"] : ["andamento", "pausada"];
        if (!permitidos.includes(recAtual.status)) fail(409, tipo === "antes" ? "A foto ANTES deve ser feita antes de concluir a atividade." : "Inicie a atividade antes de enviar a foto DEPOIS.");
        const hash = sha256(bytes), id = rid(16), agora = Date.now();
        // proteção contra reutilização: a mesma imagem já usada em outra atividade fica sinalizada
        const anterior = await getJSON(store, `h/${c.casa}/hash/${hash}`);
        const reuso = anterior && (anterior.tarefa !== task.id || anterior.data !== data) ? {tarefa: anterior.tarefa, data: anterior.data, nome: anterior.nome || ""} : null;
        await store.set(`h/${c.casa}/foto/${data}/${id}`, bytes, {metadata: {tarefa: task.id, tipo, por: c.U, em: agora, origem, hash, tipoMime}});
        let doc;
        try {
          doc = await update(store, chaveDia, cur => {
            cur = cur || {rev: 0, data, tarefas: {}};
            const rec = cur.tarefas[task.id] || novoRegistro(task.id);
            if (rec.fotos.some(f => f.acao === acao)) return undefined;
            if (!permitidos.includes(rec.status)) fail(409, "O estado da atividade mudou. Atualize e tente novamente.");
            rec.fotos.push({id, acao, tipo, ciclo: rec.ciclo, em: agora, por: c.U, nome: c.user.nome, origem, data, reuso});
            carimbar(rec, c, agora); retratar(rec, task);
            rec.eventos.push({id: acao, tipo: "foto", fotoTipo: tipo, por: c.U, nome: c.user.nome, em: agora, origem});
            rec.v++; cur.tarefas[task.id] = rec; cur.rev++;
            return cur;
          });
        } catch (e) { await store.delete(`h/${c.casa}/foto/${data}/${id}`); throw e; }
        if (!anterior) await store.setJSON(`h/${c.casa}/hash/${hash}`, {foto: id, tarefa: task.id, data, nome: task.t}, {onlyIfNew: true});
        return json({tarefa: doc.tarefas[task.id], diaRev: doc.rev});
      }
      if (rota === "foto" && M === "GET") {
        const id = q("id"), data = q("data");
        if (!/^[A-Z2-9]{16}$/.test(id) || !isDate(data)) fail(400, "Foto inválida.");
        const r = await store.getWithMetadata(`h/${c.casa}/foto/${data}/${id}`, {type: "arrayBuffer"});
        if (!r) fail(404, "Foto não encontrada (pode ter sido apagada pelo prazo de retenção).");
        const mime = r.metadata && /^image\/(jpeg|png|webp)$/.test(r.metadata.tipoMime) ? r.metadata.tipoMime : "image/jpeg";
        return Object.assign(new Response(r.data, {headers: {...SEGUROS, "Content-Security-Policy": "default-src 'none'; sandbox", "Content-Type": mime, "Cache-Control": "private, max-age=604800", "Vary": "Authorization"}}), {tam: r.data.byteLength || 0});
      }

      /* Central de Instruções: todas as pessoas da casa consultam; só a administradora altera */
      if (rota === "central" && M === "GET") {
        const doc = await getJSON(store, `h/${c.casa}/central`), rev = (doc && doc.rev) || 0, v = versaoCentral(rev, c.admin);
        // se o aviso de mudança ficou para trás (falha no meio de uma gravação), acerta aqui
        if ((c.meta.central || 0) !== rev) await update(store, `h/${c.casa}/meta`, cur => { if (!cur || (cur.central || 0) === rev) return undefined; cur.central = rev; return cur; });
        return json(q("v") === v ? {v, igual: true} : {v, central: montar(doc, c.admin)});
      }
      if (rota === "central" && M === "POST") {
        exigirAdmin(c);
        const b = await corpo(), quem = {id: c.U, nome: c.user.nome, hoje: todayIn(c.meta.tz), agora: Date.now(), novoId: () => rid(12)};
        for (const m of JSON.stringify(b.item || {}).match(/"m:[A-Z2-9]{16}"/g) || []) if (!await store.getMetadata(`h/${c.casa}/midia/${m.slice(3, -1)}`)) fail(400, "A fotografia não foi encontrada. Envie de novo.");
        let feito = null;
        const doc = await update(store, `h/${c.casa}/central`, cur => { feito = alterar(cur, b, quem, fail); return feito ? feito.doc : undefined; });
        if (feito) {
          await update(store, `h/${c.casa}/meta`, cur => { if (!cur || (cur.central || 0) >= doc.rev) return undefined; cur.central = doc.rev; return cur; });
          await auditarEu("central", feito.resumo);
        }
        return json({v: versaoCentral((doc && doc.rev) || 0, true), mudou: !!feito, id: (feito && feito.id) || str(b.id || (b.item && b.item.id), 40), central: montar(doc, true)});
      }
      if (rota === "midia" && M === "POST") {
        exigirAdmin(c);
        if (Number(req.headers.get("content-length")) > LIM_MIDIA) fail(413, "Fotografia grande demais.");
        const bytes = Buffer.from(await req.arrayBuffer()), pasta = `h/${c.casa}/midia/`;
        if (bytes.length > LIM_MIDIA) fail(413, "Fotografia grande demais.");
        const mime = tipoImagem(bytes) || fail(415, "O arquivo enviado não é uma imagem JPEG, PNG ou WebP.");
        let {blobs} = await store.list({prefix: pasta});
        if (blobs.length >= LIM_MIDIAS) { // no limite, saem só as fotografias que nenhum cadastro usa há mais de um dia
          const usadas = JSON.stringify(await getJSON(store, `h/${c.casa}/central`) || {}), soltas = blobs.filter(x => !usadas.includes(`"m:${x.key.slice(pasta.length)}"`));
          const velhas = (await emLotes(soltas, 20, async x => { const d = await getJSON(store, x.key); return d && Date.now() - d.em > DIA ? x.key : null; })).filter(Boolean);
          await emLotes(velhas, 20, k => store.delete(k));
          if (blobs.length - velhas.length >= LIM_MIDIAS) fail(409, `A Central guarda até ${LIM_MIDIAS} fotografias, e o limite foi atingido.`);
        }
        const id = rid(16);
        await store.setJSON(pasta + id, {mime, b64: bytes.toString("base64"), por: c.U, em: Date.now()}, {onlyIfNew: true});
        return json({id});
      }
      if (rota === "midia" && M === "GET") {
        const id = q("id"); if (!/^[A-Z2-9]{16}$/.test(id)) fail(400, "Fotografia inválida.");
        const d = (await getJSON(store, `h/${c.casa}/midia/${id}`)) || fail(404, "Fotografia não encontrada."), bytes = Buffer.from(d.b64, "base64");
        return Object.assign(new Response(bytes, {headers: {...SEGUROS, "Content-Security-Policy": "default-src 'none'; sandbox", "Content-Type": tipoImagem(bytes) || "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "Vary": "Authorization"}}), {tam: bytes.length});
      }

      if (rota === "rotina" && M === "POST") {
        exigirAdmin(c);
        const b = await corpo();
        conferirRotina(b.rotina);
        return json({rev: await gravarRotina(store, c, limparRotina(b.rotina), Number(b.base), 0)});
      }

      if (rota === "usuarios" && M === "POST") {
        exigirAdmin(c);
        const b = await corpo();
        let codigo = null, alvo = null, resumo = "";
        const meta = await update(store, `h/${c.casa}/meta`, cur => {
          codigo = null;
          const papel = b.papel === "admin" ? "admin" : "colaboradora";
          if (b.op === "criar") {
            const nome = str(b.nome, 40); if (nome.length < 2) fail(400, "Informe o nome da pessoa.");
            const U = rid(8); codigo = rid(10);
            alvo = cur.usuarios[U] = {id: U, nome, papel, ativo: true, pin: null, convite: {h: sha256(codigo), exp: Date.now() + 7 * DIA}, tv: 1, falhas: 0};
            resumo = `${nome} cadastrada como ${papel}`; return cur;
          }
          const u = achar(cur.usuarios, str(b.id, 20)); if (!u) fail(404, "Usuário não encontrado.");
          alvo = u;
          const outrosAdmins = Object.values(cur.usuarios).filter(x => x.ativo && x.papel === "admin" && x.id !== u.id).length;
          if (b.op === "convite") { if (!u.ativo) fail(400, "Reative a pessoa antes de gerar um convite."); codigo = rid(10); u.convite = {h: sha256(codigo), exp: Date.now() + 7 * DIA}; u.pin = null; delete u.rec; u.tv++; resumo = `Novo convite (redefinição de PIN) para ${u.nome}`; }
          else if (b.op === "desativar") { if (u.id === c.U) fail(400, "Você não pode desativar a sua própria conta."); if (u.papel === "admin" && !outrosAdmins) fail(400, "A residência precisa de ao menos uma administradora ativa."); u.ativo = false; u.convite = null; delete u.rec; u.tv++; resumo = `${u.nome} desativada`; }
          else if (b.op === "ativar") { u.ativo = true; resumo = `${u.nome} reativada`; }
          else if (b.op === "papel") { if (u.papel === "admin" && papel !== "admin" && !outrosAdmins) fail(400, "A residência precisa de ao menos uma administradora ativa."); u.papel = papel; if (papel !== "admin") delete u.rec; u.tv++; resumo = `${u.nome} agora é ${papel}`; }
          else if (b.op === "renomear") { const nome = str(b.nome, 40); if (nome.length < 2) fail(400, "Informe o nome."); u.nome = nome; resumo = `Nome alterado para ${nome}`; }
          else fail(400, "Operação desconhecida.");
          return cur;
        });
        await auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao: "usuario", resumo});
        return json({usuarios: usuariosPublicos(meta), usuario: {id: alvo.id, nome: alvo.nome, papel: alvo.papel}, convite: codigo});
      }

      if (rota === "residencia" && M === "PUT") {
        exigirAdmin(c);
        const b = await corpo();
        await update(store, `h/${c.casa}/meta`, cur => {
          if (b.nome !== undefined) { const n = str(b.nome, 80); if (n.length >= 2) cur.nome = n; }
          if (b.tz !== undefined) { if (!validTz(b.tz)) fail(400, "Fuso horário inválido."); cur.tz = b.tz; }
          if (b.retencaoDias !== undefined) { const d = Number(b.retencaoDias); if (![30, 90, 180, 365].includes(d)) fail(400, "Prazo de retenção inválido."); cur.retencaoDias = d; }
          return cur;
        });
        await auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao: "residencia", resumo: "Configurações da residência alteradas"});
        return json({ok: true});
      }

      if (rota === "notificacoes" && M === "POST") {
        const b = await corpo();
        if (b.op === "lidas") await update(store, `h/${c.casa}/notif/${c.U}`, cur => { if (!cur) return undefined; cur.itens.forEach(n => n.lida = true); return cur; });
        else if (b.op === "prefs") {
          const off = (Array.isArray(b.off) ? b.off : []).filter(x => typeof x === "string").slice(0, 20);
          await update(store, `h/${c.casa}/meta`, cur => { cur.usuarios[c.U].prefs = {off}; return cur; });
        } else fail(400, "Operação desconhecida.");
        return json({ok: true});
      }

      /* "Enviar meus dados para a base compartilhada": marcações antigas guardadas no navegador.
         Só acrescenta o que ainda não existe (nunca substitui), então reenviar não duplica. */
      if (rota === "migrar" && M === "POST") {
        const b = await corpo();
        const {dias, ignorados} = diasLegado(b.legado), hoje = todayIn(c.meta.tz);
        const rot = (await lerRotina(store, memo, c.casa)).rotina;
        const origem = str(b.origem, 80) || "aparelho";
        const agora = Date.now(), res = {enviadas: 0, jaExistiam: 0, foraDaRotina: 0, observacoes: 0};
        await emLotes(dias, 20, async ([data, v]) => {
          // a colaboradora não envia marcações de datas que ainda não chegaram
          const futuro = !c.admin && data > hoje, ids = new Map(futuro ? [] : tarefasDoDia(rot, data).map(t => [t.id, t]));
          const feitos = Object.keys(v.done || {}).filter(id => v.done[id]), quando = instante(v.updated, agora);
          let parcial = null;
          await update(store, `h/${c.casa}/dia/${data}`, cur => {
            parcial = {enviadas: 0, jaExistiam: 0, foraDaRotina: 0, observacoes: 0};
            cur = cur || {rev: 0, data, tarefas: {}};
            let mudou = false;
            for (const id of feitos) {
              if (!ids.has(id)) { parcial.foraDaRotina++; continue; }
              if (cur.tarefas[id]) { parcial.jaExistiam++; continue; }
              const r = novoRegistro(id); retratar(r, ids.get(id));
              Object.assign(r, {status: "concluida", enviadoPor: c.U, enviadoEm: quando, origem: "migracao", criadoPor: c.U, criadoEm: quando, alteradoPor: c.U, alteradoEm: agora});
              r.eventos.push({id: rid(8), tipo: "migracao", por: c.U, nome: c.user.nome, em: agora, txt: `Marcação guardada em "${origem}"`});
              cur.tarefas[id] = r; parcial.enviadas++; mudou = true;
            }
            if (!futuro && str(v.obs) && !(cur.obs && cur.obs.txt)) { cur.obs = {txt: str(v.obs, 3000), por: c.U, nome: c.user.nome, em: agora, criadoPor: c.U, criadoEm: quando, origem: "migracao"}; parcial.observacoes++; mudou = true; }
            if (!mudou) return undefined;
            cur.rev++; return cur;
          });
          for (const x of Object.keys(res)) res[x] += parcial[x];
        });
        if (ignorados) res.ignorados = ignorados;
        if (res.enviadas || res.observacoes) {
          await auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao: "migracao", resumo: `${c.user.nome} enviou dados antigos de "${origem}": ${res.enviadas} marcação(ões) e ${res.observacoes} observação(ões)`});
          await notificar(store, c, admins(c.meta).filter(id => id !== c.U), {tipo: "alteracao", texto: `${c.user.nome} enviou ${res.enviadas} marcação(ões) antigas do aparelho para a base compartilhada.`});
        }
        return json(res);
      }

      /* planilha (CSV para Excel) com todos os registros do período, datas e responsáveis */
      if (rota === "exportar" && M === "GET") {
        exigirAdmin(c);
        const de = q("de"), ate = q("ate"), datas = periodo(de, ate, 366), tz = c.meta.tz;
        const [{rotina: rot}, docs] = await Promise.all([lerRotina(store, memo, c.casa), lerDias(store, c.casa, datas)]);
        const nome = id => nomeDe(c.meta, id);
        const DIAS = {seg: "Segunda", ter: "Terça", qua: "Quarta", qui: "Quinta", sex: "Sexta", sab: "Sábado", dom: "Domingo"};
        // todo campo vai entre aspas; texto que começa com = + - @ seria executado como fórmula pelo Excel: o apóstrofo o mantém como texto
        const cel = v => '"' + (typeof v === "string" && /^[=+\-@\t\r\n]/.test(v) ? "'" : "") + String(v ?? "").replace(/"/g, '""') + '"';
        const linhas = [["Data", "Dia", "Bloco", "Atividade", "Ambiente", "Nível de verificação", "Situação", "Criado por", "Criado em", "Iniciado por", "Iniciado em", "Registrado por", "Registrado em", "Aprovado por", "Aprovado em", "Correções", "Última alteração por", "Última alteração em", "Fotos", "Observação", "Origem"]];
        datas.forEach((d, i) => {
          const doc = docs[i] || {tarefas: {}}, dd = d.split("-").reverse().join("/"), dia = DIAS[weekdayOf(d)];
          const linha = (t, r, saiu) => {
            const ev = r.eventos || [], ult = ev[ev.length - 1] || {}, pri = ev[0] || {};
            linhas.push([dd, dia, t.bloco.name, t.t, t.amb || "", +t.nivel || (saiu ? "" : 1), LABEL[r.status] || r.status,
              nome(r.criadoPor || pri.por), dataHoraIn(tz, r.criadoEm || pri.em), nome(r.iniciadoPor), dataHoraIn(tz, r.iniciadoEm),
              nome(r.enviadoPor), dataHoraIn(tz, r.enviadoEm), nome(r.aprovadoPor), dataHoraIn(tz, r.aprovadoEm), r.correcoes || 0,
              nome(r.alteradoPor || ult.por), dataHoraIn(tz, r.alteradoEm || ult.em), (r.fotos || []).length, r.obs || "",
              (r.origem === "migracao" ? "dados antigos do aparelho" : "app") + (saiu ? " (removida da rotina)" : "")]);
          };
          const atuais = new Set();
          for (const t of tarefasDoDia(rot, d)) {
            const r = achar(doc.tarefas, String(t.id)); atuais.add(String(t.id));
            if (!r) linhas.push([dd, dia, t.bloco.name, t.t, t.amb || "", +t.nivel || 1, LABEL.pendente, "", "", "", "", "", "", "", "", "", "", "", "", "", ""]);
            else linha(t, r, false);
          }
          // registros de atividades que já saíram da rotina: o trabalho feito continua na planilha
          for (const [id, r] of Object.entries(doc.tarefas)) if (!atuais.has(id)) linha({bloco: {name: r.bloco || ""}, t: r.t || `Atividade ${id}`}, r, true);
          if (doc.obs && doc.obs.txt) linhas.push([dd, dia, "", "(Observação do dia)", "", "", "", nome(doc.obs.criadoPor) || doc.obs.nome || "", dataHoraIn(tz, doc.obs.criadoEm || doc.obs.em),
            "", "", "", "", "", "", "", doc.obs.nome || nome(doc.obs.por), dataHoraIn(tz, doc.obs.em), "", doc.obs.txt, doc.obs.origem === "migracao" ? "dados antigos do aparelho" : "app"]);
        });
        // separador ";" e BOM: o Excel em português abre com acentos e colunas certas
        const csv = "\ufeff" + linhas.map((l, i) => (i ? l.map(cel) : l).join(";")).join("\r\n") + "\r\n";
        await auditar(store, c.casa, {por: c.U, nome: c.user.nome, acao: "exportacao", resumo: `Planilha exportada (${de.split("-").reverse().join("/")} a ${ate.split("-").reverse().join("/")})`});
        return new Response(csv, {headers: {...SEGUROS, "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": `attachment; filename="rotina_${de}_${ate}.csv"`}});
      }

      if (rota === "historico" && M === "GET") {
        const datas = periodo(q("de"), q("ate"), 93), tz = c.meta.tz, hoje = todayIn(tz), agoraMin = minutesIn(tz);
        const inicio = c.meta.criado ? new Intl.DateTimeFormat("en-CA", {timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date(c.meta.criado)) : "";
        const [{rotina: rot}, docs, aud] = await Promise.all([lerRotina(store, memo, c.casa), lerDias(store, c.casa, datas), c.admin ? getJSON(store, `h/${c.casa}/audit`) : null]);
        const dias = datas.map((d, i) => {
          const ts = tarefasDoDia(rot, d), doc = docs[i] || {tarefas: {}}, cont = {total: ts.length}, pessoas = {};
          const st = t => (achar(doc.tarefas, String(t.id)) || {}).status || "pendente";
          for (const s of Object.keys(LABEL)) cont[s] = 0;
          for (const t of ts) cont[st(t)]++;
          // atrasadas: só onde dá para saber (nada é contado antes da criação da residência nem em datas futuras)
          if (d < inicio) cont.antesDaCriacao = true;
          else if (d < hoje) cont.atrasadas = ts.filter(t => ABERTOS.includes(st(t))).length;
          else if (d === hoje) cont.atrasadas = ts.filter(t => { const p = prazo(t); return p !== null && agoraMin > p && ABERTOS.includes(st(t)); }).length;
          const eventos = [];
          for (const [id, r] of Object.entries(doc.tarefas)) {
            // a colaboradora recebe só os próprios números
            if (r.enviadoPor && r.enviadoEm && (c.admin || r.enviadoPor === c.U) && achar(c.meta.usuarios, r.enviadoPor)) { const p = pessoas[r.enviadoPor] ||= {n: 0, cor: 0}; p.n++; p.cor += r.correcoes || 0; }
            for (const e of r.eventos || []) if (["aprovar", "devolver"].includes(e.tipo)) eventos.push({tarefa: id, t: (ts.find(x => x.id === id) || {}).t || r.t || id, tipo: e.tipo, nome: e.nome, em: e.em, txt: e.txt || ""});
          }
          return {data: d, ...cont, obs: doc.obs ? doc.obs.txt : "", eventos, pessoas};
        }).filter(x => x.total || x.eventos.length || Object.keys(x.pessoas).length);
        return json({dias, audit: ((aud || {itens: []}).itens).slice(0, 100)});
      }

      fail(404, "Endereço da API não encontrado.");
    } catch (e) {
      if (e instanceof HttpError) return json({erro: e.message, ...(e.extra || {})}, e.status);
      const id = rid(8);
      logar("erro", {rota, metodo: M, id, casa: casaLog, msg: str(e && e.message, 300), stack: str(e && e.stack, 1500)});
      return json({erro: `Erro interno no servidor. Tente novamente. (código ${id})`, id}, 500);
    }
  };
}

// marcações antigas do navegador: {"AAAA-MM-DD|seg": {done, obs, updated}} → lista por data, das mais novas para as mais antigas
function diasLegado(legado){
  const todos = Object.entries(legado && typeof legado === "object" ? legado : {}).map(([k, v]) => [k.split("|")[0], v])
    .filter(([d, v]) => isDate(d) && v && typeof v === "object" && (v.done || str(v.obs))).sort((a, b) => a[0] < b[0] ? 1 : -1);
  return {dias: todos.slice(0, LIM_LEGADO), ignorados: Math.max(0, todos.length - LIM_LEGADO)};
}

// remove campos locais do aparelho antes de guardar a rotina
function limparRotina(r){
  const {id, remote, sync, updated, ...resto} = r;
  return resto;
}

export const medidor = criarMedidor(abrirGestao);
const api = criarApi(producao => getStore({name: producao ? STORE : STORE + "-previa", consistency: "strong"}), {nivel: medidor.nivel});
export default medidor.envolver(api, emProducao);
// limite por endereço de internet, aplicado pelo Netlify antes da função (folgado: a casa toda usa o mesmo Wi-Fi);
// é um complemento do bloqueio por conta, não o substitui
export const config = {path: "/api/*", rateLimit: {windowLimit: 300, windowSize: 60, aggregateBy: ["ip", "domain"]}};
