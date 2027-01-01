// Painel da gestão: ativação, entrada, leituras, contratos, despesas, ajustes, cópias, acessos, computador e celular.
import fs from "node:fs"; import path from "node:path";
import {teste, fim, aparelho, casaTeste, s, igual, certo, espera, REL, CODIGO_TESTE, hoje, mais} from "./comum.mjs";
const pc = await aparelho({nome:"pc"}), cel = await aparelho({nome:"cel", largura:390, altura:844, celular:true}), fora = await aparelho({nome:"fora"}), P = s.url + "gestor/", casa = await casaTeste();
const secao = async (ap, t, titulo) => { await ap.clicar(ap.celular ? `.barra a[href="#/${t}"]` : `#lateral a[href="#/${t}"]`); await ap.ate(`document.querySelector(".pg-h h1") && document.querySelector(".pg-h h1").innerText === ${JSON.stringify(titulo)}`, "tela " + titulo); };
const pronto = ap => ap.ate("!!S.r && !!document.querySelector('.pg-h')", "painel aberto", 15000), livre = ap => ap.ate('!document.querySelector(".camada")', "janela fechar", 10000);
const larguraOk = async ap => igual(await ap.avaliar("document.documentElement.scrollWidth <= innerWidth"), true, "a página não passa da largura da tela");
let chave;
await teste("sem chave, o painel só mostra a entrada, e o aplicativo não leva a ele", async () => {
  await pc.ir(P); await pc.tem("Entrar na gestão"); await pc.digitar("#en-chave", "AAAA-AAAA-AAAA-AAAA-AAAA"); await pc.clicar("button[type=submit]"); await pc.tem("não reconhecida", "#p-e");
  certo(!fs.readFileSync(path.join(REL, "../../dist/index.html"), "utf8").includes("gestor/"), "o aplicativo das casas não cita o painel");
});
await teste("ativar mostra a chave uma vez, que pode ser copiada e baixada", async () => {
  await pc.ir("about:blank"); await pc.ir(P + "#ativar/" + CODIGO_TESTE); await pc.tem("Ativar o painel"); await pc.clicar("button[type=submit]"); await pc.tem("Informe o seu nome", "#p-e");
  await pc.digitar("#at-nome", "Gisele"); await pc.clicar("button[type=submit]"); await pc.tem("Guarde a sua chave"); chave = (await pc.texto(".codigo b")).trim(); certo(/^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/.test(chave), "formato da chave: " + chave);
  await pc.clicar('[data-act="chave-copiar"]'); await pc.aviso("Chave copiada"); certo((await pc.baixar('[data-act="chave-baixar"]')).texto.includes(chave), "o arquivo traz a chave"); await pc.clicar('.fo-p [data-act="fechar"]'); await pronto(pc); certo(!(await pc.hash()).includes("ativar"), "o código sai do endereço");
  await fora.ir(P + "#ativar/" + CODIGO_TESTE); await fora.digitar("#at-nome", "Outra"); await fora.clicar("button[type=submit]"); await fora.tem("já foi usado", "#p-e");
});
await teste("sem dados, diz que não há dados em vez de inventar números", async () => {
  await pc.tem("Sem dados ainda"); await pc.tem("Ainda não há receita nem custo"); await pc.tem("Nenhuma empresa ativa"); await pc.tem("Ainda não dá para prever"); await secao(pc, "capacidade", "Capacidade"); await pc.tem("Nenhuma leitura neste ciclo");
  await pc.clicar('[data-act="atualizar"]'); await pc.aviso("Números e cópias atualizados"); await pc.tem("Residências com o aplicativo 1");
});
await teste("registrar a leitura do Netlify desenha o ciclo e a previsão", async () => {
  await pc.clicar('.pg-h [data-act="leitura"]'); await pc.digitar("#le-usados", "abc"); await pc.clicar('[data-act="leitura-salvar"]'); await pc.tem("Use só números", "#fo-e"); await pc.digitar("#le-usados", "45,8"); await pc.digitar("#le-pub", "3"); await pc.clicar('[data-act="leitura-salvar"]'); await pc.aviso("Leitura registrada"); await livre(pc);
  await pc.tem("45,8 de 300 (15%)"); igual(await pc.avaliar(`[...document.querySelectorAll(".linha-g path")].map(x => x.namespaceURI.split("/").pop() + x.getAttribute("d").length).length`), 2, "linha do uso e da previsão"); await pc.clicar('[data-act="periodo"][data-v="7"]'); igual(await pc.avaliar(`document.querySelector('[data-nome="uso"][data-v="7"]').getAttribute("aria-pressed")`), "true", "período escolhido");
  await pc.clicar('[data-act="leitura-excluir"]'); await pc.sim(); await pc.aviso("Leitura retirada"); await pc.tem("Nenhuma leitura neste ciclo");
});
await teste("simular o crescimento calcula plano e custo", async () => {
  await pc.digitar("#sm-c", "x"); await pc.clicar('[data-act="simular"]'); await pc.aviso("Preencha os quatro campos"); await pc.digitar("#sm-c", "100"); await pc.clicar('[data-act="simular"]'); await pc.tem("Plano indicado", "#sm-r"); await pc.tem("Por cliente US$", "#sm-r");
});
await teste("contratos: cadastrar, reajustar, encerrar, reabrir e arquivar", async () => {
  await secao(pc, "clientes", "Clientes"); await pc.tem("Casas no aplicativo sem contrato"); await pc.clicar('.pg-h [data-act="contrato"]'); await pc.digitar("#it-nome", "Residência Alfa"); await pc.digitar("#it-valor", "quatrocentos"); await pc.clicar('[data-act="item-salvar"]'); await pc.tem("Confira o valor", "#fo-e");
  await pc.digitar("#it-valor", "1.450,50"); await pc.escolher("#it-inicio", mais(hoje, -70)); await pc.clicar("[name=it-casa]"); await pc.clicar('[data-act="item-salvar"]'); await pc.aviso("Contrato salvo"); await livre(pc); await pc.tem("R$ 1.450,50", ".lista"); await pc.naoTem("Casas no aplicativo sem contrato");
  await pc.clicar('.lista [data-act="contrato"]'); await pc.digitar("#it-valor", "1600"); await pc.clicar('[data-act="item-salvar"]'); await livre(pc); await pc.tem("R$ 1.600,00", ".lista"); await secao(pc, "inicio", "Visão geral"); await pc.clicar('[data-nome="geral"][data-v="3"]');
  igual(await pc.avaliar("S.r.historico.slice(-3).map(x => x.receita)"), [145050, 145050, 160000].map((v, i) => i < 2 && mais(hoje, -70).slice(0, 7) > [-2, -1].map(n => { const d = new Date(hoje.slice(0, 7) + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); })[i] ? 0 : v), "o reajuste não muda os meses passados");
  await secao(pc, "clientes", "Clientes"); const abre = async () => pc.clicar('.lista [data-act="contrato"]'), op = async (o, aviso) => { await pc.clicar(`[data-act="item-op"][data-op="${o}"]`); if (o === "encerrar") await pc.clicar('[data-act="encerrar-ok"]'); if (o === "arquivar") await pc.sim(); await pc.aviso(aviso); await livre(pc); };
  await abre(); await op("encerrar", "Encerrado"); await abre(); await op("reabrir", "Reaberto"); await abre(); await op("arquivar", "Arquivado"); await pc.tem("Nenhum contrato ativo"); await pc.clicar('[data-act="filtro"][data-v="arquivados"]'); await abre(); await op("desarquivar", "De volta às contas"); await pc.clicar('[data-act="filtro"][data-v="ativos"]'); await pc.tem("Residência Alfa");
});
await teste("despesas em dólar só entram na conta depois da cotação", async () => {
  await secao(pc, "despesas", "Despesas"); await pc.clicar('.pg-h [data-act="despesa"]'); await pc.digitar("#it-nome", "Netlify Personal"); await pc.escolher("#it-moeda", "USD"); await pc.digitar("#it-valor", "9"); await pc.clicar('[data-act="item-salvar"]'); await pc.aviso("Despesa salva"); await livre(pc); await pc.tem("Falta a cotação do dólar");
  await secao(pc, "ajustes", "Ajustes"); await pc.digitar("#cf-cot", "cinco"); await pc.clicar('[data-act="config"]'); await pc.aviso("não é número"); await pc.digitar("#cf-cot", "5,40"); await pc.digitar("#cf-orc", "100,00"); await pc.digitar("#cf-ven", "2"); await pc.clicar('[data-act="config"]'); await pc.aviso("Ajustes salvos");
  await secao(pc, "despesas", "Despesas"); await pc.tem("R$ 48,60"); await pc.tem("49% usado"); await secao(pc, "inicio", "Visão geral"); await pc.tem("R$ 1.551,40"); await pc.tem("Cliente pagante em plano gratuito"); await pc.tem("Em 90 dias");
  const dica = await pc.avaliar(`(() => { const c = document.querySelectorAll(".cg-c"), e = c[c.length - 1]; e.dispatchEvent(new PointerEvent("pointerover", {bubbles:true})); return document.querySelector("#dica").innerText; })()`); certo(dica.includes("Receita: R$"), "o gráfico mostra o valor ao passar o mouse: " + dica);
});
await teste("planilha, impressão, recarregar e aparência", async () => {
  const pl = await pc.baixar('[data-act="planilha"]'); certo(pl.texto.includes("Receita;Custo;Resultado") && pl.texto.includes("1600,00"), "a planilha traz os valores"); await pc.avaliar("window.print = () => { window.imprimiu = true; }; 1"); await pc.clicar('[data-act="imprimir"]'); certo(await pc.avaliar("window.imprimiu"), "imprimir abre a impressão");
  await pc.clicar('#topo [data-act="recarregar"]'); await pc.avaliar('document.querySelector(".pular").focus()'); await pc.tecla("Enter"); await secao(pc, "ajustes", "Ajustes"); await pc.clicar('[data-act="tema"][data-v="escuro"]'); igual(await pc.avaliar("document.documentElement.dataset.tema"), "escuro", "tema escuro"); await pc.clicar('[data-act="tema"][data-v="claro"]');
});
await teste("voltar uma casa a uma cópia pede o nome da casa", async () => {
  await pc.clicar('[data-act="voltar-casa"]:not([data-id=gestao])'); await pc.digitar("#vo-conf", "errado"); await pc.clicar('[data-act="voltar-ok"]'); await pc.tem("Escreva o nome da casa", "#fo-e"); await pc.digitar("#vo-conf", "Casa Teste"); await pc.clicar('[data-act="voltar-ok"]'); await pc.aviso("voltou à cópia"); await livre(pc);
  await pc.clicar('[data-act="voltar-casa"]:not([data-id=gestao])'); await pc.tem("antes de voltar"); await pc.tecla("Escape"); await livre(pc);
});
await teste("cópia completa baixada recupera uma casa perdida, com convite novo", async () => {
  const c = await pc.baixar('[data-act="baixar"]', {}), arq = path.join(REL, "copia-teste.json"); fs.writeFileSync(arq, c.texto); await pc.aviso("Cópia de 1 casa baixada"); certo(!c.texto.includes('"salt"'), "a cópia não traz PIN"); await pc.tem("baixada em");
  for (const k of [...globalThis.__BLOBS__.keys()]) if (k.startsWith("h/" + casa.casa)) globalThis.__BLOBS__.delete(k); await secao(pc, "capacidade", "Capacidade"); await pc.clicar('[data-act="atualizar"]'); await pc.tem("Residências com o aplicativo 0"); await secao(pc, "ajustes", "Ajustes");
  const ruim = path.join(REL, "nao-e-copia.json"); fs.writeFileSync(ruim, "{}"); await pc.escolherArquivo('[data-act="enviar-arquivo"]', ruim); await pc.aviso("não é uma cópia completa");
  await pc.escolherArquivo('[data-act="enviar-arquivo"]', arq); await pc.tem("não existe mais no servidor", "#ar-casa").catch(() => {}); await pc.clicar('[data-act="arquivo-ok"]'); await pc.tem("Escreva RECUPERAR", "#fo-e"); await pc.digitar("#ar-conf", "recuperar"); await pc.clicar('[data-act="arquivo-ok"]'); await pc.tem("Casa recuperada", ".camada", 15000);
  const link = (await pc.texto(".codigo")).trim(); await pc.clicar('.camada [data-act="convite-copiar"]'); await pc.aviso("Convite copiado"); await pc.clicar('.fo-p [data-act="fechar"]'); await livre(pc);
  await fora.ir("about:blank"); await fora.ir(link); await fora.tem("Olá, Ana"); await fora.digitar("#cv-pin", "482913"); await fora.digitar("#cv-pin2", "482913"); await fora.clicar("button[type=submit]"); await fora.ate('document.body.dataset.modo === "app"', "voltar a usar a casa", 15000); fs.rmSync(arq); fs.rmSync(ruim);
});
await teste("convidar outra pessoa, que entra pelo celular, e retirar o acesso", async () => {
  await pc.clicar('[data-act="gestor-convidar"]'); const link = (await pc.texto(".codigo")).trim(); await pc.clicar('.camada [data-act="convite-copiar"]'); await pc.clicar('.fo-p [data-act="fechar"]'); await livre(pc);
  await cel.ir(link); await cel.tem("Aceitar o convite"); await cel.digitar("#at-nome", "Ramon"); await cel.clicar("button[type=submit]"); await cel.tem("Guarde a sua chave"); await cel.clicar('.fo-p [data-act="fechar"]'); await pronto(cel); await larguraOk(cel);
  for (const [t, n] of [["capacidade", "Capacidade"], ["clientes", "Clientes"], ["despesas", "Despesas"], ["ajustes", "Ajustes"], ["inicio", "Visão geral"]]) { await secao(cel, t, n); await larguraOk(cel); } await cel.tela(320, 640); await espera(150); for (const t of ["inicio", "capacidade", "ajustes"]) { await cel.avaliar(`location.hash = "#/${t}"`); await espera(200); await larguraOk(cel); }
  await pc.clicar('#topo [data-act="recarregar"]'); await pc.clicar('[data-act="gestor-retirar"]'); await pc.sim(); await pc.aviso("Acesso retirado"); await cel.clicar('#topo [data-act="recarregar"]'); await cel.tem("Entrar na gestão");
});
await teste("trocar a chave, sair dos outros aparelhos e sair", async () => {
  await pc.clicar('[data-act="nova-chave"]'); await pc.sim(); await pc.tem("Guarde a sua chave"); const nova = (await pc.texto(".codigo b")).trim(); certo(nova !== chave, "chave nova"); await pc.clicar('.fo-p [data-act="fechar"]'); await livre(pc);
  await fora.ir(P); await fora.digitar("#en-chave", chave); await fora.clicar("button[type=submit]"); await fora.tem("não reconhecida", "#p-e"); await fora.digitar("#en-chave", nova); await fora.clicar("button[type=submit]"); await pronto(fora);
  await pc.clicar('[data-act="sair-outros"]'); await pc.aviso("saíram do painel"); await fora.clicar('#topo [data-act="recarregar"]'); await fora.tem("Entrar na gestão"); await pc.tem("Gisele saiu dos outros aparelhos"); await pc.clicar('[data-act="sair"]'); await pc.sim(); await pc.tem("Entrar na gestão"); igual(await pc.avaliar('localStorage.getItem("rotinaGeral.gestor")'), null, "a sessão sai do aparelho");
});
await teste("sem servidor, avisa e permite tentar de novo", async () => {
  const nova = await aparelho({nome:"queda"}); await nova.ir(P); await nova.avaliar(`localStorage.setItem("rotinaGeral.gestor", '{"token":"x.y"}')`); s.simular("offline", 1); await nova.recarregar(); await nova.tem("Não foi possível abrir"); s.simular("offline", 0); await nova.clicar('.vazio [data-act="recarregar"]'); await nova.tem("Entrar na gestão"); nova.erros.length = 0;
});
await fim();
