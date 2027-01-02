/* ---------- Central de Instruções ---------- */
const linhaProc = p => `<a class="li" data-k="p${esc(p.id)}" href="#/instrucoes/p/${esc(p.id)}" data-nav="instrucoes/p/${esc(p.id)}"><span class="ico-q">${icon("book")}</span><span class="tx"><b>${esc(p.nome)}</b>${p.objetivo ? `<small class="duas-l">${esc(p.objetivo)}</small>` : ""}</span>${p.validar ? tag("A validar", "s-pau") : ""}${icon("right", "p")}</a>`;
function procBodyHTML(p){
  const ul = (arr, cls = "") => `<ul class="pl ${cls}">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, tem = a => a && a.length;
  const sec = (tit, arr, cls = "") => tem(arr) ? `<section class="ps ${cls}"><h3>${tit}</h3>${ul(arr)}</section>` : "";
  const ass = [];
  for (const d of H().days) d.blocks.forEach((b, i) => b.tasks.forEach(t => { if (t.proc === p.id) ass.push(`${d.name}, ${b.name || "bloco " + (i+1)}: ${t.t}`); }));
  return `<div class="proc">${p.validar ? `<div class="caixa ouro">${icon("alert")}<div><b>A validar</b><p>${esc(p.fonte || "Conferir com a responsável pela casa e com os rótulos dos produtos.")}</p></div></div>` : p.fonte ? `<p class="ajuda">${esc(p.fonte)}</p>` : ""}
    ${p.objetivo ? `<p class="proc-o">${esc(p.objetivo)}</p>` : ""}
    ${tem(p.materiais) || tem(p.produtos) ? `<div class="grade g2">${sec("Materiais", p.materiais)}${sec("Produtos recomendados", p.produtos)}</div>` : ""}
    ${tem(p.proibidos) ? `<section class="ps nao"><h3>${icon("bloqueado")}Não usar</h3>${ul(p.proibidos)}</section>` : ""}
    ${tem(p.passos) ? `<section class="ps"><h3>Passo a passo</h3><ol class="passos">${p.passos.map(x => `<li><span>${esc(x)}</span></li>`).join("")}</ol></section>` : ""}
    ${tem(p.cuidados) ? `<section class="ps cuid"><h3>${icon("alert")}Cuidados</h3>${ul(p.cuidados)}</section>` : ""}
    ${tem(p.imagens) ? `<section class="ps"><h3>Imagens</h3><div class="pimgs">${p.imagens.map((src, i) => `<button data-zoomsrc="${i}" data-pid="${esc(p.id)}" aria-label="Ampliar a imagem ${i+1}"><img src="${esc(src)}" alt="Imagem ${i+1} do procedimento" loading="lazy"></button>`).join("")}</div></section>` : ""}
    ${tem(p.videos) ? `<section class="ps"><h3>Vídeos</h3><div class="acoes">${p.videos.filter(v => /^https:\/\//i.test(v)).map((v, i) => `<a class="btn" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${icon("video")}Assistir ao vídeo ${i+1}</a>`).join("")}</div></section>` : ""}
    ${tem(p.criterios) || tem(p.checklist) ? `<div class="grade g2">${sec("Está pronto quando", p.criterios, "ok")}${sec("Checklist de conferência", p.checklist, "ok")}</div>` : ""}
    ${ass.length ? `<details class="mais-d"><summary>Onde aparece na rotina (${ass.length})</summary>${ul(ass.slice(0, 30))}</details>` : ""}</div>`;
}
const buscaProcs = q => { const t = achatar(q).split(/\s+/).filter(Boolean); return t.length ? H().instr.procs.filter(p => { const x = achatar([p.nome, p.objetivo, (catById(p.cat) || {}).nome, ...(p.passos || []), ...(p.produtos || []), ...(p.materiais || [])].join(" ")); return t.every(y => x.includes(y)); }) : null; };
TELAS.instrucoes = function(sub, id){
  const I = H().instr, ed = isAdm(), base = [["Instruções", "instrucoes"], ["Procedimentos", "instrucoes/pops"]];
  if (!["editar", "p", "c", "pops"].includes(sub)) return telaCentral(sub, id);
  if (sub === "editar") return telaProcEdit(id);
  if (sub === "p") {
    const p = procById(id); if (!p) return {t:"Instruções", volta:"instrucoes/pops", html:cartao("", vazio("book", "Este procedimento não existe mais", "", link("Ver todos os procedimentos", "instrucoes/pops")))};
    const c = catById(p.cat), s = c && c.subs.find(x => x.id === p.sub), outros = I.procs.filter(x => x.cat === p.cat && x.id !== p.id);
    return {t:p.nome, trilha:[...base, ...(c ? [[c.nome, "instrucoes/c/" + c.id]] : [])], volta:c ? "instrucoes/c/" + c.id : "instrucoes/pops", html:`${cab(p.nome, s ? esc(s.nome) : "", `${canPrint() ? btn("Imprimir", `data-act="imprimir-pagina"`, {ic:"printer", cls:"leve"}) : ""}${ed ? link("Editar", "instrucoes/editar/" + p.id, {ic:"edit"}) + icb("trash", "Excluir o procedimento", `data-act="proc-del" data-id="${esc(p.id)}"`, "per") : ""}`)}
      <div class="ini uma"><div class="col"><section class="cartao">${procBodyHTML(p)}</section></div>${outros.length ? `<div class="col nao-imp">${cartao("Na mesma categoria", `<div class="lista">${outros.map(linhaProc).join("")}</div>`)}</div>` : ""}</div>`};
  }
  if (sub === "c") {
    const c = catById(id); if (!c) return {t:"Instruções", volta:"instrucoes/pops", html:cartao("", vazio("book", "Esta categoria não existe mais", "", link("Ver todos os procedimentos", "instrucoes/pops")))};
    const grupos = [...c.subs.map(s => ({s, ps:I.procs.filter(p => p.cat === c.id && p.sub === s.id)})), {s:null, ps:I.procs.filter(p => p.cat === c.id && !c.subs.some(s => s.id === p.sub))}].filter(g => g.ps.length || (g.s && ed));
    return {t:c.nome, trilha:base, volta:"instrucoes/pops", html:`${cab(c.nome, "", ed ? btn("Novo procedimento", `data-act="proc-new" data-cat="${esc(c.id)}"`, {cls:"pri", ic:"plus"}) + icb("mais", "Opções da categoria", `data-act="cat-menu" data-id="${esc(c.id)}" aria-haspopup="dialog"`) : "")}
      ${grupos.map(g => cartao(g.s ? g.s.nome : c.subs.length ? "Outros" : "", g.ps.length ? `<div class="lista">${g.ps.map(linhaProc).join("")}</div>` : `<p class="mudo">Nenhum procedimento nesta subcategoria.</p>`, {k:"s" + (g.s ? g.s.id : "_"), lado:ed && g.s ? `<span class="acoes" style="gap:2px">${icb("plus", "Novo procedimento em " + g.s.nome, `data-act="proc-new" data-cat="${esc(c.id)}" data-sub="${esc(g.s.id)}"`)}${icb("edit", "Editar a subcategoria", `data-act="sub-edit" data-id="${esc(g.s.id)}"`)}</span>` : ""})).join("") || cartao("", vazio("book", "Nenhum procedimento nesta categoria", "", ed ? btn("Criar o primeiro", `data-act="proc-new" data-cat="${esc(c.id)}"`, {cls:"pri", ic:"plus"}) : ""))}`};
  }
  const achados = buscaProcs(S.pq || ""), val = I.procs.filter(p => p.validar).length;
  return {t:"Procedimentos Operacionais Padrão", trilha:base.slice(0, 1), volta:"instrucoes", html:`${cab("Procedimentos Operacionais Padrão", "POPs da casa: materiais, produtos, passo a passo e cuidados de cada atividade.", ed ? btn("Novo procedimento", `data-act="proc-new"`, {cls:"pri", ic:"plus"}) : "")}
    <label class="busca-c gr" data-k="pq">${icon("search")}<input class="ent" id="pq" type="search" value="${esc(S.pq || "")}" placeholder="Procurar: mármore, banheiro, camurça…" autocomplete="off" aria-label="Procurar procedimentos"></label>
    ${achados ? cartao("", achados.length ? `<div class="lista">${achados.map(linhaProc).join("")}</div>` : vazio("search", "Nada encontrado", "Tente uma palavra mais curta."), {k:"ach"})
    : `<div class="cats" data-k="cats">${I.cats.map(c => { const n = I.procs.filter(p => p.cat === c.id).length; return `<a class="cat" data-k="c${esc(c.id)}" href="#/instrucoes/c/${esc(c.id)}" data-nav="instrucoes/c/${esc(c.id)}"><span class="ico-q ouro">${icon(c.icon || "book")}</span><b>${esc(c.nome)}</b><small>${plural(n, "procedimento", "procedimentos")}</small></a>`; }).join("")}${ed ? `<button class="cat nova" data-k="nova" data-act="cat-new">${icon("plus")}<b>Nova categoria</b></button>` : ""}</div>
    ${ed && val ? `<p class="mudo" data-k="val" style="margin-top:16px">${plural(val, "procedimento está marcado", "procedimentos estão marcados")} “a validar”. Confira com os rótulos e fabricantes antes de liberar.</p>` : ""}`}`};
};
function telaProcEdit(id){
  const I = H().instr, novo = id === "novo", np = S.newProc || {};
  const p = novo ? {id:"", cat:np.cat || (I.cats[0] || {}).id, sub:np.sub || "", nome:"", objetivo:"", materiais:[], produtos:[], proibidos:[], passos:[], cuidados:[], imagens:[], videos:[], criterios:[], checklist:[], validar:true, fonte:""} : procById(id);
  if (!p) return TELAS.instrucoes("p", id);
  if (!I.cats.length) return {t:"Novo procedimento", volta:"instrucoes", html:cartao("", vazio("book", "Crie uma categoria primeiro", "Os procedimentos ficam organizados por categoria.", btn("Nova categoria", `data-act="cat-new"`, {cls:"pri"})))};
  if (!S.procImgs || S.procImgs.id !== (p.id || "novo")) S.procImgs = {id:p.id || "novo", list:(p.imagens || []).slice()};
  const ta = (k, lab, ph = "", aj = "") => campo(lab, `<textarea class="ent" id="pe-${k}" placeholder="${esc(ph)}">${esc((p[k] || []).join("\n"))}</textarea>`, {dica:"um por linha", ajuda:aj});
  const volta = novo ? "instrucoes/c/" + p.cat : "instrucoes/p/" + p.id, t = novo ? "Novo procedimento" : "Editar procedimento";
  return {t, trilha:[["Instruções", "instrucoes"]], volta, html:`${cab(t, novo ? "" : esc(p.nome))}<form class="form-l" id="pe-form" data-form="proc" data-id="${esc(p.id)}">
    ${cartao("Identificação", `${campo("Nome", ent("pe-nome", p.nome, `maxlength="120" autocomplete="off"`))}<div class="duas">${campo("Categoria", sel("pe-cat", I.cats.map(c => [c.id, c.nome]), p.cat))}${campo("Subcategoria", sel("pe-sub", subsDe(p.cat), p.sub), {dica:"opcional"})}</div>${campo("Objetivo", `<textarea class="ent" id="pe-objetivo">${esc(p.objetivo)}</textarea>`)}`)}
    ${cartao("Materiais e produtos", ta("materiais", "Materiais") + ta("produtos", "Produtos recomendados", "Ex.: detergente neutro, diluído conforme o rótulo", "Use as informações dos rótulos e dos fabricantes.") + ta("proibidos", "Não usar"))}
    ${cartao("Execução", ta("passos", "Passo a passo, na ordem") + ta("cuidados", "Cuidados") + ta("criterios", "Está pronto quando") + ta("checklist", "Checklist de conferência"))}
    ${cartao("Imagens e vídeos", `<div id="pe-imgs">${procImgsHTML()}</div>${ta("videos", "Vídeos", "https://…", "Somente links que começam com https.")}`)}
    ${cartao("Validação", `${chave("Conteúdo ainda a validar", `id="pe-validar"`, p.validar, "Aparece um aviso para a equipe até alguém conferir.")}${campo("Fonte ou observação", `<textarea class="ent" id="pe-fonte" placeholder="Rótulo, fabricante ou orientação da casa">${esc(p.fonte || "")}</textarea>`)}`)}
    <div class="acoes fixas"><a class="btn" href="#/${volta}" data-nav="${volta}">Cancelar</a>${btn("Salvar procedimento", "", {cls:"pri", tipo:"submit"})}</div></form>`};
}
const subsDe = cat => [["", "Nenhuma"], ...((catById(cat) || {subs:[]}).subs).map(s => [s.id, s.nome])];
function procImgsHTML(){
  const l = S.procImgs.list;
  return `<div class="pimgs">${l.map((src, i) => `<div data-k="im${i}"><img src="${esc(src)}" alt="Imagem ${i+1}">${btn("Remover", `data-act="pimg-del" data-i="${i}"`, {cls:"pq per larg"})}</div>`).join("")}</div>${l.length < 4 ? btn(l.length ? "Adicionar outra imagem" : "Adicionar imagem", `data-act="pimg-add"`, {ic:"image", cls:"tracejado larg"}) : `<p class="ajuda">São até 4 imagens por procedimento.</p>`}`;
}
function procSave(id){
  const I = H().instr, v = k => $("#pe-" + k).value, linhas = k => v(k).split("\n").map(s => s.trim()).filter(Boolean), nome = v("nome").trim();
  if (nome.length < 3) { toast("Informe o nome do procedimento.", {tipo:"erro"}); $("#pe-nome").focus(); return; }
  const links = linhas("videos"), videos = links.filter(u => /^https:\/\//i.test(u));
  const cat = v("cat"); let sub = v("sub"); if (!(catById(cat) || {subs:[]}).subs.some(s => s.id === sub)) sub = "";
  const data = {cat, sub, nome, objetivo:v("objetivo").trim(), materiais:linhas("materiais"), produtos:linhas("produtos"), proibidos:linhas("proibidos"), passos:linhas("passos"), cuidados:linhas("cuidados"), criterios:linhas("criterios"), checklist:linhas("checklist"), videos, imagens:S.procImgs.list.slice(), validar:$("#pe-validar").checked, fonte:v("fonte").trim()};
  let p = id && procById(id);
  if (p) Object.assign(p, data); else { p = {id:"p" + uid(), ...data}; I.procs.push(p); }
  S.procImgs = null; S.newProc = null; S.sujo = false; gravar(); go("instrucoes/p/" + p.id);
  toast(videos.length !== links.length ? "Salvo. Só os links https foram mantidos nos vídeos." : "Procedimento salvo", {tipo:"ok"});
}
$("#imgin").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f || !S.procImgs) return;
  try {
    const blob = await compress(f, 900, 0.62), url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
    S.procImgs.list.push(url); S.sujo = true; const cx = $("#pe-imgs"); if (cx) cx.innerHTML = procImgsHTML();
  } catch(err) { toast("Não foi possível usar esta imagem.", {tipo:"erro"}); }
});

/* ---------- regras da casa ---------- */
const GSECT = [["freq", "Frequências"], ["amb", "Cuidados por ambiente"], ["princ", "Princípios"], ["val", "A validar"]];
function guiaHTML(g, i){
  const num = g.section === "princ" || g.section === "val";
  return `<section class="cartao guia" data-k="g${esc(g.id)}" id="g-${esc(g.id)}"><div class="ct"><h2>${num ? `<span class="n-g num">${i+1}</span>` : icon(ICONS[g.icon] ? g.icon : "list")}${esc(g.title)}</h2>${g.section === "freq" && g.status ? tag(g.status, g.status === "Definido" ? "s-ok" : "s-pau") : ""}${isAdm() ? icb("edit", "Editar " + g.title, `data-gedit="${esc(g.id)}"`) : ""}</div>${g.meta ? `<p class="sobre">${esc(g.meta)}</p>` : ""}${num ? g.items.map(x => `<p>${esc(x)}</p>`).join("") : `<ul class="pl">${g.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`}</section>`;
}
TELAS.regras = function(){
  const h = H(), act = activeDays(), ed = isAdm(), has = k => h.guides.some(g => g.section === k);
  const abas = [["semana", "Semana"], ...GSECT.slice(0, 2).filter(([k]) => ed || has(k)), ["fim", "Encerramento"], ...GSECT.slice(2).filter(([k]) => ed || has(k))];
  if (!abas.some(([k]) => k === S.regra)) S.regra = "semana";
  let corpo = "", acao = "";
  if (S.regra === "semana") corpo = act.length ? `<div class="grade g3">${act.map(d => { const t = d.blocks.reduce((a, x) => a + x.tasks.filter(y => (y.t || "").trim()).length, 0); return `<section class="cartao" data-k="d${d.id}"><div class="ct"><h2>${esc(d.name)}</h2><small>${plural(d.blocks.length, "bloco", "blocos")}, ${plural(t, "atividade", "atividades")}</small></div>${d.focus ? `<p class="forte">${esc(d.focus)}</p>` : ""}${d.goal ? `<p style="color:var(--tinta2);margin-top:6px">${esc(d.goal)}</p>` : ""}${d.priorities.length ? `<ul class="prior">${d.priorities.map(x => `<li>${icon("star", "p")}${esc(x)}</li>`).join("")}</ul>` : ""}</section>`; }).join("")}</div>` : cartao("", vazio("calendar", "Nenhum dia com rotina ativa"));
  else if (S.regra === "fim") {
    corpo = `<div class="grade g2">${(h.closing.some(c => c.t.trim()) ? cartao("Conferência final, todos os dias", `<ul class="pl ok">${h.closing.filter(c => c.t.trim()).map(c => `<li>${esc(c.t)}</li>`).join("")}</ul>`) : "") + act.filter(d => d.blocks.length).map(d => { const b = d.blocks[d.blocks.length-1]; return cartao(d.name, `<ul class="pl">${b.tasks.filter(t => t.t.trim()).map(t => `<li>${esc(t.t)}</li>`).join("")}</ul>`, {sobre:esc(b.name)}); }).join("")}</div>`;
    if (ed) acao = link("Editar a conferência", "editar/" + (act[0] || h.days[0]).id, {ic:"edit"});
  } else {
    const l = h.guides.filter(g => g.section === S.regra);
    corpo = l.length ? `<div class="grade g2">${l.map(guiaHTML).join("")}</div>` : cartao("", vazio("diretriz", "Nenhuma orientação nesta seção", "", ed ? btn("Adicionar orientação", `data-gadd="${S.regra}"`, {cls:"pri", ic:"plus"}) : ""));
    if (ed) acao = btn("Adicionar orientação", `data-gadd="${S.regra}"`, {ic:"plus"});
  }
  return {t:"Regras da casa", html:`${cab("Regras da casa", "", acao)}<div class="barra-f rola">${segs(abas, S.regra, "data-rtab", "Seções das regras")}</div>${corpo}`};
};
function guideSheet(g, section){
  const novo = !g; g = g || {section, title:"", meta:"", icon:"list", items:[], status:"Definido"};
  const sec = g.section, num = sec === "princ" || sec === "val", fr = sec === "freq";
  folha(novo ? "Nova orientação" : "Editar orientação", `${campo("Título", ent("g-title", g.title, `autofocus autocomplete="off"`))}
    ${num ? "" : campo(fr ? "Frequência e dias" : "Detalhe", ent("g-meta", g.meta || ""), {dica:fr ? "" : "opcional"})}${fr ? campo("Situação", sel("g-status", [["Definido", "Definido"], ["A validar", "A validar"]], g.status)) : ""}
    ${num ? "" : campo("Ícone", sel("g-icon", ICON_CHOICES.map(n => [n, ICON_NOMES[n]]), g.icon))}
    ${campo(num ? "Descrição" : "Itens", `<textarea class="ent" id="g-items" style="min-height:160px">${esc(g.items.join("\n"))}</textarea>`, {dica:"um por linha"})}`,
    {sub:(GSECT.find(([k]) => k === sec) || [])[1], nome:"guia", pe:`${novo ? "" : btn("Excluir", `data-act="g-del" data-id="${esc(g.id)}"`, {cls:"per"})}${btn("Salvar", `data-act="g-save" data-id="${novo ? "" : esc(g.id)}" data-sec="${sec}"`, {cls:"pri"})}`});
}
function guideSave(id, sec){
  const h = H(), v = s => { const el = $(s); return el ? el.value.trim() : ""; }, title = v("#g-title");
  if (!title) { toast("Informe um título.", {tipo:"erro"}); $("#g-title").focus(); return; }
  const data = {title, meta:v("#g-meta"), status:v("#g-status") || undefined, icon:v("#g-icon") || "list", items:$("#g-items").value.split("\n").map(s => s.trim()).filter(Boolean)};
  if (id) { const g = h.guides.find(g => g.id === id); if (!$("#g-icon")) delete data.icon; Object.assign(g, data); } else h.guides.push({id:uid(), section:sec, ...data});
  gravar(); fechar(); atualizar(); toast("Orientação salva", {tipo:"ok"});
}
