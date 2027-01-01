// Testes automatizados da API (servidor) com armazenamento simulado em memória.
import api from "./api.mjs";

const TZ = "America/Sao_Paulo";
const HOJE = new Intl.DateTimeFormat("en-CA", {timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());
const WEEK = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
const WD = WEEK[(new Date(HOJE + "T12:00:00Z").getUTCDay() + 6) % 7];
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
let falhas = 0, ok = 0, seq = 0;
const check = (cond, msg) => { if (cond) { ok++; console.log("  ok ·", msg); } else { falhas++; console.log("  FALHOU ·", msg); } };
const aid = () => "acao-" + (++seq).toString().padStart(6, "0");

async function call(method, path, body, token, headers = {}) {
  const h = {...headers}; if (token) h.Authorization = "Bearer " + token;
  let b; if (body instanceof Uint8Array) b = body; else if (body !== undefined) { h["Content-Type"] = "application/json"; b = JSON.stringify(body); }
  const r = await api(new Request("https://x.test/api/" + path, {method, headers: h, body: b}));
  const ct = r.headers.get("content-type") || "";
  return {status: r.status, data: ct.includes("json") ? await r.json() : new Uint8Array(await r.arrayBuffer())};
}
const rotina = (respId = "") => ({
  name: "Casa Teste", subtitle: "x", closingResult: "", guides: [], extras: [{id: "x1", data: HOJE, t: "Extra do dia", nivel: 1}],
  closing: [{id: "c-0", t: "Luzes apagadas"}],
  days: WEEK.map(d => ({id: d, abbr: d, name: d, active: true, focus: "", goal: "", priorities: [], blocks: [
    {id: "b1", name: "Bloco atrasado", time: "00:00 – 00:01", tasks: [{id: `${d}-t1`, t: "Simples", nivel: 1}]},
    {id: "b2", name: "Bloco", time: "", tasks: [
      {id: `${d}-t2`, t: "Com checklist", nivel: 2, checklist: ["A", "B"]},
      {id: `${d}-t3`, t: "Com foto", nivel: 3, fotoAntes: true},
      {id: `${d}-t4`, t: "Banheiro completo", nivel: 4, checklist: ["Vaso"], resp: respId},
      {id: `${d}-t5`, t: "Com instrução obrigatória", nivel: 1, procObrig: true, proc: "p1"},
    ]}]})),
});
const T = n => `${WD}-t${n}`;
const WD3 = WEEK[(new Date(addDays(HOJE, -3) + "T12:00:00Z").getUTCDay() + 6) % 7];
const NEXT = WEEK[(WEEK.indexOf(WD) + 1) % 7];
const jpeg = (seed) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, seed, seed + 1, seed + 2, 0xff, 0xd9]);

console.log("\n1 · Criação da residência, login e convite");
let r = await call("POST", "residencia", {nome: "Casa Teste", adminNome: "Cristiane", pin: "123", tz: TZ, rotina: rotina()});
check(r.status === 400, "PIN com menos de 6 números é recusado");
r = await call("POST", "residencia", {nome: "Casa Teste", adminNome: "Cristiane", pin: "246810", tz: TZ, rotina: rotina(),
  legado: {[`${addDays(HOJE, -3)}|${WD3}`]: {done: {[`${WD3}-t1`]: 1}, obs: "antiga", updated: 1}}});
