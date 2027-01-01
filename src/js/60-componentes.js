/* ---------- componentes reutilizáveis ---------- */
const tag = (txt, cls = "", ic = "") => `<span class="tag ${cls}">${ic ? icon(ic) : ""}${esc(txt)}</span>`;
const tagST = s => { const x = ST[s] || ST.pendente; return tag(x[0], "s-" + x[1], x[2]); };
const btn = (rotulo, attrs = "", {cls = "", ic = "", tipo = "button"} = {}) => `<button type="${tipo}" class="btn ${cls}" ${attrs}>${ic ? icon(ic) : ""}${esc(rotulo)}</button>`;
const link = (rotulo, rota, {cls = "", ic = ""} = {}) => `<a class="btn ${cls}" href="#/${rota}" data-nav="${rota}">${ic ? icon(ic) : ""}${esc(rotulo)}</a>`;
const icb = (ic, rotulo, attrs, cls = "") => `<button type="button" class="ic-b ${cls}" ${attrs} aria-label="${esc(rotulo)}" title="${esc(rotulo)}">${icon(ic)}</button>`;
const cab = (titulo, sub = "", acoes = "") => `<header class="pg-h" data-k="cab"><div><h1>${esc(titulo)}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${acoes ? `<div class="acoes">${acoes}</div>` : ""}</header>`;
const cartao = (titulo, corpo, {lado = "", cls = "", k = "", sobre = ""} = {}) => `<section class="cartao ${cls}" ${k ? `data-k="${k}"` : ""}>${titulo ? `<div class="ct"><h2>${esc(titulo)}</h2>${lado}</div>` : ""}${sobre ? `<p class="sobre">${sobre}</p>` : ""}${corpo}</section>`;
const vazio = (ic, titulo, txt = "", acao = "") => `<div class="vazio">${icon(ic)}<b>${esc(titulo)}</b>${txt ? `<p>${esc(txt)}</p>` : ""}${acao}</div>`;
const ossos = (n = 3, h = 18) => `<div role="status" aria-label="Carregando">${Array.from({length:n}, (_, i) => `<span class="osso" style="height:${h}px;margin:${i ? 12 : 2}px 0 0;width:${[100, 82, 91, 68][i%4]}%"></span>`).join("")}</div>`;
const campo = (rotulo, controle, {dica = "", ajuda = ""} = {}) => `<label class="campo"><span>${esc(rotulo)}${dica ? ` <small>${esc(dica)}</small>` : ""}</span>${controle}${ajuda ? `<small class="ajuda" style="display:block">${ajuda}</small>` : ""}</label>`;
const ent = (id, valor = "", attrs = "") => `<input class="ent" id="${id}" value="${esc(valor)}" ${attrs}>`;
const entPIN = (id, ac = "new-password", attrs = "") => `<input class="ent pin" id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="${ac}" placeholder="••••••" ${attrs}>`;
const sel = (id, opcoes, atual, attrs = "") => `<select class="ent" id="${id}" ${attrs}>${opcoes.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(atual ?? "") ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const chave = (rotulo, attrs, ligado, sub = "") => `<label class="chave"><span>${esc(rotulo)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><input type="checkbox" role="switch" ${attrs} ${ligado ? "checked" : ""}></label>`;
const segs = (itens, atual, attr, rotulo) => `<div class="seg" role="tablist" aria-label="${esc(rotulo)}">${itens.map(([v, l, n]) => `<button type="button" role="tab" aria-selected="${v === atual}" ${attr}="${esc(v)}">${esc(l)}${n ? ` <b class="num mudo">${n}</b>` : ""}</button>`).join("")}</div>`;
const medidor = (pct, cls = "") => `<div class="medidor ${cls} ${pct >= 100 ? "pronto" : ""}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="--v:${pct}%"></i></div>`;
function anel(p, cls = ""){
  const r = 18, c = 2*Math.PI*r;
  return `<svg class="anel ${cls} ${p >= 100 ? "pronto" : ""}" viewBox="0 0 42 42" role="img" aria-label="${p}%"><circle class="a" cx="21" cy="21" r="${r}"/><circle class="b" cx="21" cy="21" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1 - p/100)).toFixed(1)}" transform="rotate(-90 21 21)" ${p ? "" : `style="opacity:0"`}/><text x="21" y="25">${p}</text></svg>`;
}

/* distribuição das situações do dia: barra segmentada com legenda (a cor nunca é a única informação) */
function distribuicao(c, {clicavel = true} = {}){
  const g = [["feitas", "Concluídas", c.concluida + c.aprovada, "feita", ""], ["aguardando", "Aguardando verificação", c.aguardando, "agu", "aguardando"], ["andamento", "Em andamento", c.andamento + c.pausada, "and", "andamento"],
    ["correcao", "Em correção", c.correcao, "cor", "correcao"], ["pendente", "Pendentes", c.pendente, "pend", "pendente"]];
  if (c.impossivel) g.push(["impossivel", "Não realizadas", c.impossivel, "pend", "impossivel"]);
  const ordem = [g[0], g[2], g[1], g[3]].filter(x => x[2]);
  return `<div class="seg-b" aria-hidden="true">${ordem.map(x => `<i class="c-${x[3]}" data-k="sg${x[0]}" style="--n:${x[2]}"></i>`).join("")}${c.pendente + c.impossivel ? `<i class="t" data-k="sgt" style="--n:${c.pendente + c.impossivel}"></i>` : ""}</div>
    <div class="leg">${[g[0], g[2], g[1], g[3], ...g.slice(4)].filter(x => x[2] || x[0] === "feitas" || x[0] === "pendente").map(x => `<span><i class="c-${x[3]}"></i>${x[1]} <b>${x[2]}</b></span>`).join("")}</div>`;
}
/* execução por dia: uma série, eixo de 0 a 100%, com dica ao passar o dedo ou o mouse, toque para abrir o dia e tabela equivalente */
function graficoExec(dias){
  if (!dias.length) return vazio("chart", "Ainda não há registros neste período", "O gráfico aparece quando as primeiras atividades forem registradas.");
  const passo = dias.length > 45 ? 14 : dias.length > 20 ? 7 : dias.length > 8 ? 2 : 1;
  const pc = d => d.total ? Math.min(100, Math.round(feitosDe(d)*100/d.total)) : 0;
  return `<div class="graf"><span class="graf-y" style="top:0">100%</span><span class="graf-y" style="top:84px">50%</span>
    <div class="graf-g" style="margin-right:44px">${dias.map(d => { const p = pc(d); return `<button type="button" class="graf-c ${p ? "" : "zero"}" data-open="${d.data}" data-dica="${esc(`<b>${cap(fmtDate(d.data, {weekday:"short", day:"2-digit", month:"2-digit"}))} · ${p}%</b>${feitosDe(d)} de ${d.total} registradas${d.aguardando ? `<br>${d.aguardando} aguardando verificação` : ""}${d.correcao ? `<br>${d.correcao} em correção` : ""}${d.impossivel ? `<br>${plural(d.impossivel, "não realizada", "não realizadas")}` : ""}`)}" aria-label="${esc(dataLonga(d.data))}: ${p}% registradas"><i style="--v:${p}%"></i></button>`; }).join("")}</div>
    <div class="graf-x" style="margin-right:44px" aria-hidden="true">${dias.map((d, i) => `<span>${(dias.length - 1 - i) % passo === 0 ? (dias.length <= 8 ? fmtDate(d.data, {weekday:"short"}).slice(0, 3) : dm(d.data)) : ""}</span>`).join("")}</div></div>`;
}
const tabelaExec = dias => `<div class="tab-r"><table class="tab"><thead><tr><th>Dia</th><th class="dir">Registradas</th><th class="dir">Aprovadas</th><th class="dir">Correções</th><th class="dir">%</th></tr></thead><tbody>${dias.slice().reverse().map(d => `<tr><td>${esc(cap(fmtDate(d.data, {weekday:"short", day:"2-digit", month:"2-digit"})))}</td><td class="dir">${feitosDe(d)} de ${d.total}</td><td class="dir">${d.aprovada}</td><td class="dir">${d.correcao}</td><td class="dir">${d.total ? Math.round(feitosDe(d)*100/d.total) : 0}</td></tr>`).join("")}</tbody></table></div>`;

/* ---------- camadas: folhas laterais, diálogos, menus e busca ----------
   Uma só implementação para tudo que abre por cima: prende o foco, fecha com Esc, com toque fora
   e com o botão "voltar" do celular, e devolve o foco para onde a pessoa estava. */
const camadas = [];
let histCamada = false;
function abrir({tipo = "folha", html, rotulo = "", nome = "", aoFechar = null, estilo = "", fixo = false}){
  const foco = document.activeElement, el = document.createElement("div");
  el.className = "camada"; el.dataset.tipo = tipo;
  el.innerHTML = `<div class="folha" role="dialog" aria-modal="true" aria-label="${esc(rotulo)}" tabindex="-1" style="${estilo}">${html}</div>`;
  const c = {el, folha:el.firstChild, tipo, nome, aoFechar, foco, fixo};
  el.addEventListener("pointerdown", e => { c.fora = e.target === el; });
  el.addEventListener("click", e => { if (e.target === el && c.fora && !fixo) fechar(c); });
  $("#camadas").appendChild(el); camadas.push(c);
  $("#app").inert = true; camadas.slice(0, -1).forEach(x => x.el.inert = true);
  document.body.style.overflow = "hidden";
  if (!histCamada) { histCamada = true; history.pushState({camada:true}, ""); }
  const alvo = $("[autofocus]", el); (alvo || c.folha).focus({preventScroll:true});
  hydratePhotos(el);
  return c;
}
function fechar(c = camadas[camadas.length - 1], {semHist = false} = {}){
  const i = camadas.indexOf(c); if (i < 0) return;
  camadas.splice(i, 1); c.el.classList.add("sai"); setTimeout(() => c.el.remove(), 190);
  const topo = camadas[camadas.length - 1]; if (topo) topo.el.inert = false;
  else { $("#app").inert = false; document.body.style.overflow = ""; }
  if (c.nome === "tarefa") { S.openTask = null; S.openData = null; }
  if (c.aoFechar) c.aoFechar();
  if (c.foco && c.foco.isConnected && !semHist) c.foco.focus({preventScroll:true});
  // tira do histórico a marca da camada (em seguida, para permitir abrir outra logo depois)
  if (!semHist) setTimeout(() => { if (!camadas.length && histCamada && history.state && history.state.camada) { histCamada = false; S.voltouCamada = true; history.back(); } }, 0);
}
function fecharTudo(op){ while (camadas.length) fechar(camadas[camadas.length - 1], op); }
window.addEventListener("popstate", () => {
  if (S.voltouCamada) { S.voltouCamada = false; if (camadas.length) { histCamada = true; history.pushState({camada:true}, ""); } return; }
  if (!camadas.length) { histCamada = false; return; }
  histCamada = false; const c = camadas[camadas.length - 1];
  if (c.fixo) { histCamada = true; history.pushState({camada:true}, ""); return; }
  fechar(c, {semHist:true});
  if (camadas.length) { histCamada = true; history.pushState({camada:true}, ""); }
});
document.addEventListener("keydown", e => {
  const c = camadas[camadas.length - 1]; if (!c) return;
  if (e.key === "Escape" && !c.fixo) { e.preventDefault(); fechar(c); return; }
  if (e.key !== "Tab") return;
  const f = $$('button:not(:disabled),a[href],input:not(:disabled):not([type=hidden]),select,textarea,[tabindex="0"],summary', c.el).filter(x => x.offsetParent !== null);
  if (!f.length) { e.preventDefault(); return; }
  const a = document.activeElement, pri = f[0], ult = f[f.length - 1];
  if (e.shiftKey && (a === pri || a === c.folha)) { e.preventDefault(); ult.focus(); } else if (!e.shiftKey && a === ult) { e.preventDefault(); pri.focus(); }
});
const camadaAberta = nome => camadas.find(c => c.nome === nome);
// folha com título fixo, conteúdo rolável e ações fixas embaixo
const folhaHTML = (titulo, corpo, {sub = "", pe = ""} = {}) => `<div class="fo-h"><div>${sub ? `<small>${esc(sub)}</small>` : ""}<h2>${esc(titulo)}</h2></div>${icb("fechar", "Fechar", `data-act="fechar"`)}</div><div class="fo-c">${corpo}</div>${pe ? `<div class="fo-p">${pe}</div>` : ""}`;
function folha(titulo, corpo, op = {}){ return abrir({tipo:op.tipo || "folha", rotulo:titulo, nome:op.nome, aoFechar:op.aoFechar, fixo:op.fixo, html:folhaHTML(titulo, corpo, op)}); }

/* perguntas e confirmações próprias, no lugar das janelas do navegador */
function confirmar({titulo, texto = "", ok = "Confirmar", cancelar = "Cancelar", perigo = false}){
  return new Promise(res => {
    let resp = false;
    const c = folha(titulo, texto ? texto.split("\n").filter(Boolean).map(p => `<p style="margin-top:0;color:var(--tinta2)">${esc(p)}</p>`).join("<br>") : "", {tipo:"dialogo", aoFechar:() => res(resp),
      pe:`<button class="btn" data-r="nao">${esc(cancelar)}</button><button class="btn ${perigo ? "per cheio" : "pri"}" data-r="sim" autofocus>${esc(ok)}</button>`});
    c.el.addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (b) { resp = b.dataset.r === "sim"; fechar(c); } });
    const f = $("[data-r=sim]", c.el); if (f) f.focus();
  });
}
function perguntar({titulo, texto = "", rotulo = "", valor = "", dica = "", ok = "Salvar", minimo = 0, longo = false, erro = "Escreva um pouco mais, por favor.", sugestoes = [], tipo = "text"}){
  return new Promise(res => {
    let resp = null;
    const ctl = longo ? `<textarea class="ent" id="pg-v" placeholder="${esc(dica)}" autofocus>${esc(valor)}</textarea>` : tipo === "pin" ? entPIN("pg-v", "current-password", "autofocus") : `<input class="ent" id="pg-v" value="${esc(valor)}" placeholder="${esc(dica)}" autocomplete="off" autofocus>`;
    const c = folha(titulo, `${texto ? `<p style="color:var(--tinta2)">${esc(texto)}</p>` : ""}${campo(rotulo || titulo, ctl)}${sugestoes.length ? `<div class="chips">${sugestoes.map(s => `<button type="button" class="chip" data-sug="${esc(s)}">${esc(s)}</button>`).join("")}</div>` : ""}<div id="pg-e" role="alert"></div>`,
      {tipo:"dialogo", aoFechar:() => res(resp), pe:`<button class="btn" data-r="nao">Cancelar</button><button class="btn pri" data-r="sim">${esc(ok)}</button>`});
    const v = $("#pg-v", c.el);
    const enviar = () => { const t = v.value.trim(); if (t.length < minimo || (tipo === "pin" && !/^\d{6}$/.test(t))) { $("#pg-e", c.el).innerHTML = `<p class="erro-c">${icon("alert","p")}${esc(erro)}</p>`; v.setAttribute("aria-invalid", "true"); v.focus(); return; } resp = t; fechar(c); };
    c.el.addEventListener("click", e => { const s = e.target.closest("[data-sug]"); if (s) { v.value = s.dataset.sug; v.focus(); return; } const b = e.target.closest("[data-r]"); if (b) b.dataset.r === "sim" ? enviar() : fechar(c); });
    v.addEventListener("keydown", e => { if (e.key === "Enter" && (!longo || e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar(); } });
    v.focus(); if (v.select && valor) v.select();
  });
}
// menu suspenso no computador; folha de baixo para cima no celular
function abrirMenu(alvo, html, {largura = 280, rotulo = "Menu", nome = "", lado = "direita"} = {}){
  const r = alvo.getBoundingClientRect();
  const estilo = telaPequena() ? "" : `--w:${largura}px;top:${Math.min(r.bottom + 8, innerHeight - 200)}px;${lado === "direita" ? `right:${Math.max(12, innerWidth - r.right)}px` : `left:${r.left}px`}`;
  return abrir({tipo:"menu", html, rotulo, nome, estilo});
}

/* avisos rápidos, com ação de desfazer quando faz sentido */
function toast(msg, {tipo = "", icone = "", acao = null} = {}){
  const t = document.createElement("div"); t.className = "aviso " + tipo;
  t.innerHTML = `${icon(icone || (tipo === "erro" ? "alert" : tipo === "ok" ? "certo" : "spark"), "p")}<span>${esc(msg)}</span>${acao ? `<button type="button">${esc(acao.rotulo)}</button>` : ""}`;
  const some = () => { if (t.sumiu) return; t.sumiu = true; t.classList.add("sai"); setTimeout(() => t.remove(), 200); };
  if (acao) $("button", t).addEventListener("click", () => { some(); acao.fn(); });
  const caixa = $("#toasts"); while (caixa.children.length > 2) caixa.firstChild.remove();
  caixa.appendChild(t);
  let h = setTimeout(some, Math.min(9000, Math.max(acao ? 6000 : 2800, String(msg).length * 60)));
  t.addEventListener("pointerenter", () => clearTimeout(h)); t.addEventListener("pointerleave", () => { h = setTimeout(some, 2000); });
}
const ocupado = (b, sim) => { if (b) { b.setAttribute("aria-busy", sim ? "true" : "false"); b.disabled = !!sim; } };

/* dica dos gráficos */
document.addEventListener("pointerover", e => {
  const a = e.target.closest && e.target.closest("[data-dica]"), d = $("#dica");
  if (!a) { d.classList.remove("ver"); return; }
  d.innerHTML = a.dataset.dica; const r = a.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
  d.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width/2 - w/2)))}px,${Math.round(r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8)}px)`;
  d.classList.add("ver");
});
document.addEventListener("focusin", e => { const a = e.target.closest && e.target.closest("[data-dica]"); if (a && a.matches(":focus-visible")) a.dispatchEvent(new PointerEvent("pointerover", {bubbles:true})); });
document.addEventListener("scroll", () => $("#dica").classList.remove("ver"), {passive:true, capture:true});

function openViewer(src){
  const c = abrir({tipo:"dialogo", rotulo:"Foto ampliada", nome:"foto", html:`<div class="visor"><img src="${esc(src)}" alt="Foto ampliada">${icb("fechar", "Fechar", `data-act="fechar"`)}</div>`});
  c.el.classList.add("camada-foto"); c.el.addEventListener("click", e => { if (e.target.tagName === "IMG") fechar(c); });
}
