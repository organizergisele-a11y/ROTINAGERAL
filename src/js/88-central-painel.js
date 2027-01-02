/* ---------- Central de Instruções: administração ----------
   Tudo o que aparece na Central se cadastra por aqui. O servidor confere a permissão, a fonte e o histórico. */
const CEN_ABAS = [["validar", "Para validar"], ["produtos", "Produtos"], ["equipamentos", "Equipamentos"], ["atividades", "Atividades"], ["alertas", "Alertas"], ["categorias", "Categorias"], ["cores", "Cores"], ["historico", "Histórico"]];
const CEN_SITS = [["pendente", "Pendente: só a administração vê"], ["validar", "A validar: a equipe vê com aviso"], ["aprovada", "Aprovada"]];
const CEN_USOS = [["pendente", "Pendente: só a administração vê"], ["aprovada", "Aprovada"], ["contraindicada", "Contraindicada"]];
const CEN_TONS = [["azul", "Azul"], ["verde", "Verde"], ["ouro", "Dourado"], ["grafite", "Grafite"], ["terra", "Terra"], ["vinho", "Vinho"], ["lilas", "Lilás"], ["turquesa", "Turquesa"], ["vermelho", "Vermelho"], ["oliva", "Oliva"]];
const cenD = (t, id, x = "") => `data-t="${t}" data-id="${esc(id)}" ${x}`;

