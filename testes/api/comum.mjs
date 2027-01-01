// Apoio dos testes: chamadas à API, contagem de verificações e dados de exemplo (só existem na memória do teste).
export const TZ = "America/Sao_Paulo";
export const HOJE = new Intl.DateTimeFormat("en-CA", {timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());
export const WEEK = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
export const wd = d => WEEK[(new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7];
export const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const placar = {ok: 0, falhas: 0, nomes: []};
export const titulo = t => console.log("\n" + t);
export const check = (cond, msg) => { if (cond) { placar.ok++; console.log("  ok ·", msg); } else { placar.falhas++; placar.nomes.push(msg); console.log("  FALHOU ·", msg); } };
let seq = 0; export const aid = () => "acao-" + process.pid + "-" + (++seq).toString().padStart(6, "0");
export const mem = () => globalThis.__BLOBS__;
export const lerBlob = k => mem().has(k) ? JSON.parse(mem().get(k).data) : null;
export const mudarBlob = (k, fn) => { const o = lerBlob(k); fn(o); mem().get(k).data = Buffer.from(JSON.stringify(o)); };
export const fim = nome => { console.log(`\nResultado (${nome}): ${placar.ok} verificações ok, ${placar.falhas} falha(s).`); process.exitCode = placar.falhas ? 1 : 0; };
// relógio do servidor adiantado (bloqueios, sessões e intervalo das cópias)
const real = Date.now; let salto = 0; Date.now = () => real() + salto; export const avancar = ms => { salto += ms; }; export const relogioNormal = () => { salto = 0; };
export const MIN = 60000, DIA = 86400000;
export const respostas = []; // tudo o que a API devolveu (para procurar vazamentos)
export function cliente(api){
  return async (method, path, body, token, headers = {}) => {
    const h = {...headers}; if (token) h.Authorization = "Bearer " + token;
    let b; if (body instanceof Uint8Array) b = body; else if (body !== undefined) { h["Content-Type"] = "application/json"; b = typeof body === "string" ? body : JSON.stringify(body); }
    const r = await api(new Request("https://x.test/api/" + path, {method, headers: h, body: b}));
    const ct = r.headers.get("content-type") || "", bytes = new Uint8Array(await r.arrayBuffer()), texto = new TextDecoder().decode(bytes);
    respostas.push({rota: method + " " + path.split("?")[0], texto});
    return {status: r.status, data: ct.includes("json") ? JSON.parse(texto) : bytes, texto, h: r.headers};
  };
}
export const rotina = (extra = {}) => ({
  name: "Casa Teste", subtitle: "x", closingResult: "", guides: [], extras: [], closing: [{id: "c-0", t: "Luzes apagadas"}],
  days: WEEK.map(d => ({id: d, abbr: d, name: d, active: true, focus: "", goal: "", priorities: [], blocks: [
    {id: "b1", name: "Manhã", time: "00:00 – 00:01", tasks: [{id: `${d}-t1`, t: "Simples", nivel: 1}, {id: `${d}-t2`, t: "Segunda tarefa", nivel: 1}]},
    {id: "b2", name: "Sem horário", time: "", tasks: [{id: `${d}-t3`, t: "Com foto", nivel: 3}]}]})), ...extra});
export const JPEG = s => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, s, s + 1, s + 2, 0xff, 0xd9]);
export const PNG = s => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, s, 1, 2, 3]);
export const WEBP = s => new Uint8Array([...Buffer.from("RIFF"), 9, 0, 0, 0, ...Buffer.from("WEBPVP8 "), s]);
export async function casaNova(call, nome = "Casa Teste", extra = {}){
  const r = await call("POST", "residencia", {nome, adminNome: "Cristiane", pin: "246810", tz: TZ, rotina: rotina(), ...extra});
  const casa = r.data.casa, adm = r.data.token, admId = r.data.eu && r.data.eu.id;
  const novaPessoa = async (n, papel = "colaboradora", pin = "135790") => {
    const u = await call("POST", "usuarios", {op: "criar", nome: n, papel}, adm), c = await call("POST", "convite", {casa, codigo: u.data.convite, pin});
    return {id: u.data.usuario.id, token: c.data.token, pin};
  };
  return {r, casa, adm, admId, novaPessoa};
}
// captura o que a API escreve no registro do servidor
export async function comLogs(fn){ const e = console.error, w = console.warn, l = []; console.error = console.warn = (...a) => l.push(a.join(" ")); try { await fn(); } finally { console.error = e; console.warn = w; } return l; }
