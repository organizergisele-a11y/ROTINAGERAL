// Rotina do dia e início: filtros, navegação entre datas, atividades extras, pendências e números do dia.
import {rotinaTeste, teste, fim, aparelho, casaTeste, igual, certo, t, hoje, mais, dia} from "./comum.mjs";
const rotina = rotinaTeste(); rotina.days.forEach(d => d.blocks[0].tasks[1].hora = "00:01 – 00:03"); const casa = await casaTeste({rotina}); await casa.acao("bia", t(1), "registrar"); await casa.acao("bia", t(7), "registrar");
const bia = await aparelho({nome:"bia", largura:390, altura:844, celular:true}), ana = await aparelho({nome:"ana"}); await Promise.all([bia.entrar(casa, "bia"), ana.entrar(casa, "ana")]);
await teste("filtros da rotina e blocos recolhidos", async () => {
  await ana.rota("#/dia/" + dia); const n = () => ana.avaliar('document.querySelectorAll(".at").length'), todas = await n(); await ana.clicar('[data-act="pending"]'); certo(await n() < todas, "A fazer esconde as prontas"); await ana.clicar('[data-act="pending"]');
  await ana.clicar('[data-act="atrasadas"]'); igual(await n(), await ana.avaliar("contagem(S.date).atrasadas"), "só as atrasadas"); await ana.clicar('[data-act="atrasadas"]'); igual(await n(), todas, "volta tudo");
  await ana.clicar('[data-act="collapse"]'); await ana.ate('!document.querySelector(".bl-c.aberto")', "recolher"); await ana.clicar('[data-act="expand"]'); await ana.ate('document.querySelectorAll(".bl-c.aberto").length === document.querySelectorAll(".bloco").length', "abrir"); await ana.clicar(".bl-h[data-toggle]"); await ana.ate('!document.querySelector(".bl-c").classList.contains("aberto")', "fechar um bloco"); await ana.clicar(".bl-h[data-toggle]");
});
await teste("navegar pelos dias: setas, semana, data e voltar para hoje", async () => {
  await ana.clicar('[data-act="nextday"]'); await ana.ate(`S.date === "${mais(hoje, 1)}"`, "próximo dia"); await ana.clicar('[data-act="today"]'); await ana.ate(`S.date === "${hoje}"`, "hoje"); await ana.clicar('[data-act="prevday"]'); await ana.ate(`S.date === "${mais(hoje, -1)}"`, "dia anterior"); await ana.clicar('[data-act="today"]'); await ana.escolher("#dpick", mais(hoje, -7)); await ana.ate(`S.date === "${mais(hoje, -7)}"`, "data escolhida"); await ana.clicar(".semana [data-open]"); await ana.clicar('[data-act="today"]'); await ana.ate(`S.date === "${hoje}"`);
  await ana.clicar('[data-act="hidefrase"]'); await ana.ate('!document.querySelector("[data-act=hidefrase]")', "esconder a frase");
});
let extra;
await teste("atividade extra: criar, aparecer para a equipe, excluir e desfazer", async () => {
  await ana.clicar('[data-act="extra-new"]'); await ana.clicar('[data-act="extra-save"]'); await ana.aviso("Descreva a atividade"); await ana.digitar("#xt-t", "Receber a entrega de flores"); await ana.escolher("#xt-resp", casa.bia.eu.id); await ana.digitar("#xt-hora", "15:00 – 15:30"); await ana.clicar('[data-act="extra-save"]'); await ana.aviso("Adicionada à rotina"); await ana.fila0(); extra = await ana.avaliar("H().extras[0].id");
  await bia.avaliar("pull()"); await bia.rota("#/dia/" + dia); await bia.tem("Receber a entrega de flores"); await bia.clicar('[data-act="mine"]'); await bia.tem("Receber a entrega de flores"); await bia.clicar('[data-act="mine"]');
  await ana.clicar(`.at-c[data-otask="${extra}"]`); await ana.clicar('[data-act="extra-del"]'); await ana.sim(); await ana.ate("!H().extras.length", "excluir"); await ana.clicar("#toasts button", {texto:"Desfazer"}); await ana.ate("H().extras.length === 1", "desfazer"); await ana.fila0();
});
await teste("início: próxima atividade, pendências e andamento com dados reais", async () => {
  await ana.rota("#/"); const r = await ana.avaliar("(() => { const c = contagem(todayISO()); return {f:c.feitas, t:c.total}; })()"); await ana.tem(`${r.f} de ${r.t}`); const e = await casa.estado(); igual(Object.values(e.dia.tarefas).filter(x => ["concluida","aprovada","aguardando"].includes(x.status)).length, r.f, "o total da tela é o do servidor");
  await ana.clicar('[data-act="ver-atrasadas"]'); await ana.ate("S.soAtrasadas && rotaAtual().v === 'dia'", "atalho de atrasadas"); await ana.avaliar("S.soAtrasadas = S.soPendentes = false"); await ana.rota("#/"); await ana.clicar('[data-periodo="30"]'); await ana.ate("PREF.periodo == 30", "período"); await ana.clicar('[data-act="exec-tabela"]'); await ana.ate('!!document.querySelector("#conteudo table")', "tabela do gráfico"); await ana.clicar('[data-act="exec-tabela"]'); if (await ana.avaliar('!!document.querySelector("[data-act=at-tudo]")')) await ana.clicar('[data-act="at-tudo"]');
  await bia.rota("#/"); await bia.clicar("#conteudo [data-quick]"); await bia.fila0();
});
await teste("sem-filtro: mostra tudo quando o filtro não acha nada", async () => { await ana.rota("#/dia/" + dia); await ana.avaliar('S.soAtrasadas = true; setDate(addDays(todayISO(), 1)); go("dia/" + weekdayId(S.date))'); await ana.tem("Nada atrasado"); await ana.clicar('[data-act="sem-filtro"]'); await ana.ate('document.querySelectorAll(".at").length > 3', "mostrar tudo"); });
await teste("pendências: mostra as principais e abre o resto", async () => {
  for (const n of [2, 3, 4, 5, 6, 8]) igual((await casa.acao("ana", t(n), "impossivel", {txt:"Faltou produto " + n})).st, 200, "ocorrência " + n); await ana.avaliar("pull()"); await ana.rota("#/"); const n = () => ana.avaliar('document.querySelectorAll("[data-k=at] .li").length'), antes = await n(); await ana.clicar('[data-act="at-tudo"]'); await ana.ate(`document.querySelectorAll("[data-k=at] .li").length > ${antes}`, "abrir o resto");
});
await fim();