function cenPainel(aba){
  const a = CEN_ABAS.some(x => x[0] === aba) ? aba : "validar", pend = cenPendentes(), val = cenAValidar(), d = cen(), n = {validar:pend.length};
  const novo = CEN[a] ? link(`${a === "produtos" || a === "equipamentos" || a === "alertas" ? "Novo" : "Nova"} ${CEN[a][1].toLowerCase()}`, `instrucoes/form/${a}.novo`, {cls:"pri", ic:"plus"}) : "";
  let corpo = "";
  if (a === "validar") corpo = cenValidar(pend, val);
  else if (a === "cores") corpo = cenCoresPainel();
  else if (a === "historico") corpo = cartao("Histórico de alterações", d.hist.length ? `<ul class="feed">${d.hist.slice(0, S.cenHist || 40).map(h => `<li data-k="h${esc(h.id)}"><b>${esc(h.titulo)}</b>: ${esc(h.det)}<small>${esc(h.nome)}, ${esc(dhm(h.em))}</small></li>`).join("")}</ul>${d.hist.length > (S.cenHist || 40) ? btn("Mostrar mais", `data-act="cen-hist"`, {cls:"larg"}) : ""}` : vazio("clock", "Nenhuma alteração ainda", "O que for mudado na Central aparece aqui, com nome, data e o que mudou."));
  else {
    const q = achatar(S.cenQ || ""), l = d[a].filter(x => !q || achatar([x.nome, x.marca, x.objetivo, x.finalidade].join(" ")).includes(q));
    corpo = `<label class="busca-c gr" data-k="cq">${icon("search")}<input class="ent" id="cen-q" type="search" value="${esc(S.cenQ || "")}" placeholder="Procurar em ${esc(CEN[a][2].toLowerCase())}" autocomplete="off" aria-label="Procurar em ${esc(CEN[a][2].toLowerCase())}"></label>${cartao("", l.length ? `<div class="lista">${l.map(x => cenLinhaAdm(a, x)).join("")}</div>` : vazio("search", "Nada encontrado"), {k:"l" + a})}`;
  }
  return {t:"Administrar a Central", trilha:[["Instruções", "instrucoes"]], volta:"instrucoes", html:`${cab("Administrar a Central", "Cadastros, fotografias, cores e aprovação do que a equipe pode consultar.", novo)}
    <nav class="chips rola" data-k="abas" aria-label="Áreas da administração">${CEN_ABAS.map(([k, t]) => `<a class="chip" href="#/instrucoes/painel/${k}" data-nav="instrucoes/painel/${k}" ${k === a ? `aria-current="true"` : ""}>${t}${n[k] ? ` <b>${n[k]}</b>` : ""}</a>`).join("")}</nav><div data-k="p${a}">${corpo}</div>`};
}
function cenLinhaAdm(t, x){
  const pend = t === "produtos" ? x.usos.filter(u => u.situacao === "pendente").length : 0, ap = t === "produtos" ? cenAprovados(x).length : 0;
  const sub = t === "produtos" ? `${plural(ap, "uso aprovado", "usos aprovados")}${pend ? `, ${pend} a validar` : ""}` : t === "categorias" ? plural(x.subs.length, "subcategoria", "subcategorias") : x.objetivo || x.finalidade || x.texto || "";
  return `<div class="li cen-adm ${x.ativo === false ? "off" : ""}" data-k="ad${esc(x.id)}">${x.foto ? cenFoto(x, "mini") : `<span class="ico-q">${icon(ICONS[x.ic] ? x.ic : "book")}</span>`}<a class="tx" href="#/instrucoes/form/${t}.${esc(x.id)}" data-nav="instrucoes/form/${t}.${esc(x.id)}"><b>${esc(x.nome)}</b><small class="duas-l">${esc(sub)}</small></a>${cenSit(x)}${icb("mais", `Opções de ${x.nome}`, `data-act="cen-menu" ${cenD(t, x.id)} aria-haspopup="dialog"`)}</div>`;
}
function cenValidar(pend, val){
  const por = new Map(); for (const p of pend.filter(p => p.u)) { if (!por.has(p.x.id)) por.set(p.x.id, []); por.get(p.x.id).push(p); }
  const itens = pend.filter(p => !p.u), botoes = (t, x, u) => `<div class="acoes">${btn("Aprovar", `data-act="cen-sit" ${cenD(t, x.id, `data-u="${esc(u ? u.id : "")}" data-s="aprovada"`)}`, {cls:"pq pri", ic:"certo"})}${u ? btn("Contraindicar", `data-act="cen-sit" ${cenD(t, x.id, `data-u="${esc(u.id)}" data-s="contraindicada"`)}`, {cls:"pq per"}) : ""}${link("Editar", `instrucoes/form/${t}.${x.id}`, {cls:"pq"})}</div>`;
  return `<div class="caixa" data-k="exp">${icon("escudo")}<div><b>Como funciona</b><p>O que está pendente não aparece para a equipe. Confirme no rótulo, no site ou no atendimento do fabricante e só então aprove, informando onde confirmou.</p></div></div>
    ${[...por.values()].map(l => cartao(l[0].x.nome, `<div class="cen-val">${l.map(({x, u}) => `<div data-k="v${esc(u.id)}"><b>${esc(u.nome)}</b>${u.nota ? `<p>${esc(u.nota)}</p>` : ""}${u.como.length ? "" : `<p class="mudo">Falta escrever o modo de usar.</p>`}${botoes("produtos", x, u)}</div>`).join("")}</div>`, {k:"vp" + l[0].x.id, lado:cenFoto(l[0].x, "mini")})).join("")}
    ${itens.length ? cartao("Cadastros pendentes", `<div class="cen-val">${itens.map(({tipo, x}) => `<div data-k="vi${esc(x.id)}"><b>${esc(x.nome)}</b><p>${esc(CEN[tipo][1])}</p>${botoes(tipo, x)}</div>`).join("")}</div>`, {k:"vit"}) : ""}
    ${pend.length ? "" : cartao("", vazio("certo", "Nada pendente", "Todas as aplicações de produtos já foram aprovadas ou contraindicadas."), {k:"v0"})}
    ${val.length ? cartao("Já visíveis, com o aviso “a validar”", `<p class="sobre">Passos e orientações gerais que a equipe já consulta. Confira e aprove quando estiverem de acordo com a sua metodologia.</p>${["atividades", "equipamentos", "alertas"].map(t => { const l = val.filter(v => v.tipo === t); return l.length ? `<details class="mais-d" data-k="vv${t}"><summary>${CEN[t][2]} (${l.length})</summary><div class="lista">${l.map(({x}) => `<div class="li" data-k="vx${esc(x.id)}"><a class="tx" ${cenLk(`${CEN[t][0]}/${x.id}`)}><b>${esc(x.nome)}</b><small class="duas-l">${esc(x.objetivo || x.finalidade || x.texto || "")}</small></a>${btn("Aprovar", `data-act="cen-sit" ${cenD(t, x.id, `data-u="" data-s="aprovada"`)}`, {cls:"pq"})}</div>`).join("")}</div></details>` : ""; }).join("")}`, {k:"vv"}) : ""}`;
}
/* cores: a mesma cor em áreas que não podem se misturar vira aviso */
const CEN_SUJAS = ["vasos", "banheiros", "externas"];
function cenChoques(cores){ const d = cen(), l = d.areas.filter(a => (cores[a.id] || {}).cor), out = []; l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (cores[a.id].cor === cores[b.id].cor && CEN_SUJAS.includes(a.id) !== CEN_SUJAS.includes(b.id) || (cores[a.id].cor === cores[b.id].cor && (a.id === "vasos" || b.id === "vasos"))) out.push([a.nome, b.nome, cores[a.id].cor]); })); return out; }
function cenCoresPainel(){
  const regras = H().guides.flatMap(g => [g.meta, ...(g.items || [])].filter(x => x && /\bcores\b|\bpor cor\b/i.test(x)).map(x => ({t:g.title, x}))), ch = cenChoques(cen().cores);
  return `${ch.length ? `<div class="caixa cor" data-k="ch">${icon("alert")}<div><b>Mesma cor em áreas que não podem se misturar</b>${ch.map(c => `<p>${esc(cap(c[2]))}: ${esc(c[0])} e ${esc(c[1])}</p>`).join("")}</div></div>` : ""}${cartao("Cor de cada área", `<p class="sobre">Toque em uma área para definir a cor dos panos, esponjas e acessórios. Enquanto não houver cor, a equipe vê “a definir”.</p>${cenCores(null, true)}`, {k:"cores"})}${regras.length ? cartao("O que as regras da casa já dizem", `<ul class="pl">${regras.map(r => `<li>${esc(r.x)} <small class="mudo">${esc(r.t)}</small></li>`).join("")}</ul>`, {k:"regras"}) : ""}`;
}
function folhaCor(id){
  const a = cen().areas.find(x => x.id === id), c = cen().cores[id] || {}; if (!a) return;
  folha(a.nome, `<fieldset class="cen-pal"><legend>Cor</legend>${[["", "A definir"], ...Object.keys(CEN_COR).map(k => [k, cap(k)])].map(([v, t]) => `<label><input type="radio" name="cc-cor" value="${v}" ${(c.cor || "") === v ? "checked" : ""}><i style="--c:${CEN_COR[v] || "transparent"}" class="${v ? "" : "vazia"}"></i><span>${t}</span></label>`).join("")}</fieldset>${campo("Vale para", ent("cc-itens", c.itens || "", `maxlength="200" placeholder="Ex.: pano de microfibra e esponja"`), {dica:"opcional"})}${campo("Observação", ent("cc-obs", c.obs || "", `maxlength="300"`), {dica:"opcional"})}`, {tipo:"dialogo", nome:"cor", pe:`${btn("Cancelar", `data-act="fechar"`)}${btn("Salvar a cor", `data-act="cen-cor-ok" data-id="${id}"`, {cls:"pri"})}`});
}
async function cenCorSalvar(b){
  const id = b.dataset.id, cor = $('input[name="cc-cor"]:checked').value, corpo = {op:"cor", area:id, cor, itens:$("#cc-itens").value.trim(), obs:$("#cc-obs").value.trim()}, nome = (cen().areas.find(a => a.id === id) || {}).nome, ch = cenChoques({...cen().cores, [id]:{cor}}).filter(x => x.includes(nome));
  if (cor && ch.length && !await confirmar({titulo:"Usar a mesma cor nestas áreas?", texto:`${cap(cor)} já é a cor de ${ch.map(x => x[0] === nome ? x[1] : x[0]).join(" e ")}. Cores iguais facilitam levar sujeira de um lugar para outro.`, ok:"Usar mesmo assim", perigo:true})) return;
  await cenAplicar(corpo, b, "Cor salva", () => fecharTudo());
}

