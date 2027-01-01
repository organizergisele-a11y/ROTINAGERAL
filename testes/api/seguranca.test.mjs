// Testes de segurança. "node seguranca.test.mjs antiga" roda os mesmos casos contra a versão 3.1.3 (para provar que eles pegam as falhas).
import crypto from "node:crypto";
import {HOJE, TZ, WEEK, wd, addDays, titulo, check, aid, lerBlob, mudarBlob, fim, avancar, relogioNormal, MIN, DIA, respostas, cliente, rotina, JPEG, PNG, WEBP, casaNova, comLogs, mem} from "./comum.mjs";
const ANTIGA = process.argv[2] === "antiga";
const mod = await import(ANTIGA ? "./api-3.1.3.mjs" : "./api.mjs"), call = cliente(mod.default), ops = globalThis.__OPS__;
console.warn = console.error = () => {}; // o conteúdo do registro é conferido em api4.test.mjs
const A = await casaNova(call, "Casa A"), B = await casaNova(call, "Casa B");
const maria = await A.novaPessoa("Maria");
const T = (n, d = HOJE) => `${wd(d)}-t${n}`;
let r;

titulo("S1 · Poluição de protótipo (uma residência afetando todas)");
r = await call("POST", "usuarios", {op: "renomear", id: "__proto__", nome: "INVASOR"}, A.adm);
check(r.status === 404 && ({}).nome === undefined, "renomear o usuário \"__proto__\" é recusado e não altera os objetos do servidor");
await call("PUT", "residencia", {retencaoDias: 90}, B.adm);
check(lerBlob(`h/${B.casa}/meta`).nome === "Casa B", "a residência vizinha não tem o nome trocado pela outra");
delete Object.prototype.nome;
r = await call("POST", "usuarios", {op: "ativar", id: "constructor"}, A.adm);
check(r.status === 404 && Object.ativo === undefined, "o identificador \"constructor\" também é recusado");
delete Object.ativo;
r = await call("POST", "entrar", {casa: A.casa, usuario: "__proto__", pin: "000000"});
check(r.status === 404, "login com \"__proto__\" não encontra usuário");
const ruim = rotina(); ruim.days[WEEK.indexOf(wd(HOJE))].blocks[0].tasks[0].id = "__proto__";
r = await call("POST", "rotina", JSON.stringify({rotina: ruim, base: lerBlob(`h/${A.casa}/rotina`).rev}), A.adm);
check(r.status === 400, "rotina com tarefa de identificador \"__proto__\" é recusada");
r = await call("POST", "residencia", `{"nome":"Casa L","adminNome":"Ana","pin":"111111","rotina":${JSON.stringify(rotina())},"legado":{"${HOJE}|x":{"done":{"__proto__":{"polui":1},"${T(1)}":1}}}}`);
check(r.status === 200 && ({}).polui === undefined && lerBlob(`h/${r.data.casa}/dia/${HOJE}`).tarefas[T(1)], "marcações antigas com chave \"__proto__\" não afetam o servidor");

titulo("S2 · Código da residência dentro da chave do armazenamento");
for (const [nome, casa] of [["caminho", `../h/${A.casa}`], ["barra", `${A.casa}/dia`], ["texto longo", "A".repeat(600)]]) {
  ops.chaves.length = 0;
  const s = [(await call("GET", "usuarios?casa=" + encodeURIComponent(casa))).status, (await call("GET", `convite?codigo=X&casa=${encodeURIComponent(casa)}`)).status, (await call("POST", "entrar", {casa, usuario: A.admId, pin: "1"})).status, (await call("POST", "convite", {casa, codigo: "X", pin: "111111"})).status];
  check(s.every(x => x === 404) && !ops.chaves.length, `código fora do formato (${nome}) é recusado sem tocar no armazenamento`);
}

