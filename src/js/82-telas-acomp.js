/* ---------- verificações: todas as atividades que esperam aprovação, de qualquer data ---------- */
TELAS.verificar = function(){
  const l = fila(), hist = histDias(), eu = me().id, porData = new Map();
  l.forEach(x => { if (!porData.has(x.data)) porData.set(x.data, []); porData.get(x.data).push(x); });
  const linha = ({data, t, r}) => { const f = (r.fotos || []).filter(x => x.ciclo === (r.ciclo || 1)), dep = f.filter(x => x.tipo === "depois").pop() || f[f.length - 1], ph = dep && esc(JSON.stringify(dep.local ? {local:dep.local} : {id:dep.id, data:dep.data}));
    return `<button class="li ver-l" data-k="v${data}${esc(t.id)}" data-otask="${esc(t.id)}" data-data="${data}" data-fila>${dep ? `<span class="mini-f osso"><img data-ph="${ph}" alt=""></span>` : `<span class="mini-f">${icon("rotina")}</span>`}<span class="tx"><b>${esc(t.t)}</b><small>${esc(userName(r.enviadoPor))}${r.enviadoEm ? ", " + esc(quando(r.enviadoEm)) : ""}${f.length ? ` · ${plural(f.length, "foto", "fotos")}` : ""}${r.enviadoPor === eu ? " · registrada por você" : ""}</small></span>${f.some(x => x.reuso) ? tag("Foto repetida", "s-cor", "alert") : ""}${icon("right", "p")}</button>`; };
  const corpo = !l.length ? (!hist && !(S.hist && S.hist.erro) ? cartao("", ossos(4, 44)) : `<section class="cartao">${S.hist && S.hist.erro ? vazio("semrede", "Não foi possível consultar os outros dias", S.hist.erro, btn("Tentar de novo", `data-act="hist-recarregar"`)) : vazio("escudo", "Nada para verificar", "Quando a equipe enviar atividades com foto, elas aparecem aqui para você aprovar ou pedir correção.")}</section>`)
    : [...porData].sort((a, b) => b[0].localeCompare(a[0])).map(([d, x]) => cartao(d === todayISO() ? "Hoje" : dataLonga(d), `<div class="lista">${x.map(linha).join("")}</div>`, {k:"d" + d, lado:`<small>${plural(x.length, "atividade", "atividades")}</small>`})).join("");
  return {t:"Verificações", html:`${cab("Verificações", l.length ? `${plural(l.length, "atividade espera", "atividades esperam")} a sua conferência. Ao aprovar, a próxima abre em seguida.` : "Atividades enviadas pela equipe para você conferir.", l.length ? btn("Começar", `data-act="fila-comecar"`, {cls:"pri", ic:"tocar"}) : "")}${corpo}`, depois(){ carregarHist().then(carregarFila); }};
};

