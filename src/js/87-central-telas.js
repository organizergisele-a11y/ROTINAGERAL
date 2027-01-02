/* ---------- Central de Instruções: telas de consulta ----------
   O mesmo conteúdo serve à página inteira e à folha aberta por cima da rotina: quem está executando não perde o lugar. */
const CEN_COR = {azul:"#3D6FA8", verde:"#4E8A4A", amarelo:"#E3B92F", vermelho:"#B8402E", rosa:"#D98BA3", roxo:"#7A5A9A", laranja:"#DB7F33", marrom:"#7B5A3E", bege:"#D9C7A3", cinza:"#8E9089", branco:"#FFFFFF", preto:"#2A2A2A"};
const CEN_EXEMPLOS = ["Como limpar um tênis branco?", "Qual produto utilizar para lavar toalhas?", "Como higienizar um sofá?", "Qual produto utilizar para limpar inox?", "Qual escova utilizar no banheiro?", "Qual pano utilizar na cozinha?"];
const cenData = iso => ehData(iso) ? iso.split("-").reverse().join("/") : "sem data";
// fotografia do cadastro (da casa ou de fábrica) ou, sem ela, o desenho do item
function cenFoto(x, cls = ""){
  const f = x.foto || "", alt = `alt="${esc(x.nome)}"`;
  if (/^m:/.test(f)) return `<span class="cf osso ${cls}"><img data-ph="${esc(JSON.stringify({midia:f.slice(2)}))}" ${alt}></span>`;
  return f ? `<span class="cf ${cls}"><img src="./${esc(f)}" ${alt} loading="lazy" decoding="async" width="640" height="640"></span>` : `<span class="cf sem ${cls}" role="img" aria-label="${esc(x.nome)}, sem fotografia">${icon(ICONS[x.ic] ? x.ic : "frasco")}${cls === "gr" ? `<small>Fotografia a cadastrar</small>` : ""}</span>`;
}
const cenLk = k => `data-cen="${esc(k)}" href="#/instrucoes/${esc(k)}"`;
const cenSit = x => x.ativo === false ? tag("Desativado", "", "bloqueado") : x.situacao === "validar" ? tag("A validar", "s-pau", "alert") : x.situacao === "pendente" ? tag("Só no painel", "s-pau", "lock") : "";
function cenCartaoP(p, ativ = ""){
  // dentro de uma atividade, o cartão diz para qual uso o produto foi aprovado: o nome traz o limite (ex.: só couro sintético)
  const us = ativ ? cenAprovados(p).filter(y => y.atividades.includes(ativ)) : [], u = us.length === 1 ? us[0] : null, n = cenAprovados(p).length, pend = isAdm() ? p.usos.filter(y => y.situacao === "pendente").length : 0;
  return `<a class="cc" data-k="cp${esc(p.id)}" ${cenLk("produto/" + p.id)}>${cenFoto(p)}<span class="tx"><b>${esc(p.nome)}</b><small class="duas-l">${esc(p.versao || p.marca || "")}</small>${us.length ? `<span class="cc-d">${us.map(y => `<i class="cc-u">${icon("check", "p")}<b>${esc(y.nome)}</b></i>`).join("")}${!u ? "<i>Cada uso tem a sua orientação: abra a ficha.</i>" : ""}${u && u.dil ? `<i>${icon("drop", "p")}${esc(u.dil)}</i>` : ""}${u && u.tempo ? `<i>${icon("clock", "p")}${esc(u.tempo)}</i>` : ""}</span>` : `<span class="cc-t">${n ? tag(plural(n, "uso aprovado", "usos aprovados"), "s-ok", "certo") : tag("Sem uso aprovado", "s-pau", "alert")}${pend ? tag(`${pend} a validar`, "s-pau") : ""}</span>`}</span></a>`;
}
const cenCartaoE = e => `<a class="cc" data-k="ce${esc(e.id)}" ${cenLk("equipamento/" + e.id)}>${cenFoto(e)}<span class="tx"><b>${esc(e.nome)}</b><small class="duas-l">${esc(e.finalidade)}</small>${e.situacao !== "aprovada" ? `<span class="cc-t">${cenSit(e)}</span>` : ""}</span></a>`;
const cenLinhaA = a => `<a class="li" data-k="ca${esc(a.id)}" ${cenLk("atividade/" + a.id)}><span class="ico-q">${icon(ICONS[a.ic] ? a.ic : "book")}</span><span class="tx"><b>${esc(a.nome)}</b><small class="duas-l">${esc(a.objetivo)}</small></span>${cenSit(a)}${icon("right", "p")}</a>`;
const cenUl = (l, cls = "") => `<ul class="pl ${cls}">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const cenSec = (ic, tit, corpo, cls = "") => corpo ? `<section class="ps ${cls}"><h3>${ic ? icon(ic) : ""}${esc(tit)}</h3>${corpo}</section>` : "";
const cenPassos = l => `<ol class="passos">${l.map(x => `<li><span>${esc(x)}</span></li>`).join("")}</ol>`;
const cenPops = ids => { const l = (ids || []).map(procById).filter(Boolean); return l.length ? `<div class="lista">${l.map(p => `<button class="li" data-proc="${esc(p.id)}"><span class="ico-q ouro">${icon("book")}</span><span class="tx"><b>${esc(p.nome)}</b><small class="duas-l">${esc(p.objetivo || "")}</small></span>${p.validar ? tag("A validar", "s-pau") : ""}${icon("right", "p")}</button>`).join("")}</div>` : ""; };
const cenVideos = l => (l || []).length ? `<div class="acoes">${l.map((v, i) => `<a class="btn" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${icon("video")}Assistir ao vídeo ${i + 1}</a>`).join("")}</div>` : "";
const cenFonteUl = l => (l || []).length ? `<p><b>Fonte das instruções</b></p><ul>${l.map(f => `<li>${f.u ? `<a href="${esc(f.u)}" target="_blank" rel="noopener noreferrer">${icon("elo", "p")}<span>${esc(f.t)}</span></a>` : `<span>${icon("book", "p")}<span>${esc(f.t)}</span></span>`}</li>`).join("")}</ul>` : "";
const cenFontes = (l, x) => `<div class="cen-fonte">${cenFonteUl(l)}${x ? `<p><b>Última revisão:</b> ${cenData(x.revisao)}${x.revisor ? ", por " + esc(x.revisor) : ""}</p>` : ""}</div>`;
const cenRegra = (txt = "Use um produto de cada vez. A lista mostra opções, não uma receita para usar junto.") => `<p class="cen-regra">${icon("alert", "p")}${esc(txt)}</p>`;
const cenEquips = ids => { const l = (ids || []).map(i => cenAcha("equipamentos", i)).filter(e => e && e.ativo !== false); return l.length ? `<div class="ccs">${l.map(cenCartaoE).join("")}</div>` : ""; };
const cenAlerta = a => `<section class="cartao cen-al ${a.nivel === "perigo" ? "perigo" : ""}" data-k="al${esc(a.id)}"><div class="ct"><h2>${icon(ICONS[a.ic] ? a.ic : "alert")}${esc(a.nome)}</h2>${tag(a.nivel === "perigo" ? "Perigo" : "Atenção", a.nivel === "perigo" ? "s-cor" : "s-pau", a.nivel === "perigo" ? "bloqueado" : "alert")}</div><p class="forte">${esc(a.texto)}</p>${cenUl(a.itens)}${(a.pops || []).some(procById) ? `<div class="acoes" style="margin-top:12px">${a.pops.map(procById).filter(Boolean).map(p => `<button class="chip" data-proc="${esc(p.id)}">${icon("book")}${esc(p.nome)}</button>`).join("")}</div>` : ""}${cenFontes(a.fontes)}</section>`;
// padronização de cores: a administração define com a família; até lá, aparece "a definir"
function cenCores(ids, ed = false){
  const d = cen(); return `<div class="cen-cores">${d.areas.filter(a => !ids || ids.includes(a.id)).map(a => { const c = d.cores[a.id] || {}; const corpo = `<i style="--c:${CEN_COR[c.cor] || "transparent"}" class="${c.cor ? "" : "vazia"}"></i><span class="tx"><b>${esc(a.nome)}</b><small>${c.cor ? `${cap(c.cor)}${c.itens ? " · " + esc(c.itens) : ""}` : "Cor a definir"}</small>${c.obs ? `<small>${esc(c.obs)}</small>` : ""}</span>`; return ed ? `<button class="cor-a" data-k="co${a.id}" data-act="cen-cor" data-id="${a.id}">${corpo}${icon("edit", "p")}</button>` : `<div class="cor-a" data-k="co${a.id}">${corpo}</div>`; }).join("")}</div>`;
}

/* ---------- fichas ---------- */
function cenUsoHTML(p, u, aberto){
  const ats = u.atividades.map(a => cenAcha("atividades", a)).filter(a => a && a.ativo !== false), ok = u.situacao === "aprovada", nao = u.situacao === "contraindicada";
  const linha = [u.dil && "Diluição: " + u.dil, u.tempo && "Ação: " + u.tempo].filter(Boolean).join(" · ");
  const botoes = !isAdm() ? "" : `<div class="acoes nao-imp so-pg">${ok ? btn("Suspender", `data-act="cen-sit" data-t="produtos" data-id="${esc(p.id)}" data-u="${esc(u.id)}" data-s="pendente"`, {cls:"pq leve"}) : nao ? btn("Reabrir para validar", `data-act="cen-sit" data-t="produtos" data-id="${esc(p.id)}" data-u="${esc(u.id)}" data-s="pendente"`, {cls:"pq leve"}) : btn("Aprovar", `data-act="cen-sit" data-t="produtos" data-id="${esc(p.id)}" data-u="${esc(u.id)}" data-s="aprovada"`, {cls:"pq pri", ic:"certo"}) + btn("Contraindicar", `data-act="cen-sit" data-t="produtos" data-id="${esc(p.id)}" data-u="${esc(u.id)}" data-s="contraindicada"`, {cls:"pq per"})}</div>`;
  return `<details class="uso ${ok ? "ok" : nao ? "nao" : "pend"}" data-k="us${esc(u.id)}" ${aberto ? "open" : ""}><summary><span class="selo">${icon(ok ? "certo" : nao ? "bloqueado" : "alert")}</span><span class="tx"><b>${esc(u.nome)}</b><small>${esc(ok ? linha || "Conforme o rótulo" : nao ? "Contraindicado" : "Pendente de validação: a equipe não vê")}</small></span></summary><div class="uso-c">
    ${u.nota && isAdm() ? `<div class="caixa ouro">${icon("alert")}<div><b>${ok ? "Anotação" : nao ? "Por que não usar" : "O que falta confirmar"}</b><p>${esc(u.nota)}</p></div></div>` : ""}
    ${u.como.length ? `<div><h4>Modo correto de utilização</h4>${cenPassos(u.como)}</div>` : ""}
    ${u.dil || u.tempo ? `<dl class="dados">${u.dil ? `<div><dt>${icon("drop", "p")}Diluição</dt><dd>${esc(u.dil)}</dd></div>` : ""}${u.tempo ? `<div><dt>${icon("clock", "p")}Tempo de ação</dt><dd>${esc(u.tempo)}</dd></div>` : ""}</dl>` : ""}
    ${u.cuidados.length ? `<div class="ps cuid"><h3>${icon("alert")}Atenção</h3>${cenUl(u.cuidados)}</div>` : ""}
    ${ats.length ? `<div class="chips">${ats.map(a => `<a class="chip" ${cenLk("atividade/" + a.id)}>${icon(ICONS[a.ic] ? a.ic : "book")}${esc(a.nome)}</a>`).join("")}</div>` : ""}
    <div class="cen-fonte">${cenFonteUl(u.fontes)}${ok ? `<p>${u.por ? `Aprovada por ${esc(u.por)} em ${esc(new Date(u.em).toLocaleDateString("pt-BR"))}` : "Uso confirmado na fonte citada"}</p>` : ""}</div>${botoes}</div></details>`;
}
function cenProdutoHTML(p){
  const ap = cenAprovados(p), casa = ap.filter(u => u.local !== "roupas"), rou = ap.filter(u => u.local === "roupas"), contra = p.usos.filter(u => u.situacao === "contraindicada"), pend = p.usos.filter(u => u.situacao === "pendente"), cat = p.cats.map(cenCaminho).filter(Boolean);
  const grupo = (t, l, abre) => l.length ? `${t ? `<h4 class="cen-g">${t}</h4>` : ""}<div class="usos">${l.map((u, i) => cenUsoHTML(p, u, abre && !i && ap.length === 1)).join("")}</div>` : "", dois = casa.length && rou.length;
  return `<div class="cen-ficha"><div class="cen-top">${cenFoto(p, "gr")}<div class="tx">${cat.length ? `<div class="chips so-pg">${cat.map(c => `<a class="chip" href="#/${c.rota}" data-nav="${c.rota}">${icon(ICONS[c.cat.ic] ? c.cat.ic : "book")}${esc(c.nome)}</a>`).join("")}</div>` : ""}<p class="proc-o">${esc(p.finalidade)}</p>${p.versao || p.marca ? `<p class="mudo">${esc([p.marca, p.versao].filter(Boolean).join(" · "))}</p>` : ""}${p.preferencia ? `<p class="ajuda">${esc(p.preferencia)}</p>` : ""}</div></div>
    ${ap.length ? cenRegra("Nunca misture este produto com outro. Leia o rótulo da embalagem antes de usar.") : `<div class="caixa ouro">${icon("alert")}<div><b>Ainda sem uso aprovado</b><p>${isAdm() ? "Confirme as aplicações abaixo no rótulo ou com o fabricante para liberar à equipe." : "A responsável ainda está conferindo o rótulo. Pergunte antes de usar este produto."}</p></div></div>`}
    ${ap.length ? cenSec("certo", "Onde utilizar e como", grupo(dois ? "Na casa" : "", casa, true) + grupo(dois ? "Em roupas e calçados" : "", rou, true), "sim") : ""}
    ${p.naoUsar.length || contra.length ? `<section class="ps nao"><h3>${icon("bloqueado")}Onde não utilizar</h3>${cenUl([...contra.map(u => u.nome), ...p.naoUsar])}</section>` : ""}
    ${isAdm() && pend.length + contra.length ? cenSec("escudo", "Validação, só para a administração", `<div class="usos">${[...pend, ...contra].map(u => cenUsoHTML(p, u, false)).join("")}</div>`, "nao-imp so-pg") : ""}
    ${p.cuidados.length ? cenSec("alert", "Cuidados e restrições", cenUl(p.cuidados), "cuid") : ""}
    ${cenSec("aspirador", "Equipamentos necessários", cenEquips(p.equipamentos))}
    ${p.armazenamento.length ? cenSec("lock", "Armazenamento", cenUl(p.armazenamento)) : ""}
    ${p.versoes.length ? cenSec("etiqueta", "Versões do produto", `<dl class="dados col">${p.versoes.map(v => `<div><dt>${esc(v.n)}</dt><dd>${esc(v.i)}</dd></div>`).join("")}</dl>`) : ""}
    ${cenSec("book", "POPs relacionados", cenPops(p.pops))}${cenSec("video", "Vídeos", cenVideos(p.videos))}${cenFontes(p.fontes, p)}</div>`;
}
function cenEquipHTML(e){
  const amb = e.ambientes.map(cenAmb).filter(Boolean), cores = e.cats.some(c => /panos|esponjas|escovas/.test(c));
  return `<div class="cen-ficha"><div class="cen-top">${cenFoto(e, "gr")}<div class="tx"><p class="proc-o">${esc(e.finalidade)}</p>${amb.length ? `<div class="chips">${amb.map(a => tag(a, "", "home")).join("")}</div>` : ""}${e.situacao === "validar" ? `<p class="ajuda">Conteúdo a validar pela responsável. Em caso de dúvida, pergunte antes.</p>` : ""}</div></div>
    ${e.uso.length ? cenSec("certo", "Forma correta de uso", cenPassos(e.uso), "sim") : ""}${e.higiene.length ? cenSec("drop", "Higienização após o uso", cenUl(e.higiene)) : ""}${e.armazenamento ? cenSec("lock", "Armazenamento", `<p>${esc(e.armazenamento)}</p>`) : ""}
    ${e.cuidados.length ? cenSec("alert", "Cuidados e restrições", cenUl(e.cuidados), "cuid") : ""}${cores ? cenSec("paleta", "Cor de cada área", cenCores()) : ""}${cenSec("book", "POPs relacionados", cenPops(e.pops))}${cenSec("video", "Vídeos", cenVideos(e.videos))}${cenFontes(e.fontes, e)}</div>`;
}
function cenCheck(a){
  const m = (S.cenCk ||= {})[a.id] ||= {}, n = a.checklist.filter((_, i) => m[i]).length;
  return `<div class="ckl">${a.checklist.map((x, i) => `<label data-k="ck${i}"><input type="checkbox" data-cck="${esc(a.id)}.${i}" ${m[i] ? "checked" : ""}><i>${CHECK}</i><span>${esc(x)}</span></label>`).join("")}</div><p class="ajuda">${n} de ${a.checklist.length} conferidos. Esta lista é só um apoio: o registro oficial continua na rotina.${n ? ` <button class="lk" data-act="cen-ck-zerar" data-id="${esc(a.id)}">Recomeçar</button>` : ""}</p>`;
}
function cenAtivHTML(a){
  const ok = cenUsos(a.id), contra = cenUsos(a.id, "contraindicada"), prods = [...new Map(ok.map(x => [x.p.id, x.p])).values()], area = a.area && cen().areas.find(x => x.id === a.area), evitar = [...contra.map(x => `${x.p.nome}: contraindicado para esta atividade`), ...a.evitar];
  return `<div class="cen-ficha">${a.foto ? cenFoto(a, "gr") : ""}${a.situacao === "validar" ? `<div class="caixa ouro">${icon("alert")}<div><b>A validar</b><p>Passo a passo em conferência pela responsável. Na dúvida, pergunte antes.</p></div></div>` : ""}<p class="proc-o">${esc(a.objetivo)}</p>
    ${cenSec("frasco", "Produtos aprovados", prods.length ? `<div class="ccs">${prods.map(p => cenCartaoP(p, a.id)).join("")}</div>${cenRegra()}` : `<p class="caixa">${icon("frasco")}<span>${esc(a.semProduto || "Ainda não há produto aprovado para esta atividade. Pergunte à responsável antes de usar qualquer produto.")}</span></p>`)}
    ${a.semProduto && prods.length ? `<p class="ajuda">${esc(a.semProduto)}</p>` : ""}
    ${a.passos.length ? cenSec("list", "Passo a passo", cenPassos(a.passos), "sim") : ""}
    ${evitar.length ? `<section class="ps nao"><h3>${icon("bloqueado")}Não faça</h3>${cenUl(evitar)}</section>` : ""}
    ${a.cuidados.length ? cenSec("alert", "Cuidados", cenUl(a.cuidados), "cuid") : ""}
    ${cenSec("aspirador", "Equipamentos", cenEquips(a.equipamentos))}${area ? cenSec("paleta", "Cor dos panos e acessórios", cenCores([a.area])) : ""}
    ${a.checklist.length ? cenSec("check", "Conferência", cenCheck(a)) : ""}${cenSec("book", "Procedimentos da casa (POPs)", cenPops(a.pops))}${cenSec("video", "Vídeos", cenVideos(a.videos))}${cenFontes(a.fontes, a)}</div>`;
}
const cenCorpo = r => r.tipo === "produtos" ? cenProdutoHTML(r.x) : r.tipo === "equipamentos" ? cenEquipHTML(r.x) : r.tipo === "atividades" ? cenAtivHTML(r.x) : cenAlerta(r.x);
function folhaCentral(k){ const r = cenRef(k); if (!r) return toast("Este item não está mais na Central.", {tipo:"erro"}); cenVisto(k); folha(r.nome, `<div data-folha="${esc(k)}">${cenCorpo(r)}</div>`, {nome:"central", sub:CEN[r.tipo][1]}); }
// redesenha o que estiver aberto por cima, ou a página
function cenRepinta(){ const t = tarefaAberta(), g = $("#guia-c"); if (g && t) { desenhar(g, guiaHTMLDe(t, S.cenGuia)); hydratePhotos(g); } $$("[data-folha]").forEach(el => { const r = cenRef(el.dataset.folha); if (r) { desenhar(el, cenCorpo(r)); hydratePhotos(el); } }); atualizar(); }

/* ---------- a partir da atividade da rotina: "Consultar instruções" ---------- */
function botaoGuia(t){ const g = guiaDe(t); return g ? `<section data-k="guia"><button class="li inst-b" data-act="cen-guia"><span class="ico-q ouro">${icon("frasco")}</span><span class="tx"><b>Consultar instruções</b><small>${esc(g.lista.length > 1 ? "Produtos, equipamentos, passo a passo e cuidados" : g.lista[0].nome + ": produtos, equipamentos e cuidados")}</small></span>${icon("right", "p")}</button></section>` : ""; }
function guiaHTMLDe(t, id){
  const g = guiaDe(t); if (!g) return ""; const a = g.lista.find(x => x.id === id) || (g.lista.length === 1 ? g.lista[0] : null);
  return `${g.lista.length > 1 ? `<div class="chips rola" data-k="op">${g.lista.map(x => `<button class="chip" aria-pressed="${x === a}" data-act="cen-guia-ver" data-id="${esc(x.id)}">${icon(ICONS[x.ic] ? x.ic : "book")}${esc(x.nome)}</button>`).join("")}</div>` : ""}${g.certa ? "" : `<p class="ajuda" data-k="av">Sugestão pelo nome da atividade. Se não for esta, procure na Central ou pergunte à responsável.</p>`}<div data-k="co">${a ? cenAtivHTML(a) : vazio("frasco", "O que você vai limpar agora?", "Escolha acima para ver produtos, equipamentos, passo a passo e cuidados.")}</div>`;
}
function folhaGuia(){ const t = tarefaAberta(); if (!t) return; S.cenGuia = ""; folha("Instruções para esta atividade", `<div id="guia-c">${guiaHTMLDe(t, "")}</div>`, {nome:"guia-t", sub:t.t}); }

/* ---------- páginas ---------- */
const cenEspera = () => ({t:"Instruções", html:`${cab("Central de Instruções")}${cartao("", S.cenErro ? vazio("semrede", "A Central ainda não foi baixada neste aparelho", S.cenErro, btn("Tentar de novo", `data-act="cen-tentar"`, {cls:"pri", ic:"girar"})) : ossos(5, 44))}`, depois:() => { if (!S.cenErro) carregarCentral(); }});
function cenResultados(){
  const q = S.iq || "", f = S.cenF, l = cenBuscar(q, f), areas = cenAreasDe(q), pano = /\b(panos?|esponjas?|escovas?|cor|cores|flanelas?)\b/.test(achatar(q)), top = l[0];
  if (!l.length) return cartao("", vazio("search", "Nada cadastrado sobre isso", "A Central só mostra o que está cadastrado e aprovado. Tente uma palavra mais curta ou pergunte à responsável."), {k:"ach"});
  const linha = d => { const r = cenRef(d.k); return `<a class="li" data-k="r${esc(d.k)}" ${d.tipo === "pops" ? `href="#/${r.nav}" data-nav="${r.nav}"` : cenLk(d.k)}>${d.x.foto ? cenFoto(d.x, "mini") : `<span class="ico-q">${icon(ICONS[r.ic] ? r.ic : "book")}</span>`}<span class="tx"><b>${esc(d.nome)}</b><small class="duas-l">${d.tipo === "pops" ? "POP" : CEN[d.tipo][1]}${d.sub ? " · " + esc(d.sub) : ""}</small></span>${icon("right", "p")}</a>`; };
  let resp = "";
  if (q.trim() && top && top.p > 5) {
    const prods = top.tipo === "atividades" ? [...new Map(cenUsos(top.x.id).map(x => [x.p.id, x.p])).values()] : [];
    resp = cartao("", `<div class="cen-resp"><small class="mudo">Melhor resposta na Central</small><a class="li" ${top.tipo === "pops" ? `href="#/instrucoes/p/${esc(top.x.id)}" data-nav="instrucoes/p/${esc(top.x.id)}"` : cenLk(top.k)}>${top.x.foto ? cenFoto(top.x, "mini") : `<span class="ico-q ouro">${icon(ICONS[top.x.ic] ? top.x.ic : "book")}</span>`}<span class="tx"><b>${esc(top.nome)}</b><small>${esc(top.sub || "")}</small></span>${icon("right", "p")}</a>
      ${top.tipo === "atividades" ? prods.length ? `<h4>Produtos aprovados</h4><div class="ccs">${prods.map(p => cenCartaoP(p, top.x.id)).join("")}</div>${cenRegra()}` : `<p class="ajuda">${esc(top.x.semProduto || "Ainda não há produto aprovado para esta atividade.")}</p>` : ""}
      ${pano && areas.length ? `<h4>Cor definida para a área</h4>${cenCores(areas.map(a => a.id))}` : ""}</div>`, {k:"resp", cls:"destaque"});
  }
  const resto = resp ? l.slice(1) : l; return resp + (resto.length ? cartao(resp ? "Também na Central" : `${l.length === 1 ? "1 resultado" : l.length + " resultados"}`, `<div class="lista">${resto.slice(0, 60).map(linha).join("")}</div>`, {k:"ach"}) : "");
}
function cenInicio(){
  const d = cen(), f = S.cenF ||= {}, ed = isAdm(), buscando = (S.iq || "").trim() || f.tipo || f.amb || f.prod, pend = ed ? cenPendentes().length : 0;
  const filtro = (id, rot, ops, v) => `<select class="ent" id="${id}" aria-label="${rot}"><option value="">${rot}</option>${ops.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
  const fita = (tit, l, ic) => { const r = l.map(cenRef).filter(Boolean).slice(0, 8); return r.length ? cartao(tit, `<div class="cen-fita">${r.map(x => `<a class="cm" data-k="f${esc(x.k)}" ${x.tipo === "pops" ? `href="#/${x.nav}" data-nav="${x.nav}"` : cenLk(x.k)}>${x.x.foto ? cenFoto(x.x, "mini") : `<span class="ico-q">${icon(ICONS[x.ic] ? x.ic : ic)}</span>`}<span class="duas-l">${esc(x.nome)}</span></a>`).join("")}</div>`, {k:"ft" + ic}) : ""; };
  const quadro = c => { const n = c.id === "pops" ? H().instr.procs.length : c.id === "cuidados" ? cenAtivos("alertas").length : cenAtivos("atividades").filter(a => cenEm(a, c.id)).length + cenAtivos("equipamentos").filter(a => cenEm(a, c.id)).length + cenProdutosDe(c.id).length, fotos = c.id === "cuidados" || c.id === "pops" ? [] : cenProdutosDe(c.id).filter(p => p.foto).slice(0, 3); const r = c.id === "pops" ? "instrucoes/pops" : "instrucoes/categoria/" + c.id;
    return `<a class="cen-cat" data-tom="${esc(c.tom)}" data-k="q${esc(c.id)}" href="#/${r}" data-nav="${r}"><span class="fig"><span class="sig">${icon(ICONS[c.ic] ? c.ic : "book")}</span>${fotos.map(p => `<span class="mi-f"><img src="${/^m:/.test(p.foto) ? "" : "./" + esc(p.foto)}" ${/^m:/.test(p.foto) ? `data-ph="${esc(JSON.stringify({midia:p.foto.slice(2)}))}"` : ""} alt="" loading="lazy" width="640" height="640"></span>`).join("").replace(/src="" /g, "")}</span><b>${esc(c.nome)}</b><small class="duas-l">${esc(c.desc)}</small><em>${plural(n, "item", "itens")}</em></a>`; };
  return {t:"Instruções", html:`${cab("Central de Instruções", "O que usar, como usar e com quais cuidados, em um só lugar.", ed ? `<a class="btn" href="#/instrucoes/painel" data-nav="instrucoes/painel">${icon("ajustes")}Administrar${pend ? ` <span class="tag ouro num">${pend}</span>` : ""}</a>` : "")}
    <div class="cen-busca" data-k="bus"><label class="busca-c gr">${icon("search")}<input class="ent" id="iq" type="search" value="${esc(S.iq || "")}" placeholder="Pergunte: como limpar um tênis branco?" autocomplete="off" aria-label="Procurar na Central de Instruções"></label>
      <div class="cen-filtros">${filtro("cf-amb", "Todos os ambientes", d.ambientes.map(a => [a.id, a.nome]), f.amb)}${filtro("cf-tipo", "Tudo", [["atividades", "Atividades"], ["produtos", "Produtos"], ["equipamentos", "Equipamentos"], ["pops", "POPs"]], f.tipo)}${filtro("cf-prod", "Qualquer produto", cenAtivos("produtos").map(p => [p.id, p.nome]), f.prod)}</div>
      ${buscando ? `<div class="acoes">${btn("Limpar a busca", `data-act="cen-limpar"`, {cls:"pq leve", ic:"fechar"})}</div>` : `<div class="chips rola">${CEN_EXEMPLOS.map(x => `<button class="chip" data-act="cen-ex" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>`}</div>
    ${buscando ? cenResultados() : `<a class="cen-seg" data-k="seg" href="#/instrucoes/categoria/cuidados" data-nav="instrucoes/categoria/cuidados">${icon("alert")}<span><b>Nunca misture produtos.</b> Veja as misturas perigosas, a proteção necessária e o que fazer em um acidente.</span>${icon("right", "p")}</a>
    <div class="cen-cats" data-k="cats">${cenAtivos("categorias").map(quadro).join("")}</div>
    ${fita("Favoritos", cenMeus("cenFav"), "star")}${fita("Consultadas por último", cenMeus("cenRec"), "clock")}`}`};
}
function cenCategoria(ref){
  const [id, sid] = (ref || "").split("."), c = cenAcha("categorias", id); if (!c || (c.ativo === false && !isAdm())) return cenSumiu("Esta categoria não existe mais");
  const sub = sid && c.subs.find(s => s.id === sid), r = sub ? `${id}/${sid}` : id, base = "instrucoes/categoria/" + id;
  const bloco = (rota, k) => { const a = cenAtivos("atividades").filter(x => cenEm(x, rota)), p = cenProdutosDe(rota), e = [...new Set([...cenAtivos("equipamentos").filter(x => cenEm(x, rota)), ...(id === "equipamentos" || id === "panos" || id === "produtos" ? [] : a.flatMap(x => x.equipamentos).map(i => cenAcha("equipamentos", i)).filter(x => x && x.ativo !== false))])];
    return {n:a.length + p.length + e.length, html:`${a.length ? `<h4 class="cen-g">Atividades</h4><div class="lista">${a.map(cenLinhaA).join("")}</div>` : ""}${p.length ? `<h4 class="cen-g">Produtos compatíveis</h4>${cenRegra()}<div class="ccs">${p.map(x => cenCartaoP(x)).join("")}</div>` : ""}${e.length ? `<h4 class="cen-g">Equipamentos</h4><div class="ccs">${e.map(cenCartaoE).join("")}</div>` : ""}`}; };
  let corpo;
  if (id === "cuidados") corpo = `<div class="grade g2">${cenAtivos("alertas").map(cenAlerta).join("")}</div>${cartao("O que cada produto não pode tocar", cenAtivos("produtos").filter(p => p.naoUsar.length).map(p => `<details class="mais-d" data-k="nu${esc(p.id)}"><summary>${esc(p.nome)}</summary><div class="ps nao">${cenUl([...p.usos.filter(u => u.situacao === "contraindicada").map(u => u.nome), ...p.naoUsar])}</div><div class="acoes" style="margin:10px 0"><a class="btn pq" ${cenLk("produto/" + p.id)}>Abrir a ficha</a></div></details>`).join(""), {k:"rest"})}`;
  else if (sub || !c.subs.length) { const b = bloco(r); corpo = cartao("", b.n ? b.html : vazio("book", "Nada cadastrado aqui ainda", isAdm() ? "Cadastre em Administrar, escolhendo esta categoria." : ""), {k:"b" + r}); }
  else { const soltos = [...cenAtivos("atividades"), ...cenAtivos("produtos"), ...cenAtivos("equipamentos")].some(x => (x.cats || []).includes(id));
    corpo = `<section class="cartao cen-exp" data-k="exp">${c.subs.map(s => { const b = bloco(`${id}/${s.id}`), k = `${id}/${s.id}`, ab = !!(S.cenAb ||= {})[k]; return `<div class="exp ${ab ? "aberto" : ""}" data-k="x${esc(s.id)}"><button class="exp-h" data-cabre="${esc(k)}" aria-expanded="${ab}"><b>${esc(s.nome)}</b><small class="num">${plural(b.n, "item", "itens")}</small>${icon("down", "p chev")}</button>${ab ? `<div class="exp-c">${b.html || `<p class="mudo">Nada cadastrado aqui ainda.</p>`}</div>` : ""}</div>`; }).join("")}</section>${soltos ? cartao("Outros desta categoria", bloco(id).html, {k:"outros"}) : ""}`; }
  const cores = ["panos", "equipamentos"].includes(id) ? cartao("Cores por área", cenCores(null, isAdm()) + `<p class="ajuda">As cores evitam levar sujeira de um ambiente para outro. Quem define é a administração, com a família.</p>`, {k:"cores"}) : "";
  return {t:sub ? sub.nome : c.nome, trilha:[["Instruções", "instrucoes"], ...(sub ? [[c.nome, base]] : [])], volta:sub ? base : "instrucoes", html:`<header class="cen-h" data-tom="${esc(c.tom)}" data-k="cab"><span class="sig">${icon(ICONS[c.ic] ? c.ic : "book")}</span><div><h1>${esc(c.nome)}</h1><p>${esc(c.desc)}</p></div></header>
    ${c.subs.length ? `<nav class="chips rola" data-k="subs" aria-label="Subcategorias"><a class="chip" href="#/${base}" data-nav="${base}" ${sub ? "" : `aria-current="true"`}>Tudo</a>${c.subs.map(s => `<a class="chip" href="#/${base}.${esc(s.id)}" data-nav="${base}.${esc(s.id)}" ${sub === s ? `aria-current="true"` : ""}>${esc(s.nome)}</a>`).join("")}</nav>` : ""}${cores}${corpo}`};
}
const cenSumiu = t => ({t:"Instruções", volta:"instrucoes", html:cartao("", vazio("book", t, "", link("Voltar à Central", "instrucoes")))});
function cenPagina(k){
  const r = cenRef(k) || (isAdm() && (() => { const [rt, id] = k.split("/"), tipo = cenTipo(rt), x = tipo && cenAcha(tipo, id); return x ? {tipo, k, x, nome:x.nome} : null; })()); if (!r) return cenSumiu("Este item não está mais na Central");
  const cam = (r.x.cats || []).map(cenCaminho).filter(Boolean)[0], fav = cenMeus("cenFav").includes(k), sit = r.tipo === "produtos" ? (r.x.ativo === false ? cenSit(r.x) : "") : cenSit(r.x);
  return {t:r.nome, trilha:[["Instruções", "instrucoes"], ...(cam ? [[cam.cat.nome, "instrucoes/categoria/" + cam.cat.id], ...(cam.sub && cam.sub.nome !== r.nome ? [[cam.sub.nome, cam.rota]] : [])] : [])], volta:cam ? cam.rota : "instrucoes", depois:novo => { if (novo) cenVisto(k); },
    html:`${cab(r.nome, sit, `${icb("star", fav ? "Tirar dos favoritos" : "Guardar nos favoritos", `data-act="cen-fav" data-id="${esc(k)}" aria-pressed="${fav}"`, "fav")}${canPrint() ? btn("Imprimir", `data-act="imprimir-pagina"`, {ic:"printer", cls:"leve"}) : ""}${isAdm() ? link("Editar", `instrucoes/form/${r.tipo}.${r.x.id}`, {ic:"edit"}) : ""}`)}${isAdm() && ["validar", "pendente"].includes(r.x.situacao) ? `<div class="caixa ouro nao-imp" data-k="apr">${icon("escudo")}<div><b>${r.x.situacao === "validar" ? "A equipe já vê, com o aviso “a validar”" : "A equipe ainda não vê"}</b><div class="acoes" style="margin-top:8px">${btn("Aprovar", `data-act="cen-sit" data-t="${r.tipo}" data-id="${esc(r.x.id)}" data-u="" data-s="aprovada"`, {cls:"pq pri", ic:"certo"})}</div></div></div>` : ""}<div class="cen-pg">${r.tipo === "alertas" ? cenAlerta(r.x) : `<section class="cartao">${cenCorpo(r)}</section>`}</div>`};
}
// endereços: instrucoes · categoria/x.y · produto|equipamento|atividade|alerta/x · painel/aba · form/tipo.x
function telaCentral(sub, id){
  if (!cen()) return cenEspera();
  if (!sub) return cenInicio();
  if (sub === "categoria") return id === "pops" ? TELAS.instrucoes("pops") : cenCategoria(id);
  if (sub === "painel") return cenPainel(id);
  if (sub === "form") return cenForm(id || "");
  return cenTipo(sub) && sub !== "categoria" ? cenPagina(`${sub}/${id}`) : cenSumiu("Esta página não existe");
}
