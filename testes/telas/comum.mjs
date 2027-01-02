// Base dos testes de tela: casa de teste no servidor local, aparelhos separados e registro de cada botão tocado.
import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
import {abrirChrome, espera} from "../../ferramentas/chrome.mjs"; import {servir} from "../../ferramentas/servidor.mjs"; import {copiarFuncoes} from "../api/copiar.mjs"; import {createHash} from "node:crypto";
export {espera};
const aqui = path.dirname(fileURLToPath(import.meta.url)); export const RAIZ = path.join(aqui, "../.."), REL = path.join(RAIZ, "testes/relatorio");
export const suite = path.basename(process.argv[1], ".teste.mjs"), PIN = {adm:"482913", bia:"739164", clara:"618402"};
export const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperava ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };
export const certo = (v, msg) => { if (!v) throw new Error(msg); };
// painel da gestão com um código de ativação só dos testes (o de verdade é outro e não está no repositório)
copiarFuncoes(); const {criarGestor} = await import("../api/gestor.mjs"), {abrirCasas, abrirCopias, abrirGestao} = await import("../api/lib/armazem.mjs"); export const CODIGO_TESTE = "TESTETESTETESTETESTETESTETESTE22";
const gestor = criarGestor({casas:abrirCasas, gestao:abrirGestao, copias:abrirCopias, ativacao:{producao:createHash("sha256").update(CODIGO_TESTE).digest("hex")}});
export const s = await servir(path.join(RAIZ, process.env.PASTA || "dist"), 0, {gestor}), chrome = await abrirChrome();
export const hoje = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo"}).format(new Date()), dia = ["dom","seg","ter","qua","qui","sex","sab"][new Date(hoje + "T12:00:00Z").getUTCDay()];
export const mais = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const api = async (m, rota, corpo, token) => { const r = await fetch(s.url + "api" + rota, {method:m, headers:{"Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {})}, body:corpo ? JSON.stringify(corpo) : undefined}); const j = await r.json().catch(() => ({})); return {st:r.status, ...j}; };
export const espiar = async (fn, oque, ms = Number(process.env.ESPERA) || 5000) => { const fim = Date.now() + ms; let v; while (Date.now() < fim) { v = await fn(); if (v) return v; await espera(120); } throw new Error(`esperei ${ms/1000}s no servidor por: ${oque}`); };

// rotina de teste: todos os dias ativos, com um exemplo de cada tipo de atividade
export function rotinaTeste(){
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "src/dados/rotina-modelo.json"), "utf8")), p = r.instr.procs;
  r.name = "Casa Teste"; r.closing = [{id:"fim1", t:"Luzes apagadas"}];
  r.days = r.days.map(d => ({...d, active:true, focus:"Foco de " + d.id, goal:"Entrega de " + d.id, priorities:["Prioridade um"], blocks:[
    {id:d.id + "b1", name:"Manhã", when:"Ao chegar", time:"", icon:"cafe", result:"Cozinha em ordem.", tasks:[{id:d.id + "t1", t:"Organizar a bancada"}, {id:d.id + "t2", t:"Servir o café"}, {id:d.id + "t3", t:"Conferir o lavabo", nivel:2, checklist:["Espelho sem marcas", "Toalha trocada"], amb:"Lavabo"}]},
    {id:d.id + "b2", name:"Tarde", when:"", time:"", icon:"list", result:"", tasks:[{id:d.id + "t4", t:"Limpar a sala", nivel:3, amb:"Sala", proc:p[0].id}, {id:d.id + "t5", t:"Cuidar do piso", nivel:1, proc:p[1].id, procObrig:true}, {id:d.id + "t6", t:"Regar as plantas", hora:"00:01 – 00:02"}, {id:d.id + "t7", t:"Separar a roupa"}, {id:d.id + "t8", t:"Trocar as toalhas", nivel:4, fotoAntes:true, checklist:["Toalhas dobradas"]}]}]}));
  return r;
}
let seq = 0;
export async function casaTeste({equipe = true, rotina = rotinaTeste()} = {}){
  const a = await api("POST", "/residencia", {nome:"Casa Teste", adminNome:"Ana Lima", pin:PIN.adm, tz:"America/Sao_Paulo", rotina}); igual(a.st, 200, "criar a casa de teste");
  const casa = {casa:a.casa, recuperacao:a.recuperacao, ana:{...a, pin:PIN.adm}, rotina};
  const convida = async (nome, papel, pin) => { const u = await api("POST", "/usuarios", {op:"criar", nome, papel}, a.token), v = await api("POST", "/convite", {casa:a.casa, codigo:u.convite, pin}); igual(v.st, 200, "aceitar convite"); return {...v, pin}; };
  if (equipe) { casa.bia = await convida("Bia Souza", "colaboradora", PIN.bia); casa.clara = await convida("Clara Dias", "admin", PIN.clara); }
  casa.acao = (quem, tarefa, tipo, x = {}, data = hoje) => api("POST", "/acao", {id:`${suite}-acao-${String(++seq).padStart(5, "0")}`, data, tarefa, tipo, em:Date.now(), ...x}, casa[quem].token);
  casa.foto = async (quem, tarefa, tipo) => { const r = await fetch(s.url + "api/foto", {method:"POST", headers:{Authorization:"Bearer " + casa[quem].token, "Content-Type":"image/png", "x-data":hoje, "x-tarefa":tarefa, "x-tipo":tipo, "x-origem":"camera", "x-acao":`${suite}-foto-${++seq}`}, body:fs.readFileSync(FOTO)}); igual(r.status, 200, "enviar foto"); };
  casa.estado = async (data = hoje) => (await api("GET", `/estado?data=${data}&rotina=-1`, undefined, casa.ana.token));
  casa.reg = async (id, data = hoje) => { const e = await casa.estado(data); return ((e.dia || {}).tarefas || {})[id] || {}; };
  return casa;
}
export const FOTO = path.join(RAIZ, "publico/icone-ouro-512.png"), T1 = dia + "t1", t = n => dia + "t" + n;

/* aparelhos */
const aparelhos = [], tocados = new Set();
export async function aparelho(op = {}){
  const ap = await chrome.aparelho(op); aparelhos.push(ap);
  await ap.cmd("Runtime.addBinding", {name:"__tocou"});
  await ap.cmd("Page.addScriptToEvaluateOnNewDocument", {source:`addEventListener("click", e => { try { const el = e.target.closest && e.target.closest("button,a,[data-act]"); if (!el || el.disabled) return; for (const [k, v] of Object.entries(el.dataset)) { if (k === "act" || k === "ed" || k === "tk") __tocou(k + ":" + v); else if (!/^(k|id|data|i|j|ph|r|g|cat|sub|rev|em|sec|pid|fila|abre|acao|dica)$/.test(k)) __tocou(k); } } catch(x) {} }, true);`});
  ap.limpo = async () => { const e = ap.erros.splice(0); if (e.length) throw new Error(`erros no navegador (${ap.nome}): ${[...new Set(e)].join(" | ")}`); };
  ap.hash = () => ap.avaliar("location.hash"); const alvo = sel => sel === ".camada" ? `([...document.querySelectorAll(".camada:not(.sai)")].pop() || {innerText:""})` : `(document.querySelector(${JSON.stringify(sel)}) || {innerText:""})`;
  ap.texto = (sel = "body") => ap.avaliar(`${alvo(sel)}.innerText || ""`);
  ap.tem = (txt, sel = "body", ms) => ap.ate(`${alvo(sel)}.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(txt)})`, `texto "${txt}" em ${sel}`, ms);
  ap.naoTem = async (txt, sel = "body") => { certo(!(await ap.texto(sel)).replace(/\s+/g, " ").includes(txt), `"${txt}" não deveria aparecer em ${sel}`); };
  ap.aviso = async txt => { await ap.tem(txt, "#toasts"); };
  ap.rota = async h => { await ap.avaliar(`location.hash = ${JSON.stringify(h)}`); await ap.ate(`location.hash === ${JSON.stringify(h)} && !document.querySelector(".camada:not(.sai)")`, "tela " + h); await espera(180); };
  ap.sim = () => ap.clicar("[data-r=sim]"); ap.semCamada = () => ap.ate(`!document.querySelector(".camada")`, "janela fechar");
  ap.fila0 = () => ap.ate("!DB.queue.length && !(H().remote || {}).dirty && !emVoo", "registros enviados", 15000);
  ap.entrar = async (casa, quem) => { await ap.ir(s.url + "#/entrar/" + casa.casa); await ap.clicar(`[data-act=lg-u][data-id="${casa[quem].eu.id}"]`); await ap.digitar("#lg-pin", casa[quem].pin); await ap.tecla("Enter"); await ap.ate(`document.body.dataset.modo === "app" && !!me() && execDay(H().id, S.date).rev >= 0`, "entrar como " + quem, 20000); await espera(250); };
  return ap;
}

/* execução */
const resultados = [], so = process.env.SO || "";
export async function teste(nome, fn){
  if (so && !nome.includes(so)) return;
  const ini = Date.now(); let erro = null;
  try { await fn(); for (const a of aparelhos) await a.limpo(); } catch(e) { erro = e; }
  resultados.push({nome, ok:!erro, ms:Date.now() - ini, erro:erro && erro.message});
  console.log(`${erro ? "✗" : "✓"} ${nome} (${((Date.now() - ini)/1000).toFixed(1)}s)${erro ? "\n    " + erro.message : ""}`);
  if (erro) { for (const q of ["offline", "falha", "disputa", "arquivos"]) s.simular(q, 0); let i = 0; for (const a of aparelhos) { a.erros.length = 0; if (!a.fechado) await a.foto(path.join(REL, `falha-${suite}-${resultados.length}-${a.nome || ++i}.png`)).catch(() => {}); if (!a.fechado) await a.semRede(false).catch(() => {}); if (!a.fechado) await a.avaliar("typeof fecharTudo === \"function\" && fecharTudo({semHist:true}); S.sujo = false; histCamada = false; document.querySelectorAll(\".camada\").forEach(x => x.remove()); 1").catch(() => {}); } }
}
export async function fim(){
  for (const a of aparelhos) for (const n of a.toques || []) tocados.add(n);
  fs.mkdirSync(REL, {recursive:true}); fs.writeFileSync(path.join(REL, suite + ".json"), JSON.stringify({suite, resultados, tocados:[...tocados].sort()}, null, 1));
  await chrome.fechar(); s.fechar(); const f = resultados.filter(r => !r.ok).length; console.log(`${suite}: ${resultados.length - f} certos, ${f} com falha`); process.exit(f || !resultados.length ? 1 : 0);
}
process.on("unhandledRejection", e => { console.log("✗ erro não tratado:", e && e.message); process.exitCode = 1; });