/* ---------- atividades do dia: tabela com filtros ---------- */
// quem registrou e quando (ou quem informou que não foi possível realizar)
const autoria = r => { const e = r.status === "impossivel" && (r.eventos || []).filter(x => x.tipo === "impossivel").pop(); return e ? {por:e.por, em:e.em} : {por:r.enviadoPor, em:r.enviadoEm}; };
TELAS.painel = function(){
  const h = H(), F = S.painel, q = achatar(F.q), date = S.date;
  const passa = (t, r, atraso) => (!F.u || t.resp === F.u || r.iniciadoPor === F.u || autoria(r).por === F.u) && (!F.amb || t.amb === F.amb) && (!F.st || (F.st === "atrasada" ? atraso : r.status === F.st)) && (!q || achatar(t.t + " " + t.block.name).includes(q));
  const c = contagem(date, passa), ord = {t:x => achatar(x.t.t), amb:x => achatar(x.t.amb || "~"), st:x => Object.keys(ST).indexOf(x.r.status), quem:x => achatar(userName(autoria(x.r).por || x.t.resp)), hora:x => autoria(x.r).em || 0}[F.ord];
  const linhas = ord ? c.linhas.slice().sort((a, b) => { const x = ord(a), y = ord(b); return (x < y ? -1 : x > y ? 1 : 0) * (F.desc ? -1 : 1); }) : c.linhas;
  const th = (k, l) => `<th ${F.ord === k ? `aria-sort="${F.desc ? "descending" : "ascending"}"` : ""}><button data-ord="${k}">${l}${icon(F.ord === k ? F.desc ? "down" : "up" : "ordem", "p")}</button></th>`;
  const evs = []; c.linhas.forEach(({t, r}) => (r.eventos || []).forEach(e => { if (["aprovar","devolver","impossivel","duvida"].includes(e.tipo)) evs.push({...e, t:t.t, id:t.id}); })); evs.sort((a, b) => b.em - a.em);
  const prod = {}; c.linhas.forEach(({r}) => { if (!r.enviadoPor) return; const p = prod[r.enviadoPor] ||= {n:0, tempo:0, nt:0, cor:0}; p.n++; if (r.iniciadoEm && r.enviadoEm > r.iniciadoEm) { p.tempo += r.enviadoEm - r.iniciadoEm; p.nt++; } p.cor += r.correcoes || 0; });
  const limpo = !F.u && !F.amb && !F.st && !F.q;
  return {t:"Atividades", html:`${cab("Atividades", esc(dataLonga(date)), navData())}
    <section class="cartao" data-k="tot">${distribuicao(c)}${c.atrasadas ? `<p class="erro-c" style="margin-top:10px">${icon("clock", "p")}${plural(c.atrasadas, "atividade atrasada", "atividades atrasadas")}</p>` : ""}</section>
    <section class="cartao" data-k="tb"><div class="filtros"><label class="busca-c">${icon("search", "p")}<input class="ent" id="pf-q" type="search" value="${esc(F.q)}" placeholder="Procurar atividade" aria-label="Procurar atividade"></label>
      ${sel("pf-u", [["", "Toda a equipe"], ...resid().usuarios.map(u => [u.id, u.nome])], F.u, `aria-label="Filtrar por pessoa"`)}${sel("pf-amb", [["", "Todos os ambientes"], ...(h.ambientes || []).map(a => [a, a])], F.amb, `aria-label="Filtrar por ambiente"`)}${sel("pf-st", [["", "Todas as situações"], ...Object.entries(ST).map(([k, v]) => [k, v[0]]), ["atrasada", "Atrasadas"]], F.st, `aria-label="Filtrar por situação"`)}${limpo ? "" : btn("Limpar", `data-act="painel-limpar"`, {cls:"leve"})}</div>
      ${linhas.length ? `<div class="tab-r"><table class="tab vira"><thead><tr>${th("t", "Atividade")}${th("st", "Situação")}${th("amb", "Ambiente")}${th("quem", "Pessoa")}${th("hora", "Registro")}</tr></thead><tbody>${linhas.map(({t, r, atraso}) => `<tr data-k="r${esc(t.id)}" data-tarefa="${esc(t.id)}"><td class="nome"><button data-otask="${esc(t.id)}" data-data="${date}">${esc(t.t)}</button></td><td>${tagST(r.status)}${atraso ? " " + tag("Atrasada", "s-cor") : ""}${r.pend ? " " + tag("Aguardando envio", "s-fila") : ""}</td><td>${esc(t.amb || "")}</td><td>${esc(autoria(r).por ? userName(autoria(r).por) : t.resp ? userName(t.resp) : "")}</td><td class="num">${autoria(r).em ? esc(hhmm(autoria(r).em)) : ""}${(r.fotos || []).length ? ` <span class="mudo">${plural(r.fotos.length, "foto", "fotos")}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` : vazio("filtro", limpo ? "Nenhuma atividade nesta data" : "Nenhuma atividade com estes filtros", "", limpo ? "" : btn("Limpar filtros", `data-act="painel-limpar"`))}</section>
    <div class="grade g2" style="margin-top:16px">${cartao("Aprovações, correções e ocorrências", evs.length ? `<ul class="feed">${evs.slice(0, 30).map(e => `<li class="${EV_COR[e.tipo] || ""}"><b>${esc(e.nome)}</b> ${esc(EV[e.tipo].toLowerCase())}: ${esc(e.t)}${e.txt ? `. “${esc(e.txt)}”` : ""}<small>${esc(dhm(e.em))}</small></li>`).join("")}</ul>` : vazio("recado", "Nada registrado nesta data"))}
    ${cartao("Produtividade do dia", Object.keys(prod).length ? `<div class="lista">${Object.entries(prod).sort((a, b) => b[1].n - a[1].n).map(([u, p]) => `<div class="li">${avatar(userName(u), u)}<span class="tx"><b>${esc(userName(u))}</b><small>${p.nt ? `tempo médio de ${Math.max(1, Math.round(p.tempo / p.nt / 60000))} min` : "sem tempo registrado"}${p.cor ? ` · ${plural(p.cor, "correção", "correções")}` : ""}</small></span><b class="num">${p.n}</b></div>`).join("")}</div>` : vazio("equipe", "Nenhum registro nesta data"))}</div>`, depois(){ carregarHist(); }};
};

/* ---------- histórico ---------- */
TELAS.historico = function(){
  const hist = histDias(), aba = S.histAba || "dias", f = S.histFiltro || "";
  const rows = (hist || []).filter(d => d.data <= todayISO() && (feitosDe(d) || d.correcao || d.impossivel || d.andamento || d.obs || (d.eventos || []).length)).filter(d => !f || (f === "obs" ? (d.obs || "").trim() : d.correcao || d.impossivel || (d.eventos || []).some(e => e.tipo === "devolver"))).reverse();
  const meses = new Map(); rows.forEach(d => { const k = d.data.slice(0, 7); if (!meses.has(k)) meses.set(k, []); meses.get(k).push(d); });
  const dias = !hist ? cartao("", S.hist && S.hist.erro ? vazio("semrede", "Não foi possível carregar", S.hist.erro, btn("Tentar de novo", `data-act="hist-recarregar"`)) : ossos(6, 42))
    : !rows.length ? cartao("", vazio("clock", f ? "Nenhum dia com este filtro" : "Nenhum registro ainda", f ? "" : "Os dias aparecem aqui assim que a equipe registrar as primeiras atividades."))
    : [...meses].map(([m, l]) => cartao(cap(fmtDate(m + "-01", {month:"long", year:"numeric"})), `<div class="lista">${l.map(x => `<button class="li" data-open="${x.data}">${anel(x.total ? Math.min(100, Math.round(feitosDe(x)*100/x.total)) : 0)}<span class="tx"><b>${esc(cap(fmtDate(x.data, {weekday:"long", day:"2-digit", month:"2-digit"})))}</b><small>${feitosDe(x)} de ${x.total} registradas${x.aprovada ? ` · ${x.aprovada} aprovadas` : ""}${x.aguardando ? ` · ${x.aguardando} aguardando` : ""}${x.correcao ? ` · ${x.correcao} em correção` : ""}${x.impossivel ? ` · ${plural(x.impossivel, "não realizada", "não realizadas")}` : ""}</small>${(x.obs || "").trim() ? `<small class="duas-l obs-h">${icon("recado", "p")} ${esc(x.obs)}</small>` : ""}</span>${icon("right", "p")}</button>`).join("")}</div>`, {k:"m" + m})).join("");
  const audit = (S.hist && S.hist.audit) || [];
  const alter = cartao("", audit.length ? `<ul class="feed">${audit.map(a => `<li>${esc(a.resumo)}<small>${esc(a.nome || "")}${a.nome ? ", " : ""}${esc(dhm(a.em))}</small></li>`).join("")}</ul>` : vazio("list", "Nenhuma alteração registrada"));
  return {t:"Histórico", html:`${cab("Histórico", "Últimos 60 dias, direto do servidor.")}<div class="barra-f">${isAdm() ? segs([["dias", "Dias"], ["alteracoes", "Alterações"]], aba, "data-hist-aba", "Tipo de histórico") : ""}${aba === "dias" ? `<div class="chips"><button class="chip" data-hist-f="ocor" aria-pressed="${f === "ocor"}">Com ocorrências</button><button class="chip" data-hist-f="obs" aria-pressed="${f === "obs"}">Com observações</button></div>` : ""}</div>${aba === "alteracoes" && isAdm() ? alter : dias}`, depois(){ carregarHist(); }};
};

/* ---------- relatórios ---------- */
TELAS.relatorios = function(){
  const ate = todayISO(), de = ate.slice(0, 8) + "01";
  return {t:"Relatórios", html:`${cab("Relatórios", "Para enviar, guardar ou imprimir.")}<div class="grade g2">
    ${cartao("Relatório do dia", `${campo("Data", ent("rl-dia", S.date, `type="date" max="${addDays(ate, 365)}"`))}<div class="acoes" style="margin-top:16px">${btn(isMobile() ? "Compartilhar" : "Baixar", `data-act="rel-dia"`, {cls:"pri", ic:isMobile() ? "share" : "download"})}${canPrint() ? btn("Imprimir a rotina", `data-act="rel-imprimir"`, {ic:"printer"}) : ""}</div>`, {sobre:"Cada atividade com a situação, quem registrou e a hora."})}
    ${cartao("Relatório da semana", `${campo("Qualquer dia da semana desejada", ent("rl-sem", S.date, `type="date"`))}<div class="acoes" style="margin-top:16px">${btn(isMobile() ? "Compartilhar" : "Baixar", `data-act="rel-semana"`, {cls:"pri", ic:isMobile() ? "share" : "download"})}</div>`, {sobre:"Total de cada dia e o que ficou pendente."})}
    ${isAdm() ? cartao("Planilha completa", `<div class="duas">${campo("De", ent("ex-de", de, `type="date"`))}${campo("Até", ent("ex-ate", ate, `type="date"`))}</div><div class="acoes" style="margin-top:16px">${btn("Exportar planilha (CSV)", `data-act="csv"`, {cls:"pri", ic:"download"})}</div>`, {sobre:"Todos os registros do período: atividade, situação, quem criou, registrou e aprovou, horários e observações. Abre no Excel."}) : ""}</div>`};
};
function reportText(date){
  const day = weekdayId(date), d = dayById(day), p = progress(date), L = [];
  L.push(`${H().name.toUpperCase()} — RELATÓRIO DE EXECUÇÃO DA ROTINA`, "Gisele Oliveira · Personal Organizer de Alto Padrão", "");
  L.push(`Data de referência: ${fmtDate(date)}`, `Rotina: ${d.name}${d.focus ? " — " + d.focus : ""}`, `Concluídas: ${p.done} de ${p.total} (${p.pct}%)`, "");
  blocksOf(day, date).forEach(b => {
    L.push(b.id === "c" ? "CONFERÊNCIA FINAL" : `${b.label.toUpperCase()} — ${b.name.toUpperCase()}`);
    b.tasks.forEach(t => {
      const x = taskRec(date, t), q = autoria(x), quem = q.por ? ` · ${userName(q.por)}${q.em ? " " + hhmm(q.em) : ""}` : "";
      L.push(`  [${FEITO(x.status) ? "x" : " "}] ${t.t} — ${ST[x.status][0]}${quem}${x.status === "correcao" && x.motivo ? ` · correção: ${x.motivo}` : ""}${x.status === "impossivel" && x.motivoImp ? ` · motivo: ${x.motivoImp}` : ""}${x.pend ? " · aguardando envio" : ""}`);
    });
    L.push("");
  });
  L.push("OBSERVAÇÕES", ((execDay(H().id, date).obs || {}).txt || "").trim() || "—", "", `Relatório gerado em ${new Date().toLocaleString("pt-BR")}.`);
  return L.join("\n");
}
function weekText(iso){
  const mon = mondayOf(iso), wk = weekProgress(iso), L = [], dia = d => fmtDate(d, {day:"2-digit", month:"2-digit", year:"numeric"});
  L.push(`${H().name.toUpperCase()} — RELATÓRIO DA SEMANA`, "Gisele Oliveira · Personal Organizer de Alto Padrão", "", `Semana de ${dia(mon)} a ${dia(addDays(mon, 6))}`, `Concluídas na semana: ${wk.done} de ${wk.total} (${wk.pct}%)`, "");
  activeDays().forEach(d => {
    const dt = dateOfWeekday(iso, d.id), p = progress(dt), pend = tarefasDe(dt).filter(t => !isDone(dt, t)), obs = (execDay(H().id, dt).obs || {}).txt || "";
    L.push(`${d.name.toUpperCase()} · ${dm(dt)} — ${p.done} de ${p.total} (${p.pct}%)`);
    if (p.done === 0) L.push("  Sem marcações registradas."); else if (pend.length) pend.forEach(t => L.push(`  [ ] ${t.block.code} · ${t.t}`)); else L.push("  Todas as tarefas concluídas.");
    if (obs.trim()) L.push(`  Observações: ${obs.trim()}`);
    L.push("");
  });
  L.push(`Relatório gerado em ${new Date().toLocaleString("pt-BR")}.`);
  return L.join("\n");
}
// garante os dados completos das datas antes de gerar o relatório (e avisa se não conseguir)
async function garantirDias(datas){
  const h = H(); for (const d of datas) { const ex = execDay(h.id, d); const r = await call("GET", `/estado?data=${d}&rr=${h.remote.rev ?? ""}&dr=${ex.rev}`, undefined, {h}); if (r.dia) DB.exec[h.id][d] = {rev:r.diaRev, tarefas:r.dia.tarefas || {}, obs:r.dia.obs}; } persist();
}
async function relatorio(tipo, date, b){
  if (!ehData(date)) { toast("Escolha uma data válida.", {tipo:"erro"}); return; }
  ocupado(b, true);
  try { await garantirDias(tipo === "dia" ? [date] : activeDays().map(d => dateOfWeekday(date, d.id)).filter(d => d <= todayISO())); }
  catch(e) { ocupado(b, false); if (!await confirmar({titulo:"Sem conexão com o servidor", texto:"O relatório sairia só com o que está guardado neste aparelho, e pode estar incompleto. Gerar mesmo assim?", ok:"Gerar mesmo assim"})) return; }
  ocupado(b, false);
  if (tipo === "dia") await shareText(reportText(date), `${slug(H().name)}_${date}_${weekdayId(date)}.txt`, "ROTINA GERAL · Relatório");
  else await shareText(weekText(date), `${slug(H().name)}_semana_${mondayOf(date)}.txt`, "ROTINA GERAL · Relatório da semana");
}
function download(blob, name){
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function shareText(text, name, title){
  if (navigator.share && isMobile()) { try { await navigator.share({title, text}); return; } catch(err){ if (err && err.name === "AbortError") return; } }
  try { download(new Blob([text], {type:"text/plain;charset=utf-8"}), name); toast("Relatório baixado", {tipo:"ok"}); }
  catch(err) { try { await navigator.clipboard.writeText(text); toast("Relatório copiado", {tipo:"ok"}); } catch(_) { folha("Relatório", `<pre class="pre">${esc(text)}</pre>`, {tipo:"dialogo"}); } }
}
async function shareFile(file, title, msg){
  if (isMobile() && navigator.canShare && navigator.canShare({files:[file]})) { try { await navigator.share({files:[file], title}); return true; } catch(err){ if (err && err.name === "AbortError") return false; } }
  download(file, file.name); toast(msg, {tipo:"ok"}); return true;
}
async function exportCSV(b){
  const de = $("#ex-de").value, ate = $("#ex-ate").value;
  if (!de || !ate || de > ate) { toast("Escolha um período válido.", {tipo:"erro"}); return; }
  ocupado(b, true);
  try { const blob = await call("GET", `/exportar?de=${de}&ate=${ate}`, undefined, {blob:true}); await shareFile(new File([blob], `Rotina_${slug(H().name)}_${de}_a_${ate}.csv`, {type:"text/csv"}), "Planilha · ROTINA GERAL", "Planilha baixada"); }
  catch(e) { toast("Não foi possível exportar: " + e.message, {tipo:"erro"}); }
  ocupado(b, false);
}

/* ---------- avisos ---------- */
TELAS.avisos = function(){
  const N = DB.notif[H().id] || {itens:[]}, eu = me(), tipos = eu.papel === "admin" ? NOTIF_TIPOS_ADM : NOTIF_TIPOS_COL, off = (eu.prefs || {}).off || [];
  return {t:"Avisos", html:`${cab("Avisos")}<div class="ini"><div class="col">${cartao("Recentes", N.itens.length ? `<div class="lista">${N.itens.map(avisoLI).join("")}</div>` : vazio("bell", "Nenhum aviso por enquanto", "O que acontecer na rotina aparece aqui."), {k:"rc"})}</div>
    <div class="col">${cartao("Quais avisos receber", tipos.map(([k, l]) => chave(l, `data-pref="${k}"`, !off.includes(k))).join(""), {k:"pf", sobre:"Os avisos aparecem dentro do aplicativo. Com o app fechado, o celular ainda não é avisado."})}</div></div>`, depois(novo){ if (novo) markRead(); }};
};
async function markRead(){
  const N = DB.notif[H().id]; if (!N || !N.naoLidas) return;
  try { await call("POST", "/notificacoes", {op:"lidas"}); N.itens.forEach(n => n.lida = true); N.naoLidas = 0; persist(); selo(); pintarCasca(); } catch(e){}
}
async function savePrefs(){
  const off = $$("input[data-pref]").filter(i => !i.checked).map(i => i.dataset.pref);
  try { await call("POST", "/notificacoes", {op:"prefs", off}); me().prefs = {off}; persist(); toast("Preferências salvas", {tipo:"ok"}); } catch(e) { toast(e.message, {tipo:"erro"}); atualizar(); }
}
