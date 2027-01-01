// Lê do CHANGELOG.md o que mudou em uma versão: node ferramentas/notas.mjs [versão]. Sai com 1 se a versão não estiver registrada.
import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), v = process.argv[2] || JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")).version;
const partes = fs.readFileSync(path.join(raiz, "CHANGELOG.md"), "utf8").replace(/\r\n/g, "\n").split(/^## /m).slice(1), p = partes.find(x => x.startsWith(`${v} `) || x.startsWith(`${v}\n`));
if (!p || p.split("\n").slice(1).join("").trim().length < 20) { console.error(`A versão ${v} não está registrada no CHANGELOG.md.`); process.exit(1); }
console.log(p.split("\n").slice(1).join("\n").trim());
