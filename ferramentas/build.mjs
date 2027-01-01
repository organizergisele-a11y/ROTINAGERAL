// Monta o aplicativo: src + publico → dist (o que vai ao ar). Sem dependências: node ferramentas/build.mjs
// Interrompe com erro quando algo está incoerente, para uma versão quebrada não chegar à publicação.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import {fileURLToPath} from "node:url";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), em = (...p) => path.join(raiz, ...p);
const ler = (...p) => fs.readFileSync(em(...p), "utf8").replace(/\r\n/g, "\n");
const erro = m => { console.error("BUILD INTERROMPIDO: " + m); process.exit(1); };
const dist = em("dist"); fs.rmSync(dist, {recursive:true, force:true}); fs.mkdirSync(dist, {recursive:true});

const versao = JSON.parse(ler("package.json")).version;
const daApi = (/const VERSAO = "([^"]+)"/.exec(ler("netlify/functions/api.mjs")) || [])[1];
if (daApi !== versao) erro(`a versão do app (${versao}, em package.json) e a da API (${daApi}) são diferentes.`);

const juntar = (pasta, ext, fora = []) => fs.readdirSync(em("src", pasta)).filter(f => f.endsWith(ext) && !fora.includes(f)).sort().map(f => ler("src", pasta, f).trimEnd()).join("\n");
const estilo = juntar("estilo", ".css"), tema = ler("src/js/00-tema.js").trim(), modelo = JSON.stringify(JSON.parse(ler("src/dados/rotina-modelo.json")));
const app = juntar("js", ".js", ["00-tema.js"]).replace("/*ROTINA-MODELO*/null", () => modelo).replace("__VERSAO__", versao);
for (const [n, s] of [["tema", tema], ["aplicativo", app]]) { if (/<\/script|<!--/i.test(s)) erro(`o script "${n}" tem um trecho que fecharia a página.`); try { new Function(s); } catch(e) { erro(`erro de sintaxe em ${n}: ${e.message}`); } }