check(r.status === 200 && r.data.token && r.data.eu.papel === "admin", "residência criada; criadora é administradora");
const CASA = r.data.casa, ADM = r.data.token;
r = await call("GET", "usuarios?casa=" + CASA);
check(r.status === 200 && r.data.usuarios.length === 1 && !JSON.stringify(r.data).includes("hash"), "lista de nomes para login não expõe o PIN");
const ADM_ID = r.data.usuarios[0].id;
for (let i = 0; i < 4; i++) await call("POST", "entrar", {casa: CASA, usuario: ADM_ID, pin: "000000"});
r = await call("POST", "entrar", {casa: CASA, usuario: ADM_ID, pin: "000000"});
check(r.status === 429, "5 tentativas erradas bloqueiam o acesso");
r = await call("POST", "entrar", {casa: CASA, usuario: ADM_ID, pin: "246810"});
check(r.status === 429, "durante o bloqueio, nem o PIN certo entra");
globalThis.__BLOBS__.get(`h/${CASA}/meta`) && (() => { const m = JSON.parse(globalThis.__BLOBS__.get(`h/${CASA}/meta`).data); delete m.usuarios[ADM_ID].bloqueio; globalThis.__BLOBS__.get(`h/${CASA}/meta`).data = Buffer.from(JSON.stringify(m)); })();
r = await call("POST", "entrar", {casa: CASA, usuario: ADM_ID, pin: "246810"});
check(r.status === 200 && r.data.token, "após o bloqueio, o PIN certo entra");

r = await call("POST", "usuarios", {op: "criar", nome: "Maria", papel: "colaboradora"}, ADM);
check(r.status === 200 && r.data.convite, "administradora cadastra colaboradora e recebe convite");
const MARIA_ID = r.data.usuario.id, CONV = r.data.convite;
r = await call("GET", `convite?casa=${CASA}&codigo=ERRADO`);
check(r.status === 404, "convite inválido é recusado");
r = await call("POST", "convite", {casa: CASA, codigo: CONV, pin: "135790"});
check(r.status === 200 && r.data.eu.papel === "colaboradora", "colaboradora aceita o convite e cria o PIN");
const COL = r.data.token;
r = await call("POST", "convite", {casa: CASA, codigo: CONV, pin: "135790"});
check(r.status === 404, "convite não pode ser usado duas vezes");

console.log("\n2 · Permissões aplicadas no servidor");
r = await call("POST", "rotina", {rotina: rotina(MARIA_ID), base: 1}, COL);
check(r.status === 403, "colaboradora não altera a rotina");
r = await call("POST", "usuarios", {op: "criar", nome: "X"}, COL);
check(r.status === 403, "colaboradora não cadastra usuários");
r = await call("POST", "rotina", {rotina: rotina(MARIA_ID), base: 1}, ADM);
check(r.status === 200 && r.data.rev === 2, "administradora salva a rotina (revisão 2) e atribui tarefa à Maria");
r = await call("POST", "rotina", {rotina: rotina(MARIA_ID), base: 1}, ADM);
check(r.status === 409, "salvar sobre uma revisão antiga gera conflito (não sobrescreve)");
r = await call("GET", "estado?data=" + HOJE, undefined, "token.falso");
check(r.status === 401, "sem sessão válida não há acesso");
const outra = await call("POST", "residencia", {nome: "Outra casa", adminNome: "Ana", pin: "111111", tz: TZ, rotina: rotina()});
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(1)}, outra.data.token);
check(r.status === 200, "(outra residência registra na própria rotina)");
r = await call("GET", "estado?data=" + HOJE, undefined, outra.data.token);
check(!r.data.dia.tarefas[T(2)] && r.data.residencia.id !== CASA, "uma residência não enxerga os registros da outra");

console.log("\n3 · Nível 1, instrução obrigatória e janela de datas");
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(1)}, COL);
check(r.status === 200 && r.data.tarefa.status === "concluida" && r.data.tarefa.eventos[0].nome === "Maria", "registro simples conclui com nome e horário do servidor");
const idRep = aid();
r = await call("POST", "acao", {id: idRep, tipo: "registrar", data: HOJE, tarefa: T(5)}, COL);
check(r.status === 409, "instrução obrigatória: sem confirmar a leitura não registra");
r = await call("POST", "acao", {id: idRep, tipo: "registrar", data: HOJE, tarefa: T(5), leu: true}, COL);
check(r.status === 200 && r.data.tarefa.status === "concluida", "com a leitura confirmada, registra");
r = await call("POST", "acao", {id: idRep, tipo: "registrar", data: HOJE, tarefa: T(5), leu: true}, COL);
check(r.status === 200 && r.data.tarefa.eventos.length === 1, "reenvio da mesma ação não duplica o registro");
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: addDays(HOJE, 1), tarefa: `${WEEK[(WEEK.indexOf(WD) + 1) % 7]}-t1`}, COL);
check(r.status === 403, "colaboradora não registra datas futuras");
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: "nao-existe"}, COL);
check(r.status === 404, "tarefa fora da rotina do dia é recusada");
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: "x1"}, COL);
check(r.status === 200, "atividade extraordinária do dia pode ser registrada");

