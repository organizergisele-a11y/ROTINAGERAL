/* ---------- comunicação com o servidor, fila e sincronização ---------- */
// O servidor (Netlify Functions em /api) é a fonte da verdade: confere permissões, registra os horários
// e guarda o histórico. Sem internet, as ações ficam numa fila neste aparelho, marcadas "aguardando envio",
// e só aparecem como registradas depois da confirmação do servidor.
const API = "/api";
async function call(method, path, body, opts = {}){
  const h = opts.h || H(), a = h && DB.auth[h.id];
  const headers = Object.assign({}, opts.headers || {});
  if (a && a.token && !opts.anon) headers.Authorization = "Bearer " + a.token;
  let payload;
  if (body instanceof Blob) payload = body;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const corte = new AbortController(), limite = setTimeout(() => corte.abort(), opts.limite || (body instanceof Blob || opts.blob ? 60000 : 25000));
  let r;
  try { r = await fetch(API + path, {method, headers, body:payload, cache:"no-store", signal:corte.signal}); }
  catch(e){ const err = new Error(navigator.onLine === false ? "Sem conexão com a internet." : "O servidor não respondeu. Confira a internet e tente de novo."); err.offline = true; throw err; }
  finally { clearTimeout(limite); }
  if (r.ok && opts.blob) return r.blob();
  let data = null;
  if ((r.headers.get("content-type") || "").includes("json")) { try { data = await r.json(); } catch(_){} }
  if (!r.ok) {
    const err = new Error((data && data.erro) || (r.status === 404 ? "O servidor da residência não respondeu. Confira se o app foi publicado com a função da API." : r.status === 429 ? "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo." : `Erro ${r.status} no servidor.`));
    err.status = r.status; err.data = data;
    if (r.status === 401 && a && !opts.anon) { a.expirado = true; persist(); }
    throw err;
  }
  return data;
}

/* rotina vinda do servidor e alterações da administradora */
function applyRoutine(h, rot, rev){
  const keep = {id:h.id, remote:{...h.remote, rev, dirty:false}};
  Object.keys(h).forEach(k => delete h[k]);
  Object.assign(h, clone(rot), keep);
  normalizeHouse(h);
}
// última rotina igual à do servidor, por casa: é a referência para juntar edições feitas ao mesmo tempo
const guardarBase = h => { S.base[h.id] = JSON.stringify(routineOf(h)); };
const touch = () => {
  const h = H(); if (!h) return;
  h.updated = Date.now();
  if (conn(h) && isAdm()) { if (!h.remote.dirty) h.remote.base = S.base[h.id]; h.remote.dirty = true; clearTimeout(S.rpT); S.rpT = setTimeout(pushRoutine, 1500); estadoSalvo(); }
};
const gravar = () => { touch(); persist(); };
const espera2 = () => [3000, 8000, 20000][Math.min(3, S.rotN = (S.rotN || 0) + 1) - 1]; // novas tentativas: 3 s, 8 s e depois a cada 20 s
async function pushRoutine(){
  const h = H(); if (!conn(h) || !isAdm() || !h.remote.dirty || S.empurrando) return;
  clearTimeout(S.rpT); S.empurrando = true;
  const marca = h.updated;
  try {
    const enviada = JSON.stringify(routineOf(h)), r = await call("POST", "/rotina", {rotina:JSON.parse(enviada), base:h.remote.rev}, {h});
    h.remote.rev = r.rev; S.online = true; S.rotErr = false; S.rotN = 0; S.base[h.id] = h.remote.base = enviada;
    // se a pessoa continuou editando durante o envio, a alteração mais nova vai no próximo envio
    if (h.updated === marca) { h.remote.dirty = false; delete h.remote.base; } else S.rpT = setTimeout(pushRoutine, 1500);
    S.rotSalva = Date.now(); persist(); estadoSalvo(); refresh();
  } catch(e) {
    if (e.status === 409) { try { await juntarRotina(h); } catch(e2) { S.rotErr = true; S.rpT = setTimeout(pushRoutine, espera2()); refresh(); } }
    else if (e.status === 401) refresh(); // continua guardada aqui e vai quando a pessoa entrar de novo
    else if (e.status === 403) { h.remote.dirty = false; delete h.remote.base; h.remote.rev = -1; persist(); toast(e.message, {tipo:"erro"}); pull(); }
    else if (e.offline || e.status >= 500 || e.status === 429) { if (e.offline) S.online = false; S.rotErr = true; S.rpT = setTimeout(pushRoutine, espera2()); refresh(); }
    else { S.rotErr = "recusada"; toast("A rotina não foi salva: " + e.message, {tipo:"erro"}); refresh(); }
  } finally { S.empurrando = false; }
}
// outra pessoa salvou antes: busca a versão dela, junta com a deste aparelho e envia o resultado
async function juntarRotina(h){
  const d = await call("GET", `/estado?data=${todayISO()}&rr=-1&dr=-1`, undefined, {h}), dela = {id:h.id, remote:{}}; if (!d.rotina) throw new Error("rotina não veio");
  applyRoutine(dela, d.rotina, d.rotinaRev); const nova = routineOf(dela), base = h.remote.base ? JSON.parse(h.remote.base) : nova, choques = [];
  const junta = juntarEdicoes(base, routineOf(h), nova, choques); applyRoutine(h, junta, d.rotinaRev);
  S.base[h.id] = h.remote.base = JSON.stringify(nova); h.remote.dirty = true; persist(); S.rpT = setTimeout(pushRoutine, 300); atualizar();
  toast(choques.length ? "Outra pessoa mudou a mesma parte da rotina. Ficou a sua alteração; a dela está em Versões da rotina." : "Outra pessoa também editou a rotina. As duas alterações foram mantidas.", {tipo:choques.length ? "" : "ok"});
}
// indicador "Salvando… / Salvo" do editor
function estadoSalvo(){ const el = $("#salvo"); if (el) el.innerHTML = textoSalvo(); }
function textoSalvo(){
  const r = H().remote || {};
  if (S.rotErr === "recusada" && r.dirty) return `${icon("alert","p")}Não foi salvo`;
  if (S.rotErr && r.dirty) return `${icon("semrede","p")}Não salvo ainda: tentando de novo`;
  if (r.dirty) return `${icon("girar","p")}Salvando…`;
  return `${icon("certo","p")}${S.rotSalva ? "Salvo às " + hhmm(S.rotSalva) : "Tudo salvo"}`;
}

