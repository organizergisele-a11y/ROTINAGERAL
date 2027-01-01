// Entrar, sair, convites, PIN, recuperação, sessão encerrada.
import {teste, fim, aparelho, casaTeste, api, s, PIN, igual, certo, espera} from "./comum.mjs";
const pc = await aparelho({nome:"pc"}), cel = await aparelho({nome:"cel", largura:390, altura:844, celular:true});
let casa, codRec, convite;
const corCanto = async (ap, url) => ap.avaliar(`(async () => { const i = new Image(); i.src = "${url}"; await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return "rgb(" + [...x.getImageData(2, 2, 1, 1).data].slice(0, 3).join(", ") + ")"; })()`);
await teste("a logo aparece na entrada, sem emenda com o fundo", async () => {
  for (const ap of [pc, cel]) { await ap.ir(s.url); await ap.ate('(document.querySelector(".porta-m img") || {}).naturalWidth > 300', "logo na entrada"); igual(await ap.avaliar('getComputedStyle(document.querySelector(".porta-m")).backgroundColor'), await corCanto(ap, await ap.avaliar('document.querySelector(".porta-m img").src')), "fundo da logo igual ao da tela"); }
});
await teste("criar residência: confere os campos e mostra o código de recuperação", async () => {
  await pc.ir(s.url); await pc.tem("Entre com o código da residência"); await pc.clicar('a[data-nav="criar"]');
  await pc.clicar("button[type=submit]"); await pc.tem("Informe o nome da residência", "#cr-e");
  await pc.digitar("#cr-nome", "Casa Jardins"); await pc.digitar("#cr-adm", "Ana Lima"); await pc.digitar("#cr-pin", "123456"); await pc.digitar("#cr-pin2", "123456"); await pc.clicar("button[type=submit]"); await pc.tem("fácil de adivinhar", "#cr-e");
  await pc.digitar("#cr-pin", PIN.adm); await pc.digitar("#cr-pin2", "482914"); await pc.clicar("button[type=submit]"); await pc.tem("não são iguais", "#cr-e");
  await pc.digitar("#cr-pin2", PIN.adm); await pc.clicar("button[type=submit]"); await pc.tem("Guarde o seu código de recuperação");
  codRec = (await pc.texto(".codigo b")).trim(); certo(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(codRec), "formato do código: " + codRec);
  const arq = await pc.baixar("[data-act=rec-baixar]"); certo(arq.texto.includes(codRec), "o arquivo traz o código");
  await pc.clicar('.fo-p [data-act="fechar"]'); await pc.semCamada(); igual(await pc.hash(), "#/gestao/equipe", "abre a equipe");
  casa = await pc.avaliar("({casa:H().remote.casa, token:auth().token, id:me().id})").catch(() => pc.avaliar("({casa:H().remote.casa, token:DB.auth[H().id].token, id:me().id})"));
  igual(await pc.avaliar("H().name"), "Casa Jardins", "nome da casa"); igual(await pc.avaliar("activeDays().length"), 5, "rotina modelo com 5 dias");
});
await teste("o menu mostra o símbolo da marca", async () => {
  const url = await pc.avaliar('getComputedStyle(document.querySelector(".lat-topo .lotus")).backgroundImage.slice(5, -2)'); igual(await corCanto(pc, url), "rgb(51, 51, 43)", "símbolo no menu");
});
await teste("convidar pessoa gera o link, que pode ser copiado", async () => {
  await pc.clicar('[data-act="nova-pessoa"]'); await pc.clicar('[data-act="usr-criar"]'); await pc.aviso("Informe o nome da pessoa");
  await pc.digitar("#nu-nome", "Bia Souza"); await pc.clicar('[data-act="usr-criar"]'); await pc.ate("/#\\/convite\\//.test(S.convite || '')", "link do convite");
  convite = (await pc.avaliar("S.convite")).match(/#\/convite\/\S+/)[0]; await pc.clicar('[data-act="convite-copiar"]'); await pc.aviso("Convite copiado"); await pc.tecla("Escape"); await pc.semCamada(); await pc.tem("Convite pendente");
});
await teste("aceitar o convite no celular cria o PIN e entra como colaboradora", async () => {
  await cel.ir(s.url + convite); await cel.tem("Olá, Bia"); await cel.digitar("#cv-pin", PIN.bia); await cel.digitar("#cv-pin2", PIN.bia); await cel.clicar("button[type=submit]");
  await cel.ate('document.body.dataset.modo === "app"', "entrar"); igual(await cel.avaliar("me().papel"), "colaboradora", "perfil"); await cel.aviso("PIN criado");
});
await teste("convite já usado não vale de novo", async () => {
  const x = await aparelho({nome:"x"}); await x.ir(s.url + convite); await x.tem("Convite"); await x.ate('!!document.querySelector(".caixa.cor")', "mensagem de convite inválido"); await x.clicar('a[data-nav="entrar"]'); await x.ate('!!document.querySelector("#lg-casa")'); await x.limpo(); await x.fechar(); x.fechado = true;
});
await teste("colaboradora não vê nem abre telas de administração", async () => {
  await cel.clicar('#barra [data-act="mais"]'); await cel.naoTem("Montar a rotina", ".camada"); await cel.naoTem("Verificações", ".camada"); await cel.tecla("Escape"); await cel.semCamada();
  for (const h of ["#/gestao", "#/gestao/equipe", "#/gestao/copias", "#/editar/seg", "#/verificar", "#/painel", "#/instrucoes/editar/novo"]) { await cel.avaliar(`location.hash = "${h}"`); await espera(200); const r = await cel.avaliar(`({h:document.querySelector("#conteudo h1") ? document.querySelector("#conteudo h1").textContent : "", ed:document.querySelectorAll("#conteudo [data-e],#conteudo [data-act=nova-pessoa],#conteudo [data-act=backup],#pe-form").length})`); igual(r.ed, 0, "campos de administração em " + h); certo(!/^(Gestão|Equipe|Montar a rotina|Verificações|Atividades|Cópias e versões|Novo procedimento)$/.test(r.h), h + " abriu " + r.h); }
});
await teste("sair pede confirmação e volta às boas-vindas", async () => {
  await cel.clicar('[data-act="perfil"]'); await cel.clicar('.camada [data-act="logout"]'); await cel.clicar("[data-r=nao]"); await cel.semCamada(); igual(await cel.avaliar("!!conn()"), true, "cancelar mantém a sessão");
  await cel.rota("#/conta"); await cel.clicar('#conteudo [data-act="logout"]'); await cel.sim(); await cel.ate('document.body.dataset.modo !== "app"', "sair"); await cel.tem("ROTINA GERAL");
});
await teste("entrar: código errado, trocar de pessoa, PIN errado e PIN certo", async () => {
  await cel.ir(s.url + "#/entrar"); await cel.digitar("#lg-casa", "ABC"); await cel.clicar("button[type=submit]"); await cel.tem("12 letras e números", "#lg-e");
  await cel.digitar("#lg-casa", "AAAABBBBCCCC"); igual(await cel.avaliar('document.querySelector("#lg-casa").value'), "AAAA-BBBB-CCCC", "o código ganha os traços"); await cel.clicar("button[type=submit]"); await cel.ate('!!document.querySelector("#lg-e .erro-c")', "aviso de código inexistente");
  await cel.digitar("#lg-casa", casa.casa); await cel.clicar("button[type=submit]"); await cel.tem("Quem é você?"); await cel.clicar('[data-act="lg-casa"]'); await cel.digitar("#lg-casa", casa.casa); await cel.tecla("Enter"); await cel.tem("Quem é você?");
  await cel.clicar('[data-act="lg-u"]', {texto:"Ana"}); await cel.clicar('[data-act="lg-trocar"]'); await cel.clicar('[data-act="lg-u"]', {texto:"Bia"});
  await cel.digitar("#lg-pin", "111"); await cel.tecla("Enter"); await cel.tem("6 números", "#lg-e"); await cel.digitar("#lg-pin", "904172"); await cel.tecla("Enter"); await cel.tem("PIN incorreto", "#lg-e");
  await cel.clicar('[data-act="esqueci"]'); await cel.tem("Redefinir o PIN", ".camada"); await cel.tecla("Escape"); await cel.semCamada();
  await cel.digitar("#lg-pin", PIN.bia); await cel.tecla("Enter"); await cel.ate('document.body.dataset.modo === "app"', "entrar");
});
await teste("entrar: o campo do PIN já vem pronto para digitar", async () => {
  const x = await aparelho({nome:"foco", largura:390, altura:844, celular:true}), c = await casaTeste(); await x.ir(s.url + "#/entrar/" + c.casa); await x.clicar(`[data-act=lg-u][data-id="${c.bia.eu.id}"]`); await x.ate('document.activeElement && document.activeElement.id === "lg-pin"', "cursor no PIN");
  await x.cmd("Input.insertText", {text:c.bia.pin}); await x.tecla("Enter"); await x.ate('document.body.dataset.modo === "app" && !!me()', "entrar sem tocar no campo"); await x.fechar(); x.fechado = true;
});
await teste("trocar o PIN: confere o atual e o novo passa a valer", async () => {
  await cel.rota("#/conta"); await cel.clicar('[data-act="pin-trocar"]'); await cel.digitar("#pt-a", "000111"); await cel.digitar("#pt-n", "551927"); await cel.digitar("#pt-n2", "551927"); await cel.clicar('[data-act="pin-salvar"]'); await cel.ate('!!document.querySelector("#pt-e .erro-c")', "PIN atual errado");
  await cel.digitar("#pt-a", PIN.bia); await cel.clicar('[data-act="pin-salvar"]'); await cel.aviso("PIN alterado"); await cel.semCamada();
  const u = await cel.avaliar("me().id"); igual((await api("POST", "/entrar", {casa:casa.casa, usuario:u, pin:PIN.bia})).st >= 400, true, "o PIN antigo não entra"); igual((await api("POST", "/entrar", {casa:casa.casa, usuario:u, pin:"551927"})).st, 200, "o novo entra");
});
await teste("sair dos outros aparelhos encerra a outra sessão e este continua", async () => {
  const p2 = await aparelho({nome:"pc2"}); await p2.ir(s.url + "#/entrar/" + casa.casa); await p2.clicar('[data-act="lg-u"]', {texto:"Ana"}); await p2.digitar("#lg-pin", PIN.adm); await p2.tecla("Enter"); await p2.ate('document.body.dataset.modo === "app"', "segundo aparelho");
  await pc.rota("#/conta"); await pc.clicar('[data-act="sair-outros"]'); await pc.digitar("#pg-v", PIN.adm); await pc.sim(); await pc.aviso("desconectados");
  await p2.avaliar("pull()"); await p2.tem("Entrar", "#faixa"); await pc.avaliar("pull()"); igual(await pc.avaliar("!!conn() && !DB.auth[H().id].expirou"), true, "este continua"); await p2.limpo(); await p2.fechar(); p2.fechado = true;
});
await teste("gerar outro código de recuperação pede o PIN", async () => {
  await pc.rota("#/conta"); await pc.clicar('[data-act="rec-gerar"]'); await pc.digitar("#pg-v", "999000"); await pc.sim(); await pc.ate('!!document.querySelector("#toasts .erro")', "PIN errado é recusado");
  await pc.clicar('[data-act="rec-gerar"]'); await pc.digitar("#pg-v", PIN.adm); await pc.sim(); await pc.tem("Guarde o seu código"); const novo = (await pc.texto(".codigo b")).trim(); certo(novo !== codRec, "código novo"); await pc.clicar(".codigo [data-copiar]"); await pc.aviso("opiado"); await pc.clicar('.fo-p [data-act="fechar"]'); await pc.semCamada(); codRec = novo;
});
await teste("recuperar o PIN com o código e usar o código só uma vez", async () => {
  const r = await aparelho({nome:"rec", largura:390, altura:844, celular:true}); await r.ir(s.url + "#/recuperar/" + casa.casa); await r.digitar("#rc-cod", codRec); await r.digitar("#rc-pin", "730518"); await r.digitar("#rc-pin2", "730518"); await r.clicar("button[type=submit]");
  await r.tem("Guarde o seu código"); await r.clicar('.fo-p [data-act="fechar"]'); await r.semCamada(); igual(await r.avaliar("me().papel"), "admin", "entra como administradora");
  const v = await api("POST", "/recuperar", {casa:casa.casa, codigo:codRec.replace(/-/g, ""), pin:"641837"}); certo(v.st >= 400, "o código usado não vale de novo"); await r.limpo(); await r.fechar(); r.fechado = true;
});
await fim();