/* ---------- aprovar, contraindicar, ativar ---------- */
async function cenAplicar(corpo, b, ok, depois){
  ocupado(b, true);
  try { const r = await cenEnviar(corpo); if (depois) depois(r); refresh(); toast(r.mudou === false ? "Nada mudou" : ok, {tipo:"ok"}); return r; }
  catch(e) { toast(e.message, {tipo:"erro"}); if (e.status === 409) carregarCentral(); return null; }
  finally { ocupado(b, false); }
}
async function cenSituacao(b){
  const {t, id, u, s} = b.dataset, x = cenAcha(t, id), uso = u && x && x.usos.find(y => y.id === u), alvo = uso || x; if (!alvo) return;
  const nome = uso ? `${uso.nome}, com ${x.nome}` : x.nome, corpo = {op:"situacao", tipo:t, id, uso:u || undefined, situacao:s, rev:x.rev};
  if (s === "aprovada") {
    const modo = uso ? uso.como : x.passos || x.uso || x.itens || [];
    if (!modo.length) { if (await confirmar({titulo:"Falta o modo de usar", texto:`Antes de aprovar “${alvo.nome}”, escreva como usar, de acordo com o rótulo.`, ok:"Abrir a edição"})) go(`instrucoes/form/${t}.${id}`); return; }
    const f = await perguntar({titulo:"Aprovar para a equipe", texto:`${nome}. Informe onde você confirmou. Isso fica registrado com o seu nome e a data.`, rotulo:"Onde foi confirmado?", ok:"Aprovar", minimo:3, erro:"Informe onde foi confirmado.", sugestoes:["Rótulo da embalagem", "Site do fabricante", "Atendimento do fabricante", "Metodologia da responsável"]}); if (f === null) return; corpo.fonte = f;
  } else if (!await confirmar(s === "contraindicada" ? {titulo:"Marcar como contraindicado?", texto:`${nome}. A equipe passa a ver este uso em “Onde não utilizar”.`, ok:"Contraindicar", perigo:true} : {titulo:"Voltar para validação?", texto:`${nome}. Deixa de aparecer para a equipe até ser aprovado de novo.`, ok:"Voltar para validação"})) return;
  await cenAplicar(corpo, b, s === "aprovada" ? "Aprovado para a equipe" : s === "contraindicada" ? "Marcado como contraindicado" : "Voltou para validação");
}
function cenMenu(b){
  const {t, id} = b.dataset, x = cenAcha(t, id); if (!x) return; const d = cenD(t, id);
  abrirMenu(b, `<div class="menu">${t === "categorias" ? "" : mi("book", "Ver como a equipe vê", `data-nav="instrucoes/${CEN[t][0]}/${esc(id)}"`)}${mi("edit", "Editar", `data-nav="instrucoes/form/${t}.${esc(id)}"`)}${x.editado ? mi("voltar", "Voltar ao conteúdo original", `data-act="cen-original" ${d}`) : ""}<hr>${x.ativo === false ? mi("certo", "Reativar", `data-act="cen-ativo" ${d} data-v="1"`) : mi("bloqueado", "Desativar", `data-act="cen-ativo" ${d} data-v=""`, "", "per")}</div>`, {rotulo:"Opções do cadastro"});
}
async function cenAtivo(b){ const {t, id, v} = b.dataset, x = cenAcha(t, id); fecharTudo(); if (!x || (!v && !await confirmar({titulo:`Desativar “${x.nome}”?`, texto:"Deixa de aparecer para a equipe. O cadastro e o histórico são mantidos, e você pode reativar quando quiser.", ok:"Desativar"}))) return; cenAplicar({op:"ativo", tipo:t, id, ativo:!!v, rev:x.rev}, null, v ? "Cadastro reativado" : "Cadastro desativado"); }
async function cenOriginal(b){ const {t, id} = b.dataset, x = cenAcha(t, id); fecharTudo(); if (!x || !await confirmar({titulo:`Voltar “${x.nome}” ao original?`, texto:"O que foi mudado neste cadastro é trocado pelo conteúdo que veio com o aplicativo. O histórico é mantido.", ok:"Voltar ao original", perigo:true})) return; cenAplicar({op:"original", tipo:t, id, rev:x.rev}, null, "Conteúdo original de volta"); }

