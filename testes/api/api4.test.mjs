// Testes dos recursos novos da versão 4.0 (contrato da API).
import {readFileSync} from "node:fs";
import {HOJE, WEEK, wd, addDays, titulo, check, aid, lerBlob, mudarBlob, fim, avancar, relogioNormal, MIN, DIA, respostas, cliente, rotina, JPEG, casaNova, comLogs, mem} from "./comum.mjs";
import api, {criarApi} from "./api.mjs";
const call = cliente(api), T = (n, d = HOJE) => `${wd(d)}-t${n}`;
const A = await casaNova(call, "Casa A"), maria = await A.novaPessoa("Maria"); let adm = A.adm, r, l;
const ALFA = /^[A-HJ-NP-Z2-9]{16}$/, meta = () => lerBlob(`h/${A.casa}/meta`);
const entrar = (pin, u = A.admId) => call("POST", "entrar", {casa: A.casa, usuario: u, pin});

titulo("N1 · Disponibilidade");
r = await call("GET", "saude"); check(r.status === 200 && r.data.ok && r.data.versao === JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version && r.data.armazenamento === "ok" && r.data.agora > 1e12, "GET /saude responde sem login");
globalThis.__BLOBS_FALHA__ = true; l = await comLogs(async () => { r = await call("GET", "saude"); }); globalThis.__BLOBS_FALHA__ = false;
check(r.status === 503 && r.data.ok === false && r.data.erro && JSON.parse(l[0]).nivel === "erro", "com o armazenamento fora do ar: 503 e registro do erro");

titulo("N2 · Recuperação de PIN da administradora");
check(ALFA.test(A.r.data.recuperacao) && !JSON.stringify(meta()).includes(A.r.data.recuperacao), "criar a residência devolve o código uma vez; no servidor fica só o resumo criptográfico");
r = await call("GET", "estado", undefined, adm); check(r.data.eu.recuperacaoEm > 1e12 && r.data.eu.pinEm > 1e12, "estado informa quando o código e o PIN foram criados");
r = await call("GET", "estado", undefined, maria.token); check(!("recuperacaoEm" in r.data.eu) && !("backupEm" in r.data.residencia), "colaboradora não recebe esses campos de administração");
r = await call("POST", "recuperacao", {pin: "999999"}, adm); check(r.status === 403, "novo código exige o PIN certo (403, a sessão continua)");
r = await call("POST", "recuperacao", {pin: "246810"}, adm); const COD = r.data.codigo; check(r.status === 200 && ALFA.test(COD) && r.data.em > 1e12, "administradora gera um novo código");
r = await call("POST", "recuperar", {casa: A.casa, codigo: A.r.data.recuperacao, pin: "112233"}); check(r.status === 404 && r.data.erro === "Código de recuperação inválido.", "o código anterior deixou de valer");
r = await call("POST", "recuperar", {casa: "ZZZZZZZZZZZZ", codigo: COD, pin: "112233"}); check(r.status === 404 && r.data.erro === "Código de recuperação inválido.", "residência errada: mesma mensagem genérica");
const bia = await A.novaPessoa("Beatriz", "admin", "777777");
for (let i = 0; i < 5; i++) await entrar("000000"); // conta bloqueada
r = await call("POST", "recuperar", {casa: A.casa, codigo: COD.toLowerCase().replace(/(.{4})/g, "$1-"), pin: "112233"});
check(r.status === 200 && r.data.token && r.data.casa === A.casa && r.data.residencia === "Casa A" && r.data.eu.id === A.admId && ALFA.test(r.data.recuperacao) && r.data.recuperacao !== COD, "mesmo com a conta bloqueada, o código (com traços e minúsculas) cria o novo PIN e devolve outro código");
const NOVO = r.data.recuperacao, antigo = adm; adm = r.data.token;
check((await call("GET", "estado", undefined, antigo)).status === 401 && (await call("GET", "estado", undefined, adm)).status === 200, "as sessões antigas são encerradas");
check((await entrar("112233")).status === 200 && (await entrar("246810")).status === 401, "o PIN novo entra e o antigo não");
r = await call("GET", "estado", undefined, bia.token); check(r.data.notif.itens.some(n => n.tipo === "acesso" && /código de recuperação/.test(n.texto)), "a outra administradora é avisada");
check((await call("POST", "recuperar", {casa: A.casa, codigo: COD, pin: "445566"})).status === 404, "o código usado não funciona de novo");
await comLogs(async () => { for (let i = 0; i < 10; i++) r = await call("POST", "recuperar", {casa: A.casa, codigo: "ERRADO", pin: "445566"}); });
r = await call("POST", "recuperar", {casa: A.casa, codigo: NOVO, pin: "445566"}); check(r.status === 429, "10 códigos errados pausam a recuperação");
check((await entrar("112233")).status === 200, "essa pausa não bloqueia o login normal");
avancar(16 * MIN); r = await call("POST", "recuperar", {casa: A.casa, codigo: NOVO, pin: "246810"}); check(r.status === 200, "depois de 15 minutos a recuperação volta"); adm = r.data.token; const COD3 = r.data.recuperacao; relogioNormal();
mudarBlob(`h/${A.casa}/meta`, m => { m.usuarios[A.admId].falhasSeguidas = 100; }); check((await entrar("246810")).status === 403, "(PIN travado por 100 falhas)");
r = await call("POST", "recuperar", {casa: A.casa, codigo: COD3, pin: "246810"}); check(r.status === 200 && (await entrar("246810")).status === 200, "o código de recuperação destrava o PIN"); adm = r.data.token;
await call("POST", "usuarios", {op: "papel", id: bia.id, papel: "colaboradora"}, adm); check(!meta().usuarios[bia.id].rec, "quem deixa de ser administradora perde o código de recuperação");

