// O trabalho do dia: registrar, checklist, fotos, verificação, ocorrências, filtros, extras.
import {rotinaTeste, teste, fim, aparelho, casaTeste, igual, certo, espera, espiar, t, hoje, mais, FOTO, dia} from "./comum.mjs";
const rotina = rotinaTeste(); rotina.days.forEach(d => d.blocks[0].tasks[1].hora = "00:01 – 00:03"); const casa = await casaTeste({rotina}), bia = await aparelho({nome:"bia", largura:390, altura:844, celular:true}), ana = await aparelho({nome:"ana"});
await Promise.all([bia.entrar(casa, "bia"), ana.entrar(casa, "ana")]);
const st = (id, q) => espiar(async () => (await casa.reg(id)).status === q, `${id} = ${q}`, 11000), abre = async (ap, n) => { await ap.rota("#/dia/" + dia); await ap.clicar(`.at-c[data-otask="${t(n)}"]`); await ap.ate('!!camadaAberta("tarefa")', "abrir a atividade"); await espera(200); }, fecha = async ap => { await ap.avaliar("fecharTudo()"); await ap.semCamada(); await espera(80); };
await teste("registrar em um toque e desfazer antes do envio", async () => {
  await bia.rota("#/dia/" + dia); await bia.clicar(`[data-quick="${t(1)}"]`); await bia.aviso("Registrada"); igual(await bia.avaliar(`taskRec(S.date, findTask("${t(1)}")).status`), "concluida", "na tela");
  await bia.clicar("#toasts button", {texto:"Desfazer"}); igual(await bia.avaliar(`taskRec(S.date, findTask("${t(1)}")).status`), "pendente", "desfeito"); igual((await casa.reg(t(1))).status || "pendente", "pendente", "não chegou ao servidor");
  await bia.clicar(`[data-quick="${t(1)}"]`); await st(t(1), "concluida"); igual((await casa.reg(t(1))).enviadoPor, casa.bia.eu.id, "autoria");
});
await teste("desfazer o próprio registro já enviado", async () => { await abre(bia, 1); await bia.clicar('[data-tk="reabrir"]'); await bia.sim(); await st(t(1), "pendente"); await fecha(bia); });
await teste("iniciar, pausar com motivo, retomar e registrar", async () => {
  await abre(bia, 7); await bia.clicar('[data-tk="iniciar"]'); await st(t(7), "andamento"); await bia.clicar('[data-tk="pausar"]'); await bia.clicar("[data-sug]", {texto:"Almoço"}); await bia.sim(); await st(t(7), "pausada"); await bia.clicar('[data-tk="retomar"]'); await st(t(7), "andamento"); await bia.clicar('[data-tk="registrar"]'); await st(t(7), "concluida");
});
await teste("checklist: não registra com item faltando", async () => {
  await abre(bia, 3); await bia.clicar('[data-tk="iniciar"]'); await bia.ate('!document.querySelector("[data-ck=\\"0\\"]").disabled', "checklist liberado"); await bia.clicar('[data-k="ck0"]'); await bia.clicar('[data-tk="registrar"]'); await bia.aviso("Confirme todos os itens"); await bia.clicar('[data-k="ck1"]'); await bia.tem("2 de 2", ".camada"); await bia.clicar('[data-tk="registrar"]'); await st(t(3), "concluida");
  igual(Object.values((await casa.reg(t(3))).checklist), [true, true], "itens no servidor");
});
await teste("foto obrigatória: câmera, envio e visualização", async () => {
  await abre(bia, 4); await bia.clicar('[data-tk="iniciar"]'); await bia.ate('!!document.querySelector("[data-cam=depois]")', "botão da foto"); await bia.clicar('[data-tk="registrar"]'); await bia.aviso("Tire a foto do depois");
  await bia.escolherArquivo('[data-cam="depois"]', FOTO); await espiar(async () => ((await casa.reg(t(4))).fotos || []).some(f => f.tipo === "depois"), "foto no servidor"); await bia.ate('[...document.querySelectorAll(".camada .foto img,.camada [data-act=ver-foto] img")].some(i => i.naturalWidth > 0)', "miniatura"); await bia.clicar('[data-act="ver-foto"]'); await bia.ate('(document.querySelector(".visor img") || {}).naturalWidth > 0', "foto ampliada"); await bia.clicar('.visor [data-act="fechar"]');
  await bia.escolherArquivo('[data-gal="antes"]', FOTO); await espiar(async () => ((await casa.reg(t(4))).fotos || []).length === 2, "foto do antes"); await bia.clicar('[data-tk="registrar"]'); await st(t(4), "aguardando");
});
await teste("administradora recebe o aviso, pede correção e a colaboradora é avisada", async () => {
  await ana.avaliar("pull()"); await ana.ate('!!document.querySelector("[data-act=avisos] .n")', "contador de avisos"); await ana.clicar('[data-act="avisos"]'); await ana.tem("enviou para verificação", ".camada"); await ana.tecla("Escape"); await ana.semCamada();
  await ana.rota("#/verificar"); await ana.clicar('[data-act="fila-comecar"]'); await ana.clicar('[data-tk="devolver"]'); await ana.sim(); await ana.tem("Descreva objetivamente", ".camada"); await ana.digitar("#pg-v", "O canto ficou com pó. Refazer."); await ana.sim(); await st(t(4), "correcao");
  await bia.avaliar("pull()"); await bia.rota("#/avisos"); await bia.tem("Correção solicitada"); await abre(bia, 4); await bia.tem("O canto ficou com pó", ".camada");
});
await teste("corrigir, reenviar e aprovar", async () => {
  await bia.clicar('[data-tk="iniciar"]'); await st(t(4), "andamento"); await bia.escolherArquivo('[data-cam="depois"]', FOTO); await espiar(async () => ((await casa.reg(t(4))).fotos || []).some(f => f.ciclo === 2), "nova foto"); await bia.clicar('[data-tk="registrar"]'); await st(t(4), "aguardando");
  await ana.avaliar("pull()"); await ana.rota("#/verificar"); await ana.clicar(`[data-otask="${t(4)}"]`); await ana.tem("Fotos de envios anteriores", ".camada"); await ana.clicar('[data-tk="aprovar"]'); await st(t(4), "aprovada"); igual((await casa.reg(t(4))).aprovadoPor, casa.ana.eu.id, "quem aprovou"); await ana.tem("Nada para verificar");
});
await teste("leitura obrigatória libera o início", async () => {
  await abre(bia, 5); igual(await bia.avaliar('document.querySelector("[data-tk=iniciar]").disabled'), true, "travado antes da leitura"); await bia.clicar(".inst-b[data-proc]"); await bia.clicar('[data-act="proc-leu"]'); await bia.ate('!document.querySelector("[data-tk=iniciar]").disabled', "liberado"); await bia.clicar('[data-tk="registrar"]'); await st(t(5), "concluida");
});
await teste("não foi possível realizar: motivo obrigatório; administradora reabre", async () => {
  await abre(bia, 2); await bia.clicar('[data-tk="impossivel"]'); await bia.sim(); await bia.ate('!!document.querySelector("#pg-e .erro-c")', "motivo exigido"); await bia.clicar("[data-sug]", {texto:"Faltou produto"}); await bia.sim(); await st(t(2), "impossivel"); igual((await casa.reg(t(2))).motivoImp, "Faltou produto", "motivo");
  await ana.avaliar("pull()"); await abre(ana, 2); await ana.tem("Faltou produto", ".camada"); await ana.clicar('[data-tk="reabrir"]'); await ana.sim(); await st(t(2), "pendente"); await fecha(ana);
});
await teste("observação da atividade e pedido de orientação", async () => {
  await bia.avaliar("pull()"); await abre(bia, 2); await bia.digitar("#tk-obs", "Pó de café acabando"); await bia.clicar('[data-tk="obs"]'); await espiar(async () => (await casa.reg(t(2))).obs === "Pó de café acabando", "observação salva"); await bia.clicar('[data-tk="duvida"]'); await bia.digitar("#pg-v", "Qual xícara uso?"); await bia.sim(); await bia.aviso("Pedido de orientação enviado"); await espiar(async () => { const e = await casa.estado(); return JSON.stringify(e.notif || e).includes("Qual xícara uso?"); }, "pedido chegou"); await fecha(bia);
});
await teste("observação do dia salva sozinha e aparece para a administradora", async () => {
  await bia.rota("#/dia/" + dia); await bia.digitar("#obs", "Entrega da água às 15h"); await espiar(async () => ((await casa.estado()).dia.obs || {}).txt === "Entrega da água às 15h", "no servidor"); await bia.tem("Última: Bia Souza", "#saved"); await ana.rota("#/dia/" + dia); await ana.avaliar("pull()"); await ana.ate('document.querySelector("#obs").value === "Entrega da água às 15h"', "na outra tela");
});
await fim();
