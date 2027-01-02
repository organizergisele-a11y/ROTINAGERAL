/* ---------- fotografias: compressão, fila local (IndexedDB) e exibição autenticada ---------- */
const idb = (() => {
  let p;
  const open = () => p ||= new Promise((res, rej) => { const r = indexedDB.open("rotina-geral", 1); r.onupgradeneeded = () => r.result.createObjectStore("fotos"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("fotos", mode); const q = fn(t.objectStore("fotos")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  return {put:(k, v) => tx("readwrite", s => s.put(v, k)), get:k => tx("readonly", s => s.get(k)), del:k => tx("readwrite", s => s.delete(k)).catch(() => {})};
})();
function loadImg(file){ return new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error("imagem")); }; i.src = u; }); }
async function compress(file, max, q){
  const img = await loadImg(file), s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("imagem")), "image/jpeg", q));
}
const PH = {};
// fotografia da Central de Instruções: a mesma identificação nunca muda de imagem, então fica guardada no aparelho
async function fotoCentral(id){ const k = "midia_" + id; let b = await idb.get(k).catch(() => null); if (!b) { b = await call("GET", "/midia?id=" + encodeURIComponent(id), undefined, {blob:true}); idb.put(k, b).catch(() => {}); } return b; }
// enquadramento padrão: a imagem inteira, centralizada, em um quadrado de fundo branco
async function quadrar(file, lado = 640){ const img = await loadImg(file), s = Math.min(lado*.94/img.width, lado*.94/img.height), c = document.createElement("canvas"); c.width = c.height = lado; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, lado, lado); x.imageSmoothingQuality = "high"; x.drawImage(img, (lado - img.width*s)/2, (lado - img.height*s)/2, img.width*s, img.height*s); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("imagem")), "image/jpeg", .85)); }
async function photoURL(f){
  const k = f.midia ? "M" + f.midia : f.local ? "L" + f.local : f.id;
  if (PH[k]) return PH[k];
  const blob = f.midia ? await fotoCentral(f.midia) : f.local ? await idb.get(f.local) : await call("GET", `/foto?id=${encodeURIComponent(f.id)}&data=${f.data}`, undefined, {blob:true});
  if (!blob) throw new Error("foto");
  return (PH[k] = URL.createObjectURL(blob));
}
function hydratePhotos(root = document){
  $$("img[data-ph]:not([src])", root).forEach(async img => {
    try { img.src = await photoURL(JSON.parse(img.dataset.ph)); img.parentElement && img.parentElement.classList.remove("osso"); }
    catch(e){ if (img.isConnected) img.replaceWith(Object.assign(document.createElement("span"), {className:"foto-x", textContent:"Foto indisponível"})); }
  });
}
async function takePhoto(file, origem){
  const tgt = S.photoTarget; S.photoTarget = null;
  if (!file || !tgt) return;
  try {
    const blob = await compress(file, 1600, 0.75);
    const key = "f_" + uuid();
    await idb.put(key, blob);
    enqueue({tipo:"foto", data:tgt.data, tarefa:tgt.tarefa, fotoTipo:tgt.tipo, origem, key});
    toast(`Foto do ${tgt.tipo} guardada` + (S.online ? "" : ". Será enviada quando houver internet"), {tipo:"ok"});
  } catch(e) { toast("Não foi possível processar a foto. Tente novamente.", {tipo:"erro"}); }
}
$("#camin").addEventListener("change", e => { takePhoto(e.target.files[0], "camera"); e.target.value = ""; });
$("#galin").addEventListener("change", e => { takePhoto(e.target.files[0], "galeria"); e.target.value = ""; });
function photoCell(f){
  const ph = esc(JSON.stringify(f.local ? {local:f.local} : {id:f.id, data:f.data}));
  return `<figure class="foto" data-k="ft${esc(f.local || f.id)}"><button class="osso" data-act="ver-foto" data-ph="${ph}" aria-label="Ampliar a foto do ${esc(f.tipo)}"><img data-ph="${ph}" alt="Foto do ${esc(f.tipo)}"></button>
    <figcaption>${f.pend ? "Aguardando envio" : esc(dhm(f.em))} · ${f.origem === "galeria" ? "galeria" : "câmera"}${f.nome ? " · " + esc(f.nome) : ""}
    ${f.reuso ? `<span class="erro-c">${icon("alert","p")}Esta imagem já foi enviada em outra atividade (${esc(f.reuso.nome || f.reuso.tarefa)}, ${esc(dm(f.reuso.data))}).</span>` : ""}</figcaption></figure>`;
}
