/* ---------- início: o que importa agora ---------- */
function fraseHTML(){
  if (S.hideFrase) return "";
  const dia = +todayISO().slice(8, 10), f = (H().frases || [])[dia - 1];
  return f ? `<figure class="frase" data-k="frase">${icon("aspas")}<blockquote>${esc(f)}</blockquote>${icb("fechar", "Ocultar a frase de hoje", `data-act="hidefrase"`)}</figure>` : "";
}
function instalarHTML(){
  if (isStandalone() || PREF.semInstalar) return "";
  return `<section class="cartao convite" data-k="inst"><img src="icon-192.png" alt="" width="46" height="46"><div class="tx"><b>Instale o aplicativo</b><small>Abre em tela cheia, mesmo sem internet.</small></div>${btn("Instalar", `data-act="install"`, {cls:"pri pq"})}${icb("fechar", "Agora não", `data-act="sem-instalar"`)}</section>`;
}
// pendências reais, em ordem de urgência; cada linha leva ao lugar onde se resolve
function atencao(){
  const out = [], hoje = todayISO(), c = contagem(hoje), eu = me(), adm = isAdm(), R = resid();
  const minha = ({t, r}) => !t.resp || t.resp === eu.id || r.enviadoPor === eu.id || r.iniciadoPor === eu.id;
  const põe = (cor, ic, t, s, attrs) => out.push({cor, ic, t, s, attrs});
  for (const x of c.linhas.filter(x => x.r.status === "correcao" && (adm || minha(x)))) põe("cor", "voltar", x.t.t, `Correção pedida${x.r.motivo ? ": " + x.r.motivo : ""}`, `data-otask="${esc(x.t.id)}" data-data="${hoje}"`);
  if (adm) {
    const n = filaN(); if (n) põe("agu", "escudo", plural(n, "atividade espera a sua verificação", "atividades esperam a sua verificação"), "Veja as fotos e aprove ou peça correção", `data-nav="verificar"`);
    for (const x of c.linhas) { const e = (x.r.eventos || []).filter(e => e.tipo === "duvida").pop(); if (e && !FEITO(x.r.status)) põe("and", "duvida", `${e.nome} pediu orientação`, `${x.t.t}: “${e.txt}”`, `data-otask="${esc(x.t.id)}" data-data="${hoje}"`); }
    for (const x of c.linhas.filter(x => x.r.status === "impossivel")) põe("cor", "bloqueado", x.t.t, `Não foi possível realizar${x.r.motivoImp ? ": " + x.r.motivoImp : ""}`, `data-otask="${esc(x.t.id)}" data-data="${hoje}"`);
  }
  const at = c.linhas.filter(x => x.atraso && (adm || minha(x)));
  if (at.length === 1) põe("cor", "clock", at[0].t.t, `Atrasada · ${at[0].t.hora || at[0].t.block.time}`, `data-otask="${esc(at[0].t.id)}" data-data="${hoje}"`);
  else if (at.length) põe("cor", "clock", `${at.length} atividades passaram do horário`, at.slice(0, 2).map(x => x.t.t).join(" · "), `data-act="ver-atrasadas"`);
  if (adm && R.criado !== undefined || adm && R.id) {
    if (eu.recuperacaoEm === null) põe("ouro", "chave", "Crie o seu código de recuperação", "Sem ele, esquecer o PIN pode deixar você sem acesso", `data-nav="conta"`);
    const b = R.backupEm; if (b !== undefined && (b === null || Date.now() - b > 30*864e5)) { if (Date.now() - (R.criado || 0) > 7*864e5) põe("ouro", "copia", b ? "A última cópia de segurança tem mais de 30 dias" : "Nenhuma cópia de segurança foi baixada ainda", "Guarde um arquivo com a rotina e os registros", `data-nav="gestao/copias"`); }
    const conv = R.usuarios.filter(u => u.pendente && u.ativo); if (conv.length) põe("", "equipe", `${conv.map(u => u.nome).join(", ")} ainda não ${conv.length > 1 ? "aceitaram" : "aceitou"} o convite`, "Reenvie o link, se precisar", `data-nav="gestao/equipe"`);
  }
  return out;
}
const linhaAt = x => `<button class="li" ${x.attrs}><span class="ico-q ${x.cor}">${icon(x.ic)}</span><span class="tx"><b>${esc(x.t)}</b><small class="duas-l">${esc(x.s)}</small></span>${icon("right", "p")}</button>`;
function proxima(date){
  const c = contagem(date), eu = me().id;
  const meu = ({t}) => !t.resp || t.resp === eu || isAdm();
  return c.linhas.find(x => x.r.status === "correcao" && meu(x)) || c.linhas.find(x => x.r.status === "andamento" && (x.r.iniciadoPor || eu) === eu) || c.linhas.find(x => meu(x) && !FEITO(x.r.status) && x.r.status !== "impossivel") || null;
}
const rapida = (t, r) => (+t.nivel || 1) === 1 && !t.procObrig && ["pendente", "correcao"].includes(r.status) && (!t.resp || t.resp === me().id || isAdm());
function proximaHTML(date){
  const x = proxima(date); if (!x) return "";
  const d = `data-data="${date}"`, rot = {correcao:"Corrigir agora", andamento:"Em andamento"}[x.r.status] || "A seguir";
  return `<div class="seguinte" data-k="seg-${esc(x.t.id)}"><button class="tx" data-otask="${esc(x.t.id)}" ${d}><small>${rot}${x.t.hora || x.t.block.time ? " · " + esc(x.t.hora || x.t.block.time) : ""}</small><b>${esc(x.t.t)}</b><small>${esc(x.t.block.name)}</small></button>
    ${rapida(x.t, x.r) ? btn("Feito", `data-quick="${esc(x.t.id)}" ${d}`, {cls:"pri", ic:"certo"}) : btn(x.r.status === "andamento" ? "Continuar" : "Abrir", `data-otask="${esc(x.t.id)}" ${d}`, {cls:"pri"})}</div>`;
}
function recentes(max = 7){
  const evs = [], visto = new Set(), hoje = todayISO();
  for (const d of [hoje, addDays(hoje, -1)]) for (const t of tarefasDe(d)) for (const e of taskRec(d, t).eventos || []) if (["registrar", "aprovar", "devolver", "impossivel", "duvida", "iniciar"].includes(e.tipo)) { evs.push({...e, t:t.t, id:t.id, d}); visto.add(t.id + e.em); }
  for (const d of histDias() || []) for (const e of d.eventos || []) if (!visto.has(e.tarefa + e.em)) evs.push({...e, id:e.tarefa, d:d.data});
  return evs.sort((a, b) => b.em - a.em).slice(0, max);
}
const PERIODOS = [["7", "7 dias"], ["14", "14 dias"], ["30", "30 dias"], ["60", "60 dias"]];
// só dias a partir do primeiro registro: antes disso a casa ainda não usava o app, e não é 0%
function diasPeriodo(n){
  const h = histDias(); if (!h) return null;
  const hoje = todayISO(), de = addDays(hoje, -(n - 1)), ini = h.findIndex(d => feitosDe(d) || d.correcao || d.impossivel || d.andamento || (d.eventos || []).length);
  return ini < 0 ? [] : h.slice(ini).filter(d => d.data >= de && d.data <= hoje && d.total);
}
function execucaoHTML(){
  const n = +(PREF.periodo || 14), dias = diasPeriodo(n), lado = segs(PERIODOS, String(n), "data-periodo", "Período");
  if (!dias) return cartao("Execução", S.hist && S.hist.erro ? vazio("semrede", "Não foi possível carregar o histórico", S.hist.erro, btn("Tentar de novo", `data-act="hist-recarregar"`)) : `<div class="osso" style="height:200px"></div>`, {k:"exec", lado});
  const soma = k => dias.reduce((a, d) => a + d[k], 0), tot = soma("total"), feitas = dias.reduce((a, d) => a + feitosDe(d), 0);
  const nums = [[tot ? Math.round(feitas*100/tot) + "%" : "0%", "das atividades registradas"], [soma("aprovada"), "aprovadas"], [dias.reduce((a, d) => a + (d.eventos || []).filter(e => e.tipo === "devolver").length, 0), "correções pedidas"], [soma("impossivel"), "não realizadas"]];
  return cartao("Execução", `${dias.length ? `<div class="nums">${nums.map(([v, l]) => `<div><b class="num">${v}</b><small>${l}</small></div>`).join("")}</div>` : ""}${S.execTabela ? tabelaExec(dias) : graficoExec(dias)}
    ${dias.length ? `<div class="pe-g"><small class="mudo">Calculado sobre a rotina atual. Toque em um dia para abrir.</small><button class="btn leve pq" data-act="exec-tabela">${S.execTabela ? "Ver gráfico" : "Ver tabela"}</button></div>` : ""}`, {k:"exec", lado});
}
function equipePeriodo(dias){
  const p = {}; for (const d of dias || []) for (const [u, x] of Object.entries(d.pessoas || {})) { const o = p[u] ||= {n:0, cor:0}; o.n += x.n || 0; o.cor += x.cor || 0; }
  return Object.entries(p).map(([u, x]) => ({u, nome:userName(u), ...x})).filter(x => x.n).sort((a, b) => b.n - a.n);
}
function equipeHTML(){
  const n = +(PREF.periodo || 14), l = equipePeriodo(diasPeriodo(n)); if (!l.length) return "";
  const max = Math.max(...l.map(x => x.n));
  return cartao("Equipe", `<div class="barras-h">${l.slice(0, 6).map(x => `<span>${esc(x.nome)}</span><div class="medidor" data-dica="${esc(`<b>${esc(x.nome)}</b>${plural(x.n, "registro", "registros")}${x.cor ? `<br>${plural(x.cor, "correção", "correções")}` : ""}`)}"><i style="--v:${Math.round(x.n*100/max)}%"></i></div><b>${x.n}</b>`).join("")}</div>`, {k:"equipe", lado:`<small>${n} dias</small>`});
}
function semanaHTML(){
  const hoje = todayISO(), act = activeDays(); if (!act.length) return "";
  const wk = weekProgress(hoje);
  return cartao("Esta semana", `<div class="semana-l">${act.map(d => { const dt = dateOfWeekday(hoje, d.id), p = progress(dt); return `<button class="li" data-open="${dt}" ${dt === hoje ? `aria-current="date"` : ""}><span class="dd"><b>${esc(cap(d.abbr.toLowerCase()))}</b><small class="num">${dm(dt)}</small></span><span class="tx"><small class="duas-l">${esc(d.focus || "Sem foco definido")}</small></span>${anel(p.pct)}</button>`; }).join("")}</div>`, {k:"semana", lado:`<small class="num">${wk.done} de ${wk.total}</small>`});
}
TELAS[""] = function(){
  const hoje = todayISO(), eu = me(), c = contagem(hoje), d = dayById(weekdayId(hoje)), adm = isAdm(), rotVazia = !H().days.some(x => x.blocks.some(b => b.tasks.length));
  const at = atencao(), rec = recentes(), max = S.atTudo ? 99 : 5;
  const acoes = (adm ? btn("Atividade extra", `data-act="extra-new"`, {ic:"plus"}) : "") + link("Abrir a rotina", "dia/" + weekdayId(hoje), {cls:"pri"});
  const hojeCard = rotVazia ? cartao("", vazio("rotina", "A rotina desta casa ainda está vazia", adm ? "Monte os blocos e as atividades de cada dia. A equipe vê tudo assim que você salvar." : "A responsável ainda não montou as atividades. Elas aparecem aqui automaticamente.", adm ? link("Montar a rotina", "editar/seg", {cls:"pri", ic:"edit"}) : ""))
    : !c.total ? cartao("", vazio("calendar", "Hoje não há atividades programadas", "Veja a semana ao lado ou escolha outra data no calendário."))
    : `<section class="cartao hoje" data-k="hoje"><div class="hoje-t"><div><p class="gr num"><b>${c.feitas}</b> de ${c.total}</p><p class="mudo">${c.feitas === c.total ? "Tudo registrado por hoje" : "atividades registradas hoje"}</p></div>${d.focus ? `<p class="foco">${esc(d.focus)}</p>` : ""}</div>${distribuicao(c)}${proximaHTML(hoje)}</section>`;
  const esq = `${hojeCard}
    ${at.length ? cartao("Precisa de atenção", `<div class="lista">${at.slice(0, max).map(linhaAt).join("")}</div>${at.length > max ? btn(`Ver mais ${at.length - max}`, `data-act="at-tudo"`, {cls:"leve pq"}) : ""}`, {k:"at"}) : c.total && !rotVazia ? `<section class="cartao calma" data-k="at">${icon("check")}<p>Nenhuma pendência fora do previsto.</p></section>` : ""}
    ${execucaoHTML()}`;
  const dir = `${semanaHTML()}${fraseHTML()}${adm ? equipeHTML() : ""}
    ${cartao("Atividade recente", rec.length ? `<ul class="feed">${rec.map(e => `<li class="${EV_COR[e.tipo] || ""}"><button data-otask="${esc(e.id)}" data-data="${e.d}"><b>${esc(e.nome || "")}</b> ${esc((EV[e.tipo] || e.tipo).toLowerCase())}: ${esc(e.t)}<small>${esc(quando(e.em))}</small></button></li>`).join("")}</ul>` : vazio("pulso", "Sem movimento ainda", "Os registros da equipe aparecem aqui."), {k:"rec", lado:rec.length ? `<a class="btn leve pq" href="#/historico" data-nav="historico">Histórico</a>` : ""})}`;
  return {t:"Início", html:`${cab(`${greeting()}, ${eu.nome.split(" ")[0]}`, esc(dataLonga(hoje)), acoes)}${instalarHTML()}${migrationCardHTML()}<div class="ini"><div class="col">${esq}</div><div class="col">${dir}</div></div>`, depois(){ carregarHist().then(() => { if (adm) carregarFila(); }); }};
};

