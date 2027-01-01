/* ---------- dados: casas, rotinas e registros ---------- */
// Os nomes e formatos gravados no aparelho são os mesmos desde a versão 3: atualizar o app não exige conversão.
const KEY = "rotinaGeral.app.v2", OLD_KEY = "casaArmando.rotina.v1";
let storageOK = true, DB = null;

// garante os campos da versão 3 em casas criadas por versões anteriores
function normalizeHouse(h){
  if (!h.instr || !Array.isArray(h.instr.cats)) h.instr = clone(SEED.instr);
  if (!Array.isArray(h.instr.procs)) h.instr.procs = [];
  if (!Array.isArray(h.frases) || h.frases.length !== 31) h.frases = SEED.frases.slice();
  if (!Array.isArray(h.extras)) h.extras = [];
  if (!Array.isArray(h.ambientes)) h.ambientes = SEED.ambientes.slice();
  if (!h.tz) h.tz = SEED.tz;
  if (!Array.isArray(h.guides)) h.guides = [];
  if (!Array.isArray(h.closing)) h.closing = [];
  delete h.sync; // o compartilhamento por código (v2.1) foi substituído pela residência conectada
  return h;
}
function houseFromSeed(name){ const h = clone(SEED); h.id = uid(); if (name) h.name = name; h.created = Date.now(); return h; }
function blankHouse(name){
  return normalizeHouse({ id:uid(), name, subtitle:SEED.subtitle, created:Date.now(), closingResult:SEED.closingResult,
    days: SEED.days.map(d => ({id:d.id, abbr:d.abbr, name:d.name, active:!["sab","dom"].includes(d.id), focus:"", goal:"", priorities:[], blocks:[]})),
    closing:[], guides:[] });
}
function load(){
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch(e){ storageOK = false; }
  try { DB = raw ? JSON.parse(raw) : null; } catch(e){ DB = null; }
  // conteúdo ilegível: guarda uma cópia antes de recomeçar (nada é apagado em silêncio)
  if (raw && !DB) { try { localStorage.setItem(KEY + ".ilegivel", raw); } catch(e){} }
  if (!DB || !Array.isArray(DB.houses) || !DB.houses.length) {
    const h = clone(SEED); h.id = "casa-1"; h.created = Date.now();
    DB = {v:2, current:h.id, houses:[h], records:{[h.id]:{}}, pin:""};
    // traz as marcações da versão 1 (mesmo endereço): os códigos das tarefas foram preservados
    let migrated = false;
    try { const old = JSON.parse(localStorage.getItem(OLD_KEY) || "null"); if (old && old.records) { DB.records[h.id] = old.records; migrated = true; } } catch(e){}
    if (migrated) h.name = "Casa deste aparelho"; else { h.name = "Minha casa"; DB.needsName = true; } // quem vem da versão 1 tem registros a enviar: a casa aparece na entrada com este nome
    persist();
  }
  if (!DB.records) DB.records = {};
  for (const k of ["auth", "exec", "notif", "resid", "sum"]) if (!DB[k] || typeof DB[k] !== "object") DB[k] = {};
  if (!Array.isArray(DB.queue)) DB.queue = [];
  DB.houses.forEach(normalizeHouse);
  // cache local de execuções: mantém só os últimos 60 dias (o histórico completo fica no servidor)
  const limite = addDays(isoOf(new Date()), -60);
  for (const hid of Object.keys(DB.exec)) for (const d of Object.keys(DB.exec[hid])) if (d < limite) delete DB.exec[hid][d];
  if (!DB.houses.some(h => h.id === DB.current)) DB.current = DB.houses[0].id;
}
function persist(){
  try { localStorage.setItem(KEY, JSON.stringify(DB)); storageOK = true; }
  catch(e){
    // armazenamento cheio: descarta só o cache que o servidor tem de sobra (nunca a fila de envio) e tenta de novo
    try { const hoje = isoOf(new Date()); for (const hid of Object.keys(DB.exec)) for (const d of Object.keys(DB.exec[hid])) if (d < addDays(hoje, -7)) delete DB.exec[hid][d]; localStorage.setItem(KEY, JSON.stringify(DB)); storageOK = true; }
    catch(_){ storageOK = false; }
  }
}
let saveT = null;
function saveSoon(){ clearTimeout(saveT); saveT = setTimeout(persist, 250); }
const H = () => DB.houses.find(h => h.id === DB.current);
const activeDays = () => H().days.filter(d => d.active);
const dayById = id => H().days.find(d => d.id === id);