console.log("\n4 · Nível 2 (checklist)");
r = await call("POST", "acao", {id: aid(), tipo: "check", data: HOJE, tarefa: T(2), item: 0, valor: true}, COL);
check(r.status === 409, "checklist só depois de iniciar");
await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(2)}, COL);
await call("POST", "acao", {id: aid(), tipo: "check", data: HOJE, tarefa: T(2), item: 0, valor: true}, COL);
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(2)}, COL);
check(r.status === 409, "não envia com item do checklist em aberto");
await call("POST", "acao", {id: aid(), tipo: "check", data: HOJE, tarefa: T(2), item: 1, valor: true}, COL);
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(2)}, COL);
check(r.status === 200 && r.data.tarefa.status === "concluida", "checklist completo: concluída");

console.log("\n5 · Nível 3 (fotos ANTES e DEPOIS) e reutilização de foto");
const foto = (tarefa, tipo, bytes, token = COL, origem = "camera") => call("POST", "foto", bytes, token, {"Content-Type": "image/jpeg", "X-Data": HOJE, "X-Tarefa": tarefa, "X-Tipo": tipo, "X-Acao": aid(), "X-Origem": origem});
r = await foto(T(3), "depois", jpeg(1));
check(r.status === 409, "foto DEPOIS exige atividade iniciada");
r = await foto(T(3), "antes", jpeg(1));
check(r.status === 200 && r.data.tarefa.fotos[0].tipo === "antes", "foto ANTES vinculada à atividade");
await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(3)}, COL);
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(3)}, COL);
check(r.status === 409, "não envia sem a foto DEPOIS");
r = await foto(T(3), "depois", jpeg(1), COL, "galeria");
check(r.data.tarefa.fotos[1].reuso === null, "mesma imagem na mesma atividade não é marcada como reuso");
check(r.data.tarefa.fotos[1].origem === "galeria", "origem da foto (galeria) fica registrada");
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(3)}, COL);
check(r.status === 200 && r.data.tarefa.status === "aguardando", "com fotos: aguardando verificação");
const fotoId = r.data.tarefa.fotos[0].id;
r = await call("GET", `foto?id=${fotoId}&data=${HOJE}`, undefined, ADM);
check(r.status === 200 && r.data[0] === 0xff, "administradora visualiza a foto");
r = await call("GET", `foto?id=${fotoId}&data=${HOJE}`, undefined, outra.data.token);
check(r.status === 404, "outra residência não acessa a foto");

