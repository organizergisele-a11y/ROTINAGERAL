// Volta o site para a última publicação estável no Netlify (imediato, sem gastar créditos e sem mexer nos dados).
// Precisa da chave NETLIFY_TOKEN guardada nos segredos do GitHub ou no ambiente; sem ela, explica o caminho pelo painel e sai com 2.
//   node ferramentas/recuperar.mjs            volta para a anterior compatível
//   node ferramentas/recuperar.mjs --ver      só mostra para qual voltaria
// Regra de segurança: só volta sozinho dentro da mesma linha de versão (4.x para 4.x), porque os dados são lidos igualmente por elas.
const token = process.env.NETLIFY_TOKEN || "", site = process.env.NETLIFY_SITE || "rotinageral.netlify.app", api = process.env.NETLIFY_API || "https://api.netlify.com/api/v1", endereco = process.env.NETLIFY_ENDERECO || (id => `https://${id}--${site}`);
const permalink = id => typeof endereco === "function" ? endereco(id) : endereco.replace("{id}", id);
if (!token) { console.log("Sem a chave NETLIFY_TOKEN não dá para voltar sozinho.\nPelo painel: Netlify → rotinageral → Deploys → abra a última publicação boa → Publish deploy. É imediato e não gasta créditos."); process.exit(2); }
const pede = async (m, c) => { const r = await fetch(api + c, {method:m, headers:{Authorization:"Bearer " + token}, signal:AbortSignal.timeout(30000)}); if (!r.ok) throw new Error(`o Netlify respondeu ${r.status} em ${c.replace(site, "…")}`); return r.json(); };
const versaoDe = async id => { try { const r = await fetch(permalink(id) + "/versao.json", {signal:AbortSignal.timeout(15000)}); return r.ok ? (await r.json()).versao : null; } catch(e) { return null; } };
const sair = async cod => { await new Promise(r => setTimeout(r, 200)); process.exit(cod); }; // a pausa evita uma falha do Node no Windows
try {
  const atual = (await pede("GET", `/sites/${site}`)).published_deploy, lista = await pede("GET", `/sites/${site}/deploys?per_page=50`);
  if (!atual) throw new Error("não encontrei a publicação atual");
  const vAtual = await versaoDe(atual.id), linha = v => String(v || "").split(".")[0]; if (!vAtual) throw new Error("não consegui ler a versão que está no ar");
  const antes = lista.filter(d => d.context === "production" && d.state === "ready" && d.id !== atual.id && d.created_at < atual.created_at).sort((a, b) => a.created_at < b.created_at ? 1 : -1);
  let alvo = null, vAlvo = null; for (const d of antes) { const v = await versaoDe(d.id); if (v && linha(v) === linha(vAtual)) { alvo = d; vAlvo = v; break; } }
  if (!alvo) { console.log(`No ar: ${vAtual}. Não há publicação anterior da mesma linha de versão; a volta precisa de decisão de uma pessoa (veja docs/recuperacao.md).`); await sair(4); }
  console.log(`No ar: ${vAtual} (${atual.id}). Última estável compatível: ${vAlvo} (${alvo.id}).`);
  if (process.argv.includes("--ver")) await sair(0);
  await pede("POST", `/sites/${site}/deploys/${alvo.id}/restore`); console.log(`Pronto: o site voltou para ${vAlvo}.`); await sair(0);
} catch(e) { console.log("Não foi possível voltar: " + e.message); await sair(1); }