/* ---------- rotina do dia ---------- */
const chBloco = id => `${H().id}|${S.date}|${id}`;
function navData(){
  const hoje = todayISO();
  return `<div class="nav-d nao-imp">${icb("left", "Dia anterior", `data-act="prevday"`)}<label class="data-l">${icon("calendar", "p")}<span>${esc(cap(fmtDate(S.date, {weekday:"short", day:"2-digit", month:"short"}).replace(/\./g, "")))}</span><input type="date" id="dpick" value="${S.date}" aria-label="Escolher outra data"></label>${icb("right", "Próximo dia", `data-act="nextday"`)}${S.date !== hoje ? btn("Hoje", `data-act="today"`, {cls:"pq"}) : ""}</div>`;
}
TELAS.dia = function(day){
  const date = S.date, d = dayById(weekdayId(date)), hoje = todayISO(), eHoje = date === hoje, adm = isAdm(), eu = me();
  // endereço com outro dia da semana: a data acompanha o dia pedido
  if (weekdayId(date) !== day) { setDate(dateOfWeekday(date, day)); pull(); return TELAS.dia(day); }
  const c = contagem(date), blocks = blocksOf(day, date), pct = c.total ? Math.round(c.feitas*100/c.total) : 0;
  const titulo = eHoje ? "Rotina de hoje" : date === addDays(hoje, -1) ? "Rotina de ontem" : date === addDays(hoje, 1) ? "Rotina de amanhã" : `Rotina de ${d.name.toLowerCase()}`;
  const sem = activeDays().includes(d) ? activeDays() : [...activeDays(), d].sort((a, b) => WEEK.indexOf(a.id) - WEEK.indexOf(b.id));
  const topo = `<div class="so-impresso"><p>ROTINA GERAL · ${esc(H().name)} · Gisele Oliveira, Personal Organizer de Alto Padrão</p></div>
    ${cab(titulo, `${esc(dataLonga(date))}${d.focus ? `<br><em class="foco">${esc(d.focus)}</em>` : ""}`, navData())}
    <nav class="semana nao-imp" aria-label="Dias da semana" data-k="sem">${sem.map(x => { const dt = dateOfWeekday(date, x.id), p = progress(dt); return `<button data-open="${dt}" ${x.id === day ? `aria-current="date"` : ""} class="${dt === hoje ? "hoje-d" : ""}" aria-label="${esc(x.name)}, ${dm(dt)}: ${p.pct}%"><b>${esc(cap(x.abbr.toLowerCase()))}</b><small class="num">${dt.slice(8)}</small>${medidor(p.pct, "fino")}</button>`; }).join("")}</nav>`;
  const extra = adm ? btn("Atividade extra nesta data", `data-act="extra-new"`, {ic:"plus", cls:"tracejado larg nao-imp"}) : "";
  const volta = {t:titulo, trilha:[["Rotina do dia", "dia/" + weekdayId(hoje)]].filter(() => !eHoje)};
  if (!c.total) return {...volta, html:`${topo}<div class="cartao">${vazio("calendar", d.active ? "Ainda não há atividades neste dia" : `${d.name} não tem rotina programada`, adm ? "Monte a rotina deste dia da semana ou acrescente algo só para esta data." : "Escolha outro dia da semana acima.", adm ? `<div class="acoes" style="justify-content:center;margin-top:16px">${link("Montar a rotina", "editar/" + day, {cls:"pri", ic:"edit"})}${btn("Atividade extra", `data-act="extra-new"`, {ic:"plus"})}</div>` : "")}</div>`};
  const temMinhas = !adm && c.linhas.some(x => x.t.resp), falta = c.total - c.feitas - c.impossivel;
  const passa = ({t, r, atraso}) => (!S.soPendentes || !FEITO(r.status)) && (!S.soMinhas || !t.resp || t.resp === eu.id) && (!S.soAtrasadas || atraso);
  const filtrando = S.soPendentes || S.soMinhas || S.soAtrasadas, atual = (blocks.find(b => b.tasks.some(t => !FEITO(taskRec(date, t).status) && taskRec(date, t).status !== "impossivel")) || {}).id;
  const todosFechados = blocks.every(b => S.closed[chBloco(b.id)]);
  const filtros = `<div class="barra-f nao-imp" data-k="fil"><div class="chips"><button class="chip" data-act="pending" aria-pressed="${S.soPendentes}">A fazer <b>${c.total - c.feitas}</b></button>
      ${temMinhas ? `<button class="chip" data-act="mine" aria-pressed="${S.soMinhas}">Minhas</button>` : ""}${c.atrasadas || S.soAtrasadas ? `<button class="chip" data-act="atrasadas" aria-pressed="${S.soAtrasadas}">Atrasadas <b>${c.atrasadas}</b></button>` : ""}</div>
      <button class="btn leve pq" data-act="${todosFechados ? "expand" : "collapse"}">${icon("expand")}${todosFechados ? "Abrir blocos" : "Recolher"}</button></div>`;
  const lista = blocks.map((b, i) => blocoHTML(b, b.tasks.map(t => c.linhas.find(x => x.t.id === t.id)).filter(Boolean), {passa, filtrando, atual:b.id === atual})).join("");
  const nada = filtrando && !c.linhas.some(passa) ? `<div class="cartao">${vazio("check", S.soAtrasadas ? "Nada atrasado" : "Nada a fazer aqui", "", btn("Mostrar tudo", `data-act="sem-filtro"`))}</div>` : "";
  const lado1 = `<section class="cartao resumo" data-k="res"><div class="hoje-t"><p class="gr num"><b>${c.feitas}</b> de ${c.total}</p>${anel(pct, "nao-imp")}</div>${distribuicao(c)}${falta > 0 ? proximaHTML(date) : `<p class="fim">${icon("check")}${H().closing.length ? "Todas as atividades e a conferência final foram registradas." : "Todas as atividades foram registradas."}</p>`}</section>`;
  const objetivo = d.goal || d.priorities.length ? `<section class="cartao" data-k="obj">${d.goal ? `<div class="ct" style="margin-bottom:6px"><h2>Entrega do dia</h2></div><p style="color:var(--tinta2)">${esc(d.goal)}</p>` : ""}${d.priorities.length ? `<ul class="prior">${d.priorities.map(x => `<li>${icon("star", "p")}${esc(x)}</li>`).join("")}</ul>` : ""}</section>` : "";
  const exO = execDay(H().id, date).obs || {}, obsTxt = drafts()[draftKey(date, "_dia")] ?? (DB.queue.filter(a => a.hid === H().id && a.data === date && a.tarefa === "_dia").pop() || {}).txt ?? (exO.txt || "");
  const lado2 = `${objetivo}<section class="cartao" data-k="obsd"><div class="ct" style="margin-bottom:10px"><h2>Observações do dia</h2></div><textarea class="ent" id="obs" data-k="obs-${date}" placeholder="Pendências, ocorrências, itens em falta…" aria-label="Observações do dia">${esc(obsTxt)}</textarea><p class="ajuda" id="saved">${exO.nome ? `Última: ${esc(exO.nome)}, ${esc(quando(exO.em))}` : "Salva sozinha enquanto você escreve."}</p></section>
    <div class="acoes nao-imp" data-k="ac">${btn("Exportar relatório", `data-act="export"`, {ic:"download"})}${canPrint() ? btn("Imprimir", `data-act="print"`, {ic:"printer"}) : ""}${adm ? link("Editar este dia", "editar/" + day, {ic:"edit", cls:"leve"}) : ""}</div>`;
  return {...volta, progresso:pct, html:`${topo}${eHoje ? fraseHTML() : ""}<div class="dia-g"><div class="ar-res">${lado1}</div><div class="ar-lis">${filtros}${nada}<div class="linha-dia">${lista}</div>${extra}</div><div class="ar-lad">${lado2}</div></div>`, depois(){ ligarObs(); if (!S.histAt || Date.now() - S.histAt > 60000) { S.histAt = Date.now(); carregarHist(); } }};
};
function blocoHTML(b, linhas, {passa, filtrando, atual}){
  const k = chBloco(b.id), feitas = linhas.filter(x => FEITO(x.r.status)).length, pronto = linhas.length > 0 && feitas === linhas.length;
  // blocos já prontos abrem recolhidos; o que for concluído com a tela aberta continua à vista
  if (S.closed[k] === undefined && execDay(H().id, S.date).rev >= 0) S.closed[k] = pronto;
  const vis = linhas.filter(passa); if (filtrando && !vis.length) return "";
  const fechado = !filtrando && S.closed[k] && !S.imprimindo, quandoT = [b.time, b.when].filter(Boolean).join(" · ");
  return `<section class="bloco ${pronto ? "pronto" : ""} ${atual ? "atual" : ""}" data-k="bl${esc(b.id)}"><span class="no">${icon(pronto ? "certo" : b.icon || "list")}</span>
    <button class="bl-h" data-toggle="${esc(b.id)}" aria-expanded="${!fechado}"><span class="tx"><b>${esc(b.name || b.label)}</b>${quandoT ? `<small>${esc(quandoT)}</small>` : ""}</span><span class="ct-b num">${feitas}/${linhas.length}</span>${icon("down", "p chev")}</button>
    <div class="bl-c ${fechado ? "" : "aberto"}"><div>${vis.map(atividadeHTML).join("") || `<p class="mudo" style="padding:14px 0">Nenhuma atividade neste bloco.</p>`}${b.result ? `<p class="resultado">${icon("check", "p")}<span>${esc(b.result)}</span></p>` : ""}</div></div></section>`;
}
function atividadeHTML({t, r, atraso}){
  const st = ST[r.status] || ST.pendente, nivel = +t.nivel || 1, feito = FEITO(r.status), rap = rapida(t, r), d = `data-data="${S.date}"`;
  const quem = r.enviadoPor ? `${esc(userName(r.enviadoPor))}${r.enviadoEm ? ", " + esc(hhmm(r.enviadoEm)) : ""}${r.origem === "migracao" ? " · dados antigos" : ""}` : r.iniciadoPor && r.iniciadoEm ? `iniciada por ${esc(userName(r.iniciadoPor))}, ${esc(hhmm(r.iniciadoEm))}` : t.resp ? esc(userName(t.resp)) : "";
  const meta = `${!["pendente", "concluida"].includes(r.status) ? tagST(r.status) : ""}${atraso ? tag("Atrasada", "s-cor", "clock") : ""}${r.pend ? tag("Aguardando envio", "s-fila", "girar") : ""}${quem ? `<span>${quem}</span>` : ""}${!feito ? `${t.hora ? `<span>${esc(t.hora)}</span>` : ""}${nivel === 2 || nivel === 4 ? `<span title="Tem checklist">${icon("rotina", "p")}<span class="so-leitor">Tem checklist</span></span>` : ""}${nivel >= 3 ? `<span title="Pede foto">${icon("camera", "p")}<span class="so-leitor">Pede foto</span></span>` : ""}` : ""}${t.proc ? `<span title="Tem instrução">${icon("book", "p")}<span class="so-leitor">Tem instrução</span></span>` : ""}`;
  return `<div class="at ${feito ? "feita" : ""} e-${st[1]} ${t.tag === "pausa" ? "pausa" : ""}" data-k="at${esc(t.id)}"><button class="cx" ${rap ? `data-quick="${esc(t.id)}" ${d} aria-label="Registrar: ${esc(t.t)}"` : `data-otask="${esc(t.id)}" ${d} aria-label="Abrir: ${esc(t.t)}. ${st[0]}"`}><i>${feito ? CHECK : ["andamento", "pausada", "correcao", "impossivel"].includes(r.status) ? icon(st[2], "p") : rap ? CHECK : ""}</i></button>
    <button class="at-c" data-otask="${esc(t.id)}" ${d}><span class="at-t">${esc(t.t)}</span>${t.tag && TAGS[t.tag] ? ` ${tag(TAGS[t.tag], t.tag === "prior" ? "ouro" : "")}` : ""}${t.note ? `<span class="at-n">${esc(t.note)}</span>` : ""}${meta ? `<span class="at-m">${meta}</span>` : ""}</button></div>`;
}
// observação do dia: guarda rascunho a cada tecla e envia 1,2 s depois de parar de escrever
function ligarObs(){
  const ta = $("#obs"); if (!ta || ta.ligado) return; ta.ligado = true;
  const date = S.date; let base, t;
  ta.addEventListener("input", () => {
    if (base === undefined) base = (execDay(H().id, date).obs || {}).em || 0; // versão que a pessoa estava vendo
    setDraft(draftKey(date, "_dia"), ta.value);
    const av = $("#saved"); if (av) av.textContent = "Salvando…";
    clearTimeout(t); t = setTimeout(() => {
      const i = DB.queue.findIndex(a => a.hid === H().id && a.data === date && a.tarefa === "_dia" && a.id !== emVoo); // substitui a que ainda não saiu
      if (i >= 0) DB.queue.splice(i, 1);
      enqueue({tipo:"obs", tarefa:"_dia", data:date, txt:ta.value, base});
      base = undefined;
      const av2 = $("#saved"); if (av2) av2.textContent = S.online ? "Observação enviada." : "Guardada neste aparelho. Será enviada quando houver internet.";
    }, 1200);
  });
}

