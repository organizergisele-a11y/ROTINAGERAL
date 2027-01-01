// Confere uma publicação de verdade, pela internet. Só lê; a opção --gravar só funciona na prévia, que tem dados separados.
//   node ferramentas/conferir.mjs https://rotinageral.netlify.app
//   --commit <sha>   espera esta versão do código aparecer     --versao 4.0.0   exige este número de versão
//   --espera <s>     tempo máximo de espera (padrão 0)         --ambiente producao|previa
//   --leve           só página, versão e servidor de dados     --gravar   faz um ciclo completo de uso (só na prévia)
// Saída: 0 tudo certo · 1 a versão está no ar com problema · 3 a versão esperada não chegou ao ar (a anterior continua valendo).
import fs from "node:fs"; import tls from "node:tls";
const arg = n => { const i = process.argv.indexOf("--" + n); return i < 0 ? undefined : process.argv[i + 1]; }, tem = n => process.argv.includes("--" + n);
const base = (process.argv[2] || "").replace(/\/?$/, "/"); if (!/^https?:\/\//.test(base)) { console.error("Diga o endereço: node ferramentas/conferir.mjs https://…"); process.exit(2); }
const local = /^http:\/\/localhost/.test(base), commit = (arg("commit") || "").slice(0, 7), espera = Number(arg("espera") || 0), ambiente = arg("ambiente") || "producao";
const dorme = ms => new Promise(r => setTimeout(r, ms));
const busca = async (c, op = {}, vezes = 3) => { let erro; for (let i = 0; i < vezes; i++) { try { const ini = Date.now(), r = await fetch(new URL(c, base), {cache:"no-store", redirect:"manual", signal:AbortSignal.timeout(20000), ...op}); const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch(e) {} if (r.status >= 500 && i < vezes - 1) { await dorme(3000); continue; } return {st:r.status, h:r.headers, txt, j, ms:Date.now() - ini}; } catch(e) { erro = e; await dorme(i < vezes - 1 ? 3000 : 0); } } return {st:0, h:new Headers(), txt:"", j:null, ms:0, erro:String((erro && erro.cause && erro.cause.code) || (erro && erro.message) || "sem resposta")}; };
const linhas = []; let ruins = 0;
const ver = (ok, oque, detalhe = "") => { linhas.push([ok, oque, detalhe]); if (!ok) ruins++; console.log(`${ok ? "✓" : "✗"} ${oque}${detalhe ? " · " + detalhe : ""}`); return ok; };
const fim = async cod => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Conferência de ${base}\n\n| | Item | Detalhe |\n|---|---|---|\n${linhas.map(l => `| ${l[0] ? "✅" : "❌"} | ${l[1]} | ${l[2]} |`).join("\n")}\n\n`);
  if (process.env.SAIDA) fs.writeFileSync(process.env.SAIDA, linhas.map(l => `- ${l[0] ? "✅" : "❌"} ${l[1]}${l[2] ? ": " + l[2] : ""}`).join("\n") + "\n"); console.log(cod ? `\nCOM PROBLEMA: ${ruins} item(ns)` : "\nTUDO CERTO"); await dorme(200); process.exit(cod); }; // a pausa evita uma falha do Node no Windows ao sair logo depois de uma consulta

// 1) a versão esperada chegou?
let v = await busca("versao.json"); const ate = Date.now() + espera*1000;
while (commit && !(v.j && v.j.commit === commit) && Date.now() < ate) { await dorme(10000); v = await busca("versao.json", {}, 1); }
if (commit && !(v.j && v.j.commit === commit)) { ver(false, "Versão nova no ar", `esperava o código ${commit}; no ar está ${v.j ? `${v.j.versao} (${v.j.commit || "sem código"})` : v.erro || v.st}`); await fim(3); }
const versao = v.j && v.j.versao; ver(v.st === 200 && !!versao, "Versão publicada", versao ? `${versao}${v.j.commit ? ` · código ${v.j.commit}` : ""}` : `resposta ${v.st || v.erro}`);
if (arg("versao")) ver(versao === arg("versao"), "Número da versão", `esperado ${arg("versao")}`);

// 2) página e servidor de dados
const p = await busca(""); ver(p.st === 200 && p.txt.includes("ROTINA GERAL"), "Página abre", p.st === 200 ? `${p.ms} ms` : `resposta ${p.st || p.erro}`);
const s = await busca("api/saude"); ver(s.st === 200 && s.j && s.j.ok === true, "Servidor de dados responde", s.st === 200 ? `${s.ms} ms` : `resposta ${s.st || s.erro}`);
const novo = s.j && "ambiente" in s.j; // a API informa o ambiente a partir da 4.0
if (s.j && s.j.ok) { ver(s.j.versao === versao, "App e servidor na mesma versão", `app ${versao}, servidor ${s.j.versao}`); if (novo) ver(s.j.ambiente === ambiente, "Ambiente dos dados", s.j.ambiente); }

if (!tem("leve")) {
  ver(p.txt.includes(`"${versao}"`), "A página é da versão publicada");
  const sw = await busca("sw.js"); ver(sw.st === 200 && sw.txt.includes(versao), "Uso sem internet na mesma versão");
  const m = await busca("manifest.webmanifest"), icones = (m.j && m.j.icons) || []; const faltam = []; for (const i of icones) { const r = await busca(i.src); if (r.st !== 200) faltam.push(i.src); }
  ver(m.st === 200 && icones.length > 0 && !faltam.length, "Instalação no celular", faltam.length ? "faltam " + faltam.join(", ") : `${icones.length} ícones`);
  for (const [h, re] of [["content-security-policy", /frame-ancestors 'none'/], ["x-content-type-options", /nosniff/], ["strict-transport-security", /max-age=\d{7,}/], ["referrer-policy", /no-referrer/], ["permissions-policy", /microphone=\(\)/]]) ver(re.test(p.h.get(h) || ""), `Proteção ${h}`, p.h.get(h) ? "" : "ausente");
  ver(/http-equiv="Content-Security-Policy"[^>]*sha256-/.test(p.txt), "Só os scripts do próprio app podem rodar");
  const e = await busca("api/estado?data=2026-01-01"); ver(e.st === 401, "Dados da casa exigem entrada", `resposta ${e.st}`);
  const g = await busca("gestor/"); if (Number(String(versao).split(".").slice(0, 2).join(".")) >= 4.2) { ver(g.st === 200 && /http-equiv="Content-Security-Policy"[^>]*sha256-/.test(g.txt) && /noindex/.test(g.txt), "Painel da gestão abre", g.st === 200 ? "" : `resposta ${g.st}`); const gp = await busca("gestor-api/painel"); ver(gp.st === 401, "Dados da gestão exigem a chave de quem administra", `resposta ${gp.st}`); }
  const n = await busca("api/nao-existe"); ver(n.st >= 400 && n.st < 500, "Endereço inexistente é recusado", `resposta ${n.st}`);
  if (!local) {
    const u = new URL(base), r = await fetch(`http://${u.host}/`, {redirect:"manual", signal:AbortSignal.timeout(20000)}).catch(() => null); ver(!!r && r.status >= 300 && r.status < 400 && /^https:/.test(r.headers.get("location") || ""), "Acesso sempre por conexão segura");
    const dias = await new Promise(ok => { const c = tls.connect({host:u.host, port:443, servername:u.host, timeout:15000}, () => { const d = (new Date(c.getPeerCertificate().valid_to) - Date.now())/864e5; c.end(); ok(Math.floor(d)); }); c.on("error", () => ok(-1)); c.on("timeout", () => { c.destroy(); ok(-1); }); }); ver(dias > 10, "Certificado de segurança", dias < 0 ? "não foi possível ler" : `vale por mais ${dias} dias`);
  }
}

