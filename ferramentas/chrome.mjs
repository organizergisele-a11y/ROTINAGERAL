// Controla o Chrome instalado (sem dependências), pelo protocolo de depuração: abrir, clicar, digitar, fotografar.
import {spawn} from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const LOCAIS = [process.env.CHROME, process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean);
const ESPERA = Number(process.env.ESPERA) || 5000;
export const espera = ms => new Promise(r => setTimeout(r, ms));
export async function abrirChrome(){
  const exe = LOCAIS.find(f => fs.existsSync(f)); if (!exe) throw new Error("Chrome não encontrado. Defina a variável CHROME com o caminho do programa.");
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "rotina-teste-"));
  const proc = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "--disable-extensions",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--force-device-scale-factor=1", ...(process.env.CI ? ["--no-sandbox", "--disable-dev-shm-usage"] : []), "about:blank"], {stdio:"ignore"});
  const arq = path.join(perfil, "DevToolsActivePort"); let porta, rota;
  for (let i = 0; i < 300 && !rota; i++) { try { [porta, rota] = fs.readFileSync(arq, "utf8").trim().split("\n"); } catch(e) {} if (!rota) await espera(100); }
  if (!rota) throw new Error("o Chrome não abriu a porta de controle");
  const ws = new WebSocket(`ws://127.0.0.1:${porta}${rota}`); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let seq = 0; const pend = new Map(), ouvintes = new Set();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } else if (m.method) ouvintes.forEach(f => f(m)); };
  const enviar = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++seq; pend.set(id, {ok, no}); ws.send(JSON.stringify({id, method, params, sessionId})); });

  /* cada "aparelho" é um navegador separado: memória, sessão e tamanho de tela próprios */
  async function aparelho({largura = 1366, altura = 860, celular = false, escuro = false, nome = ""} = {}){
    const {browserContextId} = await enviar("Target.createBrowserContext"), {targetId} = await enviar("Target.createTarget", {url:"about:blank", browserContextId}), {sessionId} = await enviar("Target.attachToTarget", {targetId, flatten:true});
    const cmd = (m, p) => enviar(m, p, sessionId), erros = [], rede = [], toques = new Set();
    const ouvir = m => { if (m.sessionId !== sessionId) return;
      if (m.method === "Runtime.exceptionThrown") erros.push("exceção: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") erros.push("console: " + m.params.args.map(a => a.value ?? a.description ?? "").join(" "));
      if (m.method === "Log.entryAdded" && ["security", "violation"].includes(m.params.entry.source)) erros.push("segurança: " + m.params.entry.text);
      if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && /Content Security|Refused/i.test(m.params.entry.text)) erros.push("política: " + m.params.entry.text);
      if (m.method === "Page.javascriptDialogOpening") { erros.push("janela do navegador: " + m.params.message); cmd("Page.handleJavaScriptDialog", {accept:true}); }
      if (m.method === "Runtime.bindingCalled" && m.params.name === "__tocou") toques.add(m.params.payload);
      if (m.method === "Network.requestWillBeSent") rede.push(m.params.request.method + " " + m.params.request.url); };
    ouvintes.add(ouvir);
    for (const d of ["Page", "Runtime", "Log", "Network"]) await cmd(d + ".enable");
    await cmd("Emulation.setFocusEmulationEnabled", {enabled:true});
    await enviar("Browser.grantPermissions", {permissions:["clipboardReadWrite", "clipboardSanitizedWrite"], browserContextId}).catch(() => {});
    const tela = async (l, a, cel = celular) => { await cmd("Emulation.setDeviceMetricsOverride", {width:l, height:a, deviceScaleFactor:1, mobile:cel}); await cmd("Emulation.setTouchEmulationEnabled", {enabled:cel, maxTouchPoints:cel ? 5 : 1}); };
    await tela(largura, altura);
    if (celular) await cmd("Emulation.setUserAgentOverride", {userAgent:"Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36", platform:"Linux armv81"});
    const tema = esc => cmd("Emulation.setEmulatedMedia", {features:[{name:"prefers-color-scheme", value:esc ? "dark" : "light"}, {name:"prefers-reduced-motion", value:"no-preference"}]}); await tema(escuro);
    const avaliar = async expr => { const r = await cmd("Runtime.evaluate", {expression:expr, awaitPromise:true, returnByValue:true, userGesture:true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const ate = async (expr, oque = expr, ms = ESPERA) => { const fim = Date.now() + ms; let v, err; while (Date.now() < fim) { try { v = await avaliar(expr); err = null; if (v) return v; } catch(e) { err = e; } await espera(60); } throw new Error(`esperei ${ms/1000}s por: ${oque}${err ? " · " + err.message.split("\n")[0] : ""}`); };
    const ir = async url => { const ok = new Promise(f => { const g = m => { if (m.sessionId === sessionId && m.method === "Page.loadEventFired") { ouvintes.delete(g); f(); } }; ouvintes.add(g); }); const r = await cmd("Page.navigate", {url}); if (r.errorText) throw new Error("não abriu " + url + ": " + r.errorText); if (r.loaderId) await ok; else await espera(120); };
    const recarregar = async () => { const ok = new Promise(f => { const g = m => { if (m.sessionId === sessionId && m.method === "Page.loadEventFired") { ouvintes.delete(g); f(); } }; ouvintes.add(g); }); await cmd("Page.reload", {}); await ok; };
    // toque de verdade: leva o elemento para a tela, confere se nada o cobre e clica na posição
    const clicar = async (sel, {texto} = {}) => {
      const achar = `(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }; const topo = [...document.querySelectorAll(".camada:not(.sai)")].pop(); const l = [...(topo || document).querySelectorAll(${JSON.stringify(sel)})].concat(topo ? [...document.querySelectorAll("#toasts " + ${JSON.stringify(sel)}.split(",").join(",#toasts "))] : []); return l.find(e => vis(e) && !e.disabled ${texto ? `&& e.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(texto)})` : ""}); })()`;
      await ate(`!!${achar}`, `botão ${sel}${texto ? ` "${texto}"` : ""}`);
      let p; for (let i = 0; i < 6; i++) { // a tela pode se redesenhar no meio do toque: confere de novo antes de acusar
      p = await avaliar(`(async () => { const e = ${achar}; if (!e) return {livre:false, quem:"sumiu da tela"}; const r0 = e.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 190) e.scrollIntoView({block:"center", behavior:"instant"}); let a, b = e.getBoundingClientRect(); for (let i = 0; i < 40; i++) { a = b; await new Promise(r => setTimeout(r, 25)); b = e.getBoundingClientRect(); if (Math.abs(a.top - b.top) < .5 && Math.abs(a.left - b.left) < .5) break; } const x = b.left + b.width/2, y = b.top + Math.min(b.height/2, 300), t = document.elementFromPoint(x, y); return {x, y, livre:!!t && (e === t || e.contains(t) || t.contains(e)), quem:t ? t.outerHTML.slice(0, 140) : "fora da tela"}; })()`); if (p.livre) break; await espera(150); }
      if (!p.livre) throw new Error(`o botão ${sel}${texto ? ` "${texto}"` : ""} está coberto por: ${p.quem}`);
      if (celular) { await cmd("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[{x:p.x, y:p.y}]}); await cmd("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]}); }
      else { await cmd("Input.dispatchMouseEvent", {type:"mouseMoved", x:p.x, y:p.y}); await cmd("Input.dispatchMouseEvent", {type:"mousePressed", x:p.x, y:p.y, button:"left", clickCount:1}); await cmd("Input.dispatchMouseEvent", {type:"mouseReleased", x:p.x, y:p.y, button:"left", clickCount:1}); }
      await espera(60);
    };
    const digitar = async (sel, txt) => { await ate(`!!document.querySelector(${JSON.stringify(sel)})`, "campo " + sel); await avaliar(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({block:"center", behavior:"instant"}); e.focus(); if (e.select) e.select(); })()`); await cmd("Input.insertText", {text:txt}); await espera(30); };
    const escolher = (sel, v) => avaliar(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event("input", {bubbles:true})); e.dispatchEvent(new Event("change", {bubbles:true})); return e.value; })()`);
    const tecla = async (key, {ctrl = false, shift = false} = {}) => { const esp = {Enter:13, Escape:27, Tab:9, ArrowDown:40, ArrowUp:38, ArrowLeft:37, ArrowRight:39}, p = {key, code:esp[key] ? key : "Key" + key.toUpperCase(), windowsVirtualKeyCode:esp[key] || key.toUpperCase().charCodeAt(0), modifiers:(ctrl ? 2 : 0) + (shift ? 8 : 0)}; await cmd("Input.dispatchKeyEvent", {type:"keyDown", ...p, ...(key.length === 1 && !ctrl ? {text:key} : key === "Enter" ? {text:"\r"} : {})}); await cmd("Input.dispatchKeyEvent", {type:"keyUp", ...p}); await espera(60); };
    const arquivo = async (sel, caminho) => { const {result} = await cmd("Runtime.evaluate", {expression:`document.querySelector(${JSON.stringify(sel)})`}); await cmd("DOM.setFileInputFiles", {files:[path.resolve(caminho)], objectId:result.objectId}); };
    // botão que abre a escolha de arquivo: intercepta a janela e entrega o arquivo de teste
    const escolherArquivo = async (sel, caminho, op) => { await cmd("Page.setInterceptFileChooserDialog", {enabled:true}); const ev = new Promise((ok, no) => { const t = setTimeout(() => { ouvintes.delete(g); no(new Error("a janela de arquivo não abriu: " + sel)); }, 6000); const g = m => { if (m.sessionId === sessionId && m.method === "Page.fileChooserOpened") { clearTimeout(t); ouvintes.delete(g); ok(m.params.backendNodeId); } }; ouvintes.add(g); }); ev.catch(() => {}); await clicar(sel, op); await cmd("DOM.setFileInputFiles", {files:[path.resolve(caminho)], backendNodeId:await ev}); await cmd("Page.setInterceptFileChooserDialog", {enabled:false}); await espera(80); };
    // pasta onde caem os arquivos baixados por este aparelho
    const baixados = fs.mkdtempSync(path.join(perfil, "baixados-")); await enviar("Browser.setDownloadBehavior", {behavior:"allow", browserContextId, downloadPath:baixados});
    const baixar = async (sel, op) => { for (const f of fs.readdirSync(baixados)) { fs.mkdirSync(path.join(baixados, "lidos"), {recursive:true}); if (f !== "lidos") fs.renameSync(path.join(baixados, f), path.join(baixados, "lidos", f)); } await clicar(sel, op); for (let i = 0; i < 130; i++) { const n = fs.readdirSync(baixados).find(f => f !== "lidos" && !/\.(crdownload|tmp)$/.test(f) && !f.startsWith(".")); if (n) { await espera(60); return {nome:n, caminho:path.join(baixados, n), texto:fs.readFileSync(path.join(baixados, n), "utf8")}; } await espera(60); } throw new Error("nenhum arquivo foi baixado por " + sel); };
    const foto = async (arq, {inteira = false} = {}) => { const p = {format:"png", captureBeyondViewport:inteira}; if (inteira) { const {cssContentSize:c} = await cmd("Page.getLayoutMetrics"); p.clip = {x:0, y:0, width:c.width, height:Math.min(c.height, 6000), scale:1}; } fs.mkdirSync(path.dirname(arq), {recursive:true}); fs.writeFileSync(arq, Buffer.from((await cmd("Page.captureScreenshot", p)).data, "base64")); };
    const semRede = v => cmd("Network.emulateNetworkConditions", {offline:v, latency:0, downloadThroughput:-1, uploadThroughput:-1});
    const fechar = async () => { ouvintes.delete(ouvir); await enviar("Target.disposeBrowserContext", {browserContextId}).catch(() => {}); };
    return {nome, celular, cmd, avaliar, ate, ir, recarregar, clicar, digitar, escolher, tecla, arquivo, escolherArquivo, baixar, foto, semRede, tela, tema, fechar, erros, rede, toques};
  }
  async function fechar(){ try { await enviar("Browser.close"); } catch(e) {} try { ws.close(); } catch(e) {} await espera(500); try { proc.kill(); } catch(e) {} try { fs.rmSync(perfil, {recursive:true, force:true, maxRetries:5, retryDelay:200}); } catch(e) {} }
  return {aparelho, fechar};
}