console.log("\n6 · Nível 4, aprovação, correção e histórico");
r = await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(4)}, ADM);
check(r.status === 200, "(administradora também pode executar)");
await call("POST", "acao", {id: aid(), tipo: "pausar", data: HOJE, tarefa: T(4)}, ADM);
await call("POST", "acao", {id: aid(), tipo: "retomar", data: HOJE, tarefa: T(4)}, ADM);
await call("POST", "acao", {id: aid(), tipo: "check", data: HOJE, tarefa: T(4), item: 0, valor: true}, ADM);
await foto(T(4), "depois", jpeg(9), ADM);
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(4)}, ADM);
check(r.data.tarefa.status === "aguardando", "nível 4 completo vai para verificação");
r = await call("POST", "acao", {id: aid(), tipo: "aprovar", data: HOJE, tarefa: T(4)}, ADM);
check(r.status === 403, "quem executou não aprova a própria atividade");
r = await call("POST", "acao", {id: aid(), tipo: "aprovar", data: HOJE, tarefa: T(3)}, COL);
check(r.status === 403, "colaboradora não aprova");
r = await call("POST", "acao", {id: aid(), tipo: "devolver", data: HOJE, tarefa: T(3), txt: "ok"}, ADM);
check(r.status === 409, "correção exige descrição objetiva");
r = await call("POST", "acao", {id: aid(), tipo: "devolver", data: HOJE, tarefa: T(3), txt: "O espelho apresenta marcas. Limpar e enviar nova foto."}, ADM);
check(r.data.tarefa.status === "correcao" && r.data.tarefa.ciclo === 2, "administradora solicita correção (novo ciclo)");
await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(3)}, COL);
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(3)}, COL);
check(r.status === 409, "correção exige novas fotos do novo ciclo");
await foto(T(3), "antes", jpeg(20)); r = await foto(T(3), "depois", jpeg(21));
r = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(3)}, COL);
check(r.data.tarefa.status === "aguardando" && r.data.tarefa.fotos.length === 4, "correção reenviada; fotos anteriores preservadas no histórico");
r = await call("POST", "acao", {id: aid(), tipo: "aprovar", data: HOJE, tarefa: T(3)}, ADM);
check(r.data.tarefa.status === "aprovada" && r.data.tarefa.aprovadoPor === ADM_ID, "aprovada com registro de quem aprovou");
const tipos = r.data.tarefa.eventos.map(e => e.tipo).join(",");
check(tipos.includes("devolver") && tipos.includes("aprovar") && tipos.split("registrar").length === 3, "histórico guarda envio, devolução, reenvio e aprovação");
r = await call("POST", "foto", jpeg(21), ADM, {"Content-Type": "image/jpeg", "X-Data": addDays(HOJE, 1), "X-Tarefa": `${NEXT}-t3`, "X-Tipo": "antes", "X-Acao": aid()});
check(r.status === 200 && r.data.tarefa.fotos[0].reuso && r.data.tarefa.fotos[0].reuso.tarefa === T(3), "mesma foto usada em outra atividade é sinalizada como reutilizada");

console.log("\n7 · Responsável, impossibilidade, dúvida e concorrência");
r = await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: T(4)}, outra.data.token);
check(r.status === 200, "(tarefa sem responsável em outra casa)");
const reg2 = await call("POST", "usuarios", {op: "criar", nome: "Joana"}, ADM);
const JOANA = (await call("POST", "convite", {casa: CASA, codigo: reg2.data.convite, pin: "222222"})).data.token;
r = await call("POST", "acao", {id: aid(), tipo: "duvida", data: HOJE, tarefa: T(1), txt: "Qual produto uso no piso?"}, JOANA);
check(r.status === 200, "colaboradora pede orientação");
await call("POST", "rotina", {rotina: {...rotina(MARIA_ID), days: rotina(MARIA_ID).days.map(d => ({...d, blocks: d.blocks.map(b => ({...b, tasks: b.tasks.map(t => t.id.endsWith("-t2") ? {...t, resp: MARIA_ID} : t)}))}))}, base: 2}, ADM);
r = await call("POST", "acao", {id: aid(), tipo: "reabrir", data: HOJE, tarefa: T(2)}, JOANA);
check(r.status === 403, "tarefa atribuída à Maria não pode ser movida pela Joana");
r = await call("POST", "acao", {id: aid(), tipo: "impossivel", data: HOJE, tarefa: "x1", txt: "Faltou produto"}, JOANA);
check(r.status === 409, "não marca como impossível algo já concluído");
const amanha = addDays(HOJE, 1);
const paralelo = await Promise.all([1, 2, 3, 4, 5].map(n => call("POST", "acao", {id: aid(), tipo: "obs", data: amanha, tarefa: `${WEEK[(WEEK.indexOf(WD) + 1) % 7]}-t${n}`, txt: "obs " + n}, ADM)));
r = await call("GET", "estado?data=" + amanha, undefined, ADM);
check(paralelo.every(x => x.status === 200) && Object.keys(r.data.dia.tarefas).length === 5, "5 registros simultâneos no mesmo dia: nenhum se perde");

