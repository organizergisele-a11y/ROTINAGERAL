/* ---------- casca: navegação, topo, busca e rotas ---------- */
// Uma lista só alimenta o menu lateral, o menu do celular, a busca e os "mais usados".
const PAGINAS = [
  {r:"", t:"Início", ic:"home", g:"dia", d:"Resumo de hoje, pendências e andamento"},
  {r:"dia", t:"Rotina do dia", ic:"rotina", g:"dia", d:"Atividades, checklist e fotos", n:() => { const c = contagem(todayISO()); return c.total - c.feitas; }, rota:() => "dia/" + weekdayId(todayISO())},
  {r:"calendario", t:"Calendário", ic:"calendar", g:"dia", d:"Execução de cada dia do mês"},
  {r:"verificar", t:"Verificações", ic:"escudo", g:"acomp", adm:true, d:"Aprovar ou pedir correção", n:filaN, chama:true},
  {r:"painel", t:"Atividades", ic:"painel", g:"acomp", adm:true, d:"Tabela do dia com filtros por pessoa, ambiente e situação"},
  {r:"historico", t:"Histórico", ic:"clock", g:"acomp", d:"Registros dos últimos 60 dias"},
  {r:"relatorios", t:"Relatórios", ic:"relatorio", g:"acomp", d:"Relatório do dia, da semana, planilha e impressão"},
  {r:"instrucoes", t:"Instruções", ic:"book", g:"casa", d:"Central: produtos, equipamentos, passo a passo e cuidados"},
  {r:"regras", t:"Regras da casa", ic:"diretriz", g:"casa", d:"Frequências, cuidados e princípios"},
  {r:"gestao", t:"Gestão", ic:"ajustes", g:"gestao", adm:true, d:"Nome da casa e atalhos de administração"},
  {r:"editar", t:"Montar a rotina", ic:"edit", g:"gestao", adm:true, d:"Blocos e atividades de cada dia", rota:() => "editar/" + ((activeDays()[0] || H().days[0]).id)},
  {r:"gestao/equipe", t:"Equipe", ic:"equipe", g:"gestao", adm:true, d:"Pessoas, convites e PIN"},
  {r:"gestao/residencias", t:"Residências", ic:"casas", g:"gestao", adm:true, d:"Casas neste aparelho"},
  {r:"gestao/frases", t:"Frases do dia", ic:"aspas", g:"gestao", adm:true, d:"Uma frase para cada dia do mês"},
  {r:"gestao/copias", t:"Cópias e versões", ic:"copia", g:"gestao", adm:true, d:"Cópia de segurança e versões anteriores da rotina"},
  {r:"gestao/sistema", t:"Sistema", ic:"pulso", g:"gestao", adm:true, d:"Conexão, versão do app e erros registrados"},
  {r:"avisos", t:"Avisos", ic:"bell", g:"conta", d:"Notificações e preferências", n:naoLidas},
  {r:"conta", t:"Minha conta", ic:"user", g:"conta", d:"PIN, aparência, tela inicial e sair"}
];
const GRUPOS = [["dia", "Dia a dia"], ["acomp", "Acompanhamento"], ["casa", "Casa"], ["gestao", "Gestão"]];
const pagsVisiveis = () => PAGINAS.filter(p => !p.adm || isAdm());
const rotaDe = p => p.rota ? p.rota() : p.r;
const rotaAtual = () => { const [v = "", a, b] = location.hash.replace(/^#\/?/, "").split("/"); return {v:decodeURIComponent(v), a, b, h:[v, a].filter(Boolean).join("/")}; };
function paginaAtual(){ const {v, h} = rotaAtual(); return PAGINAS.find(p => p.r === h) || PAGINAS.find(p => p.r === v && v) || (v ? null : PAGINAS[0]); }

function navItem(p, atual){
  const n = p.n ? p.n() : 0;
  return `<a class="nav-i" data-k="n${p.r}" href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}" title="${esc(p.t)}" ${atual === p ? `aria-current="page"` : ""}>${icon(p.ic)}<span class="rot">${esc(p.t)}</span>${n ? `<span class="conta-n ${p.chama ? "chama" : ""}">${n > 99 ? "99+" : n}</span>${p.chama ? `<i class="ponto"></i>` : ""}` : ""}</a>`;
}
function lateralHTML(){
  const at = paginaAtual(), {v, a, b} = rotaAtual(), vis = pagsVisiveis();
  const grupo = id => (PREF.grupos || {})[id];
  const abre = (id, padrao) => grupo(id) ?? padrao;
  const instr = v === "instrucoes";
  return `<div class="lat-topo"><span class="lotus" style="background-image:url(${SIMBOLO})"></span><div><b>ROTINA GERAL</b><small>Gisele Oliveira</small></div></div>
    <button class="lat-casa" data-act="casas" aria-haspopup="dialog" title="${esc(H().name)}">${icon("casas", "p")}<span>${esc(H().name)}</span>${icon("expand", "p")}</button>
    <div class="lat-rol">${GRUPOS.map(([g, nome]) => {
      const itens = vis.filter(p => p.g === g); if (!itens.length) return "";
      if (g === "gestao") { const [hub, ...subs] = itens, dentro = subs.includes(at) || at === hub, ab = abre("gestao", dentro) || dentro;
        return `<div class="lat-sec" data-k="g${g}"><h2>${nome}</h2>
          <button class="nav-i" data-act="grupo" data-g="gestao" aria-expanded="${ab}" title="${esc(nome)}">${icon(hub.ic)}<span class="rot">Administrar a casa</span>${icon("right", "p chev")}</button>
          <div class="sub ${ab ? "aberto" : ""}"><div>${[{...hub, t:"Visão geral"}, ...subs].map(p => { const sel = at && at.r === p.r; return `<a class="nav-i" data-k="n${p.r}" href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}" ${sel ? `aria-current="page"` : ""}><span class="rot">${esc(p.t)}</span></a>`; }).join("")}</div></div></div>`; }
      return `<div class="lat-sec" data-k="g${g}"><h2>${nome}</h2>${itens.map(p => {
        if (p.r !== "instrucoes" || !cen()) return navItem(p, at);
        const ab = abre("instr", instr);
        return `<div data-k="instr" style="position:relative">${navItem(p, at)}<button class="ic-b" data-act="grupo" data-g="instr" aria-expanded="${ab}" aria-label="Mostrar categorias" style="position:absolute;right:2px;top:2px;color:#9EA091;transform:rotate(${ab ? 90 : 0}deg)">${icon("right", "p")}</button>
          <div class="sub ${ab ? "aberto" : ""}"><div>${cenAtivos("categorias").map(c => { const r = c.id === "pops" ? "instrucoes/pops" : "instrucoes/categoria/" + c.id, sel = instr && (c.id === "pops" ? ["pops", "c", "p", "editar"].includes(a) : a === "categoria" && (b || "").split(".")[0] === c.id); return `<a class="nav-i" data-k="c${esc(c.id)}" href="#/${esc(r)}" data-nav="${esc(r)}" ${sel ? `aria-current="page"` : ""}><span class="rot">${esc(c.nome)}</span></a>`; }).join("")}</div></div></div>`;
      }).join("")}</div>`; }).join("")}</div>
    <div class="lat-pe"><button class="nav-i" data-act="lateral" title="Recolher ou abrir o menu">${icon("lateral")}<span class="rot">Recolher menu</span></button></div>`;
}
function topoHTML(v){
  const n = naoLidas(), eu = me();
  const trilha = [[H().name, ""], ...(v.trilha || []), [v.t, null]].filter((x, i, a) => i === a.length - 1 || x[0]);
  return `<div class="topo-casa">${v.volta !== undefined ? `<a class="bi" href="#/${v.volta}" data-nav="${v.volta}" data-volta aria-label="Voltar" style="margin-left:-10px">${icon("left", "g")}</a>` : `<button class="lotus" data-act="casas" aria-label="Trocar de residência" style="background-image:url(${SIMBOLO})"></button>`}
      <div class="tx"><span class="casa">${esc(H().name)}</span><span class="tit" aria-hidden="true">${esc(v.t)}</span></div></div>
    <nav class="trilha" aria-label="Você está em"><ol>${trilha.map(([t, r], i) => `<li ${r === null ? `aria-current="page"` : ""}>${i ? icon("right", "p") : ""}${r === null ? `<span>${esc(t)}</span>` : `<a href="#/${r}" data-nav="${r}">${esc(t)}</a>`}</li>`).join("")}</ol></nav>
    <button class="busca-b" data-act="buscar" aria-label="Buscar">${icon("search")}<span>Buscar</span><kbd>${/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd></button>
    <button class="bi" data-act="avisos" aria-label="Avisos${n ? `: ${plural(n, "não lido", "não lidos")}` : ""}">${icon("bell")}${n ? `<span class="n">${n > 99 ? "99+" : n}</span>` : ""}</button>
    <button class="b-perfil" data-act="perfil" aria-haspopup="dialog" aria-label="Minha conta: ${esc(eu.nome)}">${avatar(eu.nome, eu.id)}</button>
    ${v.progresso !== undefined ? `<span class="fio" aria-hidden="true"><i style="--p:${v.progresso/100}"></i></span>` : ""}`;
}
function barraHTML(){
  const at = paginaAtual(), itens = (isAdm() ? ["", "dia", "verificar", "instrucoes"] : ["", "dia", "calendario", "instrucoes"]).map(r => PAGINAS.find(p => p.r === r));
  const curto = {"":"Início", dia:"Rotina", verificar:"Verificar", calendario:"Calendário", instrucoes:"Instruções"};
  return itens.map(p => { const n = p.r === "verificar" ? p.n() : 0; return `<a href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}" data-k="b${p.r}" ${at === p ? `aria-current="page"` : ""}><span class="cx">${icon(p.ic)}${n ? `<span class="n">${n}</span>` : ""}</span>${curto[p.r]}</a>`; }).join("")
    + `<button data-act="mais" aria-haspopup="dialog" ${at && !itens.includes(at) ? `aria-current="page"` : ""}><span class="cx">${icon("menu")}</span>Mais</button>`;
}
/* faixa de conexão: versão nova, sessão encerrada, sem internet, servidor fora do ar ou registros na fila */
function faixaHTML(){
  let out = S.newVersion ? `<div class="faixa" data-k="ver">${icon("spark", "p")}Há uma versão nova do app. <button data-act="update">Atualizar agora</button></div>` : "";
  if (!storageOK) out += `<div class="faixa fora" data-k="arm">${icon("alert", "p")}Este navegador não está conseguindo guardar dados. Não feche o app antes de ver "enviado" nos seus registros.</div>`;
  if (!conn()) return out;
  const a = DB.auth[H().id], q = pendingCount(), retry = `<button data-act="retry">Tentar agora</button>`;
  if (a.expirado) return out + `<div class="faixa fora" data-k="net">${icon("lock", "p")}Sua sessão terminou neste aparelho.${q ? ` ${plural(q, "registro continua guardado", "registros continuam guardados")} aqui.` : ""} <a href="#/entrar/${esc(H().remote.casa)}" data-nav="entrar/${esc(H().remote.casa)}">Entrar novamente</a></div>`;
  const causa = S.servidor === false ? "O servidor está temporariamente fora do ar" : "Sem conexão";
  if (!S.online && q) return out + `<div class="faixa fora" data-k="net">${icon("semrede", "p")}${causa}. ${plural(q, "registro guardado", "registros guardados")} neste aparelho, para enviar quando voltar. ${retry}</div>`;
  if (!S.online) return out + `<div class="faixa fora" data-k="net">${icon("semrede", "p")}${causa}. O que você registrar fica guardado neste aparelho. ${retry}</div>`;
  if (H().remote.dirty && S.rotErr) return out + `<div class="faixa fora" data-k="net">${icon("alert", "p")}As alterações da rotina ainda não foram salvas. ${retry}</div>`;
  if (q) return out + `<div class="faixa" data-k="net">${icon("girar", "p")}Enviando ${plural(q, "registro", "registros")}…</div>`;
  return out;
}
let VISTA = null;
// deixa à vista o item aberto do menu lateral, sem mexer na rolagem da página
function mostrarAtual(){ const c = $(".lat-rol"), a = c && $("[aria-current=page]", c); if (!a || S.rotaMenu === location.hash) return; S.rotaMenu = location.hash; setTimeout(() => { if (!a.isConnected) return; const r = a.getBoundingClientRect(), b = c.getBoundingClientRect(); if (r.bottom > b.bottom - 8) c.scrollTop += r.bottom - b.bottom + 56; else if (r.top < b.top) c.scrollTop -= b.top - r.top + 40; }, 260); }
function pintarTopo(){
  if (!VISTA || VISTA.entrada) return;
  desenhar($("#topo"), topoHTML(VISTA)); desenhar($("#faixa"), faixaHTML());
}
function pintarCasca(){
  if (!cen() && !S.cenErro && !S.cenIndo) setTimeout(carregarCentral, 0); // da cópia deste aparelho, mesmo sem internet
  desenhar($("#lateral"), lateralHTML()); mostrarAtual(); desenhar($("#barra"), barraHTML()); pintarTopo();
}

/* ---------- rotas ---------- */
// cada tela devolve {t: título, trilha, volta, html, depois(), progresso}
const TELAS = {};
let ultimaRota = null, rolagens = {};
function resolver(){
  const r = rotaAtual(); let {v, a, b} = r;
  const ir = (h, msg) => { if (msg) toast(msg); history.replaceState(null, "", "#/" + h); return resolver(); };
  if (!conn()) { const ch = connHouses()[0]; if (ch) { DB.current = ch.id; persist(); } }
  // convite e entrada não exigem sessão; sem sessão, só as telas de entrada
  if (v === "convite") return telaConvite(a, b);
  if (v === "entrar") return telaEntrar(a);
  if (v === "criar") return telaCriar();
  if (v === "recuperar") return telaRecuperar(a);
  if (!conn()) { if (v) history.replaceState(null, "", "#/"); return telaBoasVindas(); }
  if (v === "gestao" && a === "config") return ir("gestao");
  const pag = PAGINAS.find(p => p.r === [v, a].filter(Boolean).join("/")) || PAGINAS.find(p => p.r === v);
  if ((v && !pag) || !TELAS[v]) return ir("", "Essa página não existe. Você voltou ao início.");
  if (pag.adm && !isAdm()) return ir("", "Essa área é exclusiva da administradora.");
  if (v === "instrucoes" && ["editar", "painel", "form"].includes(a) && !isAdm()) return ir("instrucoes", "Somente a administradora pode editar.");
  if (v === "dia" && !dayById(a)) return ir("dia/" + weekdayId(S.date));
  if (v === "editar" && !dayById(a)) return ir("editar/" + (activeDays()[0] || H().days[0]).id);
  return TELAS[v](a, b);
}
function route(){
  // fora da rotina e da tabela do dia, as telas mostram hoje: volta a acompanhar a data de hoje no servidor
  if (conn() && !["dia", "painel", "relatorios"].includes(rotaAtual().v) && !S.openTask && S.date !== todayISO()) { setDate(todayISO()); setTimeout(pull, 0); }
  const vista = resolver(), chaveR = location.hash, mesma = chaveR === ultimaRota, main = $("#conteudo");
  if (ultimaRota !== null && !mesma) rolagens[ultimaRota] = window.scrollY;
  VISTA = vista; document.body.dataset.modo = vista.entrada ? "entrada" : "app";
  document.title = vista.t === "Início" || vista.entrada ? "ROTINA GERAL" : `${vista.t} · ROTINA GERAL`;
  if (vista.entrada) { $("#topo").innerHTML = ""; $("#lateral").innerHTML = ""; $("#barra").innerHTML = ""; desenhar($("#faixa"), faixaHTML()); } else pintarCasca();
  if (mesma && main.firstChild) desenhar(main, vista.html);
  else {
    main.innerHTML = vista.html; main.classList.remove("entra"); void main.offsetWidth; main.classList.add("entra");
    setTimeout(() => main.classList.remove("entra"), 500);
    const campo1 = vista.entrada && $("#lg-pin,#lg-casa", main); // na entrada, já deixa pronto para digitar
    if (campo1) campo1.focus({preventScroll:true}); else if (ultimaRota !== null) main.focus({preventScroll:true});
    usar(); observarTitulo();
  }
  ultimaRota = chaveR;
  hydratePhotos(main); if (vista.depois) vista.depois(!mesma);
  if (S.focusSel) { const el = $(S.focusSel); S.focusSel = null; if (el) { el.focus(); if (el.select) el.select(); el.scrollIntoView({block:"nearest"}); } }
}
const atualizar = () => { if (VISTA) route(); };
function go(hash){
  if (!hash.startsWith("#")) hash = "#/" + hash;
  S.indo = true;
  if (histCamada) { fecharTudo({semHist:true}); histCamada = false; history.replaceState(null, "", hash); route(); window.scrollTo(0, 0); S.indo = false; return; }
  fecharTudo({semHist:true});
  if (location.hash === hash) { route(); window.scrollTo(0, 0); S.indo = false; } else location.hash = hash;
}
window.addEventListener("hashchange", () => { if (location.hash === ultimaRota) { S.indo = false; return; } fecharTudo({semHist:true}); route(); window.scrollTo(0, S.indo ? 0 : rolagens[location.hash] || 0); S.indo = false; });
function refresh(){ if (S.openTask && camadaAberta("tarefa")) renderTaskSheet(); atualizar(); }
// conta as páginas abertas neste aparelho para montar os "mais usados"
function usar(){ const p = paginaAtual(); if (!p || !p.r || !conn()) return; const u = {...(PREF.uso || {})}; u[p.r] = (u[p.r] || 0) + 1; pref("uso", u); }
function maisUsadas(n, fora = []){ const u = PREF.uso || {}; return pagsVisiveis().filter(p => p.r && !fora.includes(p.r) && u[p.r]).sort((a, b) => u[b.r] - u[a.r]).slice(0, n); }
let obsTitulo = null;
function observarTitulo(){
  if (obsTitulo) obsTitulo.disconnect(); $("#topo").classList.remove("passou");
  const h1 = $("#conteudo h1"); if (!h1 || !("IntersectionObserver" in window)) return;
  obsTitulo = new IntersectionObserver(([x]) => $("#topo").classList.toggle("passou", !x.isIntersecting && x.boundingClientRect.top < 80), {rootMargin:"-58px 0px 0px"}); obsTitulo.observe(h1);
}
window.addEventListener("scroll", () => $("#topo").classList.toggle("rolado", window.scrollY > 6), {passive:true});
// teclado aberto no celular: esconde a barra de baixo para não cobrir o campo
document.addEventListener("focusin", e => document.body.classList.toggle("teclado", /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/checkbox|radio|date|button/.test(e.target.type)));
document.addEventListener("focusout", () => document.body.classList.remove("teclado"));

/* ---------- menus do topo e "Mais" do celular ---------- */
function temaAplicar(t){ pref("tema", t); const esc2 = t === "escuro" || (t !== "claro" && matchMedia("(prefers-color-scheme: dark)").matches); document.documentElement.dataset.tema = esc2 ? "escuro" : "claro"; $('meta[name="theme-color"]').content = esc2 ? "#141511" : "#F5F5F1"; }
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!PREF.tema || PREF.tema === "auto") temaAplicar("auto"); });
const temaSeg = () => segs([["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]], PREF.tema || "auto", "data-tema-op", "Aparência");
const mi = (ic, t, attrs, sub = "", cls = "") => `<button class="mi ${cls}" ${attrs}>${icon(ic)}<span class="tx">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
function menuPerfil(alvo){
  const eu = me();
  abrirMenu(alvo, `<div class="menu"><div class="menu-eu">${avatar(eu.nome, eu.id, "m")}<div><b>${esc(eu.nome)}</b><small>${papelNome(eu.papel)} · ${esc(H().name)}</small></div></div><hr>
    ${mi("user", "Minha conta", `data-nav="conta"`)}${mi("bell", "Preferências de avisos", `data-nav="avisos"`)}${isMobile() ? "" : mi("tecla", "Atalhos do teclado", `data-act="atalhos"`)}${!isStandalone() ? mi("telefone", "Instalar o aplicativo", `data-act="install"`) : ""}<hr>
    <div style="padding:8px 12px 12px"><small class="mudo" style="display:block;margin-bottom:8px">Aparência</small>${temaSeg()}</div><hr>${mi("sair", "Sair deste aparelho", `data-act="logout"`, "", "per")}</div>`, {largura:300, rotulo:"Minha conta", nome:"perfil"});
}
function menuCasas(alvo){
  abrirMenu(alvo, `<div class="menu"><small class="mudo" style="display:block;padding:8px 12px 6px">Residências neste aparelho</small>${connHouses().map(x => `<button class="mi" role="menuitemradio" aria-checked="${x.id === DB.current}" data-act="house-use" data-id="${esc(x.id)}">${icon("home")}<span class="tx">${esc(x.name)}<small>${esc(papelNome(DB.auth[x.id].eu.papel))}</small></span>${x.id === DB.current ? icon("certo", "p") : ""}</button>`).join("")}<hr>
    ${mi("user", "Entrar em outra residência", `data-nav="entrar"`)}${mi("plus", "Criar outra residência", `data-nav="criar"`)}${isAdm() ? mi("edit", "Mudar o nome desta casa", `data-act="rename"`) : ""}</div>`, {largura:290, lado:"esquerda", rotulo:"Residências", nome:"casas"});
}
const avisoLI = n => { const [ic, cor] = NOTIF_IC[n.tipo] || ["bell", ""]; const corpo = `<span class="ico-q ${cor}">${icon(ic)}</span><span class="tx"><b style="font-weight:${n.lida ? 400 : 600}">${esc(n.texto)}</b><small>${esc(quando(n.em))}</small></span>${n.lida ? "" : `<span class="novo" aria-label="Não lido"></span>`}`; return n.data ? `<button class="li" data-k="av${esc(n.id)}" data-open="${esc(n.data)}" ${n.tarefa ? `data-abre="${esc(n.tarefa)}"` : ""}>${corpo}</button>` : `<div class="li" data-k="av${esc(n.id)}">${corpo}</div>`; };
function menuAvisos(alvo){
  const N = DB.notif[H().id] || {itens:[]};
  abrirMenu(alvo, `<div class="ct" style="padding:14px 18px 4px;margin:0"><h2>Avisos</h2><a class="btn leve pq" href="#/avisos" data-nav="avisos">Ver todos</a></div><div class="menu lista" style="padding:0 18px 12px">${N.itens.slice(0, 12).map(avisoLI).join("") || vazio("bell", "Tudo em dia", "Os avisos da rotina aparecem aqui.")}</div>`, {largura:400, rotulo:"Avisos", nome:"avisos"});
  markRead();
}
function folhaMais(){
  const at = paginaAtual(), usadas = maisUsadas(4, ["dia", "instrucoes", isAdm() ? "verificar" : "calendario"]), vis = pagsVisiveis();
  const item = p => { const n = p.n ? p.n() : 0; return `<a class="mi" href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}" ${at === p ? `aria-current="page"` : ""}>${icon(p.ic)}<span class="tx">${esc(p.t)}</span>${n ? `<span class="tag ouro num">${n}</span>` : ""}</a>`; };
  folha("Menu", `${usadas.length ? `<div><small class="mudo">Mais usados</small><div class="atalhos" style="margin-top:8px">${usadas.map(p => `<a class="atalho" href="#/${rotaDe(p)}" data-nav="${rotaDe(p)}"><span class="ico-q ouro">${icon(p.ic)}</span>${esc(p.t)}</a>`).join("")}</div></div>` : ""}
    ${[...GRUPOS, ["conta", "Você"]].map(([g, nome]) => { const it = vis.filter(p => p.g === g); return it.length ? `<div><small class="mudo" style="padding-left:12px">${nome}</small><div class="mais-g">${it.map(item).join("")}</div></div>` : ""; }).join("")}`, {nome:"mais"});
}
function folhaAtalhos(){
  const l = [["Buscar em tudo", ["Ctrl", "K"]], ["Buscar", ["/"]], ["Ir para o início", ["G", "I"]], ["Ir para a rotina de hoje", ["G", "R"]], ["Ir para o calendário", ["G", "C"]], ...(isAdm() ? [["Ir para as verificações", ["G", "V"]]] : []), ["Ir para o histórico", ["G", "H"]], ["Dia anterior, na rotina", ["←"]], ["Próximo dia, na rotina", ["→"]], ["Recolher o menu lateral", ["["]], ["Fechar o que está aberto", ["Esc"]]];
  folha("Atalhos do teclado", `<div class="lista">${l.map(([t, k]) => `<div class="li" style="min-height:46px"><span class="tx">${t}</span><span>${k.map(x => `<kbd>${x}</kbd>`).join(" ")}</span></div>`).join("")}</div>`, {tipo:"dialogo"});
}

/* ---------- busca: páginas, atividades, instruções, regras, pessoas e ações ---------- */
function indice(){
  const out = [], põe = (g, t, s, ic, attrs) => out.push({g, t, s, ic, attrs, x:achatar(t + " " + s)});
  pagsVisiveis().forEach(p => põe("Páginas", p.t, p.d, p.ic, `data-nav="${rotaDe(p)}"`));
  const ac = (t, s, ic, a) => põe("Ações", t, s, ic, a);
  ac("Ir para hoje", "Rotina do dia de hoje", "calendar", `data-act="today"`);
  if (isAdm()) { ac("Nova atividade extraordinária", "Vale só para uma data", "plus", `data-act="extra-new"`); ac("Convidar pessoa para a equipe", "Gera o link de convite", "equipe", `data-act="nova-pessoa"`); ac("Exportar planilha", "CSV com todos os registros", "download", `data-nav="relatorios"`); ac("Novo procedimento", "Procedimentos da casa", "book", `data-act="proc-new"`); ac("Administrar a Central de Instruções", "Produtos, equipamentos, cores e aprovações", "ajustes", `data-nav="instrucoes/painel"`); }
  ac("Mudar para tema " + (document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro"), "Aparência do aplicativo", "lua", `data-act="tema-troca"`);
  const hoje = todayISO();
  for (const t of tarefasDe(hoje)) põe("Atividades de hoje", t.t, `${t.block.name} · ${ST[taskRec(hoje, t).status][0]}`, t.block.icon || "list", `data-otask="${esc(t.id)}" data-data="${hoje}"`);
  for (const d of activeDays()) if (d.id !== weekdayId(hoje)) { const dt = dateOfWeekday(hoje, d.id); for (const t of allTasks(d.id, dt)) if (t.block.id !== "c") põe("Outros dias desta semana", t.t, `${d.name} · ${t.block.name}`, t.block.icon || "list", `data-otask="${esc(t.id)}" data-data="${dt}"`); }
  for (const t of ["atividades", "produtos", "equipamentos"]) for (const x of cenAtivos(t)) { põe("Central de Instruções", x.nome, x.objetivo || x.finalidade || "", ICONS[x.ic] ? x.ic : "book", `data-nav="instrucoes/${CEN[t][0]}/${esc(x.id)}"`); out[out.length-1].x += " " + achatar((x.chaves || []).join(" ")); }
  for (const p of H().instr.procs) põe("Procedimentos da casa", p.nome, `${(catById(p.cat) || {}).nome || ""} ${p.objetivo || ""}`, "book", `data-nav="instrucoes/p/${esc(p.id)}"`), out[out.length-1].x += " " + achatar((p.passos || []).join(" ") + " " + (p.produtos || []).join(" "));
  for (const g of H().guides) { põe("Regras da casa", g.title, g.meta || (g.items || [])[0] || "", "diretriz", `data-act="ver-regra" data-id="${esc(g.id)}"`); out[out.length-1].x += " " + achatar((g.items || []).join(" ")); }
  if (isAdm()) for (const u of resid().usuarios) põe("Equipe", u.nome, papelNome(u.papel), "user", `data-nav="gestao/equipe"`);
  return out;
}
function marca(txt, termos){ let t = String(txt); const pl = achatar(t); if (pl.length !== t.length || !termos.length) return esc(t); const c = new Array(t.length).fill(0); for (const q of termos) { let i = pl.indexOf(q); while (i >= 0) { c.fill(1, i, i + q.length); i = pl.indexOf(q, i + q.length); } } let o = "", on = 0; for (let i = 0; i < t.length; i++) { if (c[i] !== on) { o += c[i] ? "<mark>" : "</mark>"; on = c[i]; } o += esc(t[i]); } return o + (on ? "</mark>" : ""); }
function buscaResultados(q){
  const termos = achatar(q).split(/\s+/).filter(Boolean), itens = S.indice;
  let r;
  if (!termos.length) { const us = maisUsadas(4).map(p => p.t); r = [...itens.filter(x => x.g === "Páginas" && us.includes(x.t)).map(x => ({...x, g:"Mais usados"})), ...itens.filter(x => x.g === "Ações"), ...itens.filter(x => x.g === "Páginas" && !us.includes(x.t))]; }
  else r = itens.filter(x => termos.every(t => x.x.includes(t))).map(x => { const tt = achatar(x.t); return {...x, p:termos.every(t => tt.includes(t)) ? (tt.startsWith(termos[0]) ? 0 : 1) : 2}; }).sort((a, b) => a.p - b.p);
  if (!r.length) return vazio("search", "Nada encontrado", `Não há resultado para “${q}”. Tente uma palavra mais curta, como “mármore” ou “banheiro”.`);
  const grupos = new Map(); for (const x of r) { if (!grupos.has(x.g)) grupos.set(x.g, []); const g = grupos.get(x.g); if (g.length < (termos.length ? 7 : 20)) g.push(x); }
  return [...grupos].map(([g, l]) => `<h3>${esc(g)}</h3>${l.map(x => `<button class="mi" ${x.attrs}>${icon(x.ic)}<span class="tx">${marca(x.t, termos)}<small>${marca(x.s.length > 90 ? x.s.slice(0, 88) + "…" : x.s, termos)}</small></span></button>`).join("")}`).join("");
}
function abrirBusca(){
  if (camadaAberta("busca") || !conn()) return;
  S.indice = indice();
  const c = abrir({tipo:"busca", nome:"busca", rotulo:"Buscar", html:`<div class="bu-h">${icon("search")}<input id="bu" type="search" placeholder="Atividades, instruções, regras, páginas…" autocomplete="off" spellcheck="false" aria-label="Buscar" autofocus>${icb("fechar", "Fechar", `data-act="fechar"`)}</div><div class="bu-r" id="bu-r">${buscaResultados("")}</div>`});
  const inp = $("#bu"), caixa = $("#bu-r"), itens = () => $$(".mi", caixa), foco = i => { const l = itens(); l.forEach(x => x.classList.remove("foco")); if (l[i]) { l[i].classList.add("foco"); l[i].scrollIntoView({block:"nearest"}); } };
  let i = 0; foco(0);
  inp.addEventListener("input", () => { caixa.innerHTML = buscaResultados(inp.value); caixa.scrollTop = 0; i = 0; foco(0); });
  c.el.addEventListener("keydown", e => { const l = itens(); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); i = (i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % (l.length || 1); foco(i); } else if (e.key === "Enter" && e.target === inp && l[i]) { e.preventDefault(); l[i].click(); } });
}
let teclaG = 0;
document.addEventListener("keydown", e => {
  if (!DB || !conn()) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirBusca(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || camadas.length || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "/") { e.preventDefault(); abrirBusca(); }
  else if (k === "?") folhaAtalhos();
  else if (k === "[") ACOES.lateral();
  else if (k === "g") teclaG = Date.now();
  else if (Date.now() - teclaG < 1200 && {i:1, r:1, c:1, v:1, h:1}[k]) { teclaG = 0; if (k === "v" && !isAdm()) return; go({i:"", r:"dia/" + weekdayId(todayISO()), c:"calendario", v:"verificar", h:"historico"}[k] || "#/"); if (k === "r") S.date !== todayISO() && goDate(todayISO()); }
  else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && rotaAtual().v === "dia") goDate(addDays(S.date, e.key === "ArrowLeft" ? -1 : 1));
});