titulo("N3 · Trocar o PIN e sair dos outros aparelhos");
r = await call("POST", "sessao", {op: "pin", atual: "000000", novo: "864200"}, maria.token); check(r.status === 403, "PIN atual errado: 403 (não derruba a sessão)");
r = await call("POST", "sessao", {op: "pin", atual: "135790", novo: "12"}, maria.token); check(r.status === 400, "PIN novo precisa de 6 números");
r = await call("POST", "sessao", {op: "pin", atual: "135790", novo: "864200"}, maria.token); check(r.status === 200 && r.data.token && r.data.eu.nome === "Maria" && r.data.eu.pinEm, "troca do PIN devolve uma sessão nova");
check((await call("GET", "estado", undefined, maria.token)).status === 401 && (await call("GET", "estado", undefined, r.data.token)).status === 200 && (await entrar("864200", maria.id)).status === 200, "a sessão antiga cai, a nova vale e o PIN novo entra");
maria.token = r.data.token; const outroAparelho = (await entrar("864200", maria.id)).data.token;
r = await call("POST", "sessao", {op: "sair-outros", pin: "864200"}, maria.token);
check(r.status === 200 && (await call("GET", "estado", undefined, outroAparelho)).status === 401 && (await call("GET", "estado", undefined, r.data.token)).status === 200, "\"sair dos outros aparelhos\" encerra os demais e mantém este"); maria.token = r.data.token;
await comLogs(async () => { for (let i = 0; i < 5; i++) r = await call("POST", "sessao", {op: "sair-outros", pin: "000000"}, maria.token); }); check(r.status === 429, "a conferência do PIN aqui usa o mesmo bloqueio do login");
avancar(61 * MIN); await entrar("864200", maria.id); relogioNormal();

titulo("N4 · Renovação da sessão");
r = await call("GET", "estado", undefined, adm); check(!r.data.token, "sessão recente não é renovada");
avancar(100 * DIA); r = await call("GET", "estado", undefined, adm); const ren = r.data.token; check(!!ren, "faltando menos de 90 dias, o estado traz uma sessão nova");
avancar(100 * DIA); check((await call("GET", "estado", undefined, adm)).status === 401 && (await call("GET", "estado", undefined, ren)).status === 200, "a renovada vale depois que a original venceu"); relogioNormal();

