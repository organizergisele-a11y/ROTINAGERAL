/* ROTINA GERAL · service worker: abre sem internet e com conexão ruim.
   Nunca interfere na API: os registros são enviados pelo próprio aplicativo. */
const CACHE = "rotina-geral-__VERSAO__-__CODIGO__";
const ARQUIVOS = ["./", "./manifest.webmanifest", "./marca-ouro.png", "./marca-ouro-simbolo.png", "./icone-ouro-192.png", "./icone-ouro-512.png", "./icone-ouro-recorte-512.png", "./apple-touch-icon.png", "./favicon-ouro-32.png",
  "./produto-lysoform-liquido.webp", "./produto-lysoform-aerossol.webp", "./produto-cif-cremoso.webp", "./produto-percarbonato.webp"];
const ESPERA = 3500; // rede lenta: depois disso abre a cópia guardada (e a nova chega para a próxima vez)

self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  // "reload": busca do servidor, sem aproveitar cópias velhas do navegador; se faltar um arquivo, a instalação não vale
  await Promise.all(ARQUIVOS.map(async u => { const r = await fetch(new Request(u, {cache:"reload"})); if (!r.ok) throw new Error(u + " " + r.status); await c.put(u, r); }));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("rotina-geral") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const raiz = new URL("./", location).pathname;
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(raiz)) return;
  const p = u.pathname.slice(raiz.length);
  if (p.startsWith("api/") || p === "versao.json" || p === "sw.js") return;
  if (req.mode === "navigate") { if (p === "" || p === "index.html") e.respondWith(pagina(e)); return; }
  e.respondWith((async () => {
    const c = await caches.open(CACHE), tem = await c.match(req, {ignoreSearch:true}); if (tem) return tem;
    return fetch(req);
  })());
});
// rede primeiro, para receber as atualizações; só uma página que carregou certo vira a cópia guardada
async function pagina(e){
  const c = await caches.open(CACHE);
  const rede = fetch(e.request).then(async r => { if (r.ok && !r.redirected && /text\/html/.test(r.headers.get("content-type") || "")) await c.put("./", r.clone()); return r; });
  e.waitUntil(rede.catch(() => {}));
  const guardada = async () => (await c.match("./")) || null;
  let t; const limite = new Promise(ok => { t = setTimeout(() => ok("demorou"), ESPERA); });
  try {
    const r = await Promise.race([rede, limite]); clearTimeout(t);
    if (r === "demorou") return (await guardada()) || rede;
    if (r.status >= 500) return (await guardada()) || r;
    return r;
  } catch(err) { clearTimeout(t); const g = await guardada(); if (g) return g; throw err; }
}
