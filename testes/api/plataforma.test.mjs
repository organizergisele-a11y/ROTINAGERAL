// Medidor de consumo e rotina automática: contagem certa, sem atrapalhar quem usa, soma das cópias da função, limpeza e nível.
import {check, titulo, fim, casaNova, mem, avancar, relogioNormal, HOJE, DIA, addDays, rotina} from "./comum.mjs";
import {criarApi} from "./api.mjs"; import {criarMedidor} from "./lib/medidor.mjs"; import {abrirCasas, abrirCopias, abrirGestao, emProducao} from "./lib/armazem.mjs"; import {rodarPlataforma, somarParciais, lerTudo} from "./lib/plataforma.mjs"; import {diaBR} from "./lib/calculo.mjs"; import {limparCopias, rotulosDe, copiarCasa} from "./lib/copias.mjs";
const outros = globalThis.__OUTROS__, gest = () => outros["rotina-geral-gestao"] || new Map(), G = k => gest().has(k) ? JSON.parse(gest().get(k).data) : null;
const criar = () => { const m = criarMedidor(abrirGestao), f = m.envolver(criarApi(abrirCasas, {nivel:m.nivel}), emProducao); return {m, call:async (met, rota, corpo, token, ctx) => { const r = await f(new Request("https://x.test/api/" + rota, {method:met, headers:{"Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {})}, body:corpo && JSON.stringify(corpo)}), ctx), t = await r.text(); let data = null; try { data = JSON.parse(t); } catch(e) {} return {status:r.status, data}; }}; };
const roda = op => rodarPlataforma({casas:abrirCasas(true), gestao:abrirGestao(true), copias:abrirCopias(true), ...op});

titulo("Contagem");
const a = criar(), b = criar(), ctx = {deploy:{context:"production", id:"deploy-1"}}, esperas = []; ctx.waitUntil = p => esperas.push(p);
const casa = await casaNova((m, r, c, t) => a.call(m, r, c, t, ctx), "Casa Medida"), maria = await casa.novaPessoa("Maria"); const inicio = 5; // criar casa, criar pessoa, aceitar convite
for (let i = 0; i < 4; i++) await a.call("GET", `estado?data=${HOJE}`, undefined, casa.adm, ctx); await b.call("GET", `estado?data=${HOJE}`, undefined, maria.token, ctx); await b.call("GET", "xx/../../segredo", undefined, undefined, ctx);
check(esperas.length >= 2 && [...gest().keys()].filter(k => k.startsWith("uso/")).length === 2, "cada cópia da função grava a própria contagem, sem segurar a resposta");
await a.m.pronto(); await b.m.pronto(); const p = [...gest()].filter(([k]) => k.startsWith("uso/")).map(([, v]) => JSON.parse(v.data)), s = somarParciais(p);
check(s.dia.n === 3 + 4 + 2, `conta todos os pedidos (${s.dia.n})`); check(s.dia.pessoas === 2 && s.dia.pico === 2 && s.dia.picoCasa === 2, "conta pessoas diferentes e quantas ao mesmo tempo");
check(s.dia.bytes > 1000 && s.dia.e5 === 0 && s.dia.e4 === 1 && Object.keys(s.dia.rotas).every(r => /^[a-z]+$/.test(r)), "mede tráfego e erros, sem guardar endereço inventado");
check(!/Maria|Cristiane|Casa Medida/.test(JSON.stringify(p)), "a medição não guarda nomes"); check(s.deploys["deploy-1"] > 0, "percebe a publicação");

titulo("O medidor nunca atrapalha");
const quebrado = criarMedidor(() => { throw new Error("sem armazém"); }), fq = quebrado.envolver(async () => new Response("ok"), emProducao); check(await (await fq(new Request("https://x.test/api/estado"), ctx)).text() === "ok", "sem o armazém da gestão, o aplicativo responde igual");
const lento = criarMedidor(() => ({setJSON:() => new Promise(() => {})})), fl = lento.envolver(async () => new Response("ok"), emProducao), t0 = performance.now(); await fl(new Request("https://x.test/api/estado"), ctx); check(performance.now() - t0 < 200, "armazém da gestão lento não atrasa a resposta");
check((await criarMedidor(() => ({get:async () => { throw new Error("x"); }})).nivel(true)) === "sem-leitura", "sem leitura do nível, diz isso em vez de inventar uma cor");

titulo("Saúde pública");
check((await a.call("GET", "saude", undefined, undefined, ctx)).data.capacidade === "iniciando", "antes da primeira rotina: iniciando");
await roda({tudo:true}); const c = criar(), sd = (await c.call("GET", "saude", undefined, undefined, ctx)).data; check(["verde", "amarelo", "laranja", "vermelho"].includes(sd.capacidade), "depois: só a cor (" + sd.capacidade + ")");
check(Object.keys(sd).sort().join() === "agora,ambiente,armazenamento,capacidade,ok,versao", "nenhum número de negócio no endereço público");

titulo("Rotina automática");
const hoje = diaBR(Date.now()), mes = G("mes/" + hoje.slice(0, 7)); check(mes.dias[hoje].n >= 9 && !mes.dias[hoje].fechado && Object.keys(mes.deploys).length === 1, "soma o dia sem fechar");
check(G("residencias").casas[casa.casa].pessoas === 2 && G("residencias").casas[casa.casa].colaboradoras === 1, "conta casas e pessoas"); check(G("copias").data === hoje && G("nivel").nivel, "faz as cópias e grava o nível");
await roda({tudo:true}); check(G("mes/" + hoje.slice(0, 7)).dias[hoje].n === G("mes/" + hoje.slice(0, 7)).dias[hoje].hist.reduce((x, y) => x + y, 0), "rodar duas vezes não soma em dobro");
avancar(2 * DIA); await roda({}); const fm = G("mes/" + hoje.slice(0, 7)); check(fm.dias[hoje].fechado && ![...gest().keys()].some(k => k.startsWith("uso/" + hoje)) && fm.casas[casa.casa][0] > 0, "dia encerrado é fechado, e as parciais saem");
const antes = JSON.stringify(fm); await roda({}); check(JSON.stringify(G("mes/" + hoje.slice(0, 7))) === antes, "dia fechado não muda mais"); relogioNormal();
const n = [...mem().keys()].length; await roda({}); check([...mem().keys()].length === n, "a rotina não cria nem apaga nada nos dados das casas");

titulo("Continua de onde parou");
for (let i = 0; i < 20; i++) { const id = "ABCDEFGHJK" + "ABCDEFGHJKLMNPQRSTUVWXYZ"[i] + "Z"; mem().set(`h/${id}/meta`, {...mem().get(`h/${casa.casa}/meta`), etag:"m" + i}); mem().set(`h/${id}/rotina`, {...mem().get(`h/${casa.casa}/rotina`), etag:"r" + i}); }
avancar(3 * DIA); await roda({limite:-1, tudo:true}); const m1 = G("copias"); check(m1.andamento && m1.cursor, "sem tempo nenhum, copia um grupo e guarda até onde foi"); for (let i = 0; i < 6 && G("copias").andamento; i++) await roda({limite:-1}); await roda({}); check(!G("copias").andamento && G("copias").data === diaBR(Date.now()) && G("copias").casas === 21, "a próxima termina todas as casas"); relogioNormal();
const cp = abrirCopias(true), cs = abrirCasas(true), id = casa.casa;
for (let i = 1; i <= 75; i++) { mem().set(`h/${id}/dia/2026-01-01`, {data:Buffer.from(JSON.stringify({rev:i})), metadata:{}, etag:"d" + i}); await copiarCasa(cs, cp, id, addDays(hoje, i)); }
const ate = addDays(hoje, 75); await limparCopias(cp, id, ate); const rs = (await rotulosDe(cp, id)); check(rs[0] === ate && rs.filter(r => r >= addDays(ate, -30)).length === 31 && rs.length <= 31 + 4, `guarda 30 dias e a primeira de cada mês (${rs.length})`);
const usados = new Set(); for (const r of [...rs, "ultimo"]) { const m = await cp.get(`m/${id}/${r}`, {type:"json"}); for (const [d, x] of Object.entries(m.itens)) usados.add(`d/${id}/${x.v}/${d}`); } const conteudo = (await cp.list({prefix:`d/${id}/`})).blobs.map(x => x.key);
check([...usados].every(k => conteudo.includes(k)) && conteudo.every(k => usados.has(k)), "nenhuma cópia fica sem conteúdo, e nada sobra");
await limparCopias(cp, id, addDays(ate, 900)); check((await rotulosDe(cp, id)).length >= 1, "a cópia mais nova nunca é apagada");
check(Object.keys((await lerTudo(abrirGestao(true), Date.now())).meses).length >= 1, "o painel lê o que a rotina gravou");

titulo("Disponibilidade, lida do vigia público do GitHub");
const RUN = (id, h, conclusion, x = {}) => ({id, status:"completed", conclusion, created_at:`2027-01-02T${h}:00:00Z`, ...x}), pedidosGH = []; let runs = [], jobs = {}, cai = false;
const buscar = async u => { pedidosGH.push(u); if (cai) throw new Error("sem rede"); const m = /runs\/(\d+)\/jobs/.exec(u); return new Response(JSON.stringify(m ? {jobs:jobs[m[1]]} : {workflow_runs:runs})); };
const disp = async () => { await roda({buscar}); return G("disponibilidade"); };
runs = []; check(await disp() === null, "sem conferências, não inventa disponibilidade"); cai = true; const nv = await roda({buscar}); check(nv.nivel && G("disponibilidade") === null, "GitHub fora do ar não derruba a rotina"); cai = false;
runs = [RUN(4, "06", null, {status:"in_progress"}), RUN(3, "05", "failure"), RUN(2, "04", "failure"), RUN(1, "02", "success")]; jobs = {2:[{name:"Site no ar", conclusion:"failure"}], 3:[{name:"Site no ar", conclusion:"success"}, {name:"Dependências seguras", conclusion:"failure"}]};
let dp = await disp(); check(JSON.stringify(dp.dias) === JSON.stringify({"2027-01-01":[1, 0], "2027-01-02":[1, 1]}) && dp.ultimo === 3, "conta cada conferência no dia de Brasília, e só a queda do site como falha");
dp = await disp(); check(dp.ultimo === 3 && dp.dias["2027-01-02"][0] === 1, "não conta a mesma conferência duas vezes"); runs = [RUN(5, "07", "cancelled"), RUN(4, "06", "success"), ...runs.slice(1)]; dp = await disp(); check(dp.ultimo === 4 && dp.dias["2027-01-02"].join() === "2,1", "a que estava em andamento entra quando termina; cancelada não conta");
check(pedidosGH.every(u => u.startsWith("https://api.github.com/repos/organizergisele-a11y/ROTINAGERAL/actions/")), "só consulta o endereço público do projeto");
fim("plataforma");