// blocos de um dia da semana numa data: atividades extraordinárias da data + blocos + conferência final
// (mesma regra do servidor: dia inativo não tem tarefas recorrentes)
function blocksOf(dayId, date = S.date){
  const h = H(), d = dayById(dayId), out = [];
  const ex = (h.extras || []).filter(x => x.data === date && (x.t || "").trim());
  if (ex.length) out.push({id:"x", label:"Extra", code:"Extra", name:"Atividades extraordinárias", when:"Somente em " + dm(date),
    icon:"star", time:"", result:"", tasks:ex.map(x => ({...x, extra:true}))});
  if (d && d.active) {
    d.blocks.forEach((b, i) => out.push({...b, label:"Bloco " + (i+1), code:"Bloco " + (i+1), tasks:b.tasks.filter(t => (t.t || "").trim())}));
    const cl = h.closing.filter(c => (c.t || "").trim());
    if (cl.length) out.push({id:"c", label:"Todos os dias", code:"Conferência", name:"Conferência final", when:"Todos os dias · antes de sair",
      icon:"check", time:"", result:h.closingResult || "", tasks:cl.map(c => ({...c, id:`${dayId}-${c.id}`, nivel:1}))});
  }
  return out;
}
const allTasks = (day, date = S.date) => blocksOf(day, date).flatMap(b => b.tasks.map(t => ({...t, block:b})));
const tarefasDe = date => allTasks(weekdayId(date), date);
function findTask(id, date = S.date){ return tarefasDe(date).find(t => t.id === id); }

const isDone = (date, t) => FEITO(taskRec(date, t).status);
function progress(date){
  const ts = tarefasDe(date);
  if (execDay(H().id, date).rev < 0 && !Object.keys(execDay(H().id, date).tarefas).length) {
    const s = (DB.sum[H().id] || {})[date];
    if (s) return {done:s.feitos, total:ts.length, pct: ts.length ? Math.min(100, Math.round(s.feitos*100/ts.length)) : 0};
  }
  const done = ts.filter(t => isDone(date, t)).length;
  return {done, total:ts.length, pct: ts.length ? Math.round(done*100/ts.length) : 0};
}
function weekProgress(iso){
  let done = 0, total = 0;
  activeDays().forEach(d => { const p = progress(dateOfWeekday(iso, d.id)); done += p.done; total += p.total; });
  return {done, total, pct: total ? Math.round(done*100/total) : 0};
}

/* situações, verificação e avisos (mesmos códigos do servidor) */
const ST = {pendente:["Pendente","pend","clock"], andamento:["Em andamento","and","tocar"], pausada:["Pausada","pau","pausar"], aguardando:["Aguardando verificação","agu","escudo"],
  concluida:["Concluída","ok","certo"], aprovada:["Aprovada","apr","check"], correcao:["Correção solicitada","cor","voltar"], impossivel:["Não realizada","imp","bloqueado"]};
const NIVEIS = {1:"Nível 1 · Registro simples", 2:"Nível 2 · Checklist", 3:"Nível 3 · Comprovação fotográfica", 4:"Nível 4 · Foto + checklist + aprovação"};
const FEITO = s => ["aguardando","concluida","aprovada"].includes(s);
const EV = {iniciar:"Iniciou", pausar:"Pausou", retomar:"Retomou", registrar:"Registrou a execução", aprovar:"Aprovou", devolver:"Solicitou correção",
  reabrir:"Reabriu", impossivel:"Informou que não foi possível realizar", duvida:"Pediu orientação", obs:"Escreveu uma observação", foto:"Enviou foto",
  migracao:"Registro migrado da versão anterior"};
const EV_COR = {registrar:"feita", aprovar:"feita", devolver:"cor", impossivel:"cor", duvida:"agu", iniciar:"and", retomar:"and"};
const NOTIF_TIPOS_ADM = [["verificacao","Atividade enviada para verificação"],["atraso","Atividade atrasada"],["orientacao","Pedido de orientação"],["impossivel","Impossibilidade de execução"],["dia","Todas as atividades do dia registradas"]];
const NOTIF_TIPOS_COL = [["atribuida","Nova tarefa atribuída"],["rotina","Alteração na rotina"],["correcao","Atividade devolvida para correção"],["aprovada","Atividade aprovada"]];
const NOTIF_IC = {acesso:["lock","agu"], verificacao:["escudo","agu"], atraso:["clock","cor"], orientacao:["duvida","and"], impossivel:["bloqueado","cor"], dia:["check","feita"], atribuida:["user","and"], rotina:["rotina",""], correcao:["voltar","cor"], aprovada:["check","feita"], alteracao:["edit",""]};
const cleanCode = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmtCode = c => String(c).replace(/(.{4})(?=.)/g, "$1-");

