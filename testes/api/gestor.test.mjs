// Painel da gestão: quem entra, separação das casas e das prévias, contratos, despesas, cópias e volta de cópia.
import crypto from "node:crypto";
import {check, titulo, fim, casaNova, cliente, mem, lerBlob, avancar, relogioNormal, aid, wd, HOJE, DIA, addDays} from "./comum.mjs";
import api from "./api.mjs"; import padrao, {criarGestor} from "./gestor.mjs"; import {abrirCasas, abrirCopias, abrirGestao} from "./lib/armazem.mjs"; import {diaBR} from "./lib/calculo.mjs";
const sha = v => crypto.createHash("sha256").update(v).digest("hex"), COD = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", COD2 = "ZZZZEFGHJKLMNPQRSTUVWXYZ23456789", ativacao = {producao:sha(COD), previa:sha(COD2)};
const gestor = criarGestor({casas:abrirCasas, gestao:abrirGestao, copias:abrirCopias, ativacao}), respostas = [];
const chamar = (fn, ctx) => async (m, rota, corpo, token) => { const r = await fn(new Request("https://x.test/gestor-api/" + rota, {method:m, headers:{"Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {})}, body:corpo === undefined ? undefined : typeof corpo === "string" ? corpo : JSON.stringify(corpo)}), ctx), t = await r.text(); respostas.push(t); let d = {}; try { d = JSON.parse(t); } catch(e) {} return {st:r.status, d, h:r.headers}; };
const g = chamar(gestor), previa = chamar(gestor, {deploy:{context:"deploy-preview"}}), call = cliente(api), gest = () => globalThis.__OUTROS__["rotina-geral-gestao"], cop = () => globalThis.__OUTROS__["rotina-geral-copias"], hojeBR = diaBR(Date.now());

titulo("Fechado por padrão");
for (const c of [undefined, "", COD]) check((await chamar(criarGestor({casas:abrirCasas, gestao:abrirGestao, copias:abrirCopias, ativacao:{producao:"", previa:""}}))("POST", "ativar", {codigo:c, nome:"Invasora"})).st === 403, `sem código publicado ninguém ativa (${c ? "código qualquer" : "sem código"})`);
check((await chamar(padrao)("GET", "painel")).st === 401, "painel sem sessão é recusado");
const ROTAS = [["GET", "painel"], ["POST", "atualizar"], ["POST", "config"], ["POST", "leitura"], ["POST", "contrato"], ["POST", "despesa"], ["POST", "gestor"], ["GET", "copias?casa=gestao"], ["GET", "externa?casa=ABCDEFGHJKLM"], ["POST", "externa-feita"], ["POST", "receber"], ["POST", "restaurar"], ["POST", "convite-casa"]];
const A = await casaNova(call, "Casa das Flores"), maria = await A.novaPessoa("Maria");
for (const [m, r] of ROTAS) for (const [quem, tk] of [["ninguém", ""], ["a administradora de uma casa", A.adm], ["uma colaboradora", maria.token]]) { const x = await g(m, r, m === "POST" ? {} : undefined, tk); if (x.st !== 401) check(false, `${m} ${r} deveria recusar ${quem}: respondeu ${x.st}`); }
check(true, `as ${ROTAS.length} rotas do painel recusam ninguém, administradora de casa e colaboradora`);

titulo("Ativação e chave de acesso");
check((await g("GET", "situacao")).d.ativado === false, "começa sem ninguém");
check((await g("POST", "ativar", {codigo:COD2, nome:"Gisele"})).st === 403, "o código da prévia não ativa a produção");
check((await g("POST", "ativar", {codigo:COD, nome:"G"})).st === 400, "exige o nome");
const at = await g("POST", "ativar", {codigo:COD, nome:"Gisele"}), tk = at.d.token, chave = at.d.chave;
check(at.st === 200 && /^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/.test(chave), "ativa e mostra a chave uma vez");
check((await g("POST", "ativar", {codigo:COD, nome:"Outra"})).st === 403, "o mesmo código não vale duas vezes");
check(!JSON.stringify([...gest().values()].map(v => v.data.toString())).includes(chave.replace(/-/g, "")), "a chave não fica guardada, só o resumo");
check((await g("POST", "entrar", {chave:chave.toLowerCase().replace(/-/g, " ")})).st === 200, "entra com a chave, com ou sem traços");
check((await g("POST", "entrar", {chave:"AAAA-AAAA-AAAA-AAAA-AAAA"})).st === 403 && (await g("POST", "entrar", {})).st === 403, "chave errada ou vazia é recusada");
check((await call("GET", `estado?data=${HOJE}`, undefined, tk)).status === 401, "a sessão do painel não abre a casa");
const torto = tk.split("."); check((await g("GET", "painel", undefined, torto[0] + "." + torto[1].slice(0, -2) + "xx")).st === 401, "sessão adulterada é recusada");
check((await previa("GET", "painel", undefined, tk)).st === 401, "a sessão da produção não vale na prévia");
avancar(31 * DIA); check((await g("GET", "painel", undefined, tk)).st === 401, "a sessão vence em 30 dias"); relogioNormal();
avancar(16 * DIA); check(!!(await g("GET", "painel", undefined, tk)).d.token, "quem usa o painel tem a sessão renovada"); relogioNormal();

titulo("Outra pessoa na administração");
const cv = (await g("POST", "gestor", {op:"convidar"}, tk)).d.convite, r2 = await g("POST", "aceitar", {codigo:cv, nome:"Ramon"});
check(r2.st === 200 && (await g("GET", "painel", undefined, r2.d.token)).st === 200, "aceita o convite e entra");
check((await g("POST", "aceitar", {codigo:cv, nome:"Terceiro"})).st === 403, "o convite vale uma vez");
const cv2 = (await g("POST", "gestor", {op:"convidar"}, tk)).d.convite; avancar(3 * DIA); check((await g("POST", "aceitar", {codigo:cv2, nome:"Terceiro"})).st === 403, "o convite vence em 2 dias"); relogioNormal();
const gs = (await g("GET", "painel", undefined, tk)).d, eu = gs.eu.id, outro = gs.gestores.find(x => x.id !== eu).id;
check((await g("POST", "gestor", {op:"desativar", id:eu}, tk)).st === 400, "ninguém retira o próprio acesso");
check((await g("POST", "gestor", {op:"desativar", id:"__proto__"}, tk)).st === 404 && (await g("POST", "gestor", {op:"desativar", id:"constructor"}, tk)).st === 404, "identificador interno é recusado");
await g("POST", "gestor", {op:"desativar", id:outro}, tk); check((await g("GET", "painel", undefined, r2.d.token)).st === 401 && (await g("POST", "entrar", {chave:r2.d.chave})).st === 403, "acesso retirado vale na hora");
const nk = await g("POST", "gestor", {op:"nova-chave"}, tk); check((await g("GET", "painel", undefined, tk)).st === 401 && (await g("POST", "entrar", {chave})).st === 403 && (await g("POST", "entrar", {chave:nk.d.chave})).st === 200, "trocar a chave encerra as sessões e a chave antiga");
let T = nk.d.token; const so = await g("POST", "gestor", {op:"sair-outros"}, T); check((await g("GET", "painel", undefined, T)).st === 401 && (await g("GET", "painel", undefined, so.d.token)).st === 200, "sair dos outros aparelhos mantém este"); T = so.d.token;
const P = async () => (await g("GET", "painel", undefined, T)).d, post = (r, b) => g("POST", r, b, T);

titulo("Contratos e despesas");
const ini = addDays(hojeBR, -100), c1 = {op:"salvar", cliente:"Residência Alfa", tipo:"residencia", inicio:ini, valor:45000, casas:[A.casa]};
check((await post("contrato", c1)).st === 200, "cadastra o contrato");
for (const [n, x] of [["sem nome", {cliente:" "}], ["tipo errado", {tipo:"outro"}], ["data inexistente", {inicio:"2026-02-31"}], ["valor em texto", {valor:"450"}], ["valor negativo", {valor:-1}], ["com CPF", {cliente:"Ana " + ["123", "456", "789"].join(".") + "-09"}]]) check((await post("contrato", {...c1, casas:[], ...x})).st === 400, "recusa contrato " + n);
check((await post("contrato", {...c1, cliente:"Outro"})).st === 409, "a mesma casa não fica em dois contratos");
const id1 = (await P()).contratos.itens[0].id; await post("contrato", {...c1, id:id1, valor:50000, desde:addDays(hojeBR, -10)});
check(JSON.stringify((await P()).contratos.itens[0].valores) === JSON.stringify([{desde:ini, valor:45000}, {desde:addDays(hojeBR, -10), valor:50000}]), "reajuste preserva o valor antigo");
check((await post("contrato", {op:"encerrar", id:id1, fim:addDays(ini, -1)})).st === 400, "não encerra antes do início");
await post("contrato", {op:"encerrar", id:id1, fim:hojeBR}); check((await P()).contratos.itens[0].fim === hojeBR, "encerra com data"); await post("contrato", {op:"reabrir", id:id1}); check(!(await P()).contratos.itens[0].fim, "reabre");
await post("contrato", {op:"arquivar", id:id1}); check((await P()).contratos.itens[0].arquivado === true, "arquiva sem apagar"); await post("contrato", {op:"desarquivar", id:id1});
check((await post("contrato", {op:"salvar", id:"NAOEXISTE"})).st === 404 && (await post("contrato", {op:"apagar", id:id1})).st === 400, "registro ou ação inexistente é recusado");
check((await post("despesa", {op:"salvar", servico:"Netlify", moeda:"USD", repete:"mensal", inicio:ini, valor:900})).st === 200, "cadastra despesa em dólar");
const hist = (await P()).historico; check(hist.some(x => x.acao === "contrato" && x.quem === "Gisele") && !hist.some(x => "antes" in x), "tudo fica no histórico, com quem fez");
check(JSON.parse(gest().get("historico").data).itens.some(x => x.antes && x.antes.cliente), "o valor anterior fica guardado no servidor");

titulo("Ajustes e leituras oficiais");
check((await post("config", {plano:"inexistente"})).st === 400 && (await post("config", {cotacao:0})).st === 400 && (await post("config", {cicloDia:31})).st === 400 && (await post("config", {})).st === 400, "valores fora do esperado são recusados");
await post("config", {plano:"free", cicloDia:12, cotacao:5.5, orcamento:10000, vendasMes:2}); await post("config", {cotacao:null}); const cf = (await P()).config; check(cf.cotacao === null && cf.orcamento === 10000, "salva só o que mudou");
check((await post("leitura", {data:addDays(hojeBR, 1), usados:1})).st === 400 && (await post("leitura", {data:hojeBR, usados:-1})).st === 400, "leitura no futuro ou negativa é recusada");
await post("leitura", {data:hojeBR, usados:40, publicacoes:2}); await post("leitura", {data:hojeBR, usados:45.8, publicacoes:3}); let L = (await P()).leituras.itens; check(L.length === 1 && L[0].usados === 45.8, "a leitura do mesmo dia substitui a anterior");
await post("leitura", {op:"excluir", id:L[0].id}); check((await P()).leituras.itens.length === 0, "leitura errada pode ser retirada");

titulo("Cópias e volta de uma casa");
const t1 = wd(HOJE) + "-t1", reg = async () => (((await call("GET", `estado?data=${HOJE}`, undefined, A.adm)).data.dia || {}).tarefas || {})[t1] || {};
await call("POST", "acao", {id:aid(), data:HOJE, tarefa:t1, tipo:"registrar", em:Date.now()}, maria.token); const feito = (await reg()).status;
check((await post("atualizar", {})).st === 200 && (await g("GET", `copias?casa=${A.casa}`, undefined, T)).d.rotulos[0] === hojeBR, "a rotina automática faz a cópia do dia");
const rot0 = lerBlob(`h/${A.casa}/rotina`); await call("POST", "acao", {id:aid(), data:HOJE, tarefa:t1, tipo:"reabrir", txt:"refazer", em:Date.now()}, A.adm); const depois = (await reg()).status;
const nova = structuredClone(rot0.rotina); nova.name = "Nome trocado"; const ed = await call("POST", "rotina", {base:rot0.rev, rotina:nova}, A.adm); check(ed.status === 200 && feito !== depois, "a casa mudou depois da cópia");
check((await post("restaurar", {casa:A.casa, rotulo:hojeBR, confirmar:"outra"})).st === 400, "voltar exige escrever o nome da casa");
check((await post("restaurar", {casa:A.casa, rotulo:"../../acesso", confirmar:"Casa das Flores"})).st === 400 && (await g("GET", "copias?casa=../acesso", undefined, T)).st === 400, "caminhos inventados são recusados");
const metaAntes = JSON.stringify(lerBlob(`h/${A.casa}/meta`)), vr = await post("restaurar", {casa:A.casa, rotulo:hojeBR, confirmar:"casa das flores"}), rot1 = lerBlob(`h/${A.casa}/rotina`);
check(vr.st === 200 && rot1.rotina.name === rot0.rotina.name && (await reg()).status === feito, "rotina e registros voltam à cópia");
check(rot1.rev > ed.data.rev, "a revisão aumenta, e os aparelhos percebem a troca");
check(JSON.stringify(lerBlob(`h/${A.casa}/meta`)) === metaAntes && (await call("GET", `estado?data=${HOJE}`, undefined, maria.token)).status === 200, "pessoas, PINs e sessões não mudam");
const ant = (await g("GET", `copias?casa=${A.casa}`, undefined, T)).d.rotulos.find(x => x.includes("-antes-")); check(!!ant, "antes de voltar, guarda como estava");
await post("restaurar", {casa:A.casa, rotulo:ant, confirmar:"Casa das Flores"}); check(lerBlob(`h/${A.casa}/rotina`).rotina.name === "Nome trocado" && (await reg()).status === depois, "dá para desfazer a volta");
check(lerBlob(`h/${A.casa}/audit`).itens.some(x => x.acao === "restauracao"), "a casa vê no histórico que houve restauração");

titulo("Cópia guardada no computador");
const partes = {}; let d0 = 0; while (d0 !== null) { const x = (await g("GET", `externa?casa=${A.casa}&desde=${d0}`, undefined, T)).d; Object.assign(partes, x.docs); d0 = x.prox; }
check(partes.rotina && partes.meta && partes[`dia/${HOJE}`] && !/"(hash|salt)":/.test(JSON.stringify(partes)), "a cópia traz rotina, cadastro e dias, sem PIN nem códigos");
await g("POST", "externa-feita", {}, T); check((await P()).copias.externaEm > 0, "registra quando foi baixada");
check((await post("convite-casa", {casa:A.casa})).st === 403, "casa em uso não recebe convite do painel");
const guardada = [...mem()].filter(([k]) => k.startsWith(`h/${A.casa}/`)); for (const [k] of guardada) mem().delete(k);
const env = await post("receber", {casa:A.casa, docs:{rotina:partes.rotina}}); check((await post("receber", {casa:A.casa, rotulo:env.d.rotulo, docs:{}, fim:true})).st === 400, "cópia incompleta não é aceita");
check((await post("receber", {casa:A.casa, docs:{"../acesso":{}}})).st === 400, "arquivo estranho é recusado");
await post("receber", {casa:A.casa, rotulo:env.d.rotulo, docs:{...partes}, fim:true}); const vt = await post("restaurar", {casa:A.casa, rotulo:env.d.rotulo, confirmar:A.casa}); check(vt.st === 200 && lerBlob(`h/${A.casa}/rotina`).rotina.name === "Nome trocado", "uma casa perdida volta a partir do arquivo");
const cc = await post("convite-casa", {casa:A.casa}), ac = await call("POST", "convite", {casa:A.casa, codigo:cc.d.convite, pin:"864209"}); check(cc.st === 200 && ac.status === 200 && ac.data.eu.papel === "admin", "a administradora volta com um convite e cria outro PIN");
check((await post("convite-casa", {casa:A.casa})).st === 403, "depois disso o painel não cria mais convites para a casa");

titulo("Volta dos contratos e despesas");
await post("atualizar", {}); gest().delete("contratos"); const rg = (await g("GET", "copias?casa=gestao", undefined, T)).d.rotulos; check(rg.includes(hojeBR), "contratos e despesas têm cópia diária");
check((await post("restaurar", {casa:"gestao", rotulo:hojeBR, confirmar:""})).st === 400, "exige confirmação"); await post("restaurar", {casa:"gestao", rotulo:hojeBR, confirmar:"gestao"}); check(((await P()).contratos || {itens:[]}).itens[0].id === id1, "os contratos voltam");

titulo("Prévia separada");
const fotoG = JSON.stringify([...gest()].map(([k, v]) => [k, v.etag])), pv = await previa("POST", "ativar", {codigo:COD2, nome:"Teste"}); await previa("POST", "contrato", {...c1, cliente:"Da prévia", casas:[]}, pv.d.token); await previa("POST", "atualizar", {}, pv.d.token);
check(pv.st === 200 && JSON.stringify([...gest()].map(([k, v]) => [k, v.etag])) === fotoG, "a prévia não altera nada da gestão real");
const pp = (await previa("GET", "painel", undefined, pv.d.token)).d; check(pp.ambiente === "previa" && Object.keys(pp.residencias.casas).length === 0, "a prévia não enxerga as casas reais");

titulo("Falhas");
globalThis.__BLOBS_FALHA__ = true; const e0 = console.error, lg = []; console.error = (...a) => lg.push(a.join(" ")); const ff = await g("GET", "painel", undefined, T); const apiOk = await call("GET", "nao-existe"); globalThis.__BLOBS_FALHA__ = false; console.error = e0;
check(ff.st === 500 && /código [A-Z2-9]{8}/.test(ff.d.erro) && !/simulado/.test(ff.d.erro), "falha do armazenamento vira mensagem simples, com código"); check(apiOk.status !== undefined && !lg.join("").includes(T), "o registro do servidor não traz a sessão");
check((await g("POST", "config", "{", T)).st === 400 && (await g("POST", "config", "[]", T)).st === 400, "corpo inválido é recusado");
check(ff.h.get("cache-control") === "no-store" && /default-src 'none'/.test(ff.h.get("content-security-policy")), "respostas com proteção e sem guardar no navegador");
check(!respostas.some(t => /"h":"[a-f0-9]{64}"/.test(t)), "nenhuma resposta traz resumo de chave");
fim("gestor");
