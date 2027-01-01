/* ---------- entrada: boas-vindas, entrar, convite, criar e recuperar ---------- */
const entrada = (t, corpo, {sub = "", volta = null, largo = false} = {}) => ({entrada:true, t, html:`<div class="porta ${largo ? "largo" : ""}"><div class="porta-m"><img src="${LOGO}" alt="Gisele Oliveira, Gestora de Organização Alto Padrão" width="660" height="660"><p>Rotina de organização e manutenção residencial</p></div><div class="porta-c"><div class="porta-i">${volta !== null ? `<a class="btn leve pq volta" href="#/${volta}" data-nav="${volta}">${icon("left", "p")}Voltar</a>` : ""}<h1>${esc(t)}</h1>${sub ? `<p class="porta-s">${sub}</p>` : ""}${corpo}</div></div></div>`});
const erroForm = id => `<div id="${id}" role="alert"></div>`;
const mostraErro = (id, msg) => { const e = $("#" + id); if (e) { e.innerHTML = msg ? `<p class="erro-c">${icon("alert", "p")}${esc(msg)}</p>` : ""; if (msg) e.scrollIntoView({block:"nearest"}); } else if (msg) toast(msg, {tipo:"erro"}); };
const voltaCasa = () => conn() ? "gestao/residencias" : "";
function telaBoasVindas(){
  const locais = localHousesWithData(), exp = DB.houses.find(h => h.remote);
  return entrada("ROTINA GERAL", `<div class="porta-b">${link("Entrar", exp ? "entrar/" + exp.remote.casa : "entrar", {cls:"pri gr larg"})}${link("Criar uma residência", "criar", {cls:"gr larg"})}</div>
    <div class="caixa">${icon("recado")}<div><b>Recebeu um convite?</b><p>Abra o link enviado pela responsável. Ele leva direto à criação do seu PIN.</p></div></div>
    ${instalarHTML()}${locais.length ? `<div class="caixa">${icon("upload")}<div><b>Há marcações antigas neste aparelho</b><p>${locais.map(x => `${esc(x.h.name)}: ${plural(x.dias, "dia", "dias")}`).join("; ")}. Elas continuam guardadas aqui e podem ser enviadas depois que você entrar.</p></div></div>` : ""}`, {sub:"Entre com o código da residência e o seu PIN."});
}
function telaEntrar(casa){
  const L = S.login || {}, cod = casa || L.casa || (DB.houses.find(h => h.remote) || {remote:{}}).remote.casa || "";
  if (!L.usuarios || (casa && L.casa !== cleanCode(casa))) {
    return {...entrada("Entrar", `<form data-form="casa">${campo("Código da residência", ent("lg-casa", fmtCode(cod), `autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH-JKLM" maxlength="14"`), {ajuda:"São 12 letras e números. A responsável encontra o código em Gestão."})}${erroForm("lg-e")}${btn("Continuar", "", {cls:"pri gr larg", tipo:"submit"})}</form>`, {volta:voltaCasa()}), depois(novo){ if (novo && cleanCode(cod).length === 12 && casa) loginStep(); }};
  }
  const u = L.usuarios.find(x => x.id === L.u);
  return entrada(u ? "Olá, " + u.nome.split(" ")[0] : "Quem é você?", u ? `<form data-form="pin"><input type="text" name="username" autocomplete="username" value="${esc(u.nome)}" hidden>${campo("Seu PIN", entPIN("lg-pin", "current-password", "autofocus"))}${erroForm("lg-e")}${btn("Entrar", "", {cls:"pri gr larg", tipo:"submit"})}</form>
      <div class="acoes" style="justify-content:space-between;margin-top:14px">${btn("Não sou eu", `data-act="lg-trocar"`, {cls:"leve pq"})}${btn("Esqueci o PIN", `data-act="esqueci"`, {cls:"leve pq"})}</div>`
    : `<div class="lista quem">${L.usuarios.map(x => `<button class="li" data-act="lg-u" data-id="${esc(x.id)}">${avatar(x.nome, x.id, "m")}<span class="tx"><b>${esc(x.nome)}</b></span>${icon("right", "p")}</button>`).join("") || vazio("user", "Ninguém criou o PIN ainda", "Use o link de convite enviado pela responsável.")}</div>${btn("Usar outro código", `data-act="lg-casa"`, {cls:"leve pq"})}`, {sub:esc(L.residencia), volta:voltaCasa()});
}
function telaConvite(casa, codigo){
  if (!S.invite || S.invite.casa !== casa || S.invite.codigo !== codigo) { S.invite = {casa, codigo}; loadInvite(casa, codigo); }
  const I = S.invite;
  if (I.erro) return entrada("Convite", `<div class="caixa cor">${icon("alert")}<div><p>${esc(I.erro)}</p></div></div><div class="porta-b">${I.rede ? btn("Tentar de novo", `data-act="cv-rec"`, {cls:"pri gr larg"}) : ""}${link("Já tenho PIN: entrar", "entrar", {cls:"gr larg"})}</div>`);
  if (!I.nome) return entrada("Convite", ossos(3, 24), {sub:"Conferindo o convite…"});
  return entrada("Olá, " + I.nome.split(" ")[0], `<form data-form="convite"><input type="text" name="username" autocomplete="username" value="${esc(I.nome)}" hidden><div class="duas">${campo("Crie o seu PIN", entPIN("cv-pin"))}${campo("Repita o PIN", entPIN("cv-pin2"))}</div><p class="ajuda">São 6 números. Evite datas de aniversário e sequências como 123456.</p>${erroForm("cv-e")}${btn("Criar PIN e entrar", "", {cls:"pri gr larg", tipo:"submit"})}</form>`, {sub:`Este é o seu acesso à rotina de ${esc(I.residencia)}${I.papel === "admin" ? ", como administradora" : ""}.`});
}
function telaCriar(){
  const locais = DB.houses.filter(h => !h.remote && (h.days || []).some(d => (d.blocks || []).length) && !DB.needsName), dias = id => (localHousesWithData().find(y => y.h.id === id) || {}).dias || 0, base = S.crBase || "", A = S.arquivo;
  const op = (v, t, s, attrs = "") => `<label class="opcao"><input type="radio" name="cr-base" value="${esc(v)}" ${base === v ? "checked" : ""} ${attrs}><span><b>${esc(t)}</b><small>${esc(s)}</small></span></label>`;
  return entrada("Criar residência", `<form data-form="criar">${campo("Nome da residência", ent("cr-nome", "", `maxlength="80" autocomplete="off" placeholder="Ex.: Casa Jardins"`))}${campo("Seu nome", ent("cr-adm", "", `maxlength="40" autocomplete="name"`))}<div class="duas">${campo("Crie um PIN", entPIN("cr-pin"))}${campo("Repita o PIN", entPIN("cr-pin2"))}</div>
    ${S.needKey ? campo("Código de ativação", ent("cr-chave", "", `autocomplete="off"`), {ajuda:"Peça à Gisele Oliveira."}) : ""}
    <div class="campo"><span>Rotina inicial</span>${op("", "Rotina modelo", "Rotina residencial completa, com instruções, para ajustar depois.")}${op("vazia", "Começar em branco", "Você monta os blocos e as atividades.")}${connHouses().filter(h => DB.auth[h.id].eu.papel === "admin").map(h => op("r:" + h.id, "Copiar de " + h.name, "Mesma rotina e instruções, sem os registros.")).join("")}${locais.map(h => op(h.id, "Usar a rotina de " + h.name, `Salva neste aparelho${dias(h.id) ? `. ${plural(dias(h.id), "dia de marcações também será enviado", "dias de marcações também serão enviados")}` : ""}.`)).join("")}${A ? op("arq", "Arquivo: " + A.nome, plural(A.n, "atividade", "atividades")) : ""}${btn(A ? "Escolher outro arquivo" : "Usar um arquivo de rotina", `data-act="import"`, {cls:"leve pq", ic:"upload"})}</div>
    ${erroForm("cr-e")}${btn("Criar residência", "", {cls:"pri gr larg", tipo:"submit"})}</form>`, {sub:"Você será a administradora: monta a rotina, convida a equipe e aprova as atividades.", volta:voltaCasa(), largo:true});
}
function telaRecuperar(casa){
  return entrada("Criar um novo PIN", `<form data-form="recuperar">${campo("Código da residência", ent("rc-casa", fmtCode(cleanCode(casa || (S.login || {}).casa || "")), `autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="14"`))}${campo("Código de recuperação", ent("rc-cod", "", `autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="19"`))}<div class="duas">${campo("Novo PIN", entPIN("rc-pin"))}${campo("Repita o PIN", entPIN("rc-pin2"))}</div>${erroForm("rc-e")}${btn("Salvar o novo PIN", "", {cls:"pri gr larg", tipo:"submit"})}</form>
    <div class="caixa" style="margin-top:20px">${icon("duvida")}<div><b>Não tem o código?</b><p>Peça a uma administradora da casa um novo convite: ela abre Gestão, Equipe, e escolhe “Redefinir o PIN”.</p></div></div>`, {sub:"O código de recuperação é o que a administradora guardou ao criar a residência ou em Minha conta.", volta:casa ? "entrar/" + casa : "entrar"});
}
const pinsOk = (a, b, err) => { if (!/^\d{6}$/.test(a)) { mostraErro(err, "O PIN deve ter 6 números."); return false; } if (/^(\d)\1{5}$|^(012345|123456|234567|345678|456789|987654|876543|765432|654321|543210)$/.test(a)) { mostraErro(err, "Este PIN é fácil de adivinhar. Escolha outro."); return false; } if (a !== b) { mostraErro(err, "Os dois PINs não são iguais."); return false; } return true; };
function adoptSession(casa, token, eu, nomeResid){
  let h = DB.houses.find(x => x.remote && x.remote.casa === casa);
  if (!h) {
    const only = DB.houses[0];
    if (DB.needsName && DB.houses.length === 1 && !Object.keys(DB.records[only.id] || {}).length) { DB.houses = []; delete DB.records[only.id]; }
    h = blankHouse(nomeResid || "Residência"); h.id = "r_" + casa; h.remote = {casa, rev:-1};
    DB.houses = DB.houses.filter(x => x.id !== h.id); DB.houses.push(h);
  }
  delete DB.needsName; DB.auth[h.id] = {token, eu}; DB.current = h.id; S.online = true; S.login = null; S.hist = null; S.primeira = false; persist();
  return h;
}
const telaInicial = () => { const p = PREF.inicio || (isAdm() ? "inicio" : "rotina"); return p === "rotina" && allTasks(weekdayId(todayISO()), todayISO()).length ? "dia/" + weekdayId(todayISO()) : ""; };
async function aposEntrar(msg){ setDate(todayISO()); S.leu = {}; await pull(); flush(); go(telaInicial()); if (msg) toast(msg, {tipo:"ok"}); }
async function loginStep(b){
  const casa = cleanCode($("#lg-casa").value); mostraErro("lg-e", "");
  if (casa.length !== 12) { mostraErro("lg-e", "O código da residência tem 12 letras e números."); return; }
  ocupado(b, true);
  try { const r = await call("GET", `/usuarios?casa=${casa}`, undefined, {anon:true}); S.login = {casa, residencia:r.residencia, usuarios:r.usuarios, u:r.usuarios.length === 1 ? r.usuarios[0].id : null}; if (rotaAtual().a && cleanCode(rotaAtual().a) !== casa) history.replaceState(null, "", "#/entrar/" + casa); ultimaRota = ""; route(); }
  catch(e) { ocupado(b, false); mostraErro("lg-e", e.message); }
}
async function loginGo(b){
  const L = S.login, pin = $("#lg-pin").value.trim(); mostraErro("lg-e", "");
  if (!/^\d{6}$/.test(pin)) { mostraErro("lg-e", "O PIN tem 6 números."); return; }
  ocupado(b, true);
  try { const r = await call("POST", "/entrar", {casa:L.casa, usuario:L.u, pin}, {anon:true}); adoptSession(r.casa, r.token, r.eu, r.residencia); await aposEntrar(); }
  catch(e) { ocupado(b, false); mostraErro("lg-e", e.message); const i = $("#lg-pin"); if (i) { i.value = ""; i.focus(); } }
}
async function loadInvite(casa, codigo){
  const I = S.invite;
  try { Object.assign(I, await call("GET", `/convite?casa=${encodeURIComponent(casa)}&codigo=${encodeURIComponent(codigo)}`, undefined, {anon:true})); } catch(e) { I.erro = e.message; I.rede = e.offline || e.status >= 500; }
  if (S.invite === I && rotaAtual().v === "convite") { ultimaRota = ""; route(); }
}
async function inviteGo(b){
  const I = S.invite, pin = $("#cv-pin").value.trim(); mostraErro("cv-e", ""); if (!pinsOk(pin, $("#cv-pin2").value.trim(), "cv-e")) return;
  ocupado(b, true);
  try { const r = await call("POST", "/convite", {casa:I.casa, codigo:I.codigo, pin}, {anon:true}); adoptSession(r.casa, r.token, r.eu, r.residencia); S.invite = null; await aposEntrar("PIN criado"); }
  catch(e) { ocupado(b, false); mostraErro("cv-e", e.message); }
}
async function createResidence(b){
  const v = id => (($(id) || {}).value || "").trim(), nome = v("#cr-nome"), adm = v("#cr-adm"), pin = v("#cr-pin"), chave = v("#cr-chave"); mostraErro("cr-e", "");
  if (nome.length < 2) { mostraErro("cr-e", "Informe o nome da residência."); return; }
  if (adm.length < 2) { mostraErro("cr-e", "Informe o seu nome."); return; }
  if (!pinsOk(pin, v("#cr-pin2"), "cr-e")) return;
  const base = ($('input[name="cr-base"]:checked') || {}).value || "", local = base && !base.startsWith("r:") && DB.houses.find(h => h.id === base && !h.remote), copia = base.startsWith("r:") && DB.houses.find(h => h.id === base.slice(2));
  const h = base === "arq" && S.arquivo ? clone(S.arquivo.r) : base === "vazia" ? blankHouse(nome) : local || copia ? normalizeHouse(clone(local || copia)) : houseFromSeed(nome);
  h.name = nome; delete h.remote; delete h.migrado; if (copia || base === "arq") { h.extras = []; h.days.forEach(d => d.blocks.forEach(x => x.tasks.forEach(t => delete t.resp))); }
  ocupado(b, true);
  try {
    const r = await call("POST", "/residencia", {nome, adminNome:adm, pin, tz:h.tz, chave, rotina:routineOf(h), legado:local ? DB.records[local.id] || {} : {}}, {anon:true});
    h.id = "r_" + r.casa; h.remote = {casa:r.casa, rev:-1}; DB.houses = DB.houses.filter(x => x.id !== h.id); DB.houses.push(h); DB.auth[h.id] = {token:r.token, eu:r.eu};
    if (local) (local.migrado ||= {})[r.casa] = {em:Date.now()};
    DB.current = h.id; delete DB.needsName; S.online = true; S.needKey = false; S.arquivo = null; S.crBase = ""; S.hist = null; setDate(todayISO()); persist();
    await pull(); go("gestao/equipe"); if (r.recuperacao) setTimeout(() => folhaRecuperacao(r.recuperacao, true), 80);
  } catch(e) { ocupado(b, false); if (e.status === 403 && /ativação/i.test(e.message) && !S.needKey) { S.needKey = true; atualizar(); } mostraErro("cr-e", e.message); }
}
async function recuperarGo(b){
  const casa = cleanCode($("#rc-casa").value), codigo = cleanCode($("#rc-cod").value), pin = $("#rc-pin").value.trim(); mostraErro("rc-e", "");
  if (casa.length !== 12) { mostraErro("rc-e", "O código da residência tem 12 letras e números."); return; }
  if (codigo.length !== 16) { mostraErro("rc-e", "O código de recuperação tem 16 letras e números."); return; }
  if (!pinsOk(pin, $("#rc-pin2").value.trim(), "rc-e")) return;
  ocupado(b, true);
  try { const r = await call("POST", "/recuperar", {casa, codigo, pin}, {anon:true}); adoptSession(r.casa, r.token, r.eu, r.residencia); await aposEntrar("Novo PIN criado"); setTimeout(() => folhaRecuperacao(r.recuperacao), 80); }
  catch(e) { ocupado(b, false); mostraErro("rc-e", e.message); }
}
function folhaRecuperacao(codigo, nova){
  const c = fmtCode(codigo); S.recTexto = `ROTINA GERAL · ${H().name}\nCódigo da residência: ${fmtCode(H().remote.casa)}\nCódigo de recuperação: ${c}\n\nGuarde em local seguro. Ele permite criar um novo PIN de administradora e vale uma única vez.`;
  folha("Guarde o seu código de recuperação", `<p style="color:var(--tinta2)">Se você esquecer o PIN, é com este código que volta a entrar. Ele aparece só agora, vale uma vez e substitui qualquer código anterior.</p>${codigoHTML(c, "o código")}<p class="ajuda">Anote em papel ou salve fora deste celular. Não envie para ninguém.</p>`, {tipo:"dialogo", nome:"recuperacao", fixo:true, sub:nova ? "Residência criada" : "", pe:`${btn("Baixar em arquivo", `data-act="rec-baixar"`, {ic:"download"})}${btn("Já guardei", `data-act="fechar"`, {cls:"pri"})}`});
}

/* ---------- minha conta ---------- */
TELAS.conta = function(){
  const eu = me(), a = DB.auth[H().id], adm = isAdm();
  const lin = (ic, t, s, b) => `<div class="li"><span class="ico-q">${icon(ic)}</span><span class="tx"><b>${esc(t)}</b><small>${esc(s)}</small></span>${b}</div>`;
  return {t:"Minha conta", html:`${cab("Minha conta")}<div class="ini"><div class="col">
    <section class="cartao eu" data-k="eu">${avatar(eu.nome, eu.id, "g")}<div><h2>${esc(eu.nome)}</h2><p class="mudo">${papelNome(eu.papel)} em ${esc(H().name)}</p></div></section>
    ${cartao("Segurança", `<div class="lista">${lin("lock", "PIN", eu.pinEm ? "Alterado " + quando(eu.pinEm) : "6 números, só você sabe", btn("Trocar", `data-act="pin-trocar"`, {cls:"pq"}))}${adm ? lin("chave", "Código de recuperação", eu.recuperacaoEm ? "Gerado " + quando(eu.recuperacaoEm) : "Ainda não foi criado", btn(eu.recuperacaoEm ? "Gerar outro" : "Criar agora", `data-act="rec-gerar"`, {cls:"pq " + (eu.recuperacaoEm ? "" : "pri")})) : ""}${lin("telefone", "Outros aparelhos", "Encerra o seu acesso em todos, menos neste", btn("Sair dos outros", `data-act="sair-outros"`, {cls:"pq"}))}</div>`, {k:"sg"})}
    ${btn("Sair deste aparelho", `data-act="logout"`, {cls:"per", ic:"sair"})}</div>
    <div class="col">${cartao("Aparência", temaSeg(), {k:"ap"})}
    ${cartao("Ao abrir o aplicativo", segs([["inicio", "Início"], ["rotina", "Rotina de hoje"]], PREF.inicio || (adm ? "inicio" : "rotina"), "data-inicio", "Tela de abertura"), {k:"ab"})}
    ${cartao("Aplicativo", `<div class="lista">${lin("spark", "Versão " + APP_VERSION, S.newVersion ? "Há uma versão nova" : "ROTINA GERAL, Gisele Oliveira", btn(S.newVersion ? "Atualizar" : "Procurar atualização", `data-act="${S.newVersion ? "update" : "checkupd"}"`, {cls:"pq"}))}${isStandalone() ? "" : lin("telefone", "Instalar na tela inicial", "Abre em tela cheia e sem internet", btn("Instalar", `data-act="install"`, {cls:"pq"}))}</div>`, {k:"app"})}</div></div>`};
};
async function trocarPIN(b){
  const at = $("#pt-a").value.trim(), novo = $("#pt-n").value.trim(); mostraErro("pt-e", "");
  if (!/^\d{6}$/.test(at)) { mostraErro("pt-e", "Digite o PIN atual."); return; } if (!pinsOk(novo, $("#pt-n2").value.trim(), "pt-e")) return;
  ocupado(b, true);
  try { const r = await call("POST", "/sessao", {op:"pin", atual:at, novo}); Object.assign(DB.auth[H().id], {token:r.token, eu:r.eu}); persist(); fechar(); atualizar(); toast("PIN alterado. Os outros aparelhos vão pedir o novo PIN.", {tipo:"ok"}); }
  catch(e) { ocupado(b, false); mostraErro("pt-e", e.message); }
}
async function comPIN(op, fn){
  const pin = await perguntar({...op, rotulo:"Seu PIN", tipo:"pin", erro:"O PIN tem 6 números."}); if (!pin) return;
  try { await fn(pin); } catch(e) { toast(e.message, {tipo:"erro"}); }
}
async function sair(){
  const n = pendingCount();
  if (!await confirmar({titulo:"Sair deste aparelho?", texto:n ? `${plural(n, "registro ainda não foi enviado", "registros ainda não foram enviados")}. Se você sair agora, ${n === 1 ? "ele continua guardado" : "eles continuam guardados"} neste aparelho e só ${n === 1 ? "será enviado" : "serão enviados"} quando alguém entrar de novo nesta residência por aqui.` : "Para voltar, você vai precisar do código da residência e do seu PIN.", ok:"Sair", perigo:n > 0})) return;
  delete DB.auth[H().id]; const o = connHouses()[0]; if (o) DB.current = o.id; S.hist = null; S.primeira = false; persist(); selo(); go(""); toast("Você saiu deste aparelho");
}