/* quem está usando e o que pode fazer (o servidor confere tudo de novo) */
const conn = (h = H()) => !!(h && h.remote && DB.auth[h.id] && DB.auth[h.id].token);
const me = () => conn() ? DB.auth[H().id].eu : null;
const isAdm = () => conn() && me().papel === "admin";
const resid = () => DB.resid[H().id] || {usuarios:[]};
const ativos = () => resid().usuarios.filter(u => u.ativo);
const userName = id => (resid().usuarios.find(u => u.id === id) || {}).nome || "—";
const papelNome = p => p === "admin" ? "Administradora" : "Colaboradora";
const connHouses = () => DB.houses.filter(h => conn(h));
const execDay = (hid, date) => ((DB.exec[hid] ||= {})[date] ||= {rev:-1, tarefas:{}, obs:null});
const procById = id => (H().instr.procs || []).find(p => p.id === id);
const catById = id => (H().instr.cats || []).find(c => c.id === id);
/* junta duas edições da rotina feitas ao mesmo tempo em aparelhos diferentes. O que só um lado mudou é mantido;
   se os dois mudaram exatamente a mesma parte, vale a deste aparelho (a outra continua em "Versões da rotina"). */
const ordenado = x => Array.isArray(x) ? x.map(ordenado) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, ordenado(x[k])])) : x;
const mesmo = (a, b) => JSON.stringify(ordenado(a) ?? null) === JSON.stringify(ordenado(b) ?? null);
function juntarEdicoes(base, minha, dela, choques = []){
  if (mesmo(minha, dela) || mesmo(dela, base)) return minha;
  if (mesmo(minha, base)) return dela;
  const lista = x => Array.isArray(x) && x.every(y => y && typeof y === "object" && y.id !== undefined), objeto = x => x && typeof x === "object" && !Array.isArray(x);
  if (lista(base) && lista(minha) && lista(dela)) {
    const de = l => new Map(l.map(x => [x.id, x])), B = de(base), M = de(minha), D = de(dela), ids = l => l.map(x => x.id), ficou = (l, o) => ids(l).filter(i => B.has(i) && o.has(i));
    const reordenei = !mesmo(ficou(minha, M), ids(base).filter(i => M.has(i))), [pri, seg] = reordenei ? [minha, dela] : [dela, minha], ordem = ids(pri);
    ids(seg).forEach((i, n, l) => { if (ordem.includes(i)) return; const ant = l.slice(0, n).reverse().find(x => ordem.includes(x)); ordem.splice(ant === undefined ? 0 : ordem.indexOf(ant) + 1, 0, i); });
    return ordem.map(i => { const b = B.get(i), m = M.get(i), d = D.get(i);
      if (m && d) return b ? juntarEdicoes(b, m, d, choques) : m;
      if (!b) return m || d;                                     // criada por um dos lados
      if (mesmo(m || d, b)) return null;                         // excluída por um, sem mudança no outro
      choques.push(i); return m || d;                            // excluída por um e alterada pelo outro: fica
    }).filter(Boolean);
  }
  if (objeto(base) && objeto(minha) && objeto(dela)) { const r = {}; for (const k of new Set([...Object.keys(dela), ...Object.keys(minha)])) { const v = juntarEdicoes(base[k], minha[k], dela[k], choques); if (v !== undefined) r[k] = v; } return r; }
  if ([base, minha, dela].every(Array.isArray) && base.length === minha.length && base.length === dela.length && base.length === 31) return base.map((b, i) => juntarEdicoes(b, minha[i], dela[i], choques)); // frases do mês
  choques.push(1); return minha;
}
const routineOf = h => { const {id, remote, sync, updated, migrado, ...r} = h; return r; };
const naoLidas = () => (DB.notif[H().id] || {}).naoLidas || 0;
const avatar = (nome, id, cls = "") => { let n = 0; for (const c of String(id || nome)) n = (n*31 + c.charCodeAt(0)) >>> 0; return `<span class="avatar ${cls} c${n%5+1}" aria-hidden="true">${esc(iniciais(nome))}</span>`; };