/* ---------- formulário de cadastro: um só para todos os tipos ---------- */
// campo: [tipo de controle, rótulo, ajuda ou exemplo, opções]
const CEN_CP = {
  nome:["t", "Nome completo"], versao:["t", "Versão ou apresentação", "Ex.: Original, 1 litro"], marca:["t", "Marca"], foto:["foto"], ic:["s", "Ícone, quando não há fotografia", "", () => ICON_CHOICES.map(n => [n, ICON_NOMES[n]])], cats:["ms", "Categorias", "O mesmo cadastro pode aparecer em várias categorias.", () => cenAtivos("categorias").filter(c => !["pops", "cuidados"].includes(c.id)).map(c => [c.nome, [[c.id, c.subs.length ? "Categoria inteira" : c.nome], ...c.subs.map(s => [`${c.id}/${s.id}`, s.nome])]])],
  finalidade:["p", "Finalidade"], preferencia:["p", "Preferência da metodologia", "Ex.: preferência por produtos brancos. Aparece como preferência, não como regra técnica."], naoUsar:["l", "Onde não utilizar"], cuidados:["l", "Cuidados e restrições"], armazenamento:["l", "Armazenamento"], versoes:["v", "Versões do produto", "Uma por linha: nome | indicação"], chaves:["k", "Palavras para a busca", "Separe por vírgula. Ex.: privada, sanitário"],
  videos:["l", "Vídeos", "Um link por linha, começando com https://"], fontes:["f", "Fontes das instruções", "Uma por linha: descrição | link (o link é opcional)"], equipamentos:["ms", "Equipamentos necessários", "", () => [["", cenAtivos("equipamentos").map(e => [e.id, e.nome])]]], pops:["ms", "POPs relacionados", "", () => H().instr.cats.map(c => [c.nome, H().instr.procs.filter(p => p.cat === c.id).map(p => [p.id, p.nome])])],
  situacao:["s", "Situação", "", () => CEN_SITS], ambientes:["ms", "Ambientes", "", () => [["", cen().ambientes.map(a => [a.id, a.nome])]]], uso:["l", "Forma correta de uso, na ordem"], higiene:["l", "Higienização após o uso"], area:["s", "Área da padronização de cores", "", () => [["", "Nenhuma"], ...cen().areas.map(a => [a.id, a.nome])]], objetivo:["p", "Objetivo"], passos:["l", "Passo a passo, na ordem"], checklist:["l", "Checklist de conferência"], evitar:["l", "Não faça"], semProduto:["p", "Aviso quando não há produto aprovado", "Ex.: limpe só com pano úmido."],
  nivel:["s", "Nível", "", () => [["atencao", "Atenção"], ["perigo", "Perigo"]]], texto:["p", "Frase principal"], itens:["l", "Orientações"], desc:["p", "Descrição"], tom:["s", "Cor da categoria", "", () => CEN_TONS], subs:["subs", "Subcategorias"], usos:["usos"],
  dil:["t", "Diluição", "Ex.: dose do rótulo"], tempo:["t", "Tempo de ação", "Ex.: 10 minutos"], como:["l", "Modo correto de utilização, na ordem"], atividades:["ms", "Atividades em que aparece", "", () => cenAtivos("categorias").map(c => [c.nome, cenAtivos("atividades").filter(a => a.cats[0] && a.cats[0].split("/")[0] === c.id).map(a => [a.id, a.nome])])], local:["s", "Onde é usado", "", () => [["casa", "Na casa"], ["roupas", "Em roupas e calçados"]]], nota:["p", "Anotação interna", "A equipe não vê. Ex.: o que falta confirmar."]
};
const CEN_GRUPOS = {
  produtos:[["Identificação", ["foto", "nome", "versao", "marca", "finalidade", "preferencia", "ic"]], ["Onde aparece", ["cats"]], ["Aplicações", ["usos"]], ["Restrições e cuidados", ["naoUsar", "cuidados", "armazenamento", "equipamentos"]], ["Mais informações", ["versoes", "pops", "videos", "fontes", "chaves"]]],
  equipamentos:[["Identificação", ["foto", "nome", "finalidade", "situacao", "ic"]], ["Onde aparece", ["cats", "ambientes"]], ["Uso e conservação", ["uso", "higiene", "armazenamento", "cuidados"]], ["Mais informações", ["pops", "videos", "fontes", "chaves"]]],
  atividades:[["Identificação", ["nome", "objetivo", "situacao", "ic", "foto"]], ["Onde aparece", ["cats", "ambientes", "area"]], ["Execução", ["passos", "cuidados", "evitar", "checklist", "equipamentos", "semProduto"]], ["Mais informações", ["pops", "videos", "fontes", "chaves"]]],
  alertas:[["Alerta", ["nome", "nivel", "situacao", "ic", "texto", "itens"]], ["Mais informações", ["pops", "fontes"]]],
  categorias:[["Categoria", ["nome", "desc", "ic", "tom"]], ["Subcategorias", ["subs"]]]
};
const CEN_CUSO = ["nome", "situacao", "local", "atividades", "como", "dil", "tempo", "cuidados", "fontes", "nota"];
const cenTxt = {l:v => (v || []).join("\n"), f:v => (v || []).map(f => f.t + (f.u ? " | " + f.u : "")).join("\n"), v:v => (v || []).map(x => x.n + (x.i ? " | " + x.i : "")).join("\n"), k:v => (v || []).join(", ")};
const cenLinhas = s => s.split("\n").map(x => x.trim()).filter(Boolean), cenPar = l => { const i = l.lastIndexOf("|"); return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; };
const cenLer = {t:v => v.trim(), p:v => v.trim(), s:v => v, l:cenLinhas, f:v => cenLinhas(v).map(cenPar).map(([t, u]) => ({t, u})), v:v => cenLinhas(v).map(cenPar).map(([n, i]) => ({n, i})), k:v => [...new Set(v.split(/[,\n]/).map(x => x.trim()).filter(Boolean))]};
function cenCampo(tipo, k, v, pre = "cf"){
  let [c, rot, aj = "", ops] = CEN_CP[k]; const id = `${pre}-${k}`; if (tipo === "equipamentos" && k === "armazenamento") c = "p"; if (pre !== "cf" && k === "situacao") ops = () => CEN_USOS; if (pre !== "cf" && k === "nome") rot = "Nome da aplicação"; if (tipo === "categorias" && k === "ic") rot = "Ícone";
  const ex = aj.startsWith("Ex.:") ? aj : "", dica = ex ? "" : aj;
  if (c === "t") return campo(rot, ent(id, v || "", `maxlength="140" autocomplete="off" placeholder="${esc(ex)}"`), {ajuda:dica});
  if (c === "s") return campo(rot, sel(id, ops(), v || ""), {ajuda:dica});
  if (c === "ms") { const m = new Set(v || []), g = ops().filter(x => x[1].length), n = g.reduce((s, x) => s + x[1].length, 0), marc = g.flatMap(x => x[1]).filter(x => m.has(x[0])).length;
    const corpo = g.map(([t, l]) => `${t ? `<h4>${esc(t)}</h4>` : ""}<div class="chips">${l.map(([a, b]) => `<label class="chip mc"><input type="checkbox" data-ms="${id}" value="${esc(a)}" ${m.has(a) ? "checked" : ""}>${esc(b)}</label>`).join("")}</div>`).join("");
    return n > 12 ? `<details class="mais-d cen-ms" data-k="ms${id}"><summary>${esc(rot)} (${marc})</summary>${dica ? `<p class="ajuda">${esc(dica)}</p>` : ""}${corpo}</details>` : `<div class="campo cen-ms" data-k="ms${id}"><span>${esc(rot)}</span>${dica ? `<p class="ajuda">${esc(dica)}</p>` : ""}${corpo || `<p class="mudo">Nada cadastrado ainda.</p>`}</div>`; }
  return campo(rot, `<textarea class="ent" id="${id}" placeholder="${esc(ex)}">${esc(cenTxt[c] ? cenTxt[c](v) : v || "")}</textarea>`, {dica:c === "l" ? "um por linha" : "", ajuda:dica});
}
function cenFotoCampo(){ const e = S.cenEd, x = e.item, url = e.url; return `<div class="cen-foto" id="cen-foto" data-k="foto">${url ? `<span class="cf gr"><img src="${url}" alt="Nova fotografia"></span>` : cenFoto(x, "gr")}<div><div class="acoes">${btn(x.foto || url ? "Trocar a fotografia" : "Inserir fotografia", `data-act="cen-foto"`, {ic:"camera"})}${x.foto || url ? btn("Retirar", `data-act="cen-foto-x"`, {cls:"leve per"}) : ""}</div><p class="ajuda">A imagem é centralizada em fundo branco, no mesmo enquadramento das outras. Use fotografia sua ou do fabricante, com autorização.</p></div></div>`; }
function cenUsoForm(u, i){ const pre = "cu" + i, bloco = k => cenCampo("produtos", k, u[k], pre), [, nome] = CEN_USOS.find(x => x[0] === u.situacao) || CEN_USOS[0];
  return `<details class="uso ed ${u.situacao === "aprovada" ? "ok" : u.situacao === "contraindicada" ? "nao" : "pend"}" data-k="fu${esc(u.id)}" ${u.novo ? "open" : ""}><summary><span class="selo">${icon(u.situacao === "aprovada" ? "certo" : u.situacao === "contraindicada" ? "bloqueado" : "alert")}</span><span class="tx"><b>${esc(u.nome || "Nova aplicação")}</b><small>${esc(nome)}</small></span></summary><div class="uso-c">${bloco("nome")}<div class="duas">${bloco("situacao")}${bloco("local")}</div>${bloco("atividades")}${bloco("como")}<div class="duas">${bloco("dil")}${bloco("tempo")}</div>${bloco("cuidados")}${bloco("fontes")}${bloco("nota")}<div class="acoes">${btn("Remover esta aplicação", `data-act="cen-uso-x" data-i="${i}"`, {cls:"pq per", ic:"trash"})}</div></div></details>`; }
