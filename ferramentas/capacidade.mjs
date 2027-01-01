// Lê a cor do nível de capacidade no endereço público de saúde e abre, troca ou encerra o aviso no GitHub.
//   node ferramentas/capacidade.mjs https://rotinageral.netlify.app
// O repositório é público: o aviso diz só a cor. Os números e os motivos ficam no painel da gestão, para quem administra.
import {execFileSync} from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import {fileURLToPath} from "node:url";
const base = (process.argv[2] || "").replace(/\/?$/, "/"), aqui = path.dirname(fileURLToPath(import.meta.url)); if (!/^https?:\/\//.test(base)) { console.error("Diga o endereço: node ferramentas/capacidade.mjs https://…"); process.exit(2); }
const AVISOS = {laranja:"Capacidade em nível laranja", vermelho:"Capacidade em nível vermelho", parada:"Rotina automática da plataforma parada"};
const TEXTO = {laranja:"Planeje a expansão ou a otimização. Abra o painel da gestão, em Capacidade, para ver o motivo.", vermelho:"Precisa de avaliação agora. Abra o painel da gestão, em Capacidade, para ver o motivo.", parada:"A soma do consumo e as cópias automáticas não rodam há mais de um dia."};
let cor; try { const r = await fetch(base + "api/saude", {cache:"no-store", signal:AbortSignal.timeout(20000)}); cor = (await r.json()).capacidade; } catch(e) { console.log("Sem resposta do site: quem avisa disso é a conferência de disponibilidade."); process.exit(0); }
if (!["verde", "amarelo", "laranja", "vermelho", "parada"].includes(cor)) { console.log(`Nível ainda não disponível (${cor || "não informado"}). Nenhum aviso foi mudado.`); process.exit(0); }
const arq = path.join(os.tmpdir(), `capacidade-${process.pid}.md`), chama = (...a) => execFileSync(process.execPath, [process.env.ALERTA || path.join(aqui, "alerta.mjs"), ...a], {encoding:"utf8"}).trim();
for (const [n, titulo] of Object.entries(AVISOS)) { if (n === cor) { fs.writeFileSync(arq, TEXTO[n] + "\n"); console.log(`${titulo}: ${chama("abrir", titulo, arq)}`); fs.rmSync(arq, {force:true}); } else chama("resolver", titulo); }
console.log("Nível de capacidade: " + cor);
