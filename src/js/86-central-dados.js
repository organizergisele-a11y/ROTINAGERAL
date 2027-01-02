/* ---------- Central de Instruções: catálogo no aparelho, busca e ligação com a rotina ----------
   O conteúdo vem do servidor já filtrado pelo perfil e fica guardado neste aparelho, para abrir sem internet. */
let CENTRAL = null; // {chave, v, d, docs}
const CEN = {produtos:["produto", "Produto", "Produtos"], equipamentos:["equipamento", "Equipamento", "Equipamentos"], atividades:["atividade", "Atividade", "Atividades"], alertas:["alerta", "Alerta", "Alertas"], categorias:["categoria", "Categoria", "Categorias"]};
const cenTipo = rota => Object.keys(CEN).find(t => CEN[t][0] === rota);
const cenChave = () => conn() ? `central:${H().id}:${me().id}:${isAdm() ? "a" : "e"}` : "";
const cen = () => CENTRAL && CENTRAL.chave === cenChave() ? CENTRAL.d : null;
const cenAcha = (tipo, id) => { const d = cen(); return (d && d.ix[tipo] && d.ix[tipo].get(id)) || null; };
function cenReceber(chave, v, d){
  const visivel = x => x.ativo !== false; d.ix = {}; for (const t of Object.keys(CEN)) d.ix[t] = new Map(d[t].map(x => [x.id, x]));
  d.ligados = new Map(); // atividade → [{p, u}] com as aplicações aprovadas e as contraindicadas
  for (const p of d.produtos.filter(visivel)) for (const u of p.usos) for (const a of u.atividades) { if (u.situacao === "pendente") continue; if (!d.ligados.has(a)) d.ligados.set(a, []); d.ligados.get(a).push({p, u}); }
  CENTRAL = {chave, v, d, docs:null};
}
async function carregarCentral(v){
  const chave = cenChave(); if (!chave || S.cenIndo) return;
  S.cenIndo = true; const h = H();
  try {
    if (!cen()) { const g = await idb.get(chave).catch(() => null); if (g && g.d && chave === cenChave()) { cenReceber(chave, g.v, g.d); cenMudou(); } }
    if (!cen() || (v && v !== CENTRAL.v)) {
      const r = await call("GET", "/central" + (cen() ? "?v=" + encodeURIComponent(CENTRAL.v) : ""), undefined, {h});
      if (!r.igual && chave === cenChave()) { await idb.put(chave, {v:r.v, d:r.central}).catch(() => {}); cenReceber(chave, r.v, r.central); cenMudou(); }
    }
    S.cenErro = "";
  } catch(e) { S.cenErro = e.message; if (!cen()) cenMudou(); }
  finally { S.cenIndo = false; if (cenChave() && chave !== cenChave()) carregarCentral(); } // trocou de casa no meio
}
const cenMudou = () => { if (rotaAtual().v === "instrucoes" || S.openTask) refresh(); else if (VISTA && !VISTA.entrada) pintarCasca(); };
// toda alteração passa pelo servidor, que confere a permissão e devolve a Central atualizada
async function cenEnviar(corpo){ const chave = cenChave(), r = await call("POST", "/central", corpo); await idb.put(chave, {v:r.v, d:r.central}).catch(() => {}); if (chave === cenChave()) cenReceber(chave, r.v, r.central); return r; }

/* consultas */
const cenAtivos = tipo => (cen() ? cen()[tipo] : []).filter(x => x.ativo !== false);
const cenEm = (x, rota) => (x.cats || []).some(c => c === rota || (!rota.includes("/") && c.startsWith(rota + "/")));
const cenUsos = (ativ, sit = "aprovada") => (cen().ligados.get(ativ) || []).filter(x => x.u.situacao === sit);
const cenAprovados = p => p.usos.filter(u => u.situacao === "aprovada");
// um produto aparece na categoria em que foi cadastrado e nas atividades em que tem aplicação aprovada, sem cadastro repetido
function cenProdutosDe(rota){ const s = new Set(cenAtivos("produtos").filter(p => cenEm(p, rota)).map(p => p.id)); for (const a of cenAtivos("atividades")) if (cenEm(a, rota)) for (const {p} of cenUsos(a.id)) s.add(p.id); return cenAtivos("produtos").filter(p => s.has(p.id)); }
const cenCaminho = rota => { const [c, s] = rota.split("/"), cat = cenAcha("categorias", c), sub = cat && s && cat.subs.find(x => x.id === s); return cat ? {cat, sub, nome:sub ? sub.nome : cat.nome, rota:"instrucoes/categoria/" + c + (sub ? "." + s : "")} : null; };
const cenAmb = id => (cen().ambientes.find(a => a.id === id) || {}).nome || "";
function cenPendentes(){ const d = cen(); if (!d || !isAdm()) return []; return [...cenAtivos("produtos").flatMap(p => p.usos.filter(u => u.situacao === "pendente").map(u => ({tipo:"produtos", x:p, u}))), ...["atividades", "equipamentos", "alertas"].flatMap(t => cenAtivos(t).filter(x => x.situacao === "pendente").map(x => ({tipo:t, x})))]; }
const cenAValidar = () => isAdm() && cen() ? ["atividades", "equipamentos", "alertas"].flatMap(t => cenAtivos(t).filter(x => x.situacao === "validar").map(x => ({tipo:t, x}))) : [];

