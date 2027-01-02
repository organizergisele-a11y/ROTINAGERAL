// Servidor local de teste: a pasta "dist" + a API de verdade com armazenamento só na memória (some ao fechar).
//   node ferramentas/servidor.mjs dist [porta]          (porta padrão 8765)
// Aplica os cabeçalhos do netlify.toml, como o Netlify faz. Para simular falhas:
//   /__offline?v=1 derruba a conexão da API (v=2: derruba tudo) · /__falha?v=1 deixa o armazenamento fora do ar · /__arquivos?pasta=... troca a pasta (v=0 desfaz)
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import {fileURLToPath, pathToFileURL} from "node:url"; import {copiarFuncoes} from "../testes/api/copiar.mjs";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const T = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".png":"image/png",".webmanifest":"application/manifest+json",".txt":"text/plain; charset=utf-8"};
// leitura simples dos blocos [[headers]] do netlify.toml
function cabecalhos(){
  const out = []; let b = null;
  for (const l of fs.readFileSync(path.join(aqui, "../netlify.toml"), "utf8").split(/\r?\n/)) {
    if (/^\[\[headers\]\]/.test(l)) out.push(b = {for:"", v:{}}); else if (/^\[(?!\[)/.test(l)) b = null;
    const m = b && /^\s*([\w-]+)\s*=\s*"(.*)"\s*$/.exec(l); if (m) m[1] === "for" ? b.for = m[2] : b.v[m[1]] = m[2];
  }
  return p => Object.assign({}, ...out.filter(x => x.for === p || (x.for.endsWith("*") && p.startsWith(x.for.slice(0, -1)))).map(x => x.v));
}
export async function servir(pasta = "dist", porta = 0, {api, gestor} = {}){
  let raiz = path.resolve(pasta), semNada = false; const de = cabecalhos();
  const funcao = async f => import(pathToFileURL(path.join(aqui, "../testes/api", f)));
  if (!api) { copiarFuncoes(); api = (await funcao("api.mjs")).default; gestor ||= (await funcao("gestor.mjs")).default; }
  const simular = (oque, v) => { if (oque === "offline") { globalThis.__OFFLINE__ = v > 0; semNada = v === 2; } if (oque === "falha") globalThis.__BLOBS_FALHA__ = !!v; if (oque === "disputa") globalThis.__DISPUTA__ = v || ""; if (oque === "arquivos") raiz = path.resolve(v || pasta); };
  const s = http.createServer(async (q, r) => {
    const u = new URL(q.url, "http://" + (q.headers.host || "x"));
    if (u.pathname === "/gestor") { r.writeHead(301, {Location:"/gestor/"}); return r.end(); }
    if (u.pathname.startsWith("/api/") || (gestor && u.pathname.startsWith("/gestor-api/"))) {
      if (globalThis.__OFFLINE__) { r.destroy(); return; }
      const partes = []; for await (const c of q) partes.push(c);
      const resp = await (u.pathname.startsWith("/api/") ? api : gestor)(new Request(u, {method:q.method, headers:q.headers, body:["GET", "HEAD"].includes(q.method) ? undefined : Buffer.concat(partes)}));
      r.writeHead(resp.status, Object.fromEntries(resp.headers)); return r.end(Buffer.from(await resp.arrayBuffer()));
    }
    const v = u.searchParams.get("v");
    if (u.pathname === "/__offline") { simular("offline", Number(v)); return r.end("ok"); }
    if (u.pathname === "/__falha") { simular("falha", v === "1"); return r.end("ok"); }
    if (u.pathname === "/__arquivos") { simular("arquivos", u.searchParams.get("pasta")); return r.end("ok"); }
    const cab = {"Cache-Control":"public, max-age=0, must-revalidate", ...de(u.pathname)}, nao = () => { r.writeHead(404, {...cab, "Content-Type":T[".html"]}); r.end("<!doctype html><title>Página não encontrada</title><h1>Página não encontrada</h1>"); };
    if (semNada) { r.destroy(); return; }
    let p; try { p = decodeURIComponent(u.pathname); } catch { return nao(); }
    const arq = path.join(raiz, p.endsWith("/") ? p + "index.html" : p); if (!arq.startsWith(raiz)) return nao();
    fs.readFile(arq, (e, b) => { if (e) return nao(); r.writeHead(200, {...cab, "Content-Type":T[path.extname(arq)] || "application/octet-stream"}); r.end(b); });
  });
  s.keepAliveTimeout = 120000;
  await new Promise(ok => s.listen(porta, "127.0.0.1", ok));
  return {simular, url:`http://localhost:${s.address().port}/`, fechar:() => { s.closeAllConnections(); s.close(); }};
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const s = await servir(process.argv[2] || "dist", Number(process.argv[3]) || 8765); console.log("Aberto em " + s.url); }