titulo("N5 · Versões da rotina");
let rev = lerBlob(`h/${A.casa}/rotina`).rev; const nomeada = n => rotina({subtitle: "v" + n});
const salvar = async (n, tk = adm) => { const x = await call("POST", "rotina", {rotina: nomeada(n), base: rev}, tk); if (x.status === 200) rev = x.data.rev; return x; };
await salvar(1); await salvar(2); await salvar(3);
r = await call("GET", "versoes", undefined, adm);
check(r.data.itens.length === 1 && r.data.itens[0].rev === 1 && r.data.itens[0].dias === 7 && r.data.itens[0].tarefas === 21 && r.data.itens[0].nome === "Cristiane" && r.data.atual.rev === rev && r.data.atual.tarefas === 21, "gravações seguidas da mesma pessoa geram uma única cópia (a de antes da edição)");
avancar(11 * MIN); await salvar(4); r = await call("GET", "versoes", undefined, adm); check(r.data.itens.length === 2 && r.data.itens[0].rev === 4, "depois de 10 minutos guarda outra cópia");
await call("POST", "usuarios", {op: "papel", id: bia.id, papel: "admin"}, adm); const biaT = (await entrar("777777", bia.id)).data.token;
await salvar(5, biaT); r = await call("GET", "versoes", undefined, adm); check(r.data.itens.length === 3 && r.data.itens[0].por === A.admId, "quando outra pessoa edita, a versão anterior é guardada na hora");
r = await call("GET", "versoes?rev=1", undefined, adm); check(r.data.rev === 1 && r.data.rotina.subtitle === "x", "consulta o conteúdo de uma versão");
check((await call("GET", "versoes?rev=99", undefined, adm)).status === 404 && (await call("GET", "versoes?rev=abc", undefined, adm)).status === 404, "versão inexistente: 404");
r = await call("POST", "versoes", {rev: 1, base: rev - 1}, adm); check(r.status === 409, "restaurar com base desatualizada: 409");
const antesR = rev; r = await call("POST", "versoes", {rev: 1, base: rev}, adm); rev = r.data.rev;
const e = await call("GET", "estado", undefined, adm), v = await call("GET", "versoes", undefined, adm);
check(r.status === 200 && rev === antesR + 1 && e.data.rotina.subtitle === "x" && v.data.itens[0].rev === antesR, "restaurar cria uma revisão nova e guarda sempre a que estava valendo");
for (let i = 0; i < 32; i++) { avancar(11 * MIN); await salvar("m" + i); }
const idx = lerBlob(`h/${A.casa}/versoes`).itens, conteudos = [...mem().keys()].filter(k => k.startsWith(`h/${A.casa}/versao/`));
check(idx.length === 30 && conteudos.length === 30 && idx.every(x => conteudos.includes(`h/${A.casa}/versao/${x.rev}`)), "mantém as 30 mais novas e apaga o conteúdo das que saem"); relogioNormal();
const par = await Promise.all([1, 2, 3].map(n => call("POST", "rotina", {rotina: nomeada("p" + n), base: rev}, adm))); check(par.filter(x => x.status === 200).length === 1 && par.filter(x => x.status === 409).length === 2, "três gravações simultâneas sobre a mesma base: uma vale, duas recebem 409"); rev++;
r = await call("GET", `historico?de=${HOJE}&ate=${HOJE}`, undefined, adm); check(r.data.audit.some(a => /^Rotina restaurada/.test(a.resumo)) && r.data.audit.some(a => /revisões \d+ a \d+/.test(a.resumo)) && r.data.audit.length <= 100, "auditoria mostra a restauração e junta gravações seguidas numa linha");

titulo("N6 · Cópia de segurança");
await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(1)}, maria.token);
r = await call("GET", "backup?parte=base", undefined, adm);
check(r.data.tipo === "rotina-geral/backup-servidor" && r.data.v === 1 && r.data.gerado && r.data.residencia.id === A.casa && r.data.residencia.criado && r.data.usuarios.length === 3 && r.data.rotinaRev === rev && r.data.rotina.days.length === 7 && r.data.audit.length, "base com residência, equipe, rotina e auditoria");
check(!/"(pin|hash|salt|convite|rec|h|tv)":/.test(JSON.stringify({u: r.data.usuarios, r: r.data.residencia, a: r.data.audit})), "sem PIN, convite nem código de recuperação");
check((await call("GET", "estado", undefined, adm)).data.residencia.backupEm === r.data.gerado, "estado informa a data da última cópia");
r = await call("GET", `backup?de=${addDays(HOJE, -10)}&ate=${HOJE}`, undefined, adm); check(Object.keys(r.data.dias).join() === HOJE && r.data.dias[HOJE].tarefas[T(1)].status === "concluida", "por período, só os dias que existem");
check((await call("GET", `backup?de=${addDays(HOJE, -31)}&ate=${HOJE}`, undefined, adm)).status === 400, "no máximo 31 dias por pedido");