titulo("S3 · Limites e estrutura da rotina");
r = await call("POST", "residencia", {nome: "Casa G", adminNome: "Ana", pin: "111111", rotina: rotina({guides: [{id: "g", txt: "x".repeat(4_600_000)}]})});
check(r.status === 413, "criar residência com rotina acima de 4,5 MB é recusado");
const legado = {}; for (let i = 1; i <= 450; i++) { const d = addDays(HOJE, -i); legado[`${d}|${wd(d)}`] = {done: {[T(1, d)]: 1}, updated: 1}; }
r = await call("POST", "residencia", {nome: "Casa H", adminNome: "Ana", pin: "111111", rotina: rotina(), legado});
const diasH = [...mem().keys()].filter(k => k.startsWith(`h/${r.data.casa}/dia/`));
check(r.status === 200 && diasH.length === 400 && r.data.legadoIgnorados === 50 && diasH.some(k => k.endsWith(addDays(HOJE, -1))), "marcações antigas têm limite de 400 dias, ficam os mais novos e a resposta informa quantos sobraram");
const C = await casaNova(call, "Casa C");
r = await call("POST", "rotina", {rotina: {...rotina(), days: [null]}, base: 1}, C.adm);
const depois = await call("GET", "estado", undefined, C.adm);
check(r.status === 400 && depois.status === 200, "rotina malformada é recusada e a residência continua abrindo");
r = await call("POST", "residencia", "[1,2]"); check(r.status === 400, "corpo que não é um objeto: erro 400");

titulo("S4 · Planilha sem fórmulas escondidas");
const D = await casaNova(call, "Casa D"), dora = await D.novaPessoa("=cmd|' /C calc'!A0");
for (const [i, t] of ["=HYPERLINK(\"http://x\";\"y\")", "@SUM(A1)", "-2+3"].entries()) await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(i + 1), txt: t}, dora.token);
await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: "_dia", txt: "+55 11 \"teste\""}, dora.token);
r = await call("GET", `exportar?de=${HOJE}&ate=${HOJE}`, undefined, D.adm);
const celulas = r.texto.replace(/^\ufeff/, "").split("\r\n").slice(1).filter(Boolean).flatMap(l => l.match(/"(?:[^"]|"")*"|[^;]+/g) || []).map(c => c.startsWith('"') ? c.slice(1, -1).replace(/""/g, '"') : c);
check(r.status === 200 && celulas.length > 20 && !celulas.some(c => /^[=+\-@\t\r]/.test(c)) && celulas.includes("'=HYPERLINK(\"http://x\";\"y\")") && celulas.includes("'+55 11 \"teste\""), "nenhuma célula começa com = + - @ e o texto original é mantido");
check(r.texto.split("\r\n").slice(1).filter(Boolean).every(l => /^"(?:[^"]|"")*"(;"(?:[^"]|"")*"){20}$/.test(l)), "todos os campos das linhas vão entre aspas, em 21 colunas");

titulo("S5 · Fotos conferidas pelo conteúdo e cabeçalhos de segurança");
await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(3)}, A.adm);
const foto = (bytes, tipo = "image/jpeg") => call("POST", "foto", bytes, A.adm, {"Content-Type": tipo, "X-Data": HOJE, "X-Tarefa": T(3), "X-Tipo": "depois", "X-Acao": aid(), "X-Origem": "camera"});
r = await foto(new TextEncoder().encode("<html><script>alert(1)</script></html>"));
check(r.status === 415, "página HTML disfarçada de JPEG é recusada");
r = await foto(JPEG(1)); const f1 = r.data.tarefa?.fotos.at(-1).id; check(r.status === 200, "JPEG verdadeiro é aceito");
r = await foto(PNG(1), "image/png"); check(r.status === 200, "PNG verdadeiro é aceito");
r = await foto(WEBP(1), "image/webp"); check(r.status === 200, "WebP verdadeiro é aceito");
r = await foto(PNG(9), "image/jpeg"); const f2 = r.data.tarefa?.fotos.at(-1).id;
r = await call("GET", `foto?id=${f2}&data=${HOJE}`, undefined, A.adm); check(r.h.get("content-type") === "image/png", "o tipo servido é o verdadeiro, não o declarado pelo aparelho");
r = await call("GET", `foto?id=${f1}&data=${HOJE}`, undefined, A.adm);
check(r.status === 200 && r.h.get("content-security-policy") === "default-src 'none'; sandbox" && /private/.test(r.h.get("cache-control")) && /authorization/i.test(r.h.get("vary") || ""), "foto com política de conteúdo restrita e cache ligado à sessão");
const varias = [r, await call("GET", "estado", undefined, A.adm), await call("GET", `exportar?de=${HOJE}&ate=${HOJE}`, undefined, A.adm), await call("GET", "estado"), await call("GET", "nao-existe", undefined, A.adm), await call("GET", "usuarios?casa=" + A.casa)];
check(varias.every(x => x.h.get("x-content-type-options") === "nosniff" && x.h.get("referrer-policy") === "no-referrer" && /max-age=63072000/.test(x.h.get("strict-transport-security") || "") && x.h.get("cross-origin-resource-policy") === "same-origin"), "nosniff, referrer, HSTS e CORP em todas as respostas (foto, dados, planilha e erros)");
check(varias.slice(1).every(x => x.h.get("cache-control") === "no-store"), "dados, planilha e erros nunca ficam em cache");