/* consulta periódica do estado (rotina, dia, avisos) */
let pulling = false;
async function pull(){
  const h = H(); if (!conn(h) || pulling || DB.auth[h.id].expirado) return;
  pulling = true; S.pullEm = Date.now();
  const date = S.date, wasOff = !S.online;
  try {
    const ex = execDay(h.id, date);
    const d = await call("GET", `/estado?data=${date}&rr=${h.remote.rev ?? ""}&dr=${ex.rev}`, undefined, {h});
    let changed = wasOff;
    if (JSON.stringify(DB.resid[h.id] || {}) !== JSON.stringify(d.residencia) || JSON.stringify(DB.auth[h.id].eu) !== JSON.stringify(d.eu)) changed = true;
    DB.resid[h.id] = d.residencia; DB.auth[h.id].eu = d.eu;
    if (d.token) DB.auth[h.id].token = d.token;   // sessão renovada antes de vencer
    if (d.rotina && !h.remote.dirty) { applyRoutine(h, d.rotina, d.rotinaRev); guardarBase(h); changed = true; }
    if (d.dia) { DB.exec[h.id][date] = {rev:d.diaRev, tarefas:d.dia.tarefas || {}, obs:d.dia.obs}; changed = true; if (S.hist) S.hist.velho = true; }
    const antes = DB.notif[h.id];
    if (antes) {
      const novas = d.notif.itens.filter(n => !n.lida && !antes.itens.some(o => o.id === n.id));
      if (novas.length) toast(novas.length > 1 ? `${novas.length} avisos novos` : novas[0].texto, {icone:"bell", acao:{rotulo:"Ver", fn:() => go("#/avisos")}});
      if (antes.naoLidas !== d.notif.naoLidas || novas.length) changed = true;
    } else changed = true;
    DB.notif[h.id] = d.notif; selo();
    S.online = true; S.servidor = true; S.falhas = 0; S.syncAt = Date.now(); S.primeira = true; persist();
    if (d.centralV && !(cen() && CENTRAL.v === d.centralV)) carregarCentral(d.centralV);
    if (changed) refresh(); else pintarTopo();
  } catch(e) {
    if (e.offline || e.status >= 500) { S.falhas = (S.falhas || 0) + 1; S.servidor = !(e.status >= 500); if (S.online) { S.online = false; refresh(); } }
    else if (e.status === 401) refresh();
  } finally { pulling = false; }
}
// intervalo entre consultas: 15 s em uso, 60 s depois de 4 min sem toque, e cada vez mais espaçado quando há falha
const intervalo = () => S.falhas ? Math.min(120000, 15000 * 2 ** Math.min(3, S.falhas - 1)) : Date.now() - (S.toque || 0) > 240000 ? 60000 : 15000;
function selo(){ try { const n = naoLidas(); if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } catch(e) {} }

