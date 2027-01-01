// Abre ou encerra um aviso (issue) no GitHub, sem repetir: node ferramentas/alerta.mjs abrir|resolver "Título" [arquivo com detalhes]
// Usa o gh, que já vem nas máquinas do GitHub Actions. Quem acompanha o repositório recebe o aviso por e-mail do próprio GitHub.
import {execFileSync} from "node:child_process"; import fs from "node:fs";
const [, , acao, titulo, arq] = process.argv, gh = (...a) => execFileSync("gh", a, {encoding:"utf8"}).trim();
if (!["abrir", "resolver"].includes(acao) || !titulo) { console.error("Uso: alerta.mjs abrir|resolver \"Título\" [arquivo]"); process.exit(2); }
const det = arq && fs.existsSync(arq) ? fs.readFileSync(arq, "utf8").slice(0, 20000) : "", quando = new Intl.DateTimeFormat("pt-BR", {timeZone:"America/Sao_Paulo", dateStyle:"short", timeStyle:"short"}).format(new Date());
const exec = process.env.GITHUB_RUN_ID ? `\n\n[Ver a execução](${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID})` : "";
const abertos = JSON.parse(gh("issue", "list", "--state", "open", "--label", "alerta", "--limit", "50", "--json", "number,title,updatedAt")).filter(i => i.title === titulo);
if (acao === "abrir") {
  if (!abertos.length) { try { gh("label", "create", "alerta", "--color", "B4492B", "--description", "Aviso automático"); } catch(e) {} console.log(gh("issue", "create", "--title", titulo, "--label", "alerta", "--body", `Detectado em ${quando}.\n\n${det}${exec}`)); }
  else if (Date.now() - Date.parse(abertos[0].updatedAt) > 20*3600e3) { gh("issue", "comment", String(abertos[0].number), "--body", `Continua em ${quando}.\n\n${det}${exec}`); console.log("Aviso atualizado."); }
  else console.log("Já existe um aviso aberto.");
} else { for (const i of abertos) gh("issue", "close", String(i.number), "--comment", `Resolvido: a conferência de ${quando} passou.${exec}`); console.log(abertos.length ? "Aviso encerrado." : "Nenhum aviso aberto."); }