titulo("S6 · Tentativas de PIN");
const entrar = (pin, u = A.admId, casa = A.casa) => call("POST", "entrar", {casa, usuario: u, pin});
const errar5 = async () => { let x; for (let i = 0; i < 5; i++) x = await entrar("000000"); return x; };
const minutos = x => +(/(\d+) minutos/.exec(x.data.erro) || [])[1];
const seqs = [];
for (let i = 0; i < 4; i++) { seqs.push(minutos(await errar5())); avancar(61 * MIN); }
check(seqs.join() === "15,30,60,60", `bloqueio progressivo: 15, 30, 60 e 60 minutos (obtido: ${seqs.join(", ")})`);
r = await entrar("246810"); check(r.status === 200, "passado o bloqueio, o PIN certo entra");
check(minutos(await errar5()) === 15, "depois de um login correto, o bloqueio volta a começar em 15 minutos");
avancar(61 * MIN); await entrar("246810");
{ // rajada: muitas tentativas ao mesmo tempo não podem ser todas conferidas antes do bloqueio
  let n = 0; const s = crypto.pbkdf2Sync, a = crypto.pbkdf2;
  crypto.pbkdf2Sync = (...x) => { n++; return s(...x); }; crypto.pbkdf2 = (...x) => { n++; return a(...x); };
  await Promise.all(Array.from({length: 20}, (_, i) => entrar(String(300000 + i))));
  crypto.pbkdf2Sync = s; crypto.pbkdf2 = a;
  check(n <= 5, `20 tentativas simultâneas: no máximo 5 PINs são conferidos (conferidos: ${n})`);
}
avancar(61 * MIN); await entrar("246810");
mudarBlob(`h/${A.casa}/meta`, m => { m.usuarios[maria.id].falhasSeguidas = 99; });
r = await entrar("000000", maria.id);
check(r.status === 403 && r.data.travado && /novo convite/.test(r.data.erro), "na 100ª falha seguida o PIN deixa de valer e a mensagem diz o que fazer");
r = await entrar("135790", maria.id); check(r.status === 403, "depois disso, nem o PIN certo entra");
r = await call("GET", "estado", undefined, maria.token); check(r.status === 200, "a sessão que já estava aberta continua funcionando");
r = await call("POST", "usuarios", {op: "convite", id: maria.id}, A.adm);
r = await call("POST", "convite", {casa: A.casa, codigo: r.data.convite, pin: "975310"}); maria.token = r.data.token;
r = await entrar("975310", maria.id); check(r.status === 200, "um novo convite libera a conta");
{ const p = lerBlob(`h/${A.casa}/meta`).usuarios[maria.id].pin; check(p.it === 600000, "PIN guardado com PBKDF2 de 600 mil iterações"); }
relogioNormal();

titulo("S7 · Sessões");
r = await call("GET", "estado", undefined, "abc." + "é".repeat(43)); check(r.status === 401, "sessão com caracteres estranhos: 401, sem erro interno");
const [p, s] = A.adm.split("."), carga = JSON.parse(Buffer.from(p, "base64url"));
const forjar = o => Buffer.from(JSON.stringify({...carga, ...o})).toString("base64url") + "." + s;
r = [await call("GET", "estado", undefined, forjar({h: B.casa})), await call("GET", "estado", undefined, forjar({u: maria.id})), await call("GET", "estado", undefined, forjar({exp: 9e15}))];
check(r.every(x => x.status === 401), "sessão adulterada (outra casa, outra pessoa, outro prazo) é recusada");
avancar(181 * DIA); r = await call("GET", "estado", undefined, A.adm); check(r.status === 401, "sessão vence em 180 dias"); relogioNormal();

