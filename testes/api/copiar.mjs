// Leva as funções de verdade para a pasta dos testes, onde "@netlify/blobs" é a simulação em memória. Só regrava o que mudou.
import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
const para = path.dirname(fileURLToPath(import.meta.url)), de = path.join(para, "../../netlify/functions");
export function copiarFuncoes(){ for (const f of fs.readdirSync(de, {recursive:true}).map(String).filter(f => f.endsWith(".mjs"))) { const a = path.join(de, f), b = path.join(para, f); fs.mkdirSync(path.dirname(b), {recursive:true}); if (!fs.existsSync(b) || !fs.readFileSync(b).equals(fs.readFileSync(a))) fs.writeFileSync(b, fs.readFileSync(a)); } }