titulo("N7 · Erros dos aparelhos e registro do servidor");
l = await comLogs(async () => { r = await call("POST", "erro", {msg: "TypeError: x is undefined " + maria.token, onde: "app.html:10", versao: "4.0.0"}, maria.token); });
let j = JSON.parse(l[0]); check(r.status === 200 && l.length === 1 && j.evento === "erro-no-app" && j.casa === A.casa && !l[0].includes(maria.token.slice(0, 40)), "erro vai para o registro em uma linha JSON, sem a sessão");
await comLogs(async () => { for (let i = 0; i < 45; i++) r = await call("POST", "erro", {msg: "erro " + i + " falhou aqui".repeat(90), onde: "y"}, maria.token); });
const er = await call("GET", "erros", undefined, adm); check(r.data.guardado === false && er.data.itens.length === 40 && er.data.itens[0].msg.length === 300 && er.data.itens[0].nome === "Maria", "limite de 40 por dia e textos cortados");
mudarBlob(`h/${A.casa}/erros`, x => { x.dia = "2000-01-01"; }); await comLogs(async () => { for (let i = 0; i < 20; i++) await call("POST", "erro", {msg: "novo " + i}, maria.token); });
check((await call("GET", "erros", undefined, adm)).data.itens.length === 50, "guarda os 50 últimos");
const quebrada = criarApi(() => { throw new Error("falha proposital"); }); l = await comLogs(async () => { r = await cliente(quebrada)("POST", "entrar", {casa: A.casa, usuario: A.admId, pin: "246810"}); }); j = JSON.parse(l[0]);
check(r.status === 500 && r.data.id && r.data.erro.includes(r.data.id) && j.id === r.data.id && j.nivel === "erro" && j.metodo === "POST" && j.stack && !l[0].includes("246810") && !l[0].includes("\n"), "erro 500 devolve um código que também está no registro, sem o PIN");
l = await comLogs(async () => { for (let i = 0; i < 5; i++) await entrar("000000", bia.id); }); check(l.length === 1 && JSON.parse(l[0]).evento === "bloqueio-login" && !l[0].includes("000000"), "bloqueio de login é registrado");

titulo("N8 · Histórico com produtividade e atrasos");
const ont = addDays(HOJE, -1), ant = addDays(HOJE, -3);
mudarBlob(`h/${A.casa}/meta`, m => { m.criado -= 2 * DIA; });
await call("POST", "acao", {id: aid(), tipo: "registrar", data: ont, tarefa: T(1, ont)}, maria.token);
await call("POST", "acao", {id: aid(), tipo: "devolver", data: ont, tarefa: T(1, ont), txt: "Refazer o canto"}, adm);
await call("POST", "acao", {id: aid(), tipo: "registrar", data: ont, tarefa: T(1, ont)}, maria.token);
await call("POST", "acao", {id: aid(), tipo: "registrar", data: ont, tarefa: T(2, ont)}, adm);
r = await call("GET", `historico?de=${addDays(HOJE, -5)}&ate=${addDays(HOJE, 1)}`, undefined, adm);
const d = x => r.data.dias.find(y => y.data === x);
check(d(ont).pessoas[maria.id].n === 1 && d(ont).pessoas[maria.id].cor === 1 && d(ont).pessoas[A.admId].n === 1, "registros e correções por pessoa");
check(d(ont).atrasadas === 2 && d(ont).total === 4 && d(ont).concluida === 2, "dias passados: o que ficou em aberto conta como atrasado");
check(d(HOJE).atrasadas === 1, "hoje: só o que passou do horário do bloco (tarefas sem horário não contam)");
check(!("atrasadas" in d(ant)) && d(ant).antesDaCriacao && !("atrasadas" in d(addDays(HOJE, 1))), "antes da criação da residência e em datas futuras nada é inventado");
check((await call("GET", `historico?de=${addDays(HOJE, -100)}&ate=${HOJE}`, undefined, adm)).status === 400 && (await call("GET", `historico?de=${addDays(HOJE, -92)}&ate=${HOJE}`, undefined, adm)).status === 200, "períodos de até 93 dias");
r = await call("GET", `historico?de=${ont}&ate=${HOJE}`, undefined, maria.token); check(Object.keys(d(ont).pessoas).join() === maria.id && !r.data.audit.length, "a colaboradora recebe só os próprios números e nenhuma auditoria");

