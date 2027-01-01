/* ---------- atualização automática ----------
   Ao abrir, ao voltar do segundo plano e a cada 10 minutos, o app confere o arquivo versao.json publicado.
   Versão nova: recarrega sozinho ao voltar do segundo plano quando é seguro (nada sendo digitado, nenhuma
   janela aberta, nenhum registro esperando envio); nos outros casos mostra "Atualizar agora". */
let SW_REG = null;
async function checkUpdate(resume){
  if (location.protocol === "file:") return;
  try {
    const r = await fetch("versao.json?t=" + Date.now(), {cache:"no-store"}); if (!r.ok) return false;
    const v = (await r.json()).versao;
    if (!v || v === APP_VERSION) { if (S.newVersion) { S.newVersion = null; pintarTopo(); } return true; }
    if (SW_REG) SW_REG.update().catch(() => {});
    const a = document.activeElement, seguro = !camadas.length && !S.sujo && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && !DB.queue.length && !(H() && H().remote && H().remote.dirty);
    // no máximo uma recarga automática por versão (evita repetir se a página nova ainda não chegou ao aparelho)
    let tentou = false; try { tentou = sessionStorage.getItem(KEY + ".upd") === v; } catch(e) {}
    if (resume && seguro && !tentou) { try { sessionStorage.setItem(KEY + ".upd", v); } catch(e) {} persist(); location.reload(); return true; }
    if (S.newVersion !== v) { S.newVersion = v; pintarTopo(); }
    return true;
  } catch(e) { return false; }
}
async function applyUpdate(){
  if (DB.queue.length && !await confirmar({titulo:"Atualizar agora?", texto:`${plural(DB.queue.length, "registro ainda não foi enviado", "registros ainda não foram enviados")}. Nada se perde: o envio continua depois da atualização.`, ok:"Atualizar"})) return;
  persist(); location.reload();
}

/* ---------- aplicativo instalável ---------- */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; });
window.addEventListener("appinstalled", () => { deferredPrompt = null; fecharTudo(); toast("Aplicativo instalado na tela inicial", {tipo:"ok"}); atualizar(); });
async function doInstall(){
  if (deferredPrompt) { const p = deferredPrompt; deferredPrompt = null; p.prompt(); try { await p.userChoice; } catch(e) {} atualizar(); return; }
  const passos = isIOS() ? ["Abra este link no <b>Safari</b>.", `Toque em <b>Compartilhar</b> ${icon("share", "p")} na barra do navegador.`, "Escolha <b>Adicionar à Tela de Início</b>.", "Confirme em <b>Adicionar</b>."]
    : isMobile() ? ["Abra este link no <b>Google Chrome</b>.", `Toque no menu ${icon("mais", "p")} no canto superior direito.`, "Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.", "Confirme em <b>Instalar</b>."]
    : ["Abra este link no <b>Chrome</b> ou no <b>Edge</b>.", "Clique no ícone de instalar, no fim da barra de endereço.", "Confirme em <b>Instalar</b>."];
  folha("Instalar o aplicativo", `<ol class="passos">${passos.map(x => `<li><span>${x}</span></li>`).join("")}</ol><p class="ajuda">Depois, abra sempre pelo ícone ROTINA GERAL.</p>`, {tipo:"dialogo", sub:isIOS() ? "iPhone e iPad" : isMobile() ? "Android" : "Computador", pe:btn("Entendi", `data-act="fechar"`, {cls:"pri"})});
}
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(reg => {
    SW_REG = reg; reg.addEventListener("updatefound", () => { const w = reg.installing; if (w) w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) checkUpdate(false); }); });
  }).catch(() => {}));
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e) {}
}

/* ---------- abertura ---------- */
load();
for (const h of connHouses()) { if (h.remote.dirty) S.base[h.id] = h.remote.base; else guardarBase(h); }
if (!conn()) { const c = connHouses()[0]; if (c) DB.current = c.id; }
S.today = todayISO(); S.date = S.today; S.toque = Date.now();
try { S.hideFrase = sessionStorage.getItem(KEY + ".frase") === S.today; } catch(e) {}
if (!PREF.tema) temaAplicar("auto");
if (/^#?\/?$/.test(location.hash) && conn()) { const t = telaInicial(); if (t) history.replaceState(null, "", "#/" + t); }
// link direto para a rotina de um dia da semana: abre a data desta semana
{ const r = rotaAtual(); if (r.v === "dia" && WEEK.includes(r.a)) S.date = dateOfWeekday(S.today, r.a); }
route();
if (conn()) { flush(); pull().then(() => { if (isAdm()) carregarHist().then(carregarFila); }); if (H().remote.dirty) pushRoutine(); }
// virada do dia: quem está na rotina de hoje passa para a do novo dia; o anterior fica no histórico
function checkDay(){
  const t = todayISO(); if (t === S.today) return;
  const antes = S.today; S.today = t; S.hideFrase = false; if (S.hist) S.hist.velho = true;
  if (S.date === antes && !S.openTask) { setDate(t); if (rotaAtual().v === "dia") history.replaceState(null, "", "#/dia/" + weekdayId(t)); toast("Novo dia: " + dataLonga(t)); }
  atualizar(); if (conn()) pull();
}
for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, () => { const ocioso = Date.now() - S.toque > 240000; S.toque = Date.now(); if (ocioso && conn()) pull(); }, {passive:true, capture:true});
setInterval(() => { if (document.visibilityState !== "visible") return; checkDay(); if (!conn()) return; flush(); if (Date.now() - (S.pullEm || 0) >= intervalo() - 500) pull(); }, 5000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") { persist(); return; } S.toque = Date.now(); checkDay(); if (conn()) { flush(); pull(); } checkUpdate(true); });
window.addEventListener("online", () => { S.online = true; S.falhas = 0; if (conn()) { flush(); pull(); if (H().remote.dirty) pushRoutine(); } else pintarTopo(); });
window.addEventListener("offline", () => { S.online = false; atualizar(); });
window.addEventListener("pagehide", persist);
window.addEventListener("beforeunload", e => { if (S.sujo) { e.preventDefault(); e.returnValue = ""; } });
setTimeout(() => checkUpdate(false), 4000);
setInterval(() => { if (document.visibilityState === "visible") checkUpdate(false); }, 10 * 60000);