// 3) ciclo completo com o armazenamento de verdade, só na prévia
if (tem("gravar")) {
  if (!(s.j && s.j.ambiente === "previa") && !(local && process.env.TESTE_LOCAL)) ver(false, "Ciclo completo", "recusado: só é permitido na prévia, que tem os dados separados");
  else {
    const api = async (m, c, corpo, tk) => busca("api/" + c, {method:m, headers:{"Content-Type":"application/json", ...(tk ? {Authorization:"Bearer " + tk} : {})}, body:corpo && JSON.stringify(corpo)}, 1);
    const dias = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"], hoje = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo"}).format(new Date()), wd = dias[(new Date(hoje + "T12:00:00Z").getUTCDay() + 6) % 7];
    const rotina = {name:"Casa de conferência", subtitle:"", closingResult:"", guides:[], extras:[], closing:[], days:dias.map(d => ({id:d, abbr:d, name:d, active:true, focus:"", goal:"", priorities:[], blocks:[{id:"b1", name:"Manhã", time:"", tasks:[{id:d + "-t1", t:"Conferir a publicação", nivel:1}]}]}))};
    const pin = String(100000 + Math.floor(Math.random()*899999)).replace(/^(\d)\1+$/, "482913");
    const c = await api("POST", "residencia", {nome:"Casa de conferência", adminNome:"Conferência", pin, tz:"America/Sao_Paulo", rotina}); ver(c.st === 200 && !!c.j.token, "Criar casa", c.st === 200 ? "" : `resposta ${c.st} ${(c.j && c.j.erro) || ""}`);
    if (c.j && c.j.token) {
      const a = await api("POST", "acao", {id:"conferencia-" + Date.now(), data:hoje, tarefa:wd + "-t1", tipo:"registrar", em:Date.now()}, c.j.token); ver(a.st === 200, "Registrar atividade", a.st === 200 ? "" : `resposta ${a.st} ${(a.j && a.j.erro) || ""}`);
      const q = await api("GET", `estado?data=${hoje}`, undefined, c.j.token), reg = q.j && q.j.dia && q.j.dia.tarefas && q.j.dia.tarefas[wd + "-t1"]; ver(!!reg && !!reg.status && reg.status !== "pendente", "Ler o registro gravado", reg ? reg.status : "não veio");
      const l = await api("POST", "entrar", {casa:c.j.casa, usuario:c.j.eu.id, pin}); ver(l.st === 200 && !!l.j.token, "Entrar com PIN", l.st === 200 ? "" : `resposta ${l.st}`);
      const w = await api("POST", "entrar", {casa:c.j.casa, usuario:c.j.eu.id, pin:pin === "111222" ? "111223" : "111222"}); ver(w.st >= 400 && w.st < 500, "Recusar PIN errado", `resposta ${w.st}`);
    }
  }
}
await fim(ruins ? 1 : 0);
