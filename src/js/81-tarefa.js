/* ---------- tela da atividade: instruções, checklist, evidências, envio e verificação ---------- */
const dataT = () => S.openData || S.date;
const tarefaAberta = () => S.openTask && findTask(S.openTask, dataT());
function openTask(id, date = S.date, {daFila = false} = {}){
  if (!findTask(id, date)) { toast("Esta atividade não está mais na rotina.", {tipo:"erro"}); return; }
  const nova = !camadaAberta("tarefa"); S.openTask = id; S.openData = date; S.daFila = daFila;
  if (nova) abrir({tipo:"folha", nome:"tarefa", rotulo:"Atividade", html:""});
  renderTaskSheet(true);
}
function renderTaskSheet(nova){
  const c = camadaAberta("tarefa"), t = tarefaAberta(); if (!c) return;
  if (!t) { fechar(c); return; }
  if (nova) c.folha.innerHTML = taskSheetHTML(t); else desenhar(c.folha, taskSheetHTML(t));
  c.folha.setAttribute("aria-label", t.t); hydratePhotos(c.folha);
}
function taskSheetHTML(t){
  const date = dataT(), r = taskRec(date, t), nivel = Math.min(4, Math.max(1, +t.nivel || 1)), admin = isAdm(), eu = me().id;
  const proc = t.proc && procById(t.proc), ciclo = r.ciclo || 1, fotos = r.fotos || [], atuais = fotos.filter(f => f.ciclo === ciclo), antigas = fotos.filter(f => f.ciclo !== ciclo);
  const cl = t.checklist || [], podeExec = !t.resp || t.resp === eu || admin, podeCheck = podeExec && ["andamento","pausada"].includes(r.status);
  const leu = S.leu[date + t.id], trava = t.procObrig && !leu && ["pendente","correcao"].includes(r.status), hora = t.hora || t.block.time, marcados = cl.filter((_, i) => r.checklist && r.checklist[i]).length;
  // ações principais: sempre no rodapé, ao alcance do polegar
  const pe = [];
  if (podeExec) {
    if (["pendente","correcao"].includes(r.status)) {
      pe.push(btn(r.status === "correcao" ? "Iniciar correção" : "Iniciar", `data-tk="iniciar" ${trava ? "disabled" : ""}`, {cls:"gr " + (nivel === 1 ? "" : "pri"), ic:"tocar"}));
      if (nivel === 1) pe.push(btn("Registrar como feito", `data-tk="registrar" ${trava ? "disabled" : ""}`, {cls:"gr pri", ic:"certo"}));
    }
    if (r.status === "andamento") pe.push(btn("Pausar", `data-tk="pausar"`, {cls:"gr", ic:"pausar"}), btn(nivel >= 3 ? "Enviar para verificação" : "Registrar execução", `data-tk="registrar"`, {cls:"gr pri", ic:"certo"}));
    if (r.status === "pausada") pe.push(btn("Retomar", `data-tk="retomar"`, {cls:"gr pri", ic:"tocar"}));
  }
  const verifica = admin && ["aguardando","concluida","aprovada"].includes(r.status), propria = r.enviadoPor === eu;
  if (verifica && r.status !== "aprovada") { pe.push(btn("Pedir correção", `data-tk="devolver"`, {cls:"gr per", ic:"voltar"})); if (!propria) pe.push(btn("Aprovar", `data-tk="aprovar"`, {cls:"gr ok", ic:"check"})); }
  const botoesFoto = tipo => podeExec && (tipo === "antes" ? ["pendente","andamento","pausada","correcao"] : ["andamento","pausada"]).includes(r.status)
    ? `<div class="acoes">${btn("Tirar foto", `data-cam="${tipo}"`, {cls:"pq pri", ic:"camera"})}${btn("Galeria", `data-gal="${tipo}"`, {cls:"pq"})}</div>` : "";
  const coluna = tipo => `<div><h4>${tipo === "antes" ? "Antes" : "Depois"}${tipo === "antes" && !t.fotoAntes ? ` <small class="mudo">opcional</small>` : ""}</h4>${atuais.filter(f => f.tipo === tipo).map(photoCell).join("") || `<div class="foto-v">${icon("image")}<small>${tipo === "depois" && ["pendente", "correcao"].includes(r.status) ? "Disponível depois de iniciar" : "Nenhuma foto"}</small></div>`}${botoesFoto(tipo)}</div>`;
  const evs = (r.eventos || []).slice().reverse(), det = [["Horário", hora], ["Tempo estimado", t.min ? t.min + " min" : ""], ["Ambiente", t.amb], ["Responsável", t.resp ? userName(t.resp) : "Qualquer pessoa da equipe"], ["Verificação", NIVEIS[nivel]],
    ["Início", r.iniciadoEm ? `${dhm(r.iniciadoEm)}, ${userName(r.iniciadoPor)}` : ""], ["Registro", r.enviadoEm ? `${dhm(r.enviadoEm)}, ${userName(r.enviadoPor)}` : ""], ["Aprovação", r.aprovadoEm ? `${dhm(r.aprovadoEm)}, ${userName(r.aprovadoPor)}` : ""],
    ["Criado", r.criadoEm || (r.eventos || [])[0] ? `${dhm(r.criadoEm || r.eventos[0].em)}, ${userName(r.criadoPor || r.eventos[0].por)}` : ""], ["Alterado", r.alteradoEm ? `${dhm(r.alteradoEm)}, ${userName(r.alteradoPor)}` : ""], ["Origem", r.origem === "migracao" ? "Dados antigos do aparelho" : ""]].filter(x => x[1]);
  const rasc = drafts()[draftKey(date, t.id)], outras = [];
  if (podeExec && r.status === "concluida" && propria && !admin) outras.push(btn("Desfazer o registro", `data-tk="reabrir"`, {cls:"pq", ic:"voltar"}));
  if (admin && ["impossivel","aprovada"].includes(r.status)) outras.push(btn("Reabrir atividade", `data-tk="reabrir"`, {cls:"pq", ic:"voltar"}));
  if (podeExec && r.status !== "aprovada") outras.push(btn("Pedir orientação", `data-tk="duvida"`, {cls:"pq", ic:"duvida"}));
  if (podeExec && !FEITO(r.status) && r.status !== "impossivel") outras.push(btn("Não foi possível realizar", `data-tk="impossivel"`, {cls:"pq per", ic:"bloqueado"}));
  if (admin && t.extra) outras.push(btn("Excluir atividade extra", `data-act="extra-del" data-id="${esc(t.id)}"`, {cls:"pq per", ic:"trash"}));
  const corpo = `<div class="chips" data-k="st">${tagST(r.status)}${isLate(t, r, date) ? tag("Atrasada", "s-cor", "clock") : ""}${r.pend ? tag("Aguardando envio", "s-fila", "girar") : ""}${hora ? tag(hora, "", "clock") : ""}${t.amb ? tag(t.amb, "", "pin") : ""}</div>
    ${t.note ? `<p class="nota">${esc(t.note)}</p>` : ""}
    ${r.status === "correcao" && r.motivo ? `<div class="caixa cor">${icon("voltar")}<div><b>O que precisa ser refeito</b><p>${esc(r.motivo)}</p></div></div>` : ""}
    ${r.status === "impossivel" && r.motivoImp ? `<div class="caixa cor">${icon("bloqueado")}<div><b>Por que não foi realizada</b><p>${esc(r.motivoImp)}</p></div></div>` : ""}
    ${verifica && propria && r.status !== "aprovada" ? `<div class="caixa">${icon("escudo")}<div><p>Esta atividade foi registrada por você. A aprovação precisa ser feita por outra administradora.</p></div></div>` : ""}
    ${proc ? `<section data-k="pr"><button class="li inst-b" data-proc="${esc(proc.id)}"><span class="ico-q ouro">${icon("book")}</span><span class="tx"><b>Como realizar esta atividade</b><small>${esc(proc.nome)}${t.procObrig ? leu ? " · leitura confirmada" : " · leitura obrigatória antes de iniciar" : ""}</small></span>${icon("right", "p")}</button>${proc.produtos.length ? `<p class="ajuda"><b class="forte">Produtos:</b> ${proc.produtos.map(esc).join("; ")}</p>` : ""}</section>` : ""}
    ${botaoGuia(t)}
    ${cl.length ? `<section data-k="ck"><h3>Checklist <small class="mudo num">${marcados} de ${cl.length}</small></h3><div class="ckl">${cl.map((x, i) => `<label data-k="ck${i}"><input type="checkbox" data-ck="${i}" ${r.checklist && r.checklist[i] ? "checked" : ""} ${podeCheck ? "" : "disabled"}><i>${CHECK}</i><span>${esc(x)}</span></label>`).join("")}</div>${!podeCheck && ["pendente","correcao"].includes(r.status) ? `<p class="ajuda">Inicie a atividade para marcar os itens.</p>` : ""}</section>` : ""}
    ${nivel >= 3 || fotos.length ? `<section data-k="ft"><h3>Fotografias${nivel >= 3 ? ` <small class="mudo">${t.fotoAntes ? "antes e depois obrigatórias" : "depois obrigatória"}</small>` : ""}</h3><div class="fotos">${coluna("antes")}${coluna("depois")}</div>${antigas.length ? `<details class="mais-d"><summary>Fotos de envios anteriores (${antigas.length})</summary><div class="fotos">${antigas.map(f => `<div><h4>${f.tipo === "antes" ? "Antes" : "Depois"} <small class="mudo">envio ${f.ciclo}</small></h4>${photoCell(f)}</div>`).join("")}</div></details>` : ""}</section>` : ""}
    ${podeExec && r.status !== "aprovada" ? `<section data-k="ob"><h3>Observação</h3><textarea class="ent" id="tk-obs" data-k="tk-${esc(t.id)}" placeholder="Ex.: faltou produto, ambiente ocupado…" aria-label="Observação da atividade">${esc(rasc ?? (r.obs || ""))}</textarea>${rasc !== undefined && rasc !== (r.obs || "") ? `<p class="erro-c">${icon("alert", "p")}Texto ainda não salvo.</p>` : ""}<div style="margin-top:10px">${btn("Salvar observação", `data-tk="obs"`, {cls:"pq"})}</div></section>` : r.obs ? `<div class="caixa">${icon("recado")}<div><b>Observação</b><p>${esc(r.obs)}</p></div></div>` : ""}
    ${outras.length ? `<div class="acoes" data-k="ou">${outras.join("")}</div>` : ""}
    <details class="mais-d" data-k="de" ${S.detAberto ? "open" : ""}><summary data-det>Detalhes${evs.length ? " e histórico" : ""}</summary><dl class="det">${det.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      ${evs.length ? `<ul class="feed">${evs.map(e => `<li class="${EV_COR[e.tipo] || ""}">${esc(EV[e.tipo] || e.tipo)}${e.fotoTipo ? ` (${esc(e.fotoTipo)})` : ""}${e.leu ? ", instruções lidas" : ""}${e.origem === "galeria" ? ", da galeria" : ""}${e.txt ? `: “${esc(e.txt)}”` : ""}<small>${esc(e.nome || "")}, ${esc(dhm(e.em))}</small></li>`).join("")}</ul>` : ""}</details>`;
  return folhaHTML(t.t, corpo, {sub:`${t.block.label && t.block.id !== "c" ? t.block.label + " · " : ""}${t.block.name}${date !== todayISO() ? " · " + dm(date) : ""}`, pe:pe.join("")});
}
async function taskAction(tipo){
  const t = tarefaAberta(), date = dataT(); if (!t) return;
  const a = {tipo, data:date, tarefa:t.id}, r = taskRec(date, t), nivel = +t.nivel || 1, daFila = S.daFila;
  if (t.procObrig && ["iniciar","registrar"].includes(tipo) && ["pendente","correcao"].includes(r.status)) {
    if (!S.leu[date + t.id]) { toast("Abra as instruções e confirme a leitura antes de iniciar.", {tipo:"erro"}); return; }
    a.leu = true;
  }
  if (tipo === "obs") { a.txt = (($("#tk-obs") || {}).value || "").trim(); a.base = (execDay(H().id, date).tarefas[t.id] || {}).obsEm || 0; setDraft(draftKey(date, t.id), a.txt); }
  const P = {devolver:{titulo:"Pedir correção", rotulo:"O que precisa ser refeito?", dica:"Ex.: o espelho apresenta marcas. Limpar de novo e enviar outra foto.", ok:"Pedir correção", minimo:5, longo:true, erro:"Descreva objetivamente o que precisa ser corrigido."},
    duvida:{titulo:"Pedir orientação", rotulo:"Qual é a sua dúvida?", dica:"Ex.: qual produto uso neste piso?", ok:"Enviar pedido", minimo:3, longo:true},
    impossivel:{titulo:"Não foi possível realizar", rotulo:"O que aconteceu?", ok:"Informar", minimo:3, longo:true, sugestoes:["Faltou produto", "Ambiente ocupado", "Equipamento com defeito", "Faltou tempo"]},
    pausar:{titulo:"Pausar atividade", rotulo:"Motivo da pausa (opcional)", ok:"Pausar", sugestoes:["Almoço", "Outra prioridade", "Aguardando material"]}}[tipo];
  if (P) { const v = await perguntar(P); if (v === null) return; a.txt = v; }
  if (tipo === "registrar") {
    const cl = t.checklist || [];
    if ((nivel === 2 || nivel === 4) && !cl.every((_, i) => r.checklist && r.checklist[i])) { toast("Confirme todos os itens do checklist antes de enviar.", {tipo:"erro"}); return; }
    if (nivel >= 3) {
      const f = (r.fotos || []).filter(x => x.ciclo === (r.ciclo || 1));
      if (!f.some(x => x.tipo === "depois")) { toast("Tire a foto do depois antes de enviar.", {tipo:"erro"}); return; }
      if (t.fotoAntes && !f.some(x => x.tipo === "antes")) { toast("Falta a foto do antes.", {tipo:"erro"}); return; }
    }
  }
  if (tipo === "reabrir" && !await confirmar({titulo:isAdm() ? "Reabrir esta atividade?" : "Desfazer o seu registro?", texto:"Ela volta para pendente. O histórico é mantido.", ok:isAdm() ? "Reabrir" : "Desfazer"})) return;
  const volta = ["registrar", "aprovar"].includes(tipo), ac = enqueue(a, volta ? 5000 : 0);
  const msg = {iniciar:"Atividade iniciada", registrar:nivel >= 3 ? "Enviada para verificação" : "Execução registrada", aprovar:"Atividade aprovada", devolver:"Correção pedida", pausar:"Atividade pausada", retomar:"Atividade retomada", reabrir:"Atividade reaberta", impossivel:"Informação enviada à responsável", duvida:"Pedido de orientação enviado", obs:"Observação salva"}[tipo];
  toast(msg + (S.online ? "" : ". Será enviado quando houver internet"), {tipo:"ok", acao:volta ? {rotulo:"Desfazer", fn:() => desfazer(ac)} : null});
  // na fila de verificações, segue direto para a próxima
  if (daFila && ["aprovar", "devolver"].includes(tipo)) { const px = fila().find(x => !(x.t.id === t.id && x.data === date)); if (px) openTask(px.t.id, px.data, {daFila:true}); else { const c = camadaAberta("tarefa"); if (c) fechar(c); } }
  else if (["registrar", "aprovar", "devolver", "impossivel"].includes(tipo)) { const c = camadaAberta("tarefa"); if (c) fechar(c); }
}
// registro em um toque (nível 1) direto da lista, com cinco segundos para desfazer
function quickRegister(id, date){
  const t = findTask(id, date); if (!t) return;
  const a = enqueue({tipo:"registrar", data:date, tarefa:t.id}, 5000);
  if (navigator.vibrate) try { navigator.vibrate(12); } catch(e) {}
  toast("Registrada" + (S.online ? "" : ". Será enviada quando houver internet"), {tipo:"ok", acao:{rotulo:"Desfazer", fn:() => desfazer(a)}});
}
/* procedimento aberto a partir da atividade (com confirmação de leitura) */
function openProcSheet(pid){
  const p = procById(pid), t = tarefaAberta(); if (!p) return;
  folha(p.nome, procBodyHTML(p), {nome:"proc", sub:(catById(p.cat) || {}).nome || "Instruções", pe:t && t.procObrig && !S.leu[dataT() + t.id] ? btn("Li e entendi as instruções", `data-act="proc-leu"`, {cls:"pri gr toda", ic:"certo"}) : ""});
}
/* conflito: outra pessoa alterou a mesma observação depois da versão que esta pessoa viu */
function openConflict(a, conflito){
  S.conflito = {a, conflito};
  const dia = a.tarefa === "_dia", t = !dia && findTask(a.tarefa, a.data), quem = conflito.nome || "Outra pessoa";
  folha(`${quem} alterou ${dia ? "a observação do dia" : "esta observação"}`, `<p>${t ? esc(t.t) + ". " : ""}A alteração de ${esc(quem)} foi feita às ${esc(hhmm(conflito.em))} de ${esc(dm(a.data))}, depois da versão que você estava vendo. Nada foi perdido: escolha o que fazer.</p>
    <div class="caixa">${icon("recado")}<div><b>Versão de ${esc(quem)}, no servidor</b><p>${esc(conflito.txt) || "—"}</p></div></div><div class="caixa cor">${icon("edit")}<div><b>A sua versão, ainda não salva</b><p>${esc(a.txt) || "—"}</p></div></div>`,
    {tipo:"dialogo", nome:"conflito", fixo:true, sub:"Não foi salvo", pe:`${btn("Ficar com a de " + quem, `data-act="cf-dela"`)}${btn("Juntar as duas", `data-act="cf-juntar"`)}${btn("Manter a minha", `data-act="cf-minha"`, {cls:"pri"})}`});
}
function resolveConflict(op){
  const C = S.conflito; if (!C) return;
  S.conflito = null;
  const {a, conflito} = C, k = `${a.hid}|${a.data}|${a.tarefa}`, c = camadaAberta("conflito"); if (c) fechar(c);
  if (op === "dela") { setDraft(k, null); toast("Mantida a versão de " + (conflito.nome || "outra pessoa")); }
  else {
    const txt = op === "juntar" ? [conflito.txt, a.txt].filter(Boolean).join("\n") : a.txt;
    setDraft(k, txt); enqueue({tipo:"obs", tarefa:a.tarefa, data:a.data, txt, base:conflito.em, forcar:true});
    toast(op === "juntar" ? "As duas versões foram juntadas" : "A sua versão foi mantida", {tipo:"ok"});
  }
  const campoObs = a.tarefa === "_dia" ? $("#obs") : $("#tk-obs"); if (campoObs) campoObs.value = drafts()[k] ?? conflito.txt ?? "";
  refresh();
}
/* atividade extraordinária */
function extraSheet(){
  const h = H(), procs = h.instr.procs || [], data = rotaAtual().v === "dia" || rotaAtual().v === "painel" ? S.date : todayISO();
  folha("Atividade extraordinária", `<p style="color:var(--tinta2)">Vale só para a data escolhida e aparece no topo da rotina daquele dia.</p>
    ${campo("O que precisa ser feito", `<textarea class="ent" id="xt-t" autofocus placeholder="Ex.: limpar a churrasqueira depois do almoço de família"></textarea>`)}
    <div class="duas">${campo("Data", ent("xt-data", data, `type="date"`))}${campo("Horário", ent("xt-hora", "", `placeholder="14:00 – 15:00"`), {dica:"opcional"})}</div>
    <div class="duas">${campo("Responsável", sel("xt-resp", [["", "Qualquer pessoa da equipe"], ...ativos().map(u => [u.id, u.nome])]))}${campo("Ambiente", sel("xt-amb", [["", "Não informar"], ...(h.ambientes || []).map(a => [a, a])]))}</div>
    ${campo("Verificação", sel("xt-nivel", [1, 2, 3, 4].map(n => [n, NIVEIS[n]])))}
    ${campo("Instrução", sel("xt-proc", [["", "Nenhuma"], ...procs.map(p => [p.id, p.nome])]), {dica:"opcional"})}`, {nome:"extra", pe:btn("Adicionar à rotina", `data-act="extra-save"`, {cls:"pri gr toda"})});
}
function extraSave(){
  const t = $("#xt-t").value.trim(), data = $("#xt-data").value; if (t.length < 3) { toast("Descreva a atividade.", {tipo:"erro"}); $("#xt-t").focus(); return; }
  if (!ehData(data)) { toast("Escolha uma data válida.", {tipo:"erro"}); return; }
  const nivel = +$("#xt-nivel").value, proc = $("#xt-proc").value, p = proc && procById(proc), x = {id:"x" + uid(), data, t, nivel};
  const hora = $("#xt-hora").value.trim(), amb = $("#xt-amb").value, resp = $("#xt-resp").value;
  if (hora) x.hora = hora; if (amb) x.amb = amb; if (resp) x.resp = resp; if (proc) x.proc = proc;
  if ((nivel === 2 || nivel === 4) && p && p.checklist.length) x.checklist = p.checklist.slice();
  H().extras.push(x); gravar(); fechar(); atualizar(); toast(`Adicionada à rotina de ${dm(data)}`, {tipo:"ok", acao:data !== S.date || rotaAtual().v !== "dia" ? {rotulo:"Abrir o dia", fn:() => goDate(data)} : null});
}