/* relógio no fuso horário da residência */
const tzH = () => (conn() && resid().tz) || (H() && H().tz) || "America/Sao_Paulo";
function todayISO(){ try { return new Intl.DateTimeFormat("en-CA", {timeZone:tzH(), year:"numeric", month:"2-digit", day:"2-digit"}).format(new Date()); } catch(e){ return isoOf(new Date()); } }
function minutesNow(){ try { const [h, m] = new Intl.DateTimeFormat("en-GB", {timeZone:tzH(), hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).format(new Date()).split(":").map(Number); return h*60+m; } catch(e){ const d = new Date(); return d.getHours()*60+d.getMinutes(); } }
const hhmm = ms => new Date(ms).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", timeZone:tzH()});
const dhm = ms => new Date(ms).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", timeZone:tzH()}).replace(",", " às");
function quando(ms){
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return "agora"; if (min < 60) return `há ${min} min`;
  const dia = iso => new Intl.DateTimeFormat("en-CA", {timeZone:tzH()}).format(new Date(iso));
  if (dia(ms) === todayISO()) return "hoje às " + hhmm(ms);
  if (dia(ms) === addDays(todayISO(), -1)) return "ontem às " + hhmm(ms);
  return dhm(ms);
}
function greeting(){ const m = minutesNow(); return m < 720 ? "Bom dia" : m < 1080 ? "Boa tarde" : "Boa noite"; }
// prazo em minutos do dia: fim do horário ("08:00 – 08:40") ou início + 60 min (mesma regra do servidor)
function prazo(t){
  const hs = String(t.hora || (t.block && t.block.time) || "").match(/\d{1,2}[:h]\d{2}/g);
  if (!hs) return null;
  const m = hs.map(x => { const [h, mm] = x.split(/[:h]/).map(Number); return h*60+mm; });
  return m.length > 1 ? m[m.length-1] : m[0] + 60;
}
function isLate(t, r, date){
  if (!["pendente","andamento","pausada"].includes(r.status)) return false;
  const hoje = todayISO();
  if (date < hoje) return true;
  if (date > hoje) return false;
  const p = prazo(t); return p !== null && minutesNow() > p;
}

/* estado exibido = registro confirmado pelo servidor + ações ainda na fila (marcadas "aguardando envio") */
function taskRec(date, t){
  const h = H(), base = execDay(h.id, date).tarefas[t.id] || {status:"pendente", ciclo:1, checklist:{}, fotos:[], eventos:[]};
  const pend = DB.queue.filter(a => a.hid === h.id && a.data === date && a.tarefa === t.id);
  if (!pend.length) return base;
  const r = clone(base); r.pend = pend.length; r.checklist = r.checklist || {}; r.fotos = r.fotos || []; r.ciclo = r.ciclo || 1;
  for (const a of pend) switch (a.tipo) {
    case "iniciar": case "retomar": r.status = "andamento"; break;
    case "pausar": r.status = "pausada"; break;
    case "registrar": r.status = (+t.nivel || 1) >= 3 ? "aguardando" : "concluida"; r.enviadoPor = me().id; break;
    case "aprovar": r.status = "aprovada"; break;
    case "devolver": r.status = "correcao"; r.motivo = a.txt; r.checklist = {}; r.ciclo++; break;
    case "reabrir": r.status = "pendente"; break;
    case "impossivel": r.status = "impossivel"; r.motivoImp = a.txt; break;
    case "check": r.checklist[a.item] = a.valor; break;
    case "obs": r.obs = a.txt; break;
    case "foto": r.fotos.push({local:a.key, tipo:a.fotoTipo, ciclo:r.ciclo, em:a.em, origem:a.origem, nome:me().nome, pend:true}); break;
  }
  return r;
}
const pendingCount = () => DB.queue.filter(a => a.hid === H().id && !retida(a)).length;
// resumo de uma data com os filtros do painel
function contagem(date, filtro = () => true){
  const c = {total:0, atrasadas:0, linhas:[]}; for (const k of Object.keys(ST)) c[k] = 0;
  for (const t of tarefasDe(date)) { const r = taskRec(date, t), atraso = isLate(t, r, date); if (!filtro(t, r, atraso)) continue; c.total++; c[r.status]++; if (atraso) c.atrasadas++; c.linhas.push({t, r, atraso}); }
  c.feitas = c.concluida + c.aprovada + c.aguardando;
  return c;
}

/* rascunhos de observação ainda não salvos: conveniência deste aparelho, nunca registro da rotina */
const RASC = KEY + ".rascunhos";
function drafts(){ try { return JSON.parse(localStorage.getItem(RASC) || "{}"); } catch(e){ return {}; } }
function setDraft(k, v){ try { const d = drafts(); if (v === null) delete d[k]; else d[k] = v; localStorage.setItem(RASC, JSON.stringify(d)); } catch(e){} }
const draftKey = (date, tarefa) => `${H().id}|${date}|${tarefa}`;

// casas guardadas só neste aparelho (versões anteriores) que têm marcações ou observações
function localHousesWithData(){
  return DB.houses.filter(h => !h.remote).map(h => {
    const R = DB.records[h.id] || {};
    const dias = Object.keys(R).filter(k => Object.keys((R[k] || {}).done || {}).length || String((R[k] || {}).obs || "").trim()).length;
    return {h, dias};
  }).filter(x => x.dias);
}

/* ---------- estado da tela ---------- */
const S = { base:{}, date: isoOf(new Date()), today: isoOf(new Date()), soPendentes:false, soMinhas:false, soAtrasadas:false, closed:{}, edOpen:{}, focusSel:null,
  online: navigator.onLine !== false, leu:{}, openTask:null, openData:null, painel:{u:"", amb:"", st:"", q:"", ord:"", desc:false}, regra:"semana", hist:null, meses:{}, mes:null };
function setDate(iso){ S.date = iso; }