titulo("S8 · Pessoas desativadas, datas e dados enviados pela colaboradora");
const J = await call("POST", "usuarios", {op: "criar", nome: "Joana"}, A.adm);
await call("POST", "usuarios", {op: "desativar", id: J.data.usuario.id}, A.adm);
r = await call("POST", "convite", {casa: A.casa, codigo: J.data.convite, pin: "222222"});
check(r.status === 404, "convite de quem foi desativada não funciona mais");
const am = addDays(HOJE, 1), ont = addDays(HOJE, -1);
r = await call("POST", "migrar", {legado: {[`${am}|${wd(am)}`]: {done: {[T(1, am)]: 1}, obs: "futuro", updated: 1}}, origem: "x"}, maria.token);
check(r.status === 200 && r.data.enviadas === 0 && r.data.observacoes === 0, "colaboradora não marca datas futuras pelo envio de dados antigos");
r = await call("POST", "migrar", {legado: {[`${ont}|${wd(ont)}`]: {done: {[T(1, ont)]: 1}, updated: 9e20}}, origem: "x"}, maria.token);
r = await call("GET", `exportar?de=${ont}&ate=${HOJE}`, undefined, A.adm);
check(r.status === 200, "data inválida enviada por um aparelho não quebra a planilha da administradora");

titulo("S9 · Permissões de cada endereço e isolamento entre residências");
const soAdmin = [["POST", "rotina", {rotina: rotina(), base: 1}], ["POST", "usuarios", {op: "criar", nome: "X"}], ["PUT", "residencia", {nome: "X1"}], ["GET", `exportar?de=${HOJE}&ate=${HOJE}`], ["GET", "versoes"], ["GET", "versoes?rev=1"], ["POST", "versoes", {rev: 1, base: 1}], ["GET", "backup?parte=base"], ["GET", `backup?de=${HOJE}&ate=${HOJE}`], ["GET", "erros"], ["POST", "recuperacao", {pin: "975310"}]];
const neg = []; for (const [m, c, b] of soAdmin) { const x = await call(m, c, b, maria.token); if (x.status !== 403) neg.push(`${m} ${c} ${x.status}`); }
check(!neg.length || ANTIGA && neg.every(x => x.endsWith("404")), `colaboradora recebe 403 em tudo que é da administradora (${soAdmin.length} endereços)${neg.length ? " — " + neg.join(", ") : ""}`);
const comSessao = [...soAdmin, ["GET", "estado"], ["POST", "acao", {id: aid()}], ["GET", `foto?id=${f1}&data=${HOJE}`], ["POST", "notificacoes", {op: "lidas"}], ["POST", "migrar", {}], ["GET", `historico?de=${HOJE}&ate=${HOJE}`], ["POST", "sessao", {op: "pin"}], ["POST", "erro", {msg: "x"}]];
const ab = []; for (const [m, c, b] of comSessao) { const x = await call(m, c, b); if (x.status !== 401) ab.push(c); }
check(!ab.length, `sem sessão, todos os ${comSessao.length} endereços internos respondem 401`);
r = [await call("GET", `foto?id=${f1}&data=${HOJE}`, undefined, B.adm), await call("GET", "estado", undefined, B.adm), await call("GET", `historico?de=${ont}&ate=${HOJE}`, undefined, B.adm), await call("GET", `exportar?de=${ont}&ate=${HOJE}`, undefined, B.adm), await call("POST", "usuarios", {op: "desativar", id: maria.id}, B.adm)];
check(r[0].status === 404 && r[4].status === 404 && !r.slice(1, 4).some(x => x.texto.includes("Maria") || x.texto.includes(A.casa)), "administradora de outra casa não vê nem altera nada desta");

titulo("S10 · Nenhum segredo sai nas respostas");
const segredos = []; for (const k of mem().keys()) if (k.endsWith("/meta")) for (const u of Object.values(lerBlob(k).usuarios)) segredos.push(u.pin?.hash, u.pin?.salt, u.convite?.h, u.rec?.h);
segredos.push(mem().get("_cfg/segredo").data.toString());
const vaz = respostas.filter(x => segredos.filter(Boolean).some(g => x.texto.includes(g)));
check(segredos.filter(Boolean).length > 8 && !vaz.length, `${respostas.length} respostas conferidas: nenhuma traz hash, sal, convite, código ou chave de assinatura`);
check(ANTIGA || mod.config.rateLimit.windowLimit === 300 && mod.config.rateLimit.windowSize <= 180, "limite por endereço de internet declarado para o Netlify (300 por minuto)");
fim(ANTIGA ? "segurança · versão 3.1.3" : "segurança · versão 4.0");