/* histórico do servidor: alimenta o início, o calendário, o histórico e a fila de verificações */
async function carregarHist(forcar){
  const h = H(); if (!conn(h)) return;
  const ok = S.hist && S.hist.casa === h.id && !S.hist.erro && !S.hist.velho && Date.now() - S.hist.em < 60000;
  if ((ok && !forcar) || S.histCarregando) return;
  S.histCarregando = true;
  const ate = todayISO(), de = addDays(ate, -59);
  try {
    const r = await call("GET", `/historico?de=${de}&ate=${ate}`, undefined, {h});
    S.hist = {casa:h.id, dias:r.dias, audit:r.audit || [], em:Date.now()};
    const sum = DB.sum[h.id] = {}; r.dias.forEach(d => sum[d.data] = {feitos:feitosDe(d), total:d.total}); persist();
  } catch(e) { if (!S.hist || S.hist.casa !== h.id) S.hist = {casa:h.id, erro:e.message, em:Date.now()}; }
  finally { S.histCarregando = false; }
  atualizar();
}
const feitosDe = d => d.aguardando + d.concluida + d.aprovada;
const histDias = () => S.hist && S.hist.casa === H().id && S.hist.dias ? S.hist.dias : null;
async function carregarMes(ym){
  const h = H(), k = h.id + ym; if (S.meses[k] && Date.now() - S.meses[k].em < 60000) return;
  const de = ym + "-01", fim = addDays(addDays(de, 32).slice(0, 7) + "-01", -1);
  S.meses[k] = {em:Date.now(), dias:(S.meses[k] || {}).dias};
  try { const r = await call("GET", `/historico?de=${de}&ate=${fim}`, undefined, {h}); S.meses[k] = {em:Date.now(), dias:Object.fromEntries(r.dias.map(d => [d.data, d]))}; }
  catch(e) { S.meses[k] = {em:0, erro:e.message, dias:(S.meses[k] || {}).dias}; }
  if (rotaAtual().v === "calendario") atualizar();
}
// dias com atividades esperando verificação: busca o conteúdo de cada um (o resumo só traz a contagem)
async function carregarFila(){
  const h = H(), dias = (histDias() || []).filter(d => d.aguardando).slice(-20);
  let mudou = false;
  for (const d of dias) {
    const ex = execDay(h.id, d.data);
    if (ex.rev >= 0 && ex.visto && Date.now() - ex.visto < 60000) continue;
    try { const r = await call("GET", `/estado?data=${d.data}&rr=${h.remote.rev ?? ""}&dr=${ex.rev}`, undefined, {h}); if (r.dia) { DB.exec[h.id][d.data] = {rev:r.diaRev, tarefas:r.dia.tarefas || {}, obs:r.dia.obs}; mudou = true; } DB.exec[h.id][d.data].visto = Date.now(); }
    catch(e) { break; }
  }
  if (mudou) { persist(); atualizar(); }
}
function fila(){
  const h = H(), datas = new Set([...(histDias() || []).filter(d => d.aguardando).map(d => d.data), S.date, todayISO()]), out = [];
  for (const d of [...datas].sort()) for (const t of tarefasDe(d)) { const r = taskRec(d, t); if (r.status === "aguardando") out.push({data:d, t, r}); }
  return out;
}
const filaN = () => { const hist = histDias(); if (!hist) return fila().length; const hoje = todayISO(); return fila().length + hist.filter(d => d.data !== hoje && d.data !== S.date && d.aguardando && execDay(H().id, d.data).rev < 0).reduce((a, d) => a + d.aguardando, 0); };