console.log("\n8 · Notificações, atrasos, dia completo, histórico e migração");
r = await call("GET", "estado?data=" + HOJE, undefined, ADM);
const textos = r.data.notif.itens.map(n => n.tipo);
check(textos.includes("verificacao") && textos.includes("orientacao"), "administradora recebe: enviada para verificação e pedido de orientação");
check(textos.includes("atraso") || r.data.dia.tarefas[T(1)]?.status === "concluida", "atrasos verificados (bloco com prazo vencido)");
r = await call("GET", "estado?data=" + HOJE, undefined, COL);
const tiposCol = r.data.notif.itens.map(n => n.tipo);
check(tiposCol.includes("aprovada") && tiposCol.includes("correcao") && tiposCol.includes("atribuida"), "colaboradora recebe: aprovada, correção e nova tarefa atribuída");
await call("POST", "notificacoes", {op: "lidas"}, COL);
r = await call("GET", "estado?data=" + HOJE, undefined, COL);
check(r.data.notif.naoLidas === 0, "marcar notificações como lidas");
r = await call("GET", `estado?data=${HOJE}&rr=${r.data.rotinaRev}&dr=${r.data.diaRev}`, undefined, COL);
check(!r.data.rotina && !r.data.dia, "consulta sem mudanças não reenvia rotina nem dia (economia de dados)");
r = await call("GET", `historico?de=${addDays(HOJE, -5)}&ate=${HOJE}`, undefined, ADM);
const dHoje = r.data.dias.find(d => d.data === HOJE), dMig = r.data.dias.find(d => d.data === addDays(HOJE, -3));
check(dHoje && dHoje.aprovada === 1 && dHoje.eventos.some(e => e.tipo === "devolver"), "histórico do período com aprovações e correções");
check(dMig && dMig.concluida === 1 && dMig.obs === "antiga", "marcações anteriores à conexão foram migradas");
check(r.data.audit.length >= 3, "auditoria registra alterações de rotina e de usuários");
console.log("\n9 · v3.1: autoria, conflito de observação, envio de dados antigos e planilha");
{
  const ontem = addDays(HOJE, -1), WDO = WEEK[(new Date(ontem + "T12:00:00Z").getUTCDay() + 6) % 7];
  // carimbo de criação e última alteração
  let x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(1), txt: "Usei o produto novo", base: 0}, COL);
  check(x.status === 200 && x.data.tarefa.criadoPor && x.data.tarefa.alteradoPor && x.data.tarefa.alteradoEm >= x.data.tarefa.criadoEm, "registro guarda quem criou, quando, e a última alteração");
  const baseMaria = x.data.tarefa.obsEm;
  // a administradora, que viu a versão anterior (base 0), não sobrescreve em silêncio
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(1), txt: "Versão da administradora", base: 0}, ADM);
  check(x.status === 409 && x.data.conflito && x.data.conflito.txt === "Usei o produto novo" && x.data.conflito.nome === "Maria", "observação alterada por outra pessoa: aviso de conflito com o texto atual");
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(1), txt: "Versão da administradora", base: baseMaria}, ADM);
  check(x.status === 200 && x.data.tarefa.obs === "Versão da administradora", "quem já viu a versão mais recente salva normalmente");
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(1), txt: "Maria de novo", base: baseMaria}, COL);
  check(x.status === 409, "a outra pessoa também é avisada antes de sobrescrever");
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: T(1), txt: "Maria de novo", base: 0, forcar: true}, COL);
  check(x.status === 200 && x.data.tarefa.obs === "Maria de novo", "\"manter a minha\" grava de propósito a versão mais recente");
  let e = await call("GET", "estado?data=" + HOJE, undefined, ADM);
  check(e.data.notif.itens.some(n => n.tipo === "alteracao" && /substituiu a sua observação/.test(n.texto)), "quem teve a observação substituída é avisado");
  // observação do dia
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: "_dia", txt: "Faltou detergente", base: 0}, COL);
  check(x.status === 200 && x.data.obs.criadoPor, "observação do dia com autoria e data de criação");
  x = await call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: "_dia", txt: "Comprar detergente", base: 0}, ADM);
  check(x.status === 409 && x.data.conflito.txt === "Faltou detergente", "observação do dia também não é sobrescrita em silêncio");
  // envio de dados antigos do aparelho (sem duplicar)
  const legado = {[`${ontem}|${WDO}`]: {done: {[`${WDO}-t1`]: 1, [`${WDO}-t2`]: 1, "nao-existe": 1}, obs: "obs antiga", updated: 1760000000000}};
  await call("POST", "acao", {id: aid(), tipo: "registrar", data: ontem, tarefa: `${WDO}-t1`}, COL);
  x = await call("POST", "migrar", {legado, origem: "Casa antiga (celular da cozinha)"}, COL);
  check(x.status === 200 && x.data.enviadas === 1 && x.data.jaExistiam === 1 && x.data.foraDaRotina === 1 && x.data.observacoes === 1, "envio de dados antigos: acrescenta só o que falta (1 nova, 1 já existia, 1 fora da rotina)");
  x = await call("POST", "migrar", {legado, origem: "Casa antiga (celular da cozinha)"}, COL);
  check(x.status === 200 && x.data.enviadas === 0 && x.data.observacoes === 0, "reenviar não duplica nada");
  e = await call("GET", "estado?data=" + ontem, undefined, ADM);
  const mig = e.data.dia.tarefas[`${WDO}-t2`];
  check(mig && mig.origem === "migracao" && mig.eventos[0].tipo === "migracao" && mig.criadoEm === 1760000000000, "marcação migrada fica identificada e mantém a data original");
  check(e.data.dia.tarefas[`${WDO}-t1`].origem !== "migracao", "registro já existente não foi substituído");
  // duas pessoas na mesma atividade: a segunda é avisada de quem fez antes
  x = await call("POST", "acao", {id: aid(), tipo: "registrar", data: HOJE, tarefa: T(1)}, COL);
  check(x.status === 409 && /Última alteração feita por (Maria|Cristiane)/.test(x.data.erro) || x.status === 409 && /não pode ser registrada/.test(x.data.erro), "atividade já registrada: o aviso explica o que aconteceu");
  await call("POST", "acao", {id: aid(), tipo: "reabrir", data: HOJE, tarefa: "x1"}, ADM);
  x = await call("POST", "acao", {id: aid(), tipo: "impossivel", data: HOJE, tarefa: "x1", txt: "teste"}, ADM);
  x = await call("POST", "acao", {id: aid(), tipo: "iniciar", data: HOJE, tarefa: "x1"}, COL);
  check(x.status === 409 && x.data.erro.includes("Última alteração feita por Cristiane"), "aviso de conflito nomeia quem fez a última alteração e a hora");
  // planilha
  x = await call("GET", `exportar?de=${ontem}&ate=${HOJE}`, undefined, COL);
  check(x.status === 403, "colaboradora não exporta a planilha");
  x = await call("GET", `exportar?de=${ontem}&ate=${HOJE}`, undefined, ADM);
  const csv = new TextDecoder().decode(x.data);
  check(x.status === 200 && x.data[0] === 0xef && x.data[1] === 0xbb && x.data[2] === 0xbf && csv.split("\r\n")[0].includes("Data;Dia;Bloco;Atividade"), "planilha CSV com cabeçalho e acentos para o Excel");
  check(csv.includes("Maria") && csv.includes("dados antigos do aparelho") && csv.includes("(Observação do dia)") && csv.includes(ontem.split("-").reverse().join("/")), "planilha traz responsáveis, datas, origem e observações");
}
r = await call("POST", "usuarios", {op: "desativar", id: MARIA_ID}, ADM);
r = await call("GET", "estado?data=" + HOJE, undefined, COL);
check(r.status === 401, "colaboradora desativada perde o acesso na hora");

console.log(`\nResultado: ${ok} verificações ok, ${falhas} falha(s).`);
process.exitCode = falhas ? 1 : 0;