/* ---------- calendário ---------- */
TELAS.calendario = function(ym){
  const hoje = todayISO(), mes = /^\d{4}-\d{2}$/.test(ym || "") && ehData(ym + "-01") ? ym : hoje.slice(0, 7), M = S.meses[H().id + mes] || {}, dados = M.dias || {};
  const um = mes + "-01", ini = mondayOf(um), fim = addDays(addDays(um, 32).slice(0, 7) + "-01", -1), dias = [];
  for (let d = ini; d <= fim || dias.length % 7; d = addDays(d, 1)) dias.push(d);
  const ant = addDays(um, -1).slice(0, 7), prox = addDays(um, 32).slice(0, 7);
  const cel = d => {
    if (d.slice(0, 7) !== mes) return `<span class="cal-d fora" aria-hidden="true"></span>`;
    const ts = tarefasDe(d).length, x = dados[d], ex = d === S.date || d === hoje ? contagem(d) : null, feitas = ex ? ex.feitas : x ? feitosDe(x) : 0, p = ts ? Math.min(100, Math.round(feitas*100/ts)) : 0, futuro = d > hoje;
    const extra = (H().extras || []).filter(e => e.data === d).length, cor = x ? x.correcao : 0;
    return `<button class="cal-d ${d === hoje ? "hoje-d" : ""} ${ts ? "" : "livre"} ${futuro ? "futuro" : ""}" data-open="${d}" aria-label="${esc(dataLonga(d))}: ${ts ? futuro ? plural(ts, "atividade programada", "atividades programadas") : `${feitas} de ${ts} registradas` : "sem rotina"}${extra ? `, ${plural(extra, "atividade extra", "atividades extras")}` : ""}"><span class="cal-n num">${+d.slice(8)}</span>${extra ? `<span class="cal-e" title="Atividade extra">${icon("star", "p")}</span>` : ""}${cor ? `<span class="cal-e cor" title="Em correção">${icon("voltar", "p")}</span>` : ""}
      ${ts ? futuro ? `<small>${ts}</small>` : `<small class="num">${p}%</small>${medidor(p, "fino")}` : ""}</button>`;
  };
  return {t:"Calendário", html:`${cab("Calendário", "Toque em um dia para abrir a rotina daquela data.", `<div class="nav-d">${`<a class="ic-b" href="#/calendario/${ant}" data-nav="calendario/${ant}" aria-label="Mês anterior">${icon("left")}</a>`}<b class="mes-n">${esc(cap(fmtDate(um, {month:"long", year:"numeric"})))}</b><a class="ic-b" href="#/calendario/${prox}" data-nav="calendario/${prox}" aria-label="Próximo mês">${icon("right")}</a>${mes !== hoje.slice(0, 7) ? link("Este mês", "calendario", {cls:"pq"}) : ""}</div>`)}
    <section class="cartao cal">${M.erro && !M.dias ? `<p class="erro-c" style="margin-bottom:12px">${icon("semrede", "p")}${esc(M.erro)}</p>` : ""}<div class="cal-s" aria-hidden="true">${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(x => `<span>${x}</span>`).join("")}</div><div class="cal-g">${dias.map(cel).join("")}</div></section>
    <div class="leg" style="padding:0 4px"><span><i style="background:var(--g-serie)"></i>Atividades registradas no dia</span><span>${icon("star", "p")}Atividade extra</span><span>${icon("voltar", "p")}Em correção</span><span class="mudo">Nos dias futuros, o número é a quantidade de atividades programadas.</span></div>`, depois(){ carregarMes(mes); }};
};
