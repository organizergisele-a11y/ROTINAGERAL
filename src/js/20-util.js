/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5.5 12.5l4.200 4.200L18.500 8"/></svg>`;
const TAGS = {fixo:"Fixo", prior:"Prioridade", pausa:"Pausa", ciclo:"Lavanderia"};
const WEEK = ["seg","ter","qua","qui","sex","sab","dom"];
const ICON_CHOICES = ["cup","door","basket","spark","plate","list","check","fridge","bed","towel","window","cabinet","coffee","wash","shoe","home","flame","drop","star","clock","calendar","book","alert","frasco","spray","sabao","perfume","aspirador","vassoura","rodo","luva","escova","esponja","sofa","paleta","vento","etiqueta","vaso","torneira","espelho","chuveiro","grelha","exaustor"];
const ICON_NOMES = {cup:"Xícara", door:"Porta", basket:"Cesto", spark:"Brilho", plate:"Prato", list:"Lista", check:"Confirmação", fridge:"Geladeira", bed:"Cama", towel:"Toalha", window:"Janela", cabinet:"Armário", coffee:"Café", wash:"Lavadora", shoe:"Calçado", home:"Casa", flame:"Chama", drop:"Gota", star:"Estrela", clock:"Relógio", calendar:"Calendário", book:"Livro", alert:"Alerta", frasco:"Frasco", spray:"Spray", sabao:"Sabão", perfume:"Perfume", aspirador:"Aspirador", vassoura:"Vassoura", rodo:"Rodo", luva:"Luva", escova:"Escova", esponja:"Esponja", sofa:"Sofá", paleta:"Cores", vento:"Ventilação", etiqueta:"Etiqueta", vaso:"Vaso sanitário", torneira:"Torneira", espelho:"Espelho", chuveiro:"Chuveiro", grelha:"Grelha", exaustor:"Exaustor"};
const pad = n => String(n).padStart(2, "0");
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
// meio-dia: soma e subtração de dias corretas em qualquer mês (28 a 31 dias) e sem efeito de horário de verão
const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m-1, d, 12); };
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && isoOf(parseISO(s)) === s;
const weekdayId = iso => WEEK[(parseISO(iso).getDay()+6)%7];
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate()+n); return isoOf(d); };
const mondayOf = iso => addDays(iso, -WEEK.indexOf(weekdayId(iso)));
const dateOfWeekday = (iso, id) => addDays(mondayOf(iso), WEEK.indexOf(id));
const fmtDate = (iso, opts = {weekday:"long", day:"2-digit", month:"long", year:"numeric"}) => parseISO(iso).toLocaleDateString("pt-BR", opts);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dm = iso => fmtDate(iso, {day:"2-digit", month:"2-digit"});
const dataLonga = iso => cap(fmtDate(iso, {weekday:"long", day:"numeric", month:"long"}));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : uid() + uid());
const clone = o => JSON.parse(JSON.stringify(o));
const semAcento = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = s => semAcento(s).replace(/[^\w]+/g, "_").replace(/^_|_$/g, "") || "casa";
const achatar = s => semAcento(s).toLowerCase();
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = () => /Android/i.test(navigator.userAgent);
const isMobile = () => /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || isIOS();
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const telaPequena = () => window.matchMedia("(max-width:719px)").matches;
const canPrint = () => !(isIOS() && isStandalone());
const iniciais = n => { const p = String(n || "").trim().split(/\s+/).filter(Boolean); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length-1][0] : "")).toUpperCase(); };

/* preferências deste aparelho (tema, tela inicial, menu, páginas mais usadas): nunca são dados da rotina */
const PKEY = "rotinaGeral.pref";
let PREF = {}; try { PREF = JSON.parse(localStorage.getItem(PKEY) || "{}") || {}; } catch(e) {}
function pref(k, v){ PREF[k] = v; try { localStorage.setItem(PKEY, JSON.stringify(PREF)); } catch(e) {} }

/* atualização parcial da tela: compara o HTML novo com o que já está desenhado e muda só o necessário.
   Mantém foco, rolagem, texto em digitação e animações (em vez de redesenhar tudo). */
function desenhar(pai, html){ const t = document.createElement("template"); t.innerHTML = html; juntar(pai, t.content); }
const chaveNo = n => n.nodeType === 1 ? (n.getAttribute("data-k") || n.id || "") : "";
function juntar(a, b){
  if (!a.firstChild) { a.append(...b.childNodes); return; } // só os filhos: "b" pode ser um elemento, e não a página inteira
  const chaves = new Map(); for (const n of a.children) { const k = chaveNo(n); if (k) chaves.set(k, n); }
  let cur = a.firstChild;
  for (const nb of [...b.childNodes]) {
    const k = chaveNo(nb); let alvo = null;
    if (k) { const c = chaves.get(k); if (c && c.nodeName === nb.nodeName) { alvo = c; chaves.delete(k); if (c === cur) cur = cur.nextSibling; else a.insertBefore(c, cur); } }
    else if (cur && !chaveNo(cur) && cur.nodeType === nb.nodeType && cur.nodeName === nb.nodeName) { alvo = cur; cur = cur.nextSibling; }
    if (alvo) ajustar(alvo, nb); else a.insertBefore(nb, cur);
  }
  while (cur) { const p = cur.nextSibling; cur.remove(); cur = p; }
}
function ajustar(a, b){
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.isEqualNode(b)) return;
  const ativo = a === document.activeElement, campo = /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName), antes = {v:a.getAttribute("value"), c:a.hasAttribute("checked"), t:a.tagName === "TEXTAREA" ? a.defaultValue : null, s:a.tagName === "OPTION" && a.hasAttribute("selected")};
  const foto = a.tagName === "IMG" && a.dataset.ph && a.dataset.ph === b.dataset.ph;
  // o que a pessoa abriu continua aberto
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name) && !(foto && at.name === "src") && !(at.name === "open" && a.tagName === "DETAILS")) a.removeAttribute(at.name);
  for (const at of b.attributes) if (a.getAttribute(at.name) !== at.value && !(at.name === "open" && a.tagName === "DETAILS")) a.setAttribute(at.name, at.value);
  if (a.tagName === "TEXTAREA") { if (b.defaultValue !== antes.t) { const v = a.value; a.defaultValue = b.defaultValue; if (!ativo) a.value = b.defaultValue; else a.value = v; } return; }
  if (campo) {
    if (a.type === "checkbox" || a.type === "radio") { if (a.hasAttribute("checked") !== antes.c) a.checked = a.hasAttribute("checked"); }
    else if (a.tagName === "INPUT" && a.type !== "file" && !ativo && a.getAttribute("value") !== antes.v) a.value = a.getAttribute("value") || "";
  }
  juntar(a, b);
  if (a.tagName === "SELECT" && !ativo) { const o = [...a.options].find(x => x.hasAttribute("selected")); if (o && a.value !== o.value) a.value = o.value; }
}
