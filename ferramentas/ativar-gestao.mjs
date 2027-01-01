// Cria um código novo para o primeiro acesso ao painel da gestão. Só o resumo criptográfico entra no repositório.
//   node ferramentas/ativar-gestao.mjs producao|previa <pasta fora do repositório>
// O link é gravado num arquivo dessa pasta e nunca aparece na tela. Vale uma vez, depois de publicado.
import crypto from "node:crypto"; import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
const [, , ambiente, pasta] = process.argv, raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), arq = process.env.ATIVACAO_ARQ || path.join(raiz, "netlify/functions/lib/ativacao.mjs");
if (!["producao", "previa"].includes(ambiente) || !pasta || !fs.existsSync(pasta)) { console.error("Uso: ativar-gestao.mjs producao|previa <pasta que já existe>"); process.exit(2); }
if (!path.relative(raiz, path.resolve(pasta)).startsWith("..")) { console.error("Escolha uma pasta fora do repositório: o que está nele é público."); process.exit(2); }
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", codigo = [...crypto.randomBytes(32)].map(x => ALPHA[x % 32]).join(""), s = fs.readFileSync(arq, "utf8"), novo = s.replace(new RegExp(`(\\n  ${ambiente}: ")[a-f0-9]*(")`), (_, a, b) => a + crypto.createHash("sha256").update(codigo).digest("hex") + b);
if (novo === s) { console.error("Não encontrei o lugar do código em " + arq); process.exit(1); }
const destino = path.join(pasta, ambiente === "producao" ? "ATIVAR O PAINEL DA GESTAO.txt" : "ativar-previa.txt"), site = ambiente === "producao" ? "https://rotinageral.netlify.app" : "(endereço da prévia)";
fs.writeFileSync(destino, `PAINEL DA GESTÃO ROTINA GERAL\r\n\r\n1. Abra este link no navegador que você usa:\r\n   ${site}/gestor/#ativar/${codigo}\r\n2. Escreva o seu nome.\r\n3. Guarde a chave de acesso que aparecer. Ela é o que abre o painel em outro aparelho.\r\n\r\nO link vale uma vez. Não envie a ninguém. Depois de ativar, este arquivo pode ser apagado.\r\n`);
fs.writeFileSync(arq, novo); console.log(`Código novo (${ambiente}) guardado em ${destino}. Passa a valer na próxima publicação.`);