/* favoritos e últimas consultas: ficam só neste aparelho, por pessoa e por casa */
const cenMeus = nome => ((PREF[nome] || {})[H().id + ":" + me().id] || []);
const cenGuardar = (nome, l) => pref(nome, {...(PREF[nome] || {}), [H().id + ":" + me().id]:l});
function cenVisto(k){ cenGuardar("cenRec", [k, ...cenMeus("cenRec").filter(x => x !== k)].slice(0, 12)); }
// "produto/vinagre" → {tipo, rota, x}; o que foi retirado da Central some das listas
function cenRef(k){ const [r, id] = k.split("/"); if (r === "pop") { const p = procById(id); return p ? {tipo:"pops", k, x:p, nome:p.nome, ic:"book", nav:"instrucoes/p/" + id} : null; } const tipo = cenTipo(r), x = tipo && cenAcha(tipo, id); return x && x.ativo !== false ? {tipo, k, x, nome:x.nome, ic:x.ic, nav:"instrucoes/" + k} : null; }

/* ---------- busca: entende a pergunta e procura só no que está cadastrado ---------- */
const CEN_FORA = new Set("a o as os um uma uns umas de do da dos das no na nos nas em para por pra pro com sem e ou que qual quais como eu se ao aos meu minha devo posso preciso pode deve usar uso usa utilizar utiliza utilizo servir serve fazer melhor certo certa correto correta indicado indicada ser ha onde".split(" "));
const CEN_FRACAS = new Set("limpar limpeza limpo limpa limpos limpas lavar lavagem higienizar higienizacao tirar remover passar cuidar produto produtos equipamento equipamentos instrucao instrucoes".split(" "));
const cenRaiz = w => { if (w.length < 4) return w; w = w.replace(/(oes|aes)$/, "ao").replace(/ais$/, "al").replace(/eis$/, "el").replace(/ois$/, "ol").replace(/([^s])s$/, "$1"); return w.length > 4 ? w.replace(/[ao]$/, "") : w; };
const cenPartes = s => achatar(s).split(/[^a-z0-9]+/).filter(x => x && !CEN_FORA.has(x));
const cenTermos = q => { const w = cenPartes(q), f = w.filter(x => !CEN_FRACAS.has(x)); return [...new Set((f.length ? f : w).map(cenRaiz))]; };
function cenDoc(tipo, k, x, nome, sub, campos){ const m = new Map(); for (const [peso, t] of campos) for (const w of cenPartes([].concat(t).filter(Boolean).join(" ")).map(cenRaiz)) if (!(m.get(w) >= peso)) m.set(w, peso); return {tipo, k, x, nome, sub, m}; }
function cenDocs(){
  if (!CENTRAL.docs) {
    const cam = l => (l || []).map(c => { const r = cenCaminho(c); return r ? r.cat.nome + " " + r.nome : ""; }), amb = l => (l || []).map(cenAmb);
    CENTRAL.docs = [
      ...cenAtivos("atividades").map(a => cenDoc("atividades", "atividade/" + a.id, a, a.nome, a.objetivo, [[10, a.nome], [7, a.chaves], [4, cam(a.cats)], [4, amb(a.ambientes)], [3, a.objetivo], [1, [...a.passos, ...a.cuidados, ...a.evitar]]])),
      ...cenAtivos("produtos").map(p => cenDoc("produtos", "produto/" + p.id, p, p.nome, p.finalidade, [[10, p.nome], [7, p.chaves], [6, p.marca], [4, cam(p.cats)], [3, cenAprovados(p).map(u => u.nome)], [3, p.finalidade], [1, [...cenAprovados(p).flatMap(u => u.como), ...p.naoUsar]]])),
      ...cenAtivos("equipamentos").map(e => cenDoc("equipamentos", "equipamento/" + e.id, e, e.nome, e.finalidade, [[10, e.nome], [7, e.chaves], [4, amb(e.ambientes)], [3, cam(e.cats)], [3, e.finalidade], [1, [...e.uso, ...e.cuidados]]])),
      ...cenAtivos("alertas").map(a => cenDoc("alertas", "alerta/" + a.id, a, a.nome, a.texto, [[8, a.nome], [3, a.texto], [2, a.itens]]))];
  }
  return [...CENTRAL.docs, ...H().instr.procs.map(p => cenDoc("pops", "pop/" + p.id, p, p.nome, p.objetivo, [[9, p.nome], [4, (catById(p.cat) || {}).nome], [3, p.objetivo], [1, [...(p.passos || []), ...(p.produtos || []), ...(p.proibidos || [])]]]))];
}
const CEN_PESO = {atividades:1.15, produtos:1, equipamentos:1, pops:.9, alertas:.75};
function cenBuscar(q, f = {}){
  const t = cenTermos(q || ""); let l = cenDocs();
  if (f.tipo) l = l.filter(d => d.tipo === f.tipo);
  if (f.amb) l = l.filter(d => (d.x.ambientes || []).includes(f.amb) || (d.tipo === "produtos" && cenAprovados(d.x).some(u => u.atividades.some(a => ((cenAcha("atividades", a) || {}).ambientes || []).includes(f.amb)))));
  if (f.prod) l = l.filter(d => d.k === "produto/" + f.prod || (d.tipo === "atividades" && cenUsos(d.x.id).some(x => x.p.id === f.prod)));
  if (!t.length) return l.map(d => ({...d, p:1}));
  return l.map(d => { let soma = 0, n = 0; for (const w of t) { let m = d.m.get(w) || 0; if (!m && w.length > 2) for (const [k, v] of d.m) if (k.startsWith(w) && v*.75 > m) m = v*.75; if (m) { n++; soma += m; } } const c = n/t.length; return {...d, p:c < .5 ? 0 : soma*c*c*CEN_PESO[d.tipo]}; })
    .filter(d => d.p > 0).sort((a, b) => b.p - a.p || a.nome.length - b.nome.length).filter((d, i, a) => d.p >= a[0].p*.18).slice(0, 30);
}
// áreas da padronização de cores citadas na pergunta ("qual pano usar na cozinha?")
const cenAreasDe = q => { const t = new Set(cenTermos(q)); return t.size ? cen().areas.filter(a => cenTermos(a.nome).some(w => t.has(w))) : []; };