titulo("N9 · Registro guarda o título; planilha mantém o que saiu da rotina");
await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(3)}, maria.token);
await call("POST", "foto", JPEG(1), maria.token, {"Content-Type": "image/jpeg", "X-Data": HOJE, "X-Tarefa": T(3), "X-Tipo": "depois", "X-Acao": aid()});
let rec = lerBlob(`h/${A.casa}/dia/${HOJE}`).tarefas; check(rec[T(1)].t === "Simples" && rec[T(1)].bloco === "Manhã" && rec[T(3)].t === "Com foto" && rec[T(3)].bloco === "Sem horário", "título e bloco gravados na ação e na foto");
const sem = rotina(); sem.days.forEach(x => { x.blocks[0].tasks = x.blocks[0].tasks.filter(t => !t.id.endsWith("-t1")); });
rev = lerBlob(`h/${A.casa}/rotina`).rev; await call("POST", "rotina", {rotina: sem, base: rev}, adm);
r = await call("GET", `exportar?de=${ont}&ate=${HOJE}`, undefined, adm); const linhas = r.texto.split("\r\n");
check(linhas[0].split(";").length === 21 && linhas.filter(x => x.includes("Simples") && x.includes("Manhã") && x.includes("(removida da rotina)") && x.includes("Maria")).length === 2, "atividade removida da rotina continua na planilha, identificada");
r = await call("GET", `historico?de=${ont}&ate=${HOJE}`, undefined, adm); check(d(ont).eventos.some(x => x.tipo === "devolver" && x.t === "Simples") && d(ont).pessoas[maria.id].n === 1, "e continua no histórico com o nome, não com o código");

mudarBlob(`h/${A.casa}/dia/${HOJE}`, x => { const f = x.tarefas[T(3)].fotos; while (f.length < 60) f.push({...f[0], acao: "a" + f.length}); });
r = await call("POST", "foto", JPEG(40), maria.token, {"Content-Type": "image/jpeg", "X-Data": HOJE, "X-Tarefa": T(3), "X-Tipo": "depois", "X-Acao": aid()}); check(r.status === 409 && /60 fotos/.test(r.data.erro), "limite de 60 fotos por atividade no dia");
process.env.ROTINA_CHAVE = "chave-de-teste";
const criar = chave => call("POST", "residencia", {nome: "Com chave", adminNome: "Ana", pin: "111111", rotina: rotina(), chave});
check((await criar("outra")).status === 403 && (await criar(undefined)).status === 403 && (await criar("chave-de-teste")).status === 200, "com código de ativação configurado, só ele cria residência"); delete process.env.ROTINA_CHAVE;

titulo("N10 · Auditoria de acesso e rotinas reais");
const aud = lerBlob(`h/${A.casa}/audit`).itens.map(a => a.resumo).join("\n");
check(["entrou no aplicativo", "bloqueado por 15 minutos", "trocou o próprio PIN", "encerrou o acesso nos outros aparelhos", "gerou um novo código de recuperação", "com o código de recuperação", "Cópia de segurança gerada"].every(x => aud.includes(x)), "entrada, bloqueio, troca de PIN, saída dos aparelhos, recuperação e cópia ficam na auditoria");
for (const f of ["rotina-antiga-v2.json", "../../src/dados/rotina-modelo.json"]) { const s = JSON.parse(readFileSync(new URL("./" + f, import.meta.url), "utf8")), x = await call("POST", "residencia", {nome: "Modelo", adminNome: "Ana", pin: "111111", rotina: s}); const y = await call("POST", "rotina", {rotina: s, base: 1}, x.data.token); check(x.status === 200 && y.status === 200, `a rotina modelo ${f} passa na conferência de estrutura`); }
fim("recursos da 4.0");