// nomes repetidos: a segunda função substituiria a primeira em silêncio
{ const vistos = new Map(); for (const a of fs.readdirSync(em("src/js")).filter(f => f.endsWith(".js") && f !== "00-tema.js")) for (const [, n] of ler("src/js", a).matchAll(/^(?:async )?(?:function|const|let|var) ([\w$]+)/gm)) { if (vistos.has(n)) erro(`"${n}" foi criado duas vezes: em ${vistos.get(n)} e em ${a}.`); vistos.set(n, a); } }
// ícones e botões citados precisam existir
{ const ic = new Set([...ler("src/js/10-icones.js").matchAll(/(?:^|[\s,{])([a-z]\w*):'</g)].map(x => x[1])), at = new Set([...ler("src/js/90-acoes.js").matchAll(/(?:^|[\s,{])(?:async )?"?([a-z][\w-]*)"?(?=[:(])/gm)].map(x => x[1]));
  for (const [, n, n2] of app.matchAll(/\b(?:icon|icb|mi|vazio)\("([a-z]+)"|\bic:"([a-z]+)"/g)) { const k = n || n2; if (k && !ic.has(k)) erro(`o ícone "${k}" não existe.`); }
  for (const [, n] of app.matchAll(/data-act="([a-z0-9-]+)"/g)) if (!at.has(n)) erro(`o botão "${n}" não tem ação.`); }

/* painel da gestão (dist/gestor): página à parte, com os mesmos componentes e as mesmas contas do servidor (calculo.mjs) */
const contas = ler("netlify/functions/lib/calculo.mjs"), exporta = [...contas.matchAll(/^export (?:const|function) ([\w$]+)/gm)].map(x => x[1]);
const partesG = [...["10-icones.js", "20-util.js", "60-componentes.js"].map(f => ["js/" + f, ler("src/js", f)]), ["calculo.mjs", `const CALC = (() => {\n${contas.replace(/^export /gm, "")}\nreturn {${exporta.join(", ")}};\n})();`], ...fs.readdirSync(em("src/gestor")).filter(f => f.endsWith(".js")).sort().map(f => ["gestor/" + f, ler("src/gestor", f)])];
const gestor = partesG.map(x => x[1].trimEnd()).join("\n");
{ try { new Function(gestor); } catch(e) { erro(`erro de sintaxe no painel da gestão: ${e.message}`); } if (/<\/script|<!--/i.test(gestor)) erro("o painel da gestão tem um trecho que fecharia a página.");
  const vistos = new Map(); for (const [a, s] of partesG) for (const [, n] of s.matchAll(/^(?:async )?(?:function|const|let|var) ([\w$]+)/gm)) { if (vistos.has(n)) erro(`no painel, "${n}" foi criado duas vezes: em ${vistos.get(n)} e em ${a}.`); vistos.set(n, a); }
  const so = partesG.filter(x => x[0].startsWith("gestor/")).map(x => x[1]).join("\n"), ac = ler("src/gestor/30-acoes.js"), ic = new Set([...ler("src/js/10-icones.js").matchAll(/(?:^|[\s,{])([a-z]\w*):'</g)].map(x => x[1]));
  for (const [, n] of so.matchAll(/data-act="([a-z0-9-]+)"/g)) if (!new RegExp(`^  (?:async )?"?${n}"?\\(`, "m").test(ac)) erro(`no painel, o botão "${n}" não tem ação.`);
  for (const [, n, n2] of so.matchAll(/\b(?:icon|icb|vazio)\("([a-z]+)"|\bic:"([a-z]+)"/g)) if (!ic.has(n || n2)) erro(`no painel, o ícone "${n || n2}" não existe.`); }

// política de conteúdo: só estes dois scripts rodam (código de cada um), e o app só conversa com o próprio endereço
const cod = s => `'sha256-${crypto.createHash("sha256").update(s, "utf8").digest("base64")}'`;
const politica = app => ["default-src 'self'", `script-src ${cod(tema)} ${cod(app)}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"].join("; ");
const paginaDe = (arq, app, estilo) => { let html = ler(arq); for (const [marca, v] of [["<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${politica(app)}">`], ["/*ESTILO*/", estilo], ["/*TEMA*/", tema], ["/*APLICATIVO*/", app]]) { if (!html.includes(marca)) erro(`falta ${marca} em ${arq}`); html = html.replace(marca, () => v); } return html; };
const html = paginaDe("src/pagina.html", app, estilo), painel = paginaDe("src/gestor/pagina.html", gestor, estilo + "\n" + ler("src/gestor/gestor.css").trimEnd());
fs.writeFileSync(path.join(dist, "index.html"), html); fs.mkdirSync(path.join(dist, "gestor")); fs.writeFileSync(path.join(dist, "gestor/index.html"), painel);

for (const f of fs.readdirSync(em("publico"))) fs.copyFileSync(em("publico", f), path.join(dist, f));
const manifesto = ler("publico/manifest.webmanifest"); JSON.parse(manifesto);
// toda imagem citada na página, no app ou na instalação precisa existir
for (const [, f] of (html + painel + manifesto).matchAll(/["'(](?:\.\.\/)?([\w-]+\.png)["')]/g)) if (!fs.existsSync(path.join(dist, f))) erro(`a imagem ${f} é citada, mas não existe em publico.`);
const codigo = crypto.createHash("sha256").update(html).digest("hex").slice(0, 8);
const sw = ler("src/sw.js").replace("__VERSAO__", versao).replace("__CODIGO__", codigo);
for (const [, f] of sw.matchAll(/"\.\/([\w.-]+)"/g)) if (!fs.existsSync(path.join(dist, f))) erro(`o sw.js pede ${f}, que não existe.`);
fs.writeFileSync(path.join(dist, "sw.js"), sw);
// o app instalado confere este arquivo para saber se há versão nova; o commit identifica a publicação
fs.writeFileSync(path.join(dist, "versao.json"), JSON.stringify({versao, publicado:new Date().toISOString(), commit:(process.env.COMMIT_REF || process.env.GITHUB_SHA || "").slice(0, 7)}) + "\n");
console.log(`ROTINA GERAL ${versao} montada em dist · página ${(html.length/1024).toFixed(0)} KB (estilo ${(estilo.length/1024).toFixed(0)}, código ${((app.length - modelo.length)/1024).toFixed(0)}, rotina modelo ${(modelo.length/1024).toFixed(0)}) · painel ${(painel.length/1024).toFixed(0)} KB`);