/* ---------- rotina: qual instrução combina com a atividade ---------- */
// vale a escolha feita em "Montar a rotina"; sem escolha, sugere pelo texto, pelo ambiente e pelo procedimento ligado
const CEN_SEM = new Set("guardar recolher encaminhar levar servir preparar anotar confirmar pausa elaborar verificar".split(" ")); // atividades que não pedem instrução de limpeza
const CEN_RUIDO = new Set("trocar organizar reorganizar arrumar deixar finalizar conferir iniciar retirar recolocar substituir manter separar estender programadas programados previstos faxina detalhada la lo las los houver parte interna interno internos ambiente ambientes area areas mesa semana pronta prontas pronto demais dia conforme novamente adequadamente ultimo livre casa".split(" ").map(cenRaiz));
function guiaDe(t){
  if (!cen() || !t || t.guia === "nao") return null;
  const fixa = t.guia && cenAcha("atividades", t.guia); if (fixa && fixa.ativo !== false) return {lista:[fixa], certa:true};
  const verbo = achatar(t.t || "").trim().split(/[^a-z]+/)[0]; if (CEN_SEM.has(verbo) || /\b(materiais|equipamentos|utensilios)\b/.test(achatar(t.t || ""))) return null;
  const pal = cenTermos(t.t || "").filter(w => !CEN_RUIDO.has(w) && !CEN_FRACAS.has(w)); if (!pal.length) return null;
  const at = cenAtivos("atividades"), amb = cenRaiz(cenPartes(t.amb || "")[0] || ""), freq = new Map();
  const doc = at.map(a => { const n = new Set(cenTermos(a.nome)), c = new Set(a.chaves.flatMap(cenTermos)), s = new Set(a.cats.filter(x => x.includes("/")).flatMap(x => cenTermos((cenCaminho(x) || {nome:""}).nome))); new Set([...n, ...c, ...s]).forEach(w => freq.set(w, (freq.get(w) || 0) + 1)); return {a, n, c, s}; });
  const l = doc.map(({a, n, c, s}) => {
    const v = pal.map((w, i) => (n.has(w) ? 1.2 : c.has(w) ? .9 : s.has(w) ? .8 : 0)*Math.log((at.length + 1)/(freq.get(w) || 1))*(i ? 1 : 1.5)), m = Math.max(...v);
    let p = m + .35*(v.reduce((x, y) => x + y, 0) - m);
    if (p) { if (amb && a.ambientes.some(x => cenRaiz(cenPartes(cenAmb(x))[0] || "") === amb)) p += .8; if (t.proc && a.pops.includes(t.proc)) p += .6; if (/^(organizar|arrumar|deixar)$/.test(verbo) && a.cats.some(x => x.startsWith("aromatizacao"))) p += 1.2; }
    return {a, p};
  }).filter(x => x.p >= 2).sort((x, y) => y.p - x.p);
  return l.length ? {lista:l.filter(x => x.p >= l[0].p*.66).slice(0, 8).map(x => x.a), certa:false} : null;
}