function cenForm(ref){
  const [tipo, id] = ref.split("."), G = CEN_GRUPOS[tipo]; if (!G) return cenSumiu("Esta página não existe");
  const novo = id === "novo", atual = novo ? null : cenAcha(tipo, id); if (!novo && !atual) return cenSumiu("Este cadastro não existe mais");
  if (!S.cenEd || S.cenEd.ref !== ref || location.hash !== ultimaRota) { const x = atual ? clone(atual) : {nome:"", ic:tipo === "categorias" ? "star" : "book", cats:[], usos:[], subs:[], tom:"ouro", nivel:"atencao", situacao:"pendente"}; S.cenEd = {ref, tipo, item:x, rev:atual ? atual.rev : 0}; S.sujo = false; }
  const x = S.cenEd.item, t = novo ? `${/a$/.test(CEN[tipo][1]) || tipo === "atividades" ? "Nova" : "Novo"} ${CEN[tipo][1].toLowerCase()}` : "Editar " + CEN[tipo][1].toLowerCase(), volta = novo || tipo === "categorias" ? "instrucoes/painel/" + tipo : `instrucoes/${CEN[tipo][0]}/${id}`;
  const monta = k => k === "foto" ? cenFotoCampo() : k === "usos" ? `<p class="sobre">Cada aplicação tem situação própria. A equipe só vê as aprovadas e as contraindicadas.</p><div class="usos">${x.usos.map(cenUsoForm).join("")}</div>${btn("Adicionar aplicação", `data-act="cen-uso-add"`, {ic:"plus", cls:"tracejado larg"})}`
    : k === "subs" ? `<div class="conf">${x.subs.map((s, i) => `<div data-k="sb${esc(s.id)}"><input class="ent" data-sub-n="${i}" value="${esc(s.nome)}" maxlength="80" aria-label="Subcategoria ${i + 1}">${icb("trash", "Remover a subcategoria", `data-act="cen-sub-x" data-i="${i}"`, "per")}</div>`).join("")}</div>${btn("Adicionar subcategoria", `data-act="cen-sub-add"`, {ic:"plus", cls:"tracejado larg"})}` : cenCampo(tipo, k, x[k]);
  return {t, trilha:[["Instruções", "instrucoes"], ["Administrar", "instrucoes/painel/" + tipo]], volta, html:`${cab(t, novo ? "" : esc(atual.nome))}<form class="form-l" id="cf-form" data-form="central">${G.map(([tit, ks], i) => cartao(tit, ks.map(monta).join(""), {k:"g" + i})).join("")}
    <div class="acoes fixas" data-k="fx"><a class="btn" href="#/${volta}" data-nav="${volta}">Cancelar</a>${btn("Salvar", "", {cls:"pri", tipo:"submit"})}</div></form>`};
}
// o que está na tela vai para o rascunho a cada mudança: redesenhar a página nunca perde o que foi digitado
function cenColher(){
  const e = S.cenEd, f = $("#cf-form"); if (!e || !f) return; const x = e.item;
  const ler = (k, pre, alvo) => { let [c] = CEN_CP[k]; if (e.tipo === "equipamentos" && k === "armazenamento") c = "p"; const id = `${pre}-${k}`; if (c === "ms") { const todos = $$(`[data-ms="${id}"]`, f); if (todos.length) { const vis = new Set(todos.map(y => y.value)); alvo[k] = [...(alvo[k] || []).filter(v => !vis.has(v)), ...todos.filter(y => y.checked).map(y => y.value)]; } } else { const el = document.getElementById(id); if (el) alvo[k] = cenLer[c](el.value); } };
  for (const [, ks] of CEN_GRUPOS[e.tipo]) for (const k of ks) { if (k === "usos") x.usos.forEach((u, i) => CEN_CUSO.forEach(y => ler(y, "cu" + i, u))); else if (k === "subs") $$("[data-sub-n]", f).forEach(el => { x.subs[+el.dataset.subN].nome = el.value.trim(); }); else if (k !== "foto") ler(k, "cf", x); }
}
const cenMexe = fn => { cenColher(); fn(S.cenEd.item); S.sujo = true; atualizar(); };
async function cenUsoTirar(i){ cenColher(); const u = S.cenEd.item.usos[i]; if (u && await confirmar({titulo:`Remover “${u.nome || "Nova aplicação"}”?`, texto:"A aplicação sai deste produto quando você salvar.", ok:"Remover", perigo:true})) cenMexe(x => x.usos.splice(i, 1)); }
function cenSubTirar(i){ const s = S.cenEd.item.subs[i], rota = `${S.cenEd.item.id}/${s.id}`; if (["atividades", "produtos", "equipamentos"].some(t => cen()[t].some(x => (x.cats || []).includes(rota)))) return toast("Há cadastros nesta subcategoria. Mude a categoria deles antes de remover.", {tipo:"erro"}); cenMexe(x => x.subs.splice(i, 1)); }
async function cenSalvar(b){
  cenColher(); const e = S.cenEd, x = e.item; if (!e || S.cenSalvando) return;
  if ((x.nome || "").length < 2) { toast("Informe o nome.", {tipo:"erro"}); $("#cf-nome").focus(); return; }
  S.cenSalvando = true; ocupado(b, true);
  try {
    if (e.blob) { const r = await call("POST", "/midia", e.blob); x.foto = "m:" + r.id; await idb.put("midia_" + r.id, e.blob).catch(() => {}); e.blob = null; }
    const {rev, ativo, fabrica, editado, ...item} = x; if (item.subs) item.subs = item.subs.filter(s => s.nome); if (item.usos) item.usos = item.usos.map(({novo, ...u}) => u);
    const r = await cenEnviar({op:"salvar", tipo:e.tipo, item, rev:e.rev}), id = r.id || item.id; S.sujo = false; S.cenEd = null;
    go(e.tipo === "categorias" ? "instrucoes/painel/categorias" : `instrucoes/${CEN[e.tipo][0]}/${id}`); toast(r.mudou === false ? "Nada mudou" : "Cadastro salvo", {tipo:"ok"});
  } catch(err) { toast(err.message, {tipo:"erro"}); if (err.status === 409) carregarCentral(); }
  finally { S.cenSalvando = false; ocupado(b, false); }
}
$("#cenin").addEventListener("change", async ev => {
  const f = ev.target.files[0]; ev.target.value = ""; if (!f || !S.cenEd) return;
  try { const blob = await quadrar(f); cenMexe(() => { S.cenEd.blob = blob; S.cenEd.url = URL.createObjectURL(blob); }); } catch(e) { toast("Não foi possível usar esta imagem.", {tipo:"erro"}); }
});