/* fila de ações (funciona sem internet) */
// "espera": segundos em que a pessoa ainda pode desfazer antes de o registro sair do aparelho
let emVoo = null;
function enqueue(a, espera = 0){
  const h = H();
  Object.assign(a, {id:a.id || uuid(), hid:h.id, em:Date.now()});
  DB.queue.forEach(x => { if (x.espera && x.hid === a.hid && x.tarefa === a.tarefa && x.data === a.data) x.espera = 0; });
  if (espera) { a.espera = Date.now() + espera; setTimeout(flush, espera + 60); }
  DB.queue.push(a); persist(); refresh(); flush();
  return a;
}
const retida = a => a.espera > Date.now() && a.espera < Date.now() + 15000;
function desfazer(a){
  const i = DB.queue.findIndex(x => x.id === a.id);
  if (i >= 0 && emVoo !== a.id) { DB.queue.splice(i, 1); persist(); refresh(); toast("Desfeito"); }
  else if (a.tipo === "registrar") { enqueue({tipo:"reabrir", data:a.data, tarefa:a.tarefa}); toast("Registro desfeito"); }
  else toast("Já foi enviado. Use “Reabrir” na atividade.", {tipo:"erro"});
}
const tirarDaFila = a => { const i = DB.queue.findIndex(x => x.id === a.id); if (i >= 0) DB.queue.splice(i, 1); persist(); };
let flushing = false;
async function flush(){
  if (flushing || !DB.queue.some(a => !retida(a))) return;
  flushing = true;
  let mudou = false;
  try {
    for (;;) {
      const a = DB.queue.find(x => !retida(x)); if (!a) break;
      const h = DB.houses.find(x => x.id === a.hid);
      if (!h || !conn(h)) { tirarDaFila(a); continue; }
      if (DB.auth[h.id].expirado) break;
      emVoo = a.id;
      try {
        let res;
        if (a.tipo === "foto") {
          const blob = await idb.get(a.key);
          if (!blob) { tirarDaFila(a); toast("Uma foto não estava mais guardada neste aparelho e não foi enviada. Tire de novo, por favor.", {tipo:"erro"}); continue; }
          res = await call("POST", "/foto", blob, {h, headers:{"Content-Type":blob.type || "image/jpeg", "X-Acao":a.id, "X-Data":a.data, "X-Tarefa":a.tarefa, "X-Tipo":a.fotoTipo, "X-Origem":a.origem}});
        } else {
          res = await call("POST", "/acao", {id:a.id, tipo:a.tipo, data:a.data, tarefa:a.tarefa, txt:a.txt, item:a.item, valor:a.valor, leu:a.leu, base:a.base, forcar:a.forcar}, {h});
          if (a.tipo === "obs") { const k = `${a.hid}|${a.data}|${a.tarefa}`; if (drafts()[k] === a.txt) setDraft(k, null); }
        }
        if (a.tipo === "foto") { const k = "L" + a.key; if (PH[k]) { const f = res.tarefa.fotos.find(x => x.acao === a.id); if (f) PH[f.id] = PH[k]; } idb.del(a.key); }
        const ex = execDay(h.id, a.data);
        if (res.tarefa) ex.tarefas[res.tarefa.id] = res.tarefa;
        if (res.obs !== undefined) ex.obs = res.obs;
        ex.rev = -1; // força a releitura do dia: outras tarefas podem ter mudado em outro aparelho
        S.online = true; mudou = true; tirarDaFila(a);
      } catch(e) {
        if (e.offline || e.status >= 500 || e.status === 429) { if (e.offline) S.online = false; S.servidor = !(e.status >= 500); break; }
        if (e.status === 401) break;
        tirarDaFila(a); if (a.tipo === "foto") idb.del(a.key);
        mudou = true;
        // duas pessoas na mesma observação: nada é sobrescrito em silêncio e o texto digitado não se perde
        if (e.status === 409 && e.data && e.data.conflito && a.tipo === "obs") { openConflict(a, e.data.conflito); continue; }
        toast("Não foi salvo: " + e.message, {tipo:"erro"});
      } finally { emVoo = null; }
    }
  } finally {
    flushing = false;
    if (S.hist) S.hist.velho = true;
    refresh();
    if (mudou) pull();
  }
}

/* registro de erros do app: a administradora vê em Gestão › Sistema (sem dados da rotina, no máximo 5 por abertura) */
let errosEnviados = 0;
function relatarErro(msg, onde){
  const texto = String(msg || "").slice(0, 300);
  if (!texto || /ResizeObserver|Script error/.test(texto) || errosEnviados >= 5 || !DB || !conn() || location.protocol === "file:") return;
  errosEnviados++;
  call("POST", "/erro", {msg:texto, onde:String(onde || "").slice(0, 120), versao:APP_VERSION}).catch(() => {});
}
window.addEventListener("error", e => relatarErro(e.message, `${(rotaAtual() || {}).v || "inicio"} · linha ${e.lineno || "?"}`));
window.addEventListener("unhandledrejection", e => { const r = e.reason || {}; if (!r.offline && !r.status) relatarErro(r.message || r, `${rotaAtual().v || "inicio"} · promessa`); });
