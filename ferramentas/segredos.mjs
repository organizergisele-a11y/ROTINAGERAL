// Procura senhas, chaves e dados pessoais nos arquivos que vão para o GitHub (o repositório é público).
// Mostra só o arquivo, a linha e o tipo: o valor encontrado nunca é escrito na tela.
import {execFileSync} from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
const raiz = process.argv[2] ? path.resolve(process.argv[2]) : path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lista = process.argv[2] ? fs.readdirSync(raiz, {recursive:true}).map(String).filter(f => fs.statSync(path.join(raiz, f)).isFile()) : execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {cwd:raiz, encoding:"utf8"}).split("\0").filter(Boolean);
const REGRAS = [["chave do GitHub", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/], ["chave da Netlify", /\bnf[pcoub]_[A-Za-z0-9]{30,}/], ["chave da Anthropic ou OpenAI", /\bsk-[A-Za-z0-9_-]{24,}/], ["chave da AWS", /\bAKIA[0-9A-Z]{16}\b/], ["chave do Google", /\bAIza[0-9A-Za-z_-]{35}\b/], ["chave do Supabase", /\bsb_secret_[A-Za-z0-9_-]{16,}/], ["token de sessão (JWT)", /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/], ["chave privada", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ["senha ou chave escrita no código", /\b(?:ROTINA_CHAVE|NETLIFY_TOKEN|NETLIFY_AUTH_TOKEN|GH_TOKEN|GITHUB_TOKEN|SERVICE_ROLE\w*)\s*[:=]\s*["'][^"'$\s]{8,}["']/i], ["e-mail pessoal", /\b[A-Za-z0-9._%+-]+@(?!(?:users\.noreply\.github\.com|example\.(?:com|org)|anthropic\.com|x\.test)\b)[A-Za-z0-9-]+\.(?:com|net|org|br|com\.br)\b/], ["CPF", /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/]];
const proibidos = /(^|\/)(\.env(\..*)?|credentials\.json|.*\.(pem|p12|pfx|key)|settings\.local\.json)$/i; let achados = 0;
for (const f of lista) {
  const nome = f.replaceAll("\\", "/"), c = path.join(raiz, f); if (!fs.existsSync(c)) continue;
  if (proibidos.test(nome)) { achados++; console.log(`✗ ${nome}: este tipo de arquivo não pode ir para o GitHub`); continue; }
  const b = fs.readFileSync(c); if (b.includes(0)) continue;
  b.toString("utf8").split("\n").forEach((l, i) => { for (const [n, re] of REGRAS) if (re.test(l) && !(n.startsWith("senha") && /["'][^"']*teste[^"']*["']/i.test(l))) { achados++; console.log(`✗ ${nome}:${i + 1}: parece ${n}`); } });
}
console.log(achados ? `\n${achados} achado(s). Nada deve ser enviado antes de resolver.` : `Nenhum segredo ou dado pessoal em ${lista.length} arquivos.`); process.exit(achados ? 1 : 0);
