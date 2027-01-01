// Espera o Netlify montar a prévia de um código e diz se deu certo: node ferramentas/previa.mjs <sha> [segundos]
// As prévias pedem entrada no Netlify (proteção do projeto), por isso o GitHub confere a montagem, e quem publica confere a tela.
import {execFileSync} from "node:child_process";
const sha = process.argv[2], ate = Date.now() + (Number(process.argv[3]) || 600)*1000, repo = process.env.GITHUB_REPOSITORY || "organizergisele-a11y/ROTINAGERAL"; if (!/^[0-9a-f]{7,40}$/.test(sha || "")) { console.error("Diga o código (sha)."); process.exit(2); }
const le = () => { try { return JSON.parse(execFileSync("gh", ["api", `repos/${repo}/commits/${sha}/status`], {encoding:"utf8", stdio:["ignore", "pipe", "ignore"]})).statuses.find(s => /^netlify\/.+\/deploy-preview$/.test(s.context)); } catch(e) { return null; } };
let s; while (Date.now() < ate) { s = le(); if (s && s.state !== "pending") break; await new Promise(r => setTimeout(r, 10000)); }
const ok = !!s && s.state === "success"; console.log(ok ? `Prévia montada: ${s.target_url}` : s ? `A prévia não foi montada (${s.state}): ${s.description}. ${s.target_url}` : "O Netlify não informou a prévia no tempo esperado."); process.exit(ok ? 0 : 1);
