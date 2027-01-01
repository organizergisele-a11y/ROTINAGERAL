// Registra a versão que está no ar como "release" do GitHub: data, código, testes, publicação, link e o que mudou.
// Roda no GitHub Actions depois da conferência do site. Se a versão já existe (só mudou uma dependência), acrescenta a republicação.
import {execFileSync} from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), gh = (...a) => execFileSync("gh", a, {encoding:"utf8"}).trim(), tenta = (...a) => { try { return gh(...a); } catch(e) { return ""; } };
const sha = process.env.GITHUB_SHA || execFileSync("git", ["rev-parse", "HEAD"], {cwd:raiz, encoding:"utf8"}).trim(), repo = process.env.GITHUB_REPOSITORY, site = process.env.SITE, v = JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")).version;
const quando = new Intl.DateTimeFormat("pt-BR", {timeZone:"America/Sao_Paulo", dateStyle:"short", timeStyle:"short"}).format(new Date());
// resultado dos testes: lido do pedido de alteração que trouxe este código, nunca presumido
const pr = JSON.parse(tenta("api", `repos/${repo}/commits/${sha}/pulls`) || "[]").find(p => p.merged_at), check = pr && JSON.parse(tenta("api", `repos/${repo}/commits/${pr.head.sha}/check-runs?check_name=Tudo%20certo`) || "{}"), res = check && check.check_runs && check.check_runs[0] && check.check_runs[0].conclusion;
const testes = pr ? (res === "success" ? `aprovados em #${pr.number}` : `resultado "${res || "não encontrado"}" em #${pr.number}`) : "sem pedido de alteração associado";
const linha = `| ${quando} | \`${sha.slice(0, 7)}\` | ${testes} | no ar e conferida | ${site} |`, tabela = `| Publicada em | Código | Testes | Publicação | Link |\n|---|---|---|---|---|\n`;
const notas = execFileSync(process.execPath, [path.join(raiz, "ferramentas/notas.mjs"), v], {encoding:"utf8"}).trim(), antiga = tenta("release", "view", "v" + v, "--json", "body", "--jq", ".body"), arq = path.join(raiz, "notas-da-versao.md");
if (antiga.includes(sha.slice(0, 7))) console.log("Esta publicação já está registrada.");
else if (antiga) { fs.writeFileSync(arq, antiga.replace(/(\|---\|---\|---\|---\|---\|\n)/, (m) => m + linha + "\n")); gh("release", "edit", "v" + v, "--notes-file", arq); console.log(`Republicação da ${v} registrada.`); }
else { fs.writeFileSync(arq, `${tabela}${linha}\n\n${notas}\n`); gh("release", "create", "v" + v, "--target", sha, "--title", "Versão " + v, "--notes-file", arq); console.log(`Versão ${v} registrada.`); }
fs.rmSync(arq, {force:true});
