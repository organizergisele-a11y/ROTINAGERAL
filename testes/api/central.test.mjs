// Central de Instruções: conteúdo de fábrica coerente, o que a equipe pode ver, permissões, aprovação, conflito, fotografias, isolamento entre casas e cópias.
import {check, titulo, fim, casaNova, cliente, lerBlob, mudarBlob, mem, avancar, relogioNormal, DIA, JPEG, PNG} from "./comum.mjs";
import {criarApi} from "./api.mjs"; import {BASE, TIPOS, LIM_HIST, alterar, montar, misturaPerigosa} from "./lib/central.mjs"; import {abrirCasas, abrirCopias} from "./lib/armazem.mjs"; import {copiarCasa, restaurarCasa, parteExterna} from "./lib/copias.mjs";
const call = cliente(criarApi(abrirCasas)), T = BASE.tipos, falha = (s, m) => { throw Object.assign(new Error(m), {status:s}); };
const quem = {id:"U1", nome:"Ana", hoje:"2027-01-01", agora:1, novoId:() => "ABCDEFGH2345"};

titulo("Conteúdo de fábrica");
const cats = new Set(T.categorias.flatMap(c => [c.id, ...c.subs.map(s => `${c.id}/${s.id}`)])), nomes = t => new Set(T[t].map(x => x.id)), A = nomes("atividades"), E = nomes("equipamentos"), amb = new Set(BASE.ambientes.map(a => a.id)), erros = [];
for (const t of Object.keys(TIPOS)) { if (nomes(t).size !== T[t].length) erros.push("repetido em " + t); for (const x of T[t]) {
  for (const c of x.cats || []) if (!cats.has(c)) erros.push(`${x.id}: categoria ${c}`); for (const q of x.equipamentos || []) if (!E.has(q)) erros.push(`${x.id}: equipamento ${q}`); for (const q of x.ambientes || []) if (!amb.has(q)) erros.push(`${x.id}: ambiente ${q}`);
  for (const u of x.usos || []) { for (const q of u.atividades) if (!A.has(q)) erros.push(`${x.id}/${u.id}: atividade ${q}`); if (u.situacao === "aprovada" && (!u.como.length || !u.fontes.length)) erros.push(`${x.id}/${u.id}: aprovada sem modo de usar ou fonte`); if (u.situacao === "pendente" && !u.nota) erros.push(`${x.id}/${u.id}: pendente sem dizer o que falta`); }
  for (const f of [...(x.fontes || []), ...(x.usos || []).flatMap(u => u.fontes)]) if (!f || !f.t || (f.u && !/^https:\/\//.test(f.u))) erros.push(`${x.id}: fonte`);
} }
check(!erros.length, "categorias, atividades, equipamentos e fontes existem de verdade" + (erros.length ? " → " + erros.slice(0, 5).join("; ") : ""));
check(T.categorias.length === 10 && T.categorias.find(c => c.id === "lavanderia").subs.length === 11, "as 10 categorias e as 11 subcategorias da lavanderia");
let intacto = true; for (const t of Object.keys(TIPOS)) for (const x of T[t]) if (alterar(null, {op:"salvar", tipo:t, item:x}, quem, falha) !== null) intacto = false; check(intacto, "abrir e salvar sem mudar nada não altera nenhum item de fábrica");
const sit = (p, u) => T.produtos.find(x => x.id === p).usos.find(x => x.id === u).situacao;
check(["cama", "toalhas", "escuras", "odores"].every(u => sit("lysoform-liquido", u) === "pendente") && sit("lysoform-aerossol", "colchoes") === "pendente" && ["grelhas", "exaustores", "vasos"].every(u => sit("percarbonato", u) === "pendente"), "o que o fabricante não confirma continua pendente");
check(sit("cif-cremoso", "roupas") === "contraindicada" && sit("cif-cremoso", "esquadrias") === "contraindicada", "o que o rótulo e o manual proíbem fica contraindicado");
check(BASE.areas.length === 7 && Object.values(montar(null, true).cores).every(c => c.cor === ""), "nenhuma cor vem definida");

titulo("O que cada perfil recebe");
const casa = await casaNova(call, "Casa Central"), maria = await casa.novaPessoa("Maria"), outra = await casaNova(call, "Outra Casa");
check((await call("GET", "central")).status === 401, "sem entrar, ninguém lê a Central");
let g = (await call("GET", "central", undefined, casa.adm)).data, e = (await call("GET", "central", undefined, maria.token)).data;
const usosDe = x => x.central.produtos.flatMap(p => p.usos);
check(usosDe(g).some(u => u.situacao === "pendente" && u.nota) && Array.isArray(g.central.hist), "a administradora vê as pendências, as anotações e o histórico");
check(!JSON.stringify(e).includes('"pendente"') && !JSON.stringify(e).includes('"nota"') && !e.central.hist && usosDe(e).length, "a equipe não recebe pendências, anotações nem histórico");
const est = async t => (await call("GET", "estado", undefined, t)).data.centralV; check(await est(casa.adm) === g.v && await est(maria.token) === e.v && g.v !== e.v, "o estado avisa qual versão da Central cada perfil deve ter");
check((await call("GET", "central?v=" + g.v, undefined, casa.adm)).data.igual === true, "quem já tem a versão atual não baixa de novo");

titulo("Só a administradora altera");
for (const b of [{op:"situacao", tipo:"produtos", id:"vinagre", uso:"vidros", situacao:"pendente"}, {op:"salvar", tipo:"produtos", item:{nome:"X", cats:["produtos"]}}, {op:"cor", area:"pisos", cor:"azul"}, {op:"ativo", tipo:"produtos", id:"vinagre", ativo:false}]) check((await call("POST", "central", b, maria.token)).status === 403, `a colaboradora não consegue ${b.op}`);
check((await call("POST", "midia", JPEG(1), maria.token)).status === 403 && !lerBlob(`h/${casa.casa}/central`), "a colaboradora não envia fotografia, e nada foi gravado");

titulo("Cadastrar, editar, aprovar e desativar");
const P = async (b, t = casa.adm) => call("POST", "central", b, t);
let r = await P({op:"salvar", tipo:"produtos", item:{nome:"Limpa-vidros", versao:"Gatilho", cats:["produtos/limpadores"], usos:[{id:"u1", nome:"Vidros", situacao:"pendente", atividades:["pj-vidros"], como:[], fontes:[], nota:"falta o rótulo"}], campoEstranho:"<script>", videos:["javascript:alert(1)", "https://exemplo.test/video"]}});
const novo = r.data.id, acha = (x, t, id) => x.data.central[t].find(y => y.id === id); let item = acha(r, "produtos", novo);
check(r.status === 200 && r.data.mudou && /^n[a-z2-9]{12}$/.test(novo) && !item.campoEstranho && item.videos.length === 1, "produto novo entra; campo desconhecido e link inseguro ficam de fora");
check(await est(casa.adm) === r.data.v && await est(maria.token) !== e.v, "todos os aparelhos ficam sabendo da mudança");
e = (await call("GET", "central", undefined, maria.token)).data; check(e.central.produtos.find(p => p.id === novo).usos.length === 0, "a equipe vê o produto, sem a aplicação pendente");
check((await P({op:"situacao", tipo:"produtos", id:novo, uso:"u1", situacao:"aprovada", rev:item.rev})).status === 400, "sem modo de usar não aprova");
item.usos[0].como = ["Passe com pano seco"]; r = await P({op:"salvar", tipo:"produtos", item, rev:item.rev}); item = acha(r, "produtos", novo); check((await P({op:"situacao", tipo:"produtos", id:novo, uso:"u1", situacao:"aprovada", rev:item.rev})).status === 400, "sem fonte não aprova");
item.usos[0].situacao = "aprovada"; check((await P({op:"salvar", tipo:"produtos", item, rev:item.rev})).status === 400, "nem pela tela de edição");
item.usos[0].situacao = "pendente"; item.usos[0].fontes = [{t:"Rótulo do produto", u:"javascript:x"}]; r = await P({op:"salvar", tipo:"produtos", item, rev:item.rev}); item = acha(r, "produtos", novo); check(item.usos[0].fontes[0].u === "", "endereço de fonte inseguro é descartado");
const antiga = item.rev; r = await P({op:"situacao", tipo:"produtos", id:novo, uso:"u1", situacao:"aprovada", rev:item.rev}); item = acha(r, "produtos", novo); check(item.usos[0].situacao === "aprovada" && item.usos[0].por === "Cristiane" && item.usos[0].em > 0 && /^\d{4}-\d\d-\d\d$/.test(item.revisao), "aprovar registra quem aprovou e quando");
e = (await call("GET", "central", undefined, maria.token)).data; check(e.central.produtos.find(p => p.id === novo).usos[0].nome === "Vidros", "depois de aprovada, chega à equipe");
check((await P({op:"salvar", tipo:"produtos", item:{...item, nome:"Outro nome"}, rev:antiga})).status === 409, "edição feita sobre uma versão velha é recusada");
const falso = structuredClone(item); falso.usos[0].por = "Outra Pessoa"; falso.usos[0].cuidados = ["Ventile"]; r = await P({op:"salvar", tipo:"produtos", item:falso, rev:item.rev}); item = acha(r, "produtos", novo); check(item.usos[0].por === "Cristiane", "o nome de quem aprovou não vem do aparelho");
r = await P({op:"salvar", tipo:"produtos", item, rev:item.rev}); check(r.data.mudou === false && acha(r, "produtos", novo).rev === item.rev, "salvar sem mudar nada não cria registro");
r = await P({op:"ativo", tipo:"produtos", id:novo, ativo:false, rev:item.rev}); e = (await call("GET", "central", undefined, maria.token)).data; check(!e.central.produtos.some(p => p.id === novo) && acha(r, "produtos", novo).ativo === false, "desativado some para a equipe e continua guardado para a administradora");
r = await P({op:"salvar", tipo:"produtos", item:{...T.produtos.find(p => p.id === "vinagre"), finalidade:"Mudou"}, rev:0}); check(acha(r, "produtos", "vinagre").editado && acha(r, "produtos", "vinagre").finalidade === "Mudou" && acha(r, "produtos", "vinagre").fabrica, "item de fábrica pode ser editado pela casa");
r = await P({op:"original", tipo:"produtos", id:"vinagre", rev:1}); check(acha(r, "produtos", "vinagre").finalidade === T.produtos.find(p => p.id === "vinagre").finalidade, "e pode voltar ao texto original");
r = await P({op:"salvar", tipo:"categorias", item:{nome:"Jardim", tom:"verde", ic:"home", subs:[{id:"vasos", nome:"Vasos de planta"}]}}); check(r.data.central.categorias.some(c => c.nome === "Jardim" && c.subs.length === 1), "cria categoria e subcategoria");
r = await P({op:"cor", area:"banheiros", cor:"azul", itens:"pano e esponja"}); check(r.data.central.cores.banheiros.cor === "azul" && (await call("GET", "central", undefined, maria.token)).data.central.cores.banheiros.cor === "azul", "a cor definida vale para a equipe"); check((await P({op:"cor", area:"banheiros", cor:"#ff0000"})).status === 400 && (await P({op:"cor", area:"nada", cor:"azul"})).status === 400, "só aceita cores e áreas da lista");
const h = r.data.central.hist; check(h[0].acao === "cor" && h[0].nome === "Cristiane" && h.some(x => x.acao === "aprovar") && h.some(x => x.acao === "desativar"), "o histórico guarda quem fez o quê"); check(lerBlob(`h/${casa.casa}/audit`).itens.some(x => x.acao === "central"), "e entra no histórico geral da casa");
for (const b of [{op:"salvar", tipo:"__proto__", item:{nome:"xx"}}, {op:"salvar", tipo:"produtos", item:{nome:"xx", cats:[]}}, {op:"salvar", tipo:"produtos", item:"texto"}, {op:"ativo", tipo:"produtos", id:"constructor"}, {op:"apagar", tipo:"produtos", id:"vinagre"}]) { const s = (await P(b)).status; check(s >= 400 && s < 500, `pedido inválido recusado (${b.op} ${b.tipo})`); }
let doc = null; for (let i = 0; i < LIM_HIST + 20; i++) doc = alterar(doc, {op:"cor", area:"pisos", cor:i % 2 ? "azul" : "verde"}, quem, falha).doc; check(doc.hist.length === LIM_HIST, "o histórico tem tamanho máximo");

titulo("Trava de mistura perigosa");
check(!!misturaPerigosa(["Passe água sanitária.", "Depois aplique vinagre."]) && !!misturaPerigosa(["Cloro com álcool"]) && !!misturaPerigosa(["Percarbonato dissolvido em vinagre de álcool"]), "reconhece cloro com ácido ou álcool, e percarbonato com vinagre");
check(!misturaPerigosa(["Aplique o vinagre.", "Nunca use com água sanitária."]) && !misturaPerigosa(["Alvejante sem cloro e limão"]) && !misturaPerigosa(["Vinagre de álcool meio a meio com água"]), "não confunde com a linha que proíbe a mistura nem com vinagre de álcool");
{ const tenta = b => { try { return alterar(null, b, quem, falha) ? 200 : 204; } catch(e) { return e.status; } }, uso = {id:"u1", nome:"Rejunte", situacao:"aprovada", atividades:[], local:"casa", como:["Misture água sanitária e vinagre"], fontes:[{t:"Internet", u:""}]}, prod = {nome:"Receita", cats:["produtos"], usos:[uso]}, at = {nome:"Receita", cats:["residencial"], passos:uso.como, fontes:uso.fontes};
  check(tenta({op:"salvar", tipo:"produtos", item:prod}) === 400 && tenta({op:"salvar", tipo:"atividades", item:{...at, situacao:"validar"}}) === 400 && tenta({op:"salvar", tipo:"atividades", item:{...at, situacao:"aprovada"}}) === 400, "instrução com mistura perigosa não chega à equipe");
  check(tenta({op:"salvar", tipo:"produtos", item:{...prod, usos:[{...uso, situacao:"pendente"}]}}) === 200, "como pendente pode ser guardada, só para a administração");
  const doc = alterar(null, {op:"salvar", tipo:"atividades", item:{...at, situacao:"pendente"}}, quem, falha), id = doc.id; let st = 0; try { alterar(doc.doc, {op:"situacao", tipo:"atividades", id, situacao:"aprovada", fonte:"Rótulo"}, quem, falha); } catch(e) { st = e.status; } check(st === 400, "nem aprovando depois"); }
{ const v = BASE.tipos.produtos.find(p => p.usos.some(u => u.situacao === "pendente" && u.como.length)), u = v.usos.find(u => u.situacao === "pendente" && u.como.length), r = alterar(null, {op:"situacao", tipo:"produtos", id:v.id, uso:u.id, situacao:"aprovada", fonte:"Atendimento do fabricante"}, quem, falha), x = r.doc.itens.produtos[v.id].usos.find(y => y.id === u.id); check(x.situacao === "aprovada" && x.por === "Ana" && x.fontes.at(-1).t === "Atendimento do fabricante" && r.doc.hist[0].det.includes("confirmada em: Atendimento do fabricante"), "ao aprovar, fica registrado onde foi confirmado e por quem"); }

titulo("Fotografias");
check((await call("POST", "midia", new Uint8Array([1, 2, 3, 4]), casa.adm)).status === 415 && (await call("POST", "midia", new Uint8Array(700000), casa.adm)).status === 413, "só imagem de verdade, e de tamanho limitado");
const foto = (await call("POST", "midia", PNG(5), casa.adm)).data.id; let f = await call("GET", "midia?id=" + foto, undefined, maria.token); check(f.status === 200 && f.h.get("content-type") === "image/png" && f.data.length === PNG(5).length, "a equipe da casa vê a fotografia"); check((await call("GET", "midia?id=" + foto)).status === 401 && (await call("GET", "midia?id=" + foto, undefined, outra.adm)).status === 404, "sem entrar, ou de outra casa, não vê");
item = acha(await P({op:"ativo", tipo:"produtos", id:novo, ativo:true}), "produtos", novo); check((await P({op:"salvar", tipo:"produtos", item:{...item, foto:"m:AAAAAAAAAAAAAAAA"}, rev:item.rev})).status === 400, "não aceita fotografia que não existe"); r = await P({op:"salvar", tipo:"produtos", item:{...item, foto:"m:" + foto}, rev:item.rev}); check(acha(r, "produtos", novo).foto === "m:" + foto, "a fotografia entra no produto");
check((await P({op:"salvar", tipo:"produtos", item:{...acha(r, "produtos", novo), foto:"https://fora.test/x.png"}})).data.central.produtos.find(p => p.id === novo).foto === "", "endereço de imagem de fora é descartado"); await P({op:"salvar", tipo:"produtos", item:{...acha(r, "produtos", novo), foto:"m:" + foto}, rev:undefined}).then(() => {});
const mid = `h/${casa.casa}/midia/`; r = (await call("GET", "central", undefined, casa.adm)).data; item = r.central.produtos.find(p => p.id === novo); await P({op:"salvar", tipo:"produtos", item:{...item, foto:"m:" + foto}, rev:item.rev});
for (let i = 0; i < 299; i++) { const id = "SOLTA" + "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[i >> 5] + "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[i & 31] + "ABCDEFGHJ"; mem().set(mid + id, {data:Buffer.from(JSON.stringify({mime:"image/png", b64:"", em:Date.now()})), metadata:{}, etag:"s" + i}); }
check((await call("POST", "midia", PNG(7), casa.adm)).status === 409, "respeita o limite de fotografias"); avancar(2 * DIA); check((await call("POST", "midia", PNG(7), casa.adm)).status === 200 && mem().has(mid + foto) && [...mem().keys()].filter(k => k.startsWith(mid)).length === 2, "no limite, libera espaço só das que ninguém usa"); relogioNormal();

titulo("Isolamento, aviso de mudança e cópias");
g = (await call("GET", "central", undefined, outra.adm)).data; check(!g.central.produtos.some(p => p.id === novo) && g.central.cores.banheiros.cor === "" && !g.central.hist.length, "nada de uma casa aparece na outra");
mudarBlob(`h/${casa.casa}/meta`, m => { m.central = 1; }); const v = (await call("GET", "central", undefined, casa.adm)).data.v; check(await est(casa.adm) === v, "aviso atrasado se corrige sozinho");
const cs = abrirCasas(true), cp = abrirCopias(true); await copiarCasa(cs, cp, casa.casa, "2027-01-01"); await P({op:"cor", area:"banheiros", cor:"verde"}); await cs.delete(mid + foto); const antesR = lerBlob(`h/${casa.casa}/central`).rev; await restaurarCasa(cs, cp, casa.casa, "2027-01-01", {data:"2027-01-02", quem:"teste"});
g = (await call("GET", "central", undefined, maria.token)).data; check(g.central.cores.banheiros.cor === "azul" && lerBlob(`h/${casa.casa}/central`).rev > antesR && await est(maria.token) === g.v && (await call("GET", "midia?id=" + foto, undefined, maria.token)).status === 200, "voltar a uma cópia traz a Central e as fotografias, e avisa os aparelhos");
const ext = {}; let d = 0; while (d !== null) { const p = await parteExterna(cs, casa.casa, d); Object.assign(ext, p.docs); d = p.prox; } check(ext.central && ext["midia/" + foto] && !JSON.stringify(ext.meta).includes('"hash"'), "a cópia externa leva a Central e as fotografias, sem PINs");
check((await call("GET", "backup?parte=central", undefined, maria.token)).status === 403 && (await call("GET", "backup?parte=central", undefined, casa.adm)).data.central.rev > 0, "a cópia da administradora inclui a Central; a colaboradora não baixa");
fim("central");
