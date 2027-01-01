// Administração: montar a rotina, equipe, configurações, versões, cópias, arquivos e várias casas.
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import {teste, fim, aparelho, casaTeste, api, s, igual, certo, espera, espiar, PIN} from "./comum.mjs";
const casa = await casaTeste(), a = await aparelho({nome:"ana"}); await a.entrar(casa, "ana");
const H = e => a.avaliar(`(() => { const h = H(); return ${e}; })()`), seg = e => H(`h.days.find(d => d.id === "seg")${e}`), servidor = async fn => espiar(async () => { const e = await casa.estado(); return fn((e.rotina || {}).days ? e.rotina : e); }, "rotina no servidor");
const ebl = async i => { const id = await seg(`.blocks[${i}].id`); if (!(await a.avaliar(`!!S.edOpen["${id}"]`))) await a.clicar(`[data-ebl="${id}"]`); };
await teste("montar a rotina: criar bloco e atividades, com envio ao servidor", async () => {
  await a.rota("#/editar/seg"); await a.clicar('[data-ed="addBlock"]'); await a.digitar('[data-e="b.2.name"]', "Encerramento"); await a.digitar('[data-e="b.2.time"]', "16:00 – 16:40"); await a.clicar('[data-ed="addT"][data-i="2"]'); await a.digitar('[data-e="b.2.t.0.t"]', "Recolher o lixo"); await a.clicar('[data-ed="addT"][data-i="2"]'); await a.digitar('[data-e="b.2.t.1.t"]', "Fechar as janelas"); await a.fila0(); await a.tem("Salvo às", "#salvo");
  await servidor(r => r.days.find(d => d.id === "seg").blocks[2].tasks.map(x => x.t).join() === "Recolher o lixo,Fechar as janelas");
});
await teste("ordenar blocos e atividades", async () => {
  await a.clicar('[data-ed="downT"][data-i="2"][data-j="0"]'); igual(await seg(".blocks[2].tasks[0].t"), "Fechar as janelas", "desceu"); await a.clicar('[data-ed="upT"][data-i="2"][data-j="1"]'); igual(await seg(".blocks[2].tasks[0].t"), "Recolher o lixo", "subiu");
  await a.clicar('[data-ed="upB"][data-i="2"]'); igual(await seg(".blocks[1].name"), "Encerramento", "bloco subiu"); await a.clicar('[data-ed="downB"][data-i="1"]'); igual(await seg(".blocks[2].name"), "Encerramento", "bloco desceu");
});
await teste("detalhes da atividade: verificação, checklist da instrução, responsável, horário", async () => {
  const id = await seg(".blocks[2].tasks[0].id"), pr = await H("h.instr.procs.find(p => p.checklist.length).id"); await a.clicar(`[data-et="${id}"]`); const p = '[data-e="b.2.t.0.'; await a.escolher(p + 'nivel"]', "4"); await a.escolher(p + 'proc"]', pr); await a.clicar('[data-ed="clFromProc"]'); await a.aviso("Checklist da instrução copiado"); certo((await seg(".blocks[2].tasks[0].checklist.length")) > 0, "checklist copiado");
  await a.escolher(p + 'resp"]', casa.bia.eu.id); await a.escolher(p + 'amb"]', await H("h.ambientes[0]")); await a.digitar(p + 'hora"]', "16:10 – 16:20"); await a.digitar(p + 'min"]', "10"); await a.clicar(`label:has(${p}fotoAntes"])`); await a.clicar(`label:has(${p}procObrig"])`); const x = await seg(".blocks[2].tasks[0]"); igual([x.nivel, x.resp, x.hora, +x.min, x.fotoAntes, x.procObrig], [4, casa.bia.eu.id, "16:10 – 16:20", 10, true, true], "detalhes"); await a.clicar(`[data-et="${id}"]`); await a.fila0();
});
await teste("excluir atividade e bloco pede confirmação e pode desfazer", async () => {
  await a.clicar('[data-ed="delT"][data-i="2"][data-j="1"]'); await a.clicar("[data-r=nao]"); await a.semCamada(); igual(await seg(".blocks[2].tasks.length"), 2, "cancelar mantém"); await a.clicar('[data-ed="delT"][data-i="2"][data-j="1"]'); await a.sim(); igual(await seg(".blocks[2].tasks.length"), 1, "excluída"); await a.clicar("#toasts button", {texto:"Desfazer"}); igual(await seg(".blocks[2].tasks.length"), 2, "desfeita");
  await a.clicar('[data-ed="delB"][data-i="2"]'); await a.sim(); igual(await seg(".blocks.length"), 2, "bloco excluído"); await a.clicar("#toasts button", {texto:"Desfazer"}); igual(await seg(".blocks.length"), 3, "bloco de volta");
});
await teste("dia, prioridades, conferência final e copiar de outro dia", async () => {
  await a.digitar('[data-e="focus"]', "Abertura da semana"); await a.digitar('[data-e="goal"]', "Casa pronta"); await a.digitar('[data-e="prio"]', "Compras\nGeladeira"); igual(await seg(".priorities"), ["Compras", "Geladeira"], "prioridades"); await a.clicar('[data-ed="addC"]'); await a.digitar('[data-e="c.1"]', "Portas trancadas"); await a.clicar('[data-ed="upC"][data-i="1"]'); igual(await H("h.closing.map(c => c.t)"), ["Portas trancadas", "Luzes apagadas"], "ordem da conferência"); await a.clicar('[data-ed="delC"][data-i="0"]'); await a.sim(); igual(await H("h.closing.length"), 1, "item excluído");
  await a.clicar('[data-edit="ter"]'); await a.ate('location.hash === "#/editar/ter"', "trocar de dia"); await a.escolher("#copysrc", "seg"); await a.clicar('[data-ed="copyDay"]'); await a.sim(); await a.aviso("Rotina copiada"); igual(await H('h.days.find(d => d.id === "ter").blocks.length'), 3, "blocos copiados"); igual(await H("(() => { const l = h.days.flatMap(d => d.blocks.flatMap(b => b.tasks.map(t => t.id))); return l.length === new Set(l).size; })()"), true, "códigos não se repetem");
  await a.clicar('label:has([data-e="active"])'); igual(await H('h.days.find(d => d.id === "ter").active'), false, "dia desligado"); await a.clicar('label:has([data-e="active"])'); await a.fila0();
});
await teste("equipe: renomear, mudar perfil, redefinir PIN, desativar e reativar", async () => {
  await a.rota("#/gestao/equipe"); const menu = () => a.clicar(`[data-act="usr-menu"][data-id="${casa.bia.eu.id}"]`), u = () => a.avaliar(`resid().usuarios.find(u => u.id === "${casa.bia.eu.id}")`);
  await menu(); await a.clicar('[data-act="usr-nome"]'); await a.digitar("#pg-v", "Bia Souza Lima"); await a.sim(); await a.aviso("Nome atualizado"); igual((await u()).nome, "Bia Souza Lima", "nome"); await a.semCamada();
  await menu(); await a.clicar('[data-act="usr-papel"]'); await a.sim(); await a.ate(`resid().usuarios.find(u => u.id === "${casa.bia.eu.id}").papel === "admin"`, "virou administradora"); await a.semCamada(); await menu(); await a.clicar('[data-act="usr-papel"]'); await a.sim(); await a.ate(`resid().usuarios.find(u => u.id === "${casa.bia.eu.id}").papel === "colaboradora"`, "voltou a colaboradora"); await a.semCamada();
  await menu(); await a.clicar('[data-act="usr-off"]'); await a.sim(); await a.aviso("Acesso desativado"); certo((await api("POST", "/entrar", {casa:casa.casa, usuario:casa.bia.eu.id, pin:PIN.bia})).st >= 400, "quem foi desativada não entra"); await a.semCamada(); await menu(); await a.clicar('[data-act="usr-on"]'); await a.aviso("Acesso reativado"); await a.semCamada();
  await menu(); await a.clicar('[data-act="usr-convite"]'); await a.sim(); await a.ate("/#\\/convite\\//.test(S.convite || '')", "novo convite"); certo((await api("POST", "/entrar", {casa:casa.casa, usuario:casa.bia.eu.id, pin:PIN.bia})).st >= 400, "o PIN antigo deixou de valer"); await a.tecla("Escape"); await a.semCamada();
});
await teste("configurações e nome da casa", async () => {
  await a.rota("#/gestao"); await a.digitar('[data-e="h.name"]', "Casa do Lago"); await a.fila0(); await a.escolher("#cfg-tz", "America/Manaus"); await a.escolher("#cfg-ret", "90"); await a.clicar('[data-act="cfg-save"]'); await a.sim(); await a.ate('resid().tz === "America/Manaus" && resid().retencaoDias === 90', "configurações salvas"); await a.escolher("#cfg-tz", "America/Sao_Paulo"); await a.clicar('[data-act="cfg-save"]'); await a.ate('resid().tz === "America/Sao_Paulo"');
  await a.clicar('[data-act="casas"]'); await a.clicar('[data-act="rename"]'); await a.digitar("#pg-v", "Casa Teste"); await a.sim(); await a.aviso("Nome atualizado"); await a.fila0();
});
await teste("frases: editar, restaurar e desfazer", async () => {
  await a.rota("#/gestao/frases"); await a.digitar('[data-frase="0"]', "Frase nova"); await a.fila0(); await servidor(r => r.frases[0] === "Frase nova"); await a.clicar('[data-act="frases-reset"]'); await a.sim(); certo(await H('h.frases[0] !== "Frase nova"'), "restauradas"); await a.clicar("#toasts button", {texto:"Desfazer"}); igual(await H("h.frases[0]"), "Frase nova", "desfeito"); await a.fila0();
});
let copia;
await teste("cópia completa e arquivo da rotina são arquivos válidos, sem PIN", async () => {
  await a.rota("#/gestao/copias"); copia = await a.baixar('[data-act="backup"]'); const j = JSON.parse(copia.texto); certo(JSON.stringify(j).includes("Frase nova"), "traz a rotina"); certo(!/"(pin|sal|hash|segredo|token)"/i.test(copia.texto), "não traz PIN nem segredo"); copia = await a.baixar('[data-act="export-house"]'); igual(JSON.parse(copia.texto).type, "rotina-geral/casa", "arquivo da rotina");
});
await teste("restaurar uma versão anterior da rotina", async () => {
  const nome = await seg(".blocks[0].name"); await a.rota("#/editar/seg"); await ebl(0); await a.digitar('[data-e="b.0.name"]', "Nome trocado"); await a.fila0(); await a.rota("#/gestao/copias"); await a.avaliar("S.versoes = null; carregarVersoes()"); await a.ate('!!document.querySelector("[data-act=versao-rest]")', "lista de versões"); const antes = await a.avaliar("S.versoes.itens.length"); certo(antes >= 1, "há versões guardadas");
  await a.clicar('[data-act="versao-rest"]'); await a.sim(); await a.aviso("Rotina restaurada"); certo((await seg(".blocks[0].name")) !== "Nome trocado" || nome === "Nome trocado", "voltou");
});
await teste("usar um arquivo de rotina e recusar arquivo inválido", async () => {
  const ruim = path.join(os.tmpdir(), "rotina-ruim.json"); fs.writeFileSync(ruim, '{"a":1}'); await a.rota("#/gestao/copias"); await a.escolherArquivo('[data-act="import"]', ruim); await a.ate('!!document.querySelector("#toasts .erro")', "arquivo recusado"); fs.rmSync(ruim); await espera(300);
  await a.escolherArquivo('[data-act="import"]', copia.caminho); await a.ate('!!document.querySelector(".camada [data-r=sim]")', "pergunta antes de trocar"); await a.sim(); await a.fila0(); igual(await H("h.frases[0]"), "Frase nova", "rotina do arquivo");
});
await teste("sistema: situação do servidor e erros", async () => { await a.rota("#/gestao/sistema"); await a.clicar('[data-act="saude"]'); await a.tem("Funcionando, resposta em"); await a.tem("Nenhum erro registrado"); });
await teste("segunda casa: copiar a rotina, alternar e remover do aparelho", async () => {
  await a.rota("#/gestao/residencias"); await a.clicar('#conteudo a[data-nav="criar"]'); await a.digitar("#cr-nome", "Casa da Praia"); await a.digitar("#cr-adm", "Ana Lima"); await a.digitar("#cr-pin", PIN.adm); await a.digitar("#cr-pin2", PIN.adm); await a.clicar(".opcao", {texto:"Copiar de Casa Teste"}); await a.clicar("button[type=submit]"); await a.tem("Guarde o seu código"); await a.clicar('.fo-p [data-act="fechar"]'); await a.semCamada(); igual(await H("h.name"), "Casa da Praia", "casa aberta"); igual(await H("h.days.flatMap(d => d.blocks.flatMap(b => b.tasks)).some(t => t.resp)"), false, "sem responsáveis da outra casa");
  await a.clicar('[data-act="casas"]'); await a.clicar('.camada [data-act="house-use"]', {texto:"Casa Teste"}); await a.ate('H().name === "Casa Teste"', "alternar"); await a.rota("#/gestao/residencias"); await a.clicar('#conteudo [data-act="house-del"]'); await a.sim(); await a.aviso("Residência removida"); igual(await a.avaliar("connHouses().length"), 1, "sobrou uma"); igual((await casa.estado()).st, 200, "no servidor continua tudo");
});
await fim();
