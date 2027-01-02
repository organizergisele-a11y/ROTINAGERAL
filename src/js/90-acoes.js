/* ---------- ações: um só ponto trata os toques, pelo nome em data-act ---------- */
function goDate(iso){ if (!ehData(iso)) return; setDate(iso); const r = rotaAtual(); if (r.v === "painel") atualizar(); else { const novo = "#/dia/" + weekdayId(iso); if (location.hash === novo) { fecharTudo(); atualizar(); window.scrollTo(0, 0); } else go(novo); } pull(); }
const meuUsuario = id => resid().usuarios.find(u => u.id === id);
const formEnvia = {casa:loginStep, pin:loginGo, convite:inviteGo, criar:createResidence, recuperar:recuperarGo, proc:() => procSave($("#pe-form").dataset.id), central:cenSalvar};
const ACOES = {
  fechar:() => fechar(), buscar:abrirBusca, perfil:menuPerfil, casas:menuCasas, mais:folhaMais, atalhos(){ fecharTudo(); folhaAtalhos(); },
  avisos:b => telaPequena() ? go("avisos") : menuAvisos(b),
  lateral(){ const f = document.documentElement.dataset.lateral !== "fechada"; document.documentElement.dataset.lateral = f ? "fechada" : "aberta"; pref("lateral", f ? "fechada" : "aberta"); },
  grupo(b){ const g = b.dataset.g, ab = b.getAttribute("aria-expanded") === "true"; if (document.documentElement.dataset.lateral === "fechada" || !matchMedia("(min-width:1080px)").matches) { if (g === "gestao") go("gestao"); return; } pref("grupos", {...(PREF.grupos || {}), [g]:!ab}); desenhar($("#lateral"), lateralHTML()); },
  "tema-troca"(){ fecharTudo(); temaAplicar(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro"); atualizar(); },
  /* rotina do dia */
  pending(){ S.soPendentes = !S.soPendentes; atualizar(); }, mine(){ S.soMinhas = !S.soMinhas; atualizar(); }, atrasadas(){ S.soAtrasadas = !S.soAtrasadas; atualizar(); },
  "sem-filtro"(){ S.soPendentes = S.soMinhas = S.soAtrasadas = false; atualizar(); },
  "ver-atrasadas"(){ S.soAtrasadas = true; S.soPendentes = S.soMinhas = false; goDate(todayISO()); },
  expand(){ blocksOf(weekdayId(S.date)).forEach(b => S.closed[chBloco(b.id)] = false); atualizar(); }, collapse(){ blocksOf(weekdayId(S.date)).forEach(b => S.closed[chBloco(b.id)] = true); atualizar(); },
  prevday:() => goDate(addDays(S.date, -1)), nextday:() => goDate(addDays(S.date, 1)), today:() => goDate(todayISO()),
  hidefrase(){ S.hideFrase = true; try { sessionStorage.setItem(KEY + ".frase", todayISO()); } catch(e) {} atualizar(); },
  print:() => window.print(), "imprimir-pagina":() => window.print(), export:b => relatorio("dia", S.date, b),
  "extra-new"(){ if (!isAdm()) return; fecharTudo(); extraSheet(); }, "extra-save":extraSave,
  async "extra-del"(b){ const x = H().extras.find(e => e.id === b.dataset.id); if (!x || !await confirmar({titulo:"Excluir esta atividade extra?", texto:`“${x.t}” sai da rotina de ${dm(x.data)}. Os registros já feitos continuam no histórico.`, ok:"Excluir", perigo:true})) return; H().extras = H().extras.filter(e => e.id !== x.id); gravar(); fecharTudo(); atualizar(); toast("Atividade extra excluída", {acao:{rotulo:"Desfazer", fn:() => { H().extras.push(x); gravar(); atualizar(); }}}); },
  "proc-leu"(){ const t = tarefaAberta(); if (t) { S.leu[dataT() + t.id] = true; const c = camadaAberta("proc"); if (c) fechar(c); toast("Leitura confirmada", {tipo:"ok"}); renderTaskSheet(); } },
  "ver-foto"(b){ photoURL(JSON.parse(b.dataset.ph)).then(openViewer).catch(() => toast("Foto indisponível. Confira a internet.", {tipo:"erro"})); },
  /* início e acompanhamento */
  "at-tudo"(){ S.atTudo = true; atualizar(); }, "exec-tabela"(){ S.execTabela = !S.execTabela; atualizar(); }, "hist-recarregar"(){ S.hist = null; atualizar(); carregarHist(true); },
  "sem-instalar"(){ pref("semInstalar", true); atualizar(); }, "fila-comecar"(){ const x = fila()[0]; if (x) openTask(x.t.id, x.data, {daFila:true}); },
  "painel-limpar"(){ Object.assign(S.painel, {u:"", amb:"", st:"", q:""}); atualizar(); },
  "rel-dia":b => relatorio("dia", $("#rl-dia").value, b), "rel-semana":b => relatorio("semana", $("#rl-sem").value, b), csv:exportCSV,
  "rel-imprimir"(){ const d = $("#rl-dia").value; if (!ehData(d)) return toast("Escolha uma data válida.", {tipo:"erro"}); goDate(d); setTimeout(() => window.print(), 500); },
  /* conexão e atualização */
  retry(){ S.online = navigator.onLine !== false; S.falhas = 0; toast("Tentando conectar…"); flush(); pull(); if (H().remote && H().remote.dirty) pushRoutine(); },
  update:applyUpdate, async checkupd(b){ ocupado(b, true); const ok = await checkUpdate(false); ocupado(b, false); toast(ok === false ? "Não foi possível verificar agora. Confira a internet." : S.newVersion ? `A versão ${S.newVersion} está disponível` : "Você já está na versão mais recente", {tipo:ok === false ? "erro" : "ok"}); atualizar(); }, install(){ fecharTudo(); doInstall(); },
  "cf-minha":() => resolveConflict("minha"), "cf-juntar":() => resolveConflict("juntar"), "cf-dela":() => resolveConflict("dela"),
  /* residências e gestão */
  "house-use"(b){ const x = DB.houses.find(h => h.id === b.dataset.id); if (!x) return; fecharTudo({semHist:false}); if (x.id !== DB.current) { DB.current = x.id; S.hist = null; S.versoes = S.erros = null; S.primeira = false; S.painel = {u:"", amb:"", st:"", q:"", ord:"", desc:false}; setDate(todayISO()); persist(); selo(); pull(); } go(telaInicial()); toast(x.name); },
  async "house-del"(b){ const x = DB.houses.find(y => y.id === b.dataset.id), n = DB.queue.filter(a => a.hid === b.dataset.id).length; if (!x || !await confirmar({titulo:`Remover ${x.name} deste aparelho?`, texto:`Os dados continuam no servidor: para voltar, entre de novo com o código e o PIN.${n ? `\nAtenção: ${plural(n, "registro ainda não foi enviado e será perdido", "registros ainda não foram enviados e serão perdidos")}.` : ""}`, ok:"Remover", perigo:true})) return;
    DB.houses = DB.houses.filter(y => y.id !== x.id); for (const k of ["records", "auth", "exec", "notif", "resid", "sum"]) delete DB[k][x.id]; DB.queue = DB.queue.filter(a => a.hid !== x.id); if (DB.current === x.id) DB.current = (connHouses()[0] || DB.houses[0]).id; S.hist = null; persist(); atualizar(); toast("Residência removida deste aparelho"); },
  async rename(){ fecharTudo(); const h = H(), n = await perguntar({titulo:"Nome da casa", rotulo:"Nome da casa ou do cliente", valor:h.name, minimo:2, erro:"Informe o nome da casa."}); if (n) { h.name = n; gravar(); atualizar(); toast("Nome atualizado", {tipo:"ok"}); } },
  async "cfg-save"(b){ const tz = $("#cfg-tz").value, ret = +$("#cfg-ret").value, R = resid(); if (ret < (R.retencaoDias || 180) && !await confirmar({titulo:`Guardar as fotos só por ${ret} dias?`, texto:`As fotos com mais de ${ret} dias serão apagadas do servidor, e isso não pode ser desfeito. Os registros continuam no histórico.`, ok:"Diminuir o prazo", perigo:true})) return; ocupado(b, true); try { await call("PUT", "/residencia", {tz, retencaoDias:ret}); R.tz = tz; R.retencaoDias = ret; if (H().tz !== tz) { H().tz = tz; touch(); } persist(); toast("Configurações salvas", {tipo:"ok"}); } catch(e) { toast(e.message, {tipo:"erro"}); } ocupado(b, false); },
  async "frases-reset"(){ if (!await confirmar({titulo:"Restaurar as frases originais?", texto:"As 31 frases atuais serão trocadas pelas originais do aplicativo.", ok:"Restaurar"})) return; const antes = H().frases.slice(); H().frases = SEED.frases.slice(); gravar(); atualizar(); toast("Frases originais restauradas", {acao:{rotulo:"Desfazer", fn:() => { H().frases = antes; gravar(); atualizar(); }}}); },
  async "export-house"(){ const {remote, ...h} = H(); await shareFile(new File([JSON.stringify({type:"rotina-geral/casa", v:3, exported:Date.now(), house:h})], `Rotina_${slug(h.name)}.json`, {type:"application/json"}), `Rotina · ${h.name}`, "Arquivo da rotina salvo"); },
  import:() => $("#filein").click(), backup:baixarBackup, "versoes-rec"(){ S.versoes = null; atualizar(); }, "versao-rest":b => restaurarVersao(+b.dataset.rev, +b.dataset.em, b), saude(){ verificarSaude(); carregarErros(); }, "mig-send":b => sendLocalData(b.dataset.id, b),
  /* equipe */
  "nova-pessoa"(){ fecharTudo(); novaPessoa(); }, "usr-menu":b => menuUsuario(b, b.dataset.id),
  "usr-criar"(b){ const n = $("#nu-nome").value.trim(); if (n.length < 2) { toast("Informe o nome da pessoa.", {tipo:"erro"}); $("#nu-nome").focus(); return; } userOp({op:"criar", nome:n, papel:$('input[name="nu-papel"]:checked').value}, "", b); },
  async "usr-convite"(b){ const u = meuUsuario(b.dataset.id); fecharTudo(); if (!u.pendente && !await confirmar({titulo:`Redefinir o PIN de ${u.nome}?`, texto:"O PIN atual deixa de funcionar na hora, em todos os aparelhos, e a pessoa cria outro pelo link que você vai enviar.", ok:"Gerar convite"})) return; userOp({op:"convite", id:u.id}); },
  async "usr-nome"(b){ const u = meuUsuario(b.dataset.id); fecharTudo(); const n = await perguntar({titulo:"Mudar o nome", rotulo:"Nome", valor:u.nome, minimo:2, erro:"Informe o nome."}); if (n && n !== u.nome) userOp({op:"renomear", id:u.id, nome:n}, "Nome atualizado"); },
  async "usr-papel"(b){ const u = meuUsuario(b.dataset.id), adm = u.papel === "admin"; fecharTudo(); if (await confirmar({titulo:`Tornar ${u.nome} ${adm ? "colaboradora" : "administradora"}?`, texto:`${adm ? "A pessoa deixa de editar a rotina, aprovar atividades e convidar pessoas." : "A pessoa passa a editar a rotina, aprovar atividades, exportar registros e convidar outras pessoas."} Ela vai precisar entrar de novo com o PIN.`, ok:"Mudar o perfil"})) userOp({op:"papel", id:u.id, papel:adm ? "colaboradora" : "admin"}, "Perfil atualizado"); },
  async "usr-off"(b){ const u = meuUsuario(b.dataset.id); fecharTudo(); if (await confirmar({titulo:`Desativar o acesso de ${u.nome}?`, texto:"A pessoa perde o acesso na hora. O histórico dela é mantido, e você pode reativar quando quiser.", ok:"Desativar", perigo:true})) userOp({op:"desativar", id:u.id}, "Acesso desativado"); },
  "usr-on":b => userOp({op:"ativar", id:b.dataset.id}, "Acesso reativado"), "convite-copiar":() => copiar(S.convite, "Convite copiado. Cole na conversa com a pessoa"),
  /* entrada e conta */
  "lg-casa"(){ S.login = null; ultimaRota = ""; go("entrar"); }, "lg-u"(b){ S.login.u = b.dataset.id; ultimaRota = ""; route(); }, "lg-trocar"(){ S.login.u = null; ultimaRota = ""; route(); }, "cv-rec"(){ S.invite = null; route(); },
  esqueci(){ const casa = S.login && S.login.casa; folha("Esqueci o PIN", `<p style="color:var(--tinta2)">Peça a uma administradora da casa para abrir Gestão, Equipe, e escolher “Redefinir o PIN”. Você recebe um link e cria outro.</p><p style="color:var(--tinta2);margin-top:10px">Se você é a administradora e guardou o código de recuperação, use-o aqui.</p>`, {tipo:"dialogo", pe:`${btn("Fechar", `data-act="fechar"`)}<a class="btn pri" href="#/recuperar/${esc(casa || "")}" data-nav="recuperar/${esc(casa || "")}">Tenho o código</a>`}); },
  "pin-trocar"(){ folha("Trocar o PIN", `<form data-form="trocar">${campo("PIN atual", entPIN("pt-a", "current-password", "autofocus"))}<div class="duas">${campo("Novo PIN", entPIN("pt-n"))}${campo("Repita o novo PIN", entPIN("pt-n2"))}</div>${erroForm("pt-e")}</form>`, {tipo:"dialogo", nome:"pin", pe:`${btn("Cancelar", `data-act="fechar"`)}${btn("Trocar o PIN", `data-act="pin-salvar"`, {cls:"pri"})}`}); }, "pin-salvar":trocarPIN,
  "rec-gerar":() => comPIN({titulo:"Gerar código de recuperação", texto:"O código anterior, se houver, deixa de valer.", ok:"Gerar código"}, async pin => { const r = await call("POST", "/recuperacao", {pin}); me().recuperacaoEm = r.em; persist(); atualizar(); folhaRecuperacao(r.codigo); }),
  "rec-baixar":() => { download(new Blob([S.recTexto], {type:"text/plain;charset=utf-8"}), "Codigo_de_recuperacao_ROTINA_GERAL.txt"); toast("Arquivo salvo. Guarde em local seguro", {tipo:"ok"}); },
  "sair-outros":() => comPIN({titulo:"Sair dos outros aparelhos?", texto:"O seu acesso é encerrado em todos os outros celulares e computadores. Este continua conectado.", ok:"Sair dos outros"}, async pin => { const r = await call("POST", "/sessao", {op:"sair-outros", pin}); Object.assign(DB.auth[H().id], {token:r.token, eu:r.eu}); persist(); toast("Os outros aparelhos foram desconectados", {tipo:"ok"}); }),
  logout(){ fecharTudo(); sair(); },
  /* regras e instruções */
  "g-save":b => guideSave(b.dataset.id, b.dataset.sec), async "g-del"(b){ const h = H(), g = h.guides.find(x => x.id === b.dataset.id); if (!g || !await confirmar({titulo:`Excluir “${g.title}”?`, ok:"Excluir", perigo:true})) return; const i = h.guides.indexOf(g); h.guides = h.guides.filter(x => x !== g); gravar(); fecharTudo(); atualizar(); toast("Orientação excluída", {acao:{rotulo:"Desfazer", fn:() => { H().guides.splice(i, 0, g); gravar(); atualizar(); }}}); },
  "ver-regra"(b){ const g = H().guides.find(x => x.id === b.dataset.id); if (!g) return; S.regra = g.section; go("regras"); setTimeout(() => { const e = document.getElementById("g-" + g.id); if (e) e.scrollIntoView({block:"center"}); }, 60); },
  async "cat-new"(){ const n = await perguntar({titulo:"Nova categoria", rotulo:"Nome", minimo:2, ok:"Criar"}); if (!n) return; const id = "c" + uid(); H().instr.cats.push({id, nome:n, icon:"book", subs:[]}); gravar(); go("instrucoes/c/" + id); },
  "cat-menu"(b){ const d = `data-id="${esc(b.dataset.id)}"`; abrirMenu(b, `<div class="menu">${mi("plus", "Nova subcategoria", `data-act="sub-new" ${d}`)}${mi("edit", "Mudar nome e ícone", `data-act="cat-edit" ${d}`)}<hr>${mi("trash", "Excluir categoria", `data-act="cat-del" ${d}`, "", "per")}</div>`, {rotulo:"Opções da categoria"}); },
  "cat-edit"(b){ const c = catById(b.dataset.id); fecharTudo(); folha("Editar categoria", `${campo("Nome", ent("ct-n", c.nome, "autofocus"))}${campo("Ícone", sel("ct-i", ICON_CHOICES.map(n => [n, ICON_NOMES[n]]), c.icon))}`, {tipo:"dialogo", pe:`${btn("Cancelar", `data-act="fechar"`)}${btn("Salvar", `data-act="cat-save" data-id="${esc(c.id)}"`, {cls:"pri"})}`}); },
  "cat-save"(b){ const c = catById(b.dataset.id), n = $("#ct-n").value.trim(); if (n.length < 2) return toast("Informe o nome.", {tipo:"erro"}); c.nome = n; c.icon = $("#ct-i").value; gravar(); fechar(); atualizar(); toast("Categoria salva", {tipo:"ok"}); },
  async "cat-del"(b){ const c = catById(b.dataset.id); fecharTudo(); if (H().instr.procs.some(p => p.cat === c.id)) return toast("Mova ou exclua os procedimentos antes de excluir a categoria.", {tipo:"erro"}); if (!await confirmar({titulo:`Excluir a categoria “${c.nome}”?`, ok:"Excluir", perigo:true})) return; H().instr.cats = H().instr.cats.filter(x => x.id !== c.id); gravar(); go("instrucoes"); },
  async "sub-new"(b){ const c = catById(b.dataset.id); fecharTudo(); const n = await perguntar({titulo:"Nova subcategoria", rotulo:"Nome", minimo:2, ok:"Criar"}); if (!n) return; c.subs.push({id:"s" + uid(), nome:n}); gravar(); atualizar(); },
  "sub-edit"(b){ const c = H().instr.cats.find(x => x.subs.some(s => s.id === b.dataset.id)), s = c.subs.find(x => x.id === b.dataset.id); folha("Editar subcategoria", campo("Nome", ent("sb-n", s.nome, "autofocus")), {tipo:"dialogo", pe:`${btn("Excluir", `data-act="sub-del" data-id="${esc(s.id)}"`, {cls:"per"})}${btn("Salvar", `data-act="sub-save" data-id="${esc(s.id)}"`, {cls:"pri"})}`}); },
  "sub-save"(b){ const s = H().instr.cats.flatMap(c => c.subs).find(x => x.id === b.dataset.id), n = $("#sb-n").value.trim(); if (n.length < 2) return toast("Informe o nome.", {tipo:"erro"}); s.nome = n; gravar(); fechar(); atualizar(); },
  async "sub-del"(b){ const id = b.dataset.id, c = H().instr.cats.find(x => x.subs.some(s => s.id === id)); if (H().instr.procs.some(p => p.sub === id)) return toast("Mova os procedimentos antes de excluir a subcategoria.", {tipo:"erro"}); if (!await confirmar({titulo:"Excluir esta subcategoria?", ok:"Excluir", perigo:true})) return; c.subs = c.subs.filter(s => s.id !== id); gravar(); fecharTudo(); atualizar(); },
  "proc-new"(b){ S.newProc = {cat:b.dataset.cat, sub:b.dataset.sub}; S.procImgs = null; go("instrucoes/editar/novo"); },
  async "proc-del"(b){ const I = H().instr, p = procById(b.dataset.id), usos = H().days.flatMap(d => d.blocks.flatMap(x => x.tasks)).filter(t => t.proc === (p || {}).id).length; if (!p || !await confirmar({titulo:`Excluir “${p.nome}”?`, texto:usos ? `${plural(usos, "atividade da rotina fica", "atividades da rotina ficam")} sem instrução.` : "", ok:"Excluir", perigo:true})) return; I.procs = I.procs.filter(x => x.id !== p.id); H().days.forEach(d => d.blocks.forEach(x => x.tasks.forEach(t => { if (t.proc === p.id) { delete t.proc; delete t.procObrig; } }))); gravar(); go("instrucoes/c/" + p.cat); toast("Procedimento excluído"); },
  "pimg-add":() => $("#imgin").click(), "pimg-del"(b){ S.procImgs.list.splice(+b.dataset.i, 1); S.sujo = true; $("#pe-imgs").innerHTML = procImgsHTML(); },
  /* Central de Instruções */
  "cen-tentar"(){ S.cenErro = ""; atualizar(); carregarCentral(); }, "cen-limpar"(){ S.iq = ""; S.cenF = {}; atualizar(); $("#iq").focus(); }, "cen-ex"(b){ S.iq = b.dataset.q; atualizar(); window.scrollTo(0, 0); },
  "cen-fav"(b){ const k = b.dataset.id, l = cenMeus("cenFav"), tem = l.includes(k); cenGuardar("cenFav", tem ? l.filter(x => x !== k) : [k, ...l].slice(0, 60)); atualizar(); toast(tem ? "Tirado dos favoritos" : "Guardado nos favoritos", {tipo:"ok"}); },
  "cen-ck-zerar"(b){ (S.cenCk ||= {})[b.dataset.id] = {}; cenRepinta(); }, "cen-guia":folhaGuia, "cen-guia-ver"(b){ S.cenGuia = b.dataset.id; cenRepinta(); const c = $("#guia-c"); if (c) c.parentElement.scrollTop = 0; },
  "cen-sit":cenSituacao, "cen-menu":cenMenu, "cen-ativo":cenAtivo, "cen-original":cenOriginal, "cen-hist"(){ S.cenHist = (S.cenHist || 40) + 60; atualizar(); }, "cen-cor":b => folhaCor(b.dataset.id), "cen-cor-ok":cenCorSalvar,
  "cen-foto":() => $("#cenin").click(), "cen-foto-x"(){ cenMexe(x => { x.foto = ""; S.cenEd.blob = S.cenEd.url = null; }); },
  "cen-uso-add"(){ cenMexe(x => x.usos.push({id:"u" + uid(), nome:"", situacao:"pendente", atividades:[], local:"casa", como:[], dil:"", tempo:"", cuidados:[], fontes:[], nota:"", novo:true})); const i = S.cenEd.item.usos.length - 1, e = document.getElementById(`cu${i}-nome`); if (e) e.focus(); }, "cen-uso-x":b => cenUsoTirar(+b.dataset.i),
  "cen-sub-add"(){ cenMexe(x => x.subs.push({id:"s" + uid(), nome:""})); const l = $$("[data-sub-n]"); l[l.length - 1].focus(); }, "cen-sub-x":b => cenSubTirar(+b.dataset.i)
};
// atributos que levam um valor próprio (data-open="2026-10-12", data-otask="…")
const TOQUES = {
  cen:(v, e) => { e.preventDefault(); if (camadas.length) folhaCentral(v); else navegar("instrucoes/" + v); }, cabre:v => { S.cenAb[v] = !S.cenAb[v]; atualizar(); },
  nav:(v, e) => { e.preventDefault(); navegar(v); }, open:(v, e, el) => { goDate(v); if (el.dataset.abre) setTimeout(() => findTask(el.dataset.abre, v) && openTask(el.dataset.abre, v), 80); },
  otask:(v, e, el) => { const d = el.dataset.data || S.date; if (camadas.length) fecharTudo(); openTask(v, d, {daFila:el.dataset.fila !== undefined}); }, quick:(v, e, el) => quickRegister(v, el.dataset.data || S.date), tk:v => taskAction(v), proc:v => openProcSheet(v),
  toggle:v => { const k = chBloco(v); S.closed[k] = !S.closed[k]; atualizar(); }, edit:v => go("editar/" + v), ebl:v => { S.edOpen[v] = !S.edOpen[v]; atualizar(); }, et:v => { (S.etOpen ||= {})[v] = !S.etOpen[v]; atualizar(); }, ed:(v, e, el) => edAction(v, el),
  rtab:v => { S.regra = v; atualizar(); }, gedit:v => guideSheet(H().guides.find(g => g.id === v)), gadd:v => guideSheet(null, v), ord:v => { const F = S.painel; if (F.ord === v) { if (F.desc) { F.ord = ""; F.desc = false; } else F.desc = true; } else { F.ord = v; F.desc = false; } atualizar(); },
  periodo:v => { pref("periodo", v); atualizar(); }, histAba:v => { S.histAba = v; atualizar(); }, histF:v => { S.histFiltro = S.histFiltro === v ? "" : v; atualizar(); }, temaOp:(v, e, el) => { temaAplicar(v); $$("[data-tema-op]").forEach(x => x.setAttribute("aria-selected", x.dataset.temaOp === v)); }, inicio:v => { pref("inicio", v); atualizar(); },
  copiar:v => copiar(v), zoomsrc:(v, e, el) => { const p = procById(el.dataset.pid); if (p) openViewer(p.imagens[+v]); }, cam:v => pedirFoto(v, "#camin"), gal:v => pedirFoto(v, "#galin"), act:(v, e, el) => { if (ACOES[v]) ACOES[v](el, e); }
};
const SEL_TOQUES = Object.keys(TOQUES).map(k => `[data-${k.replace(/[A-Z]/g, c => "-" + c.toLowerCase())}]`).join(",");
function pedirFoto(tipo, entrada){ const t = tarefaAberta(); if (!t) return; S.photoTarget = {data:dataT(), tarefa:t.id, tipo}; $(entrada).click(); }
// saindo de um formulário com alterações não salvas: pergunta antes
async function navegar(v){ if (S.sujo && !await confirmar({titulo:"Sair sem salvar?", texto:"As alterações desta página serão perdidas.", ok:"Sair sem salvar", cancelar:"Continuar editando", perigo:true})) return; S.sujo = false; S.newProc = rotaAtual().b === "novo" ? null : S.newProc; if (v.startsWith("dia/") && rotaAtual().v !== "dia") setDate(dateOfWeekday(todayISO(), v.slice(4))); go(v); }
document.addEventListener("click", e => {
  if (e.target.closest("[data-pular]")) { e.preventDefault(); $("#conteudo").focus(); return; }
  const el = e.target.closest(SEL_TOQUES); if (!el || el.disabled) return;
  if (el.tagName === "A" && (e.ctrlKey || e.metaKey || e.shiftKey) && (el.dataset.nav !== undefined || el.dataset.cen !== undefined)) return; // abrir em outra aba continua funcionando
  for (const k of Object.keys(TOQUES)) if (el.dataset[k] !== undefined) { TOQUES[k](el.dataset[k], e, el); return; }
});
document.addEventListener("submit", e => { e.preventDefault(); const f = e.target.dataset.form, b = $("button[type=submit]", e.target); if (f === "trocar") trocarPIN($("[data-act=pin-salvar]")); else if (formEnvia[f]) formEnvia[f](b); });
document.addEventListener("input", e => {
  const t = e.target, ds = t.dataset || {}; S.toque = Date.now();
  if (ds.e) { if (t.type !== "checkbox" && t.tagName !== "SELECT") applyEdit(ds.e, t); return; }
  if (ds.frase !== undefined) { H().frases[+ds.frase] = t.value.replace(/\n/g, " "); touch(); saveSoon(); return; }
  if (t.id === "tk-obs" && S.openTask) { setDraft(draftKey(dataT(), S.openTask), t.value); return; }
  if (t.id === "iq") { S.iq = t.value; atualizar(); return; }
  if (t.id === "pq") { S.pq = t.value; atualizar(); return; }
  if (t.id === "cen-q") { S.cenQ = t.value; atualizar(); return; }
  if (t.closest("#cf-form")) { S.sujo = true; cenColher(); }
  if (t.id === "pf-q") { S.painel.q = t.value; atualizar(); return; }
  if (t.closest("#pe-form")) S.sujo = true;
  if (/^(lg-casa|rc-casa|rc-cod)$/.test(t.id)) { const fim = t.selectionStart === t.value.length, v = fmtCode(cleanCode(t.value).slice(0, t.id === "rc-cod" ? 16 : 12)); if (fim && t.value !== v) t.value = v; }
});
document.addEventListener("change", e => {
  const t = e.target, ds = t.dataset || {}, id = t.id;
  if (ds.e && (t.type === "checkbox" || t.tagName === "SELECT")) { applyEdit(ds.e, t); return; }
  if (ds.ck !== undefined) { const k = tarefaAberta(); if (k) enqueue({tipo:"check", data:dataT(), tarefa:k.id, item:+ds.ck, valor:t.checked}); return; }
  if (ds.cck) { const [a, i] = ds.cck.split("."); ((S.cenCk ||= {})[a] ||= {})[i] = t.checked; cenRepinta(); return; }
  if (/^cf-(amb|tipo|prod)$/.test(id)) { (S.cenF ||= {})[id.slice(3)] = t.value; atualizar(); return; }
  if (ds.pref) { savePrefs(); return; }
  if (id === "dpick" && t.value) { goDate(t.value); return; }
  if (id === "pf-u" || id === "pf-amb" || id === "pf-st") { S.painel[id.slice(3)] = t.value; atualizar(); return; }
  if (id === "pe-cat") { $("#pe-sub").innerHTML = subsDe(t.value).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(""); return; }
  if (t.name === "cr-base") S.crBase = t.value;
});
document.addEventListener("toggle", e => { if (e.target.querySelector && e.target.querySelector(":scope > summary[data-det]")) S.detAberto = e.target.open; }, true);

/* impressão: tudo expandido e sem filtro */
// as fichas da Central saem impressas com todos os usos abertos
window.addEventListener("beforeprint", () => { S.abertosImp = $$("#conteudo details:not([open])").filter(d => d.matches(".uso:not(.ed),.cen-pg .mais-d")); S.abertosImp.forEach(d => { d.open = true; }); });
window.addEventListener("afterprint", () => { (S.abertosImp || []).forEach(d => { d.open = false; }); S.abertosImp = null; });
window.addEventListener("beforeprint", () => { if (rotaAtual().v !== "dia") return; S.imprimindo = {p:S.soPendentes, m:S.soMinhas, a:S.soAtrasadas}; S.soPendentes = S.soMinhas = S.soAtrasadas = false; atualizar(); });
window.addEventListener("afterprint", () => { if (!S.imprimindo) return; const {p, m, a} = S.imprimindo; S.imprimindo = null; S.soPendentes = p; S.soMinhas = m; S.soAtrasadas = a; atualizar(); });
