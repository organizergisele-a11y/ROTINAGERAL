/* ---------- gestão ---------- */
const TZS = [["America/Sao_Paulo","Brasília (São Paulo, Rio, Minas, Sul, Goiás, Bahia, Nordeste)"],["America/Manaus","Amazonas (Manaus)"],["America/Cuiaba","Mato Grosso (Cuiabá)"],["America/Campo_Grande","Mato Grosso do Sul"],["America/Porto_Velho","Rondônia"],["America/Boa_Vista","Roraima"],["America/Rio_Branco","Acre"],["America/Noronha","Fernando de Noronha"],["Europe/Lisbon","Portugal (Lisboa)"],["America/New_York","EUA, Costa Leste"]];
const salvoHTML = () => `<span class="salvo" id="salvo" role="status">${textoSalvo()}</span>`;
const codigoHTML = (c, rotulo, copia) => `<div class="codigo"><b class="num">${esc(c)}</b>${icb("copy", "Copiar " + rotulo, `data-copiar="${esc(copia || c)}"`)}</div>`;
TELAS.gestao = function(sub){
  if (sub && SUBG[sub]) return {trilha:[["Gestão", "gestao"]], volta:"gestao", ...SUBG[sub]()};
  const h = H(), R = resid(), tz = TZS.some(x => x[0] === R.tz) ? TZS : [[R.tz, R.tz], ...TZS], subs = PAGINAS.filter(p => p.g === "gestao" && p.r !== "gestao"), pend = R.usuarios.filter(u => u.pendente && u.ativo).length;
  const info = {"gestao/equipe":`${plural(ativos().length, "pessoa ativa", "pessoas ativas")}${pend ? `, ${plural(pend, "convite pendente", "convites pendentes")}` : ""}`, "gestao/copias":R.backupEm ? "Última cópia: " + quando(R.backupEm) : "Nenhuma cópia baixada ainda", "gestao/residencias":plural(connHouses().length, "residência", "residências") + " neste aparelho"};
  return {t:"Gestão", html:`${cab("Gestão", "", salvoHTML())}
    <div class="grade g3 atl-g">${subs.map(p => `<a class="cartao atl" data-k="s${p.r}" href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}"><span class="ico-q ouro">${icon(p.ic)}</span><span><b>${esc(p.t)}</b><small>${esc(info[p.r] || p.d)}</small></span></a>`).join("")}</div>
    <div class="grade g2">${cartao("Identificação", `${campo("Nome da casa", ent("gn", h.name, `data-e="h.name" maxlength="80"`))}${campo("Subtítulo", ent("gs", h.subtitle || "", `data-e="h.subtitle" maxlength="120"`), {ajuda:"Aparece nos relatórios e na lista de residências."})}`, {k:"id"})}
    ${cartao("Código da residência", `${codigoHTML(fmtCode(h.remote.casa), "o código")}<p class="ajuda">A equipe usa este código, junto com o PIN, para entrar em outro aparelho.</p>`, {k:"cod"})}
    ${cartao("Configurações", `${campo("Fuso horário", sel("cfg-tz", tz, R.tz))}${campo("Guardar as fotografias por", sel("cfg-ret", [30, 90, 180, 365].map(d => [d, d + " dias"]), R.retencaoDias || 180), {ajuda:"Depois do prazo, as fotos são apagadas do servidor. Os registros continuam no histórico."})}<div style="margin-top:16px">${btn("Salvar configurações", `data-act="cfg-save"`, {cls:"pri"})}</div>`, {k:"cfg"})}</div>`};
};
const SUBG = {
  config:() => TELAS.gestao(),
  equipe(){
    const R = resid(), eu = me(), l = R.usuarios.slice().sort((a, b) => (b.ativo - a.ativo) || (b.id === eu.id) - (a.id === eu.id) || a.nome.localeCompare(b.nome, "pt-BR"));
    const linha = u => `<div class="li" data-k="u${esc(u.id)}">${avatar(u.nome, u.id, "m")}<span class="tx"><b>${esc(u.nome)}${u.id === eu.id ? ` <small class="mudo">você</small>` : ""}</b><small>${papelNome(u.papel)}</small>${!u.ativo ? tag("Desativada", "s-imp") : u.pendente ? tag("Convite pendente", "s-pau", "clock") : ""}</span>${u.id === eu.id ? link("Minha conta", "conta", {cls:"pq leve"}) : icb("mais", "Opções para " + u.nome, `data-act="usr-menu" data-id="${esc(u.id)}" aria-haspopup="dialog"`)}</div>`;
    return {t:"Equipe", html:`${cab("Equipe", "Cada pessoa entra com o próprio PIN e vê só o que o perfil permite.", btn("Convidar pessoa", `data-act="nova-pessoa"`, {cls:"pri", ic:"plus"}))}
      <section class="cartao"><div class="lista">${l.map(linha).join("")}</div></section>
      <div class="grade g2">${cartao("Administradora", `<ul class="pl"><li>Monta a rotina, as regras e as instruções</li><li>Aprova as atividades ou pede correção</li><li>Convida pessoas e exporta os registros</li></ul>`)}${cartao("Colaboradora", `<ul class="pl"><li>Vê a rotina, as regras e as instruções</li><li>Registra as atividades, com checklist e fotos</li><li>Recebe os pedidos de correção</li></ul>`)}</div>`};
  },
  residencias(){
    return {t:"Residências", html:`${cab("Residências", "Casas abertas neste aparelho.", link("Entrar em outra", "entrar") + link("Criar residência", "criar", {cls:"pri", ic:"plus"}))}
      <section class="cartao"><div class="lista">${connHouses().map(x => `<div class="li" data-k="h${esc(x.id)}"><span class="ico-q ${x.id === DB.current ? "ouro" : ""}">${icon("home")}</span><span class="tx"><b>${esc(x.name)}</b><small>${esc(papelNome(DB.auth[x.id].eu.papel))} · ${plural(x.days.filter(d => d.active).length, "dia ativo", "dias ativos")}, ${plural(x.days.reduce((a, d) => a + (d.active ? d.blocks.reduce((b, y) => b + y.tasks.length, 0) : 0), 0), "atividade", "atividades")}</small></span>${x.id === DB.current ? tag("Aberta agora", "s-ok") : btn("Abrir", `data-act="house-use" data-id="${esc(x.id)}"`, {cls:"pq"})}${connHouses().length > 1 ? icb("trash", `Remover ${x.name} deste aparelho`, `data-act="house-del" data-id="${esc(x.id)}"`, "per") : ""}</div>`).join("")}</div></section>${migrationCardHTML()}`};
  },
  frases(){
    const f = H().frases || [], hoje = +todayISO().slice(8, 10);
    return {t:"Frases do dia", html:`${cab("Frases do dia", "Uma frase para cada dia do mês, mostrada no início e na rotina de hoje.", salvoHTML() + btn("Restaurar as originais", `data-act="frases-reset"`, {cls:"leve"}))}
      <section class="cartao"><div class="frases">${f.map((x, i) => `<label data-k="f${i}" class="${i + 1 === hoje ? "hoje-d" : ""}"><span class="num">${i+1}</span><textarea class="ent" data-frase="${i}" rows="1" aria-label="Frase do dia ${i+1}">${esc(x)}</textarea></label>`).join("")}</div></section>`};
  },
  copias(){
    const R = resid(), V = S.versoes && S.versoes.casa === H().id ? S.versoes : null;
    const itV = v => `<div class="li" data-k="v${v.rev}"><span class="ico-q">${icon("clock")}</span><span class="tx"><b>${esc(cap(quando(v.em)))}</b><small>${v.nome ? esc(v.nome) + " · " : ""}${plural(v.dias, "dia", "dias")}, ${plural(v.tarefas, "atividade", "atividades")}</small></span>${v.atual ? tag("Em uso", "s-ok") : btn("Restaurar", `data-act="versao-rest" data-rev="${v.rev}" data-em="${v.em}"`, {cls:"pq"})}</div>`;
    return {t:"Cópias e versões", html:`${cab("Cópias e versões")}<div class="ini"><div class="col">
      ${cartao("Cópia de segurança completa", `<p class="ajuda">${R.backupEm ? "Última cópia gerada " + esc(quando(R.backupEm)) + "." : "Nenhuma cópia foi gerada ainda."}</p><div class="acoes" style="margin-top:14px">${btn("Baixar cópia completa", `data-act="backup"`, {cls:"pri", ic:"download"})}</div><div id="bk-p" aria-live="polite"></div>`, {k:"bk", sobre:"Um arquivo com a rotina, as instruções, a equipe e todos os registros desde o início. As fotos não entram no arquivo, e os PINs nunca são copiados. Guarde fora do celular, por exemplo no computador."})}
      ${cartao("Somente a rotina", `<div class="acoes">${btn("Salvar arquivo da rotina", `data-act="export-house"`, {ic:"download"})}${btn("Usar um arquivo", `data-act="import"`, {ic:"upload"})}</div>`, {k:"rt", sobre:"Atividades, regras, instruções e frases, sem registros. Serve de base para outra residência. Ao usar um arquivo, a rotina atual fica guardada nas versões."})}</div>
      <div class="col">${cartao("Versões da rotina", !V ? ossos(4, 40) : V.erro ? vazio("semrede", "Não foi possível carregar", V.erro, btn("Tentar de novo", `data-act="versoes-rec"`)) : `<div class="lista">${itV({...V.atual, atual:true})}${V.itens.map(itV).join("")}</div>${V.itens.length ? "" : `<p class="ajuda">As versões anteriores aparecem aqui depois das próximas alterações.</p>`}`, {k:"vs", sobre:"O app guarda até 30 versões conforme a rotina é alterada. Restaurar troca só a rotina: nenhum registro é apagado."})}</div></div>${migrationCardHTML()}`, depois(novo){ if (novo || !V) carregarVersoes(); }};
  },
  sistema(){
    const E = S.erros && S.erros.casa === H().id ? S.erros : null, sd = S.saude, q = pendingCount();
    const lin = (ok, t, s, ac = "") => `<div class="li"><span class="ico-q ${ok === null ? "" : ok ? "feita" : "cor"}">${icon(ok === null ? "girar" : ok ? "certo" : "alert")}</span><span class="tx"><b>${esc(t)}</b><small>${esc(s)}</small></span>${ac}</div>`;
    return {t:"Sistema", html:`${cab("Sistema", "", btn("Verificar agora", `data-act="saude"`, {ic:"girar"}))}<div class="grade g2">
      ${cartao("Situação", `<div class="lista">${lin(sd ? sd.ok : null, "Servidor e armazenamento", sd ? sd.ok ? `Funcionando, resposta em ${sd.ms} ms` : sd.msg : "Verificando…")}${lin(!q, "Registros deste aparelho", q ? `${plural(q, "registro esperando", "registros esperando")} envio` : "Tudo enviado")}${lin(storageOK, "Armazenamento do aparelho", storageOK ? "Funcionando" : "Este navegador não está guardando dados")}${lin(!S.newVersion, "Versão do aplicativo", `${APP_VERSION}${S.newVersion ? `. Nova versão disponível: ${S.newVersion}` : ", a mais recente publicada"}`, S.newVersion ? btn("Atualizar", `data-act="update"`, {cls:"pq pri"}) : "")}</div>${S.syncAt ? `<p class="ajuda">Última sincronização: ${esc(quando(S.syncAt))}.</p>` : ""}`, {k:"st"})}
      ${cartao("Erros registrados pelo app", !E ? ossos(3, 36) : E.erro ? vazio("semrede", "Não foi possível carregar", E.erro) : E.itens.length ? `<ul class="feed">${E.itens.slice(0, 30).map(e => `<li class="cor">${esc(e.msg)}<small>${esc(e.onde)} · ${esc(e.nome || "")} · versão ${esc(e.versao)} · ${esc(quando(e.em))}</small></li>`).join("")}</ul>` : vazio("check", "Nenhum erro registrado"), {k:"er", sobre:"Falhas do aplicativo nos aparelhos da equipe. Envie esta tela para o suporte se algo se repetir."})}</div>`, depois(novo){ if (novo) { verificarSaude(); carregarErros(); } }};
  }
};
async function carregarVersoes(){
  const h = H(); try { const r = await call("GET", "/versoes", undefined, {h}); S.versoes = {casa:h.id, ...r}; } catch(e) { S.versoes = {casa:h.id, erro:e.message}; }
  if (location.hash.startsWith("#/gestao/copias")) { const d = VISTA.depois; VISTA = TELAS.gestao("copias"); VISTA.depois = d; desenhar($("#conteudo"), VISTA.html); }
}
async function carregarErros(){ const h = H(); try { S.erros = {casa:h.id, itens:(await call("GET", "/erros", undefined, {h})).itens}; } catch(e) { S.erros = {casa:h.id, erro:e.message}; } atualizar(); }
async function verificarSaude(){ const t = performance.now(); S.saude = null; try { const r = await call("GET", "/saude", undefined, {anon:true}); S.saude = {ok:!!r.ok, ms:Math.round(performance.now() - t)}; } catch(e) { S.saude = {ok:false, msg:e.message}; } atualizar(); checkUpdate(false); }
async function restaurarVersao(rev, em, b){
  if (!await confirmar({titulo:"Restaurar esta versão da rotina?", texto:`A rotina volta a ser a de ${quando(em)}. A versão atual continua guardada na lista, e nenhum registro da equipe é apagado.`, ok:"Restaurar"})) return;
  const h = H(); if (h.remote.dirty) await pushRoutine();
  ocupado(b, true);
  try { await call("POST", "/versoes", {rev, base:h.remote.rev}, {h}); h.remote.rev = -1; h.remote.dirty = S.rotErr = false; delete h.remote.base; await pull(); await carregarVersoes(); toast("Rotina restaurada", {tipo:"ok"}); }
  catch(e) { toast(e.message, {tipo:"erro"}); if (e.status === 409) { h.remote.rev = -1; pull(); } }
  ocupado(b, false);
}
/* cópia completa: busca os registros em partes de 31 dias, desde a criação da residência */
async function baixarBackup(b){
  const cx = $("#bk-p"), diz = (t, p) => { if (cx) cx.innerHTML = `<p class="ajuda">${esc(t)}</p>${medidor(p)}`; };
  ocupado(b, true); diz("Preparando a cópia…", 3);
  try {
    const base = {...await call("GET", "/backup?parte=base"), ...await call("GET", "/backup?parte=central")}, hoje = todayISO(), ini = base.residencia.criado ? isoOf(new Date(base.residencia.criado)) : addDays(hoje, -365), dias = {};
    // registros migrados podem ser anteriores à criação: recua até encontrar 93 dias seguidos sem nada
    const partes = []; for (let d = ini; d <= addDays(hoje, 31); d = addDays(d, 31)) partes.push([d, addDays(d, 30)]);
    let feitas = 0; const ler = async ([de, ate]) => { const r = await call("GET", `/backup?de=${de}&ate=${ate}`); Object.assign(dias, r.dias); return Object.keys(r.dias).length; };
    for (const p of partes) { await ler(p); diz(`Copiando os registros… ${Object.keys(dias).length} dias`, 5 + Math.round(++feitas*80/partes.length)); }
    for (let d = addDays(ini, -31), vazias = 0; vazias < 3; d = addDays(d, -31)) { vazias = await ler([d, addDays(d, 30)]) ? 0 : vazias + 1; }
    const arq = {...base, dias:Object.fromEntries(Object.entries(dias).sort(([a], [z]) => a < z ? -1 : 1))};
    diz("Pronto.", 100);
    await shareFile(new File([JSON.stringify(arq)], `Copia_ROTINA_GERAL_${slug(H().name)}_${hoje}.json`, {type:"application/json"}), "Cópia de segurança · ROTINA GERAL", `Cópia gerada com ${plural(Object.keys(dias).length, "dia de registros", "dias de registros")}`);
    resid().backupEm = Date.now(); persist(); setTimeout(atualizar, 1500);
  } catch(e) { if (cx) cx.innerHTML = `<p class="erro-c">${icon("alert", "p")}A cópia não foi gerada. ${esc(e.message)}</p>`; }
  ocupado(b, false);
}
/* arquivo de rotina: aceita o arquivo da rotina, a cópia completa e as cópias das versões antigas do app */
function lerArquivo(file){ return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { try { res(JSON.parse(fr.result)); } catch(e) { rej(new Error("Este arquivo não pôde ser lido.")); } }; fr.onerror = () => rej(new Error("Este arquivo não pôde ser lido.")); fr.readAsText(file); }); }
function rotinaDoArquivo(d){
  const r = d && (d.type === "rotina-geral/casa" ? d.house : d.tipo === "rotina-geral/backup-servidor" ? d.rotina : d.type === "rotina-geral/backup" && d.db && Array.isArray(d.db.houses) ? d.db.houses.find(h => h.id === d.db.current) || d.db.houses[0] : null);
  if (!r || !Array.isArray(r.days) || r.days.length !== 7 || !r.days.every(x => WEEK.includes(x.id) && Array.isArray(x.blocks) && x.blocks.every(b => Array.isArray(b.tasks)))) throw new Error("Este arquivo não é uma rotina do ROTINA GERAL.");
  return normalizeHouse(clone(r));
}
async function importFile(file){
  let d, r; try { d = await lerArquivo(file); r = rotinaDoArquivo(d); } catch(e) { toast(e.message, {tipo:"erro"}); return; }
  const n = r.days.reduce((a, x) => a + x.blocks.reduce((b, y) => b + y.tasks.length, 0), 0);
  if (rotaAtual().v === "criar") { S.arquivo = {nome:r.name, n, r}; S.crBase = "arq"; atualizar(); return; }
  if (!isAdm()) return;
  if (!await confirmar({titulo:"Trocar a rotina desta casa?", texto:`O arquivo “${r.name}” tem ${plural(n, "atividade", "atividades")}. Ele substitui as atividades, regras, instruções e frases de ${H().name}.\nA rotina atual fica guardada em Versões da rotina, e nenhum registro é apagado.`, ok:"Trocar a rotina"})) return;
  const h = H(), nome = h.name; applyRoutine(h, routineOf(r), h.remote.rev); h.name = nome; gravar(); await pushRoutine(); carregarVersoes(); atualizar(); toast("Rotina do arquivo aplicada", {tipo:"ok"});
}
$("#filein").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) importFile(f); });

/* ---------- equipe ---------- */
function novaPessoa(){
  folha("Convidar pessoa", `${campo("Nome", ent("nu-nome", "", `autofocus maxlength="40" autocomplete="off"`))}<div class="campo"><span>Perfil</span>${[["colaboradora", "Colaboradora", "Registra as atividades do dia a dia."], ["admin", "Administradora", "Monta a rotina, aprova e convida pessoas."]].map(([v, t, s], i) => `<label class="opcao"><input type="radio" name="nu-papel" value="${v}" ${i ? "" : "checked"}><span><b>${t}</b><small>${s}</small></span></label>`).join("")}</div>`, {tipo:"dialogo", nome:"pessoa", pe:`${btn("Cancelar", `data-act="fechar"`)}${btn("Gerar convite", `data-act="usr-criar"`, {cls:"pri"})}`});
}
function menuUsuario(alvo, id){
  const u = resid().usuarios.find(x => x.id === id); if (!u) return; const d = `data-id="${esc(u.id)}"`;
  abrirMenu(alvo, `<div class="menu"><div class="menu-eu">${avatar(u.nome, u.id, "m")}<div><b>${esc(u.nome)}</b><small>${papelNome(u.papel)}</small></div></div><hr>${u.ativo ? mi("share", u.pendente ? "Reenviar convite" : "Redefinir o PIN", `data-act="usr-convite" ${d}`, u.pendente ? "Gera um link novo" : "A pessoa cria outro PIN por um link") : ""}${mi("edit", "Mudar o nome", `data-act="usr-nome" ${d}`)}${u.ativo ? mi("equipe", u.papel === "admin" ? "Tornar colaboradora" : "Tornar administradora", `data-act="usr-papel" ${d}`) : ""}<hr>${u.ativo ? mi("bloqueado", "Desativar acesso", `data-act="usr-off" ${d}`, "Os registros continuam no histórico", "per") : mi("check", "Reativar acesso", `data-act="usr-on" ${d}`)}</div>`, {rotulo:"Opções para " + u.nome, nome:"usuario"});
}
async function userOp(body, msg, b){
  ocupado(b, true);
  try { const r = await call("POST", "/usuarios", body); resid().usuarios = r.usuarios; persist(); fecharTudo(); atualizar(); if (r.convite) setTimeout(() => folhaConvite(r.usuario.nome, r.convite), 60); else toast(msg || "Equipe atualizada", {tipo:"ok"}); return r; }
  catch(e) { ocupado(b, false); toast(e.message, {tipo:"erro"}); }
}
const linkConvite = codigo => `${location.origin}${location.pathname}#/convite/${H().remote.casa}/${codigo}`;
const textoConvite = (nome, link) => `ROTINA GERAL · ${H().name}\nOlá, ${nome}! Abra este link no seu celular para entrar na rotina da casa e criar o seu PIN:\n${link}\n\nO convite vale por 7 dias e só pode ser usado uma vez.`;
function folhaConvite(nome, codigo){
  const l = linkConvite(codigo); S.convite = textoConvite(nome, l);
  folha("Convite para " + nome, `<p style="color:var(--tinta2)">Envie este link só para ${esc(nome)}. Ele vale por 7 dias, funciona uma vez e leva à criação do PIN.</p>${codigoHTML(l, "o link", S.convite)}`, {tipo:"dialogo", nome:"convite", pe:`${btn("Copiar mensagem", `data-act="convite-copiar"`, {ic:"copia"})}<a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(S.convite)}" target="_blank" rel="noopener noreferrer">${icon("share")}Abrir no WhatsApp</a>`});
}
async function copiar(t, msg = "Copiado"){ try { await navigator.clipboard.writeText(t); toast(msg, {tipo:"ok"}); } catch(e) { const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0"; (camadas.length ? camadas[camadas.length-1].el : document.body).appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch(_) {} ta.remove(); toast(ok ? msg : "Não foi possível copiar neste navegador. Selecione o texto e copie.", {tipo:ok ? "ok" : "erro"}); } }

/* ---------- editor da rotina ---------- */
TELAS.editar = function(day){
  const h = H(), d = dayById(day), outros = h.days.filter(x => x.id !== day && x.blocks.length);
  return {t:"Montar a rotina", trilha:[["Gestão", "gestao"]], volta:"gestao", html:`${cab("Montar a rotina", "", salvoHTML() + link("Ver como fica", "dia/" + day, {cls:"leve"}))}
    <nav class="semana" aria-label="Dias da semana" data-k="sem">${h.days.map(x => { const n = x.blocks.reduce((a, b) => a + b.tasks.length, 0); return `<button data-edit="${x.id}" ${x.id === day ? `aria-current="true"` : ""} class="${x.active ? "" : "inativo"}" aria-label="${esc(x.name)}${x.active ? "" : ", sem rotina"}"><b>${esc(cap(x.abbr.toLowerCase()))}</b><small class="num">${x.active ? n : "–"}</small></button>`; }).join("")}</nav>
    <div class="ini ed"><div class="col" data-k="ed-${day}">
      ${d.blocks.map((b, i) => editBlockHTML(d, b, i)).join("") || cartao("", vazio("rotina", `${d.name} ainda não tem blocos`, "Um bloco reúne as atividades de um mesmo horário, como “Manhã” ou “Depois do almoço”.", btn("Adicionar o primeiro bloco", `data-ed="addBlock"`, {cls:"pri", ic:"plus"})), {k:"vz"})}
      ${d.blocks.length ? btn("Adicionar bloco", `data-ed="addBlock"`, {ic:"plus", cls:"tracejado larg"}) : ""}</div>
    <div class="col">
      ${cartao(d.name, `${chave("Dia com rotina", `data-e="active"`, d.active, "Desligado, o dia não aparece para a equipe.")}${campo("Foco do dia", ent("ed-f", d.focus, `data-e="focus" placeholder="Ex.: organização geral"`))}${campo("Entrega do dia", `<textarea class="ent" data-e="goal" data-k="goal-${day}">${esc(d.goal)}</textarea>`)}${campo("Prioridades", `<textarea class="ent" data-e="prio" data-k="prio-${day}">${esc(d.priorities.join("\n"))}</textarea>`, {dica:"uma por linha"})}`, {k:"dia-" + day})}
      ${outros.length ? cartao("Copiar de outro dia", `<div class="lado">${sel("copysrc", outros.map(x => [x.id, x.name]), "", `aria-label="Dia de origem"`)}${btn("Copiar", `data-ed="copyDay"`, {ic:"copy"})}</div>`, {k:"cp", sobre:`Troca foco, entrega, prioridades e blocos de ${esc(d.name.toLowerCase())}.`}) : ""}
      ${cartao("Conferência final", `<div class="conf">${h.closing.map((c, i) => `<div data-k="cf${esc(c.id)}"><input class="ent" data-e="c.${i}" value="${esc(c.t)}" placeholder="Item da conferência" aria-label="Item ${i+1}">${icb("subir", "Subir", `data-ed="upC" data-i="${i}" ${i ? "" : "disabled"}`)}${icb("trash", "Excluir item", `data-ed="delC" data-i="${i}"`, "per")}</div>`).join("")}</div>${btn("Adicionar item", `data-ed="addC"`, {ic:"plus", cls:"pq tracejado"})}${campo("Resultado esperado", ent("ed-cr", h.closingResult || "", `data-e="h.closingResult"`))}`, {k:"cf", sobre:"Aparece no fim de todos os dias ativos."})}</div></div>`};
};
function editBlockHTML(d, b, i){
  const aberto = S.edOpen[b.id] ?? false, n = d.blocks.length;
  return `<section class="cartao ebl ${aberto ? "aberto" : ""}" data-k="eb${esc(b.id)}"><div class="ebl-h"><button class="ebl-t" data-ebl="${esc(b.id)}" aria-expanded="${aberto}"><span class="ico-q">${icon(ICONS[b.icon] ? b.icon : "list")}</span><span class="tx"><b>${esc(b.name || "Sem nome")}</b><small>${b.time ? esc(b.time) + " · " : ""}${plural(b.tasks.length, "atividade", "atividades")}</small></span>${icon("down", "p chev")}</button>${icb("subir", "Mover bloco para cima", `data-ed="upB" data-i="${i}" ${i ? "" : "disabled"}`)}${icb("descer", "Mover bloco para baixo", `data-ed="downB" data-i="${i}" ${i < n - 1 ? "" : "disabled"}`)}${icb("trash", "Excluir bloco", `data-ed="delB" data-i="${i}"`, "per")}</div>
    ${aberto ? `<div class="ebl-c"><div class="duas">${campo("Nome do bloco", ent("", b.name, `data-e="b.${i}.name"`))}${campo("Horário", ent("", b.time || "", `data-e="b.${i}.time" placeholder="08:00 – 08:40"`))}</div>
      <div class="duas">${campo("Quando", ent("", b.when || "", `data-e="b.${i}.when" placeholder="Ex.: ao chegar"`), {dica:"opcional"})}${campo("Ícone", sel("", ICON_CHOICES.map(x => [x, ICON_NOMES[x]]), b.icon, `data-e="b.${i}.icon"`))}</div>
      ${campo("Resultado esperado", `<textarea class="ent curta" data-e="b.${i}.result">${esc(b.result || "")}</textarea>`, {dica:"opcional"})}
      <h3 class="ebl-a">Atividades</h3><div class="ets">${b.tasks.map((t, j) => editTaskHTML(b, t, i, j)).join("")}</div>${btn("Adicionar atividade", `data-ed="addT" data-i="${i}"`, {ic:"plus", cls:"tracejado larg"})}</div>` : ""}</section>`;
}
function editTaskHTML(b, t, i, j){
  const h = H(), n = +t.nivel || 1, p = `b.${i}.t.${j}`, ab = S.etOpen && S.etOpen[t.id], procs = h.instr.procs || [];
  const res = [n > 1 ? NIVEIS[n].replace(/^.*· /, "") : "", t.hora, t.amb, t.resp ? userName(t.resp) : "", t.proc ? "com instrução" : "", t.tag ? TAGS[t.tag] : ""].filter(Boolean).join(" · ");
  return `<div class="et" data-k="et${esc(t.id)}"><div class="et-l"><span class="num">${j+1}</span><textarea class="ent curta" data-e="${p}.t" placeholder="Descreva a atividade" aria-label="Atividade ${j+1}" rows="1">${esc(t.t)}</textarea></div>
    <div class="et-a"><button class="btn leve pq" data-et="${esc(t.id)}" aria-expanded="${!!ab}">${icon(ab ? "up" : "ajustes", "p")}${ab ? "Fechar detalhes" : esc(res || "Detalhes")}</button><span>${icb("subir", "Subir atividade", `data-ed="upT" data-i="${i}" data-j="${j}" ${j ? "" : "disabled"}`)}${icb("descer", "Descer atividade", `data-ed="downT" data-i="${i}" data-j="${j}" ${j < b.tasks.length - 1 ? "" : "disabled"}`)}${icb("trash", "Excluir atividade", `data-ed="delT" data-i="${i}" data-j="${j}"`, "per")}</span></div>
    ${ab ? `<div class="et-d">${campo("Verificação", sel("", [1, 2, 3, 4].map(k => [k, NIVEIS[k]]), n, `data-e="${p}.nivel"`), {ajuda:"Níveis 1 e 2 ficam concluídos ao registrar. Níveis 3 e 4 pedem foto e esperam a sua aprovação."})}
      ${n === 2 || n === 4 ? `${campo("Checklist", `<textarea class="ent" data-e="${p}.checklist">${esc((t.checklist || []).join("\n"))}</textarea>`, {dica:"um item por linha"})}${t.proc ? btn("Usar o checklist da instrução", `data-ed="clFromProc" data-i="${i}" data-j="${j}"`, {cls:"pq", ic:"copy"}) : ""}` : ""}
      ${n >= 3 ? chave("Exigir também a foto do antes", `data-e="${p}.fotoAntes"`, t.fotoAntes) : ""}
      ${campo("Instrução", `<select class="ent" data-e="${p}.proc"><option value="">Nenhuma</option>${(h.instr.cats || []).map(c => `<optgroup label="${esc(c.nome)}">${procs.filter(x => x.cat === c.id).map(x => `<option value="${esc(x.id)}" ${t.proc === x.id ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</optgroup>`).join("")}</select>`)}${t.proc ? chave("Leitura obrigatória antes de iniciar", `data-e="${p}.procObrig"`, t.procObrig) : ""}
      ${cen() ? campo("Central de Instruções", `<select class="ent" data-e="${p}.guia"><option value="">Sugerir pelo nome da atividade</option><option value="nao" ${t.guia === "nao" ? "selected" : ""}>Não mostrar</option>${cenAtivos("categorias").map(c => { const l = cenAtivos("atividades").filter(a => a.cats[0] && a.cats[0].split("/")[0] === c.id); return l.length ? `<optgroup label="${esc(c.nome)}">${l.map(a => `<option value="${esc(a.id)}" ${t.guia === a.id ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</optgroup>` : ""; }).join("")}</select>`, {ajuda:"É o que abre no botão “Consultar instruções” desta atividade."}) : ""}
      <div class="duas">${campo("Responsável", sel("", [["", "Qualquer pessoa"], ...resid().usuarios.filter(u => u.ativo || u.id === t.resp).map(u => [u.id, u.nome])], t.resp || "", `data-e="${p}.resp"`))}${campo("Ambiente", sel("", [["", "Não informar"], ...[...new Set([...(h.ambientes || []), ...(t.amb ? [t.amb] : [])])].map(a => [a, a])], t.amb || "", `data-e="${p}.amb"`))}</div>
      <div class="duas">${campo("Horário próprio", ent("", t.hora || "", `data-e="${p}.hora" placeholder="09:00 – 09:30"`), {dica:"opcional"})}${campo("Tempo estimado", ent("", t.min || "", `data-e="${p}.min" type="number" min="1" max="600" inputmode="numeric" placeholder="minutos"`), {dica:"minutos"})}</div>
      <div class="duas">${campo("Marcação", sel("", [["", "Nenhuma"], ...Object.entries(TAGS)], t.tag || "", `data-e="${p}.tag"`))}${campo("Observação", ent("", t.note || "", `data-e="${p}.note"`), {dica:"opcional"})}</div></div>` : ""}</div>`;
}
const edDay = () => rotaAtual().v === "editar" ? rotaAtual().a : null;
function applyEdit(path, el){
  const h = H(), parts = path.split("."), val = el.type === "checkbox" ? el.checked : el.value;
  if (!isAdm()) return;
  if (parts[0] === "h") { if (parts[1] === "name" && val.trim().length < 2) return; h[parts[1]] = val; touch(); saveSoon(); return; }
  if (parts[0] === "c") { h.closing[+parts[1]].t = val; touch(); saveSoon(); return; }
  const d = dayById(edDay()); if (!d) return;
  let redes = false;
  if (parts[0] === "active") { d.active = val; redes = true; }
  else if (parts[0] === "focus" || parts[0] === "goal") d[parts[0]] = val;
  else if (parts[0] === "prio") d.priorities = val.split("\n").map(s => s.trim()).filter(Boolean);
  else if (parts[0] === "b") {
    const b = d.blocks[+parts[1]];
    if (parts[2] === "t") {
      const t = b.tasks[+parts[3]], f = parts[4];
      if (f === "t") t.t = val;
      else if (f === "fotoAntes" || f === "procObrig") { if (val) t[f] = true; else delete t[f]; }
      else if (f === "nivel") { const n = +val; if (n > 1) t.nivel = n; else delete t.nivel; redes = true; }
      else if (f === "min") { const n = Math.round(+val); if (n > 0) t.min = n; else delete t.min; }
      else if (f === "checklist") { const l = val.split("\n").map(s => s.trim()).filter(Boolean); if (l.length) t.checklist = l; else delete t.checklist; }
      else { if (String(val).trim()) t[f] = val; else delete t[f]; if (f === "proc") { if (!t.proc) delete t.procObrig; redes = true; } }
    } else { b[parts[2]] = val; if (parts[2] === "icon") redes = true; }
  }
  touch(); saveSoon(); if (redes) atualizar();
}
async function edAction(act, el){
  const h = H(), d = dayById(edDay()), i = +el.dataset.i, j = +el.dataset.j; if (!d || !isAdm()) return;
  const mv = (arr, a, b) => { if (b < 0 || b >= arr.length) return; const [x] = arr.splice(a, 1); arr.splice(b, 0, x); };
  const devolve = (arr, pos, item, msg) => toast(msg, {acao:{rotulo:"Desfazer", fn:() => { arr.splice(Math.min(pos, arr.length), 0, item); gravar(); atualizar(); }}});
  switch (act) {
    case "addBlock": { const b = {id:uid(), name:"", when:"", time:"", icon:"list", result:"", tasks:[]}; d.blocks.push(b); S.edOpen[b.id] = true; S.focusSel = `[data-e="b.${d.blocks.length-1}.name"]`; break; }
    case "delB": { const b = d.blocks[i]; if (!await confirmar({titulo:`Excluir o bloco “${b.name || "sem nome"}”?`, texto:`${b.tasks.length ? `As ${plural(b.tasks.length, "atividade dele sai", "atividades dele saem")} da rotina de ${d.name.toLowerCase()}. ` : ""}O histórico já registrado é mantido.`, ok:"Excluir bloco", perigo:true})) return; const k = d.blocks.indexOf(b); if (k < 0) return; d.blocks.splice(k, 1); devolve(d.blocks, k, b, "Bloco excluído"); break; }
    case "upB": mv(d.blocks, i, i-1); break;
    case "downB": mv(d.blocks, i, i+1); break;
    case "addT": d.blocks[i].tasks.push({id:uid(), t:""}); S.edOpen[d.blocks[i].id] = true; S.focusSel = `[data-e="b.${i}.t.${d.blocks[i].tasks.length-1}.t"]`; break;
    case "delT": { const l = d.blocks[i].tasks, t = l[j]; if (t.t.trim() && !await confirmar({titulo:"Excluir esta atividade?", texto:`“${t.t}” sai da rotina de ${d.name.toLowerCase()}. O histórico já registrado é mantido.`, ok:"Excluir", perigo:true})) return; const k = l.indexOf(t); if (k < 0) return; l.splice(k, 1); if (t.t.trim()) devolve(l, k, t, "Atividade excluída"); break; }
    case "upT": mv(d.blocks[i].tasks, j, j-1); break;
    case "downT": mv(d.blocks[i].tasks, j, j+1); break;
    case "addC": h.closing.push({id:uid(), t:""}); S.focusSel = `[data-e="c.${h.closing.length-1}"]`; break;
    case "delC": { const c = h.closing[i]; if (c.t.trim() && !await confirmar({titulo:"Excluir este item da conferência?", texto:`“${c.t}” deixa de aparecer em todos os dias.`, ok:"Excluir", perigo:true})) return; const k = h.closing.indexOf(c); if (k < 0) return; h.closing.splice(k, 1); if (c.t.trim()) devolve(h.closing, k, c, "Item excluído"); break; }
    case "upC": mv(h.closing, i, i-1); break;
    case "clFromProc": { const t = d.blocks[i].tasks[j], p = t.proc && procById(t.proc); if (!p || !p.checklist.length) { toast("Esta instrução não tem checklist.", {tipo:"erro"}); return; } t.checklist = p.checklist.slice(); toast("Checklist da instrução copiado", {tipo:"ok"}); break; }
    case "copyDay": {
      const src = dayById($("#copysrc").value); if (!src) return;
      if (d.blocks.length && !await confirmar({titulo:`Trocar a rotina de ${d.name.toLowerCase()}?`, texto:`Ela será substituída por uma cópia de ${src.name.toLowerCase()}. O histórico já registrado é mantido.`, ok:"Trocar"})) return;
      const c = clone(src); Object.assign(d, {focus:c.focus, goal:c.goal, priorities:c.priorities, active:true, blocks:c.blocks.map(b => ({...b, id:uid(), tasks:b.tasks.map(t => ({...t, id:uid()}))}))}); toast("Rotina copiada", {tipo:"ok"}); break;
    }
  }
  gravar(); atualizar();
}
/* dados antigos guardados só neste aparelho */
function migrationCardHTML(){
  if (!conn()) return "";
  const l = localHousesWithData(), casa = H().remote.casa; if (!l.length || (l.every(({h}) => (h.migrado || {})[casa]) && rotaAtual().v !== "gestao")) return "";
  return cartao("Dados antigos deste aparelho", `<div class="lista">${l.map(({h, dias}) => { const m = (h.migrado || {})[casa]; return `<div class="li"><span class="tx"><b>${esc(h.name)}</b><small>${plural(dias, "dia com marcações", "dias com marcações")}${m ? ` · enviado em ${esc(dhm(m.em))}` : ""}</small></span>${btn(m ? "Enviar de novo" : "Enviar para a equipe", `data-act="mig-send" data-id="${esc(h.id)}"`, {cls:"pq " + (m ? "" : "pri"), ic:"upload"})}</div>`; }).join("")}</div>`, {k:"mig", sobre:"Marcações feitas antes da base compartilhada. O envio só acrescenta o que ainda não existe: nada é duplicado nem apagado daqui."});
}
async function sendLocalData(hid, b){
  const local = DB.houses.find(h => h.id === hid), R = DB.records[hid] || {}, keys = Object.keys(R); if (!local || !keys.length) return;
  if (!await confirmar({titulo:"Enviar os dados antigos?", texto:`As marcações de ${plural(keys.length, "dia", "dias")} de “${local.name}” vão para a base de “${H().name}”. Só é acrescentado o que ainda não existe, e nada é apagado deste aparelho.`, ok:"Enviar"})) return;
  const tot = {enviadas:0, jaExistiam:0, foraDaRotina:0, observacoes:0}; ocupado(b, true);
  try {
    for (let i = 0; i < keys.length; i += 300) { const parte = {}; keys.slice(i, i + 300).forEach(k => parte[k] = R[k]); const r = await call("POST", "/migrar", {legado:parte, origem:local.name}); for (const x of Object.keys(tot)) tot[x] += r[x] || 0; }
    const ant = (local.migrado || {})[H().remote.casa] || {}; (local.migrado ||= {})[H().remote.casa] = {em:Date.now(), enviadas:(ant.enviadas || 0) + tot.enviadas}; persist();
    toast(`${plural(tot.enviadas, "marcação nova enviada", "marcações novas enviadas")}${tot.observacoes ? `, ${plural(tot.observacoes, "observação", "observações")}` : ""}${tot.jaExistiam ? `, ${tot.jaExistiam} já existiam` : ""}${tot.foraDaRotina ? `, ${tot.foraDaRotina} não correspondem a esta rotina` : ""}.`, {tipo:"ok"});
    Object.values(DB.exec[H().id] || {}).forEach(x => x.rev = -1); if (S.hist) S.hist.velho = true; await pull(); carregarHist(true);
  } catch(e) { toast("Não foi enviado: " + e.message, {tipo:"erro"}); }
  ocupado(b, false); atualizar();
}
