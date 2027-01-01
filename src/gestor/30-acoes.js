/* ---------- ações ---------- */
const v = id => { const e = $("#" + id); return e ? e.value.trim() : ""; };
const erroEm = (id, msg) => { const e = $("#" + id); if (e) e.innerHTML = msg ? `<p class="erro-c">${icon("alert", "p")}${esc(msg)}</p>` : ""; };
// envia, mostra o resultado e recarrega os números; em caso de falha, nada é dado como feito
async function enviar(b, rota, corpo, msg, {erro = "fo-e", fecha = true} = {}){
  ocupado(b, true); try { const d = await pedir("POST", rota, corpo); if (fecha) fecharTudo(); await carregar(); if (msg) toast(msg, {tipo:"ok"}); return d; }
  catch(e) { if ($("#" + erro)) erroEm(erro, e.message); else toast(e.message, {tipo:"erro"}); return null; } finally { if (b.isConnected) ocupado(b, false); }
}
const baixarArquivo = (nome, texto, tipo) => { const u = URL.createObjectURL(new Blob([texto], {type:tipo})), a = Object.assign(document.createElement("a"), {href:u, download:nome}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
const mostrarChave = (chave, depois) => folha("Guarde a sua chave de acesso", `<p class="codigo"><b>${esc(chave)}</b></p><p class="ajuda">Ela aparece só agora e é o que abre o painel em outro aparelho. Guarde em lugar seguro e não envie a ninguém.</p>`, {tipo:"dialogo", nome:"chave", fixo:true, aoFechar:depois, pe:btn("Copiar", `data-act="chave-copiar" data-v="${esc(chave)}"`, {ic:"copy"}) + btn("Baixar", `data-act="chave-baixar" data-v="${esc(chave)}"`, {ic:"download"}) + btn("Já guardei", `data-act="fechar"`, {cls:"pri toda"})});
const copiar = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg, {tipo:"ok"}); } catch(e) { toast("Não foi possível copiar. Selecione o texto e copie.", {tipo:"erro"}); } };
const item = (doc, id) => ((S.d[doc] || {}).itens || []).find(x => x.id === id);
const peEdicao = (x, tipo) => (x ? (x.arquivado ? btn("Tirar do arquivo", `data-act="item-op" data-tipo="${tipo}" data-id="${esc(x.id)}" data-op="desarquivar"`) : btn("Arquivar", `data-act="item-op" data-tipo="${tipo}" data-id="${esc(x.id)}" data-op="arquivar"`) + (x.repete === "unica" ? "" : x.fim ? btn("Reabrir", `data-act="item-op" data-tipo="${tipo}" data-id="${esc(x.id)}" data-op="reabrir"`) : btn("Encerrar", `data-act="item-op" data-tipo="${tipo}" data-id="${esc(x.id)}" data-op="encerrar"`))) : "") + btn("Salvar", `data-act="item-salvar" data-tipo="${tipo}" ${x ? `data-id="${esc(x.id)}"` : ""}`, {cls:"pri toda"});
const camposValor = (x, rot) => `<div class="duas">${campo(rot, ent("it-valor", x ? paraCampo(valorEm(x, S.r.hoje) || x.valores.at(-1).valor) : "", `inputmode="decimal" placeholder="0,00"`))}${campo("Início", ent("it-inicio", x ? x.inicio : S.r.hoje, `type="date"`))}${x ? campo("Se o valor mudou, vale desde", ent("it-desde", S.r.hoje, `type="date"`)) : ""}</div>${x && x.valores.length > 1 ? `<p class="ajuda">Valores: ${x.valores.map(y => `${esc(x.moeda === "USD" ? dolar(y.valor/100) : reais(y.valor))} desde ${diaMes(y.desde)}`).join("; ")}.</p>` : ""}`;
const casasEnvio = async (casa, docs, rotulo) => { // envia em partes de até 3,5 MB
  let lote = {}, tam = 0; const nomes = Object.keys(docs); for (let i = 0; i < nomes.length; i++) { const t = JSON.stringify(docs[nomes[i]]).length; if (tam && tam + t > 3.5e6) { rotulo = (await pedir("POST", "receber", {casa, rotulo, docs:lote})).rotulo; lote = {}; tam = 0; } lote[nomes[i]] = docs[nomes[i]]; tam += t; } return (await pedir("POST", "receber", {casa, rotulo, docs:lote, fim:true})).rotulo; };

const ACOES = {
  fechar(){ fechar(); },
  pular(){ $("#conteudo").focus(); },
  async recarregar(b){ ocupado(b, true); try { await carregar(); S.erro = ""; } catch(e) { if (S.d) toast(e.message, {tipo:"erro"}); } finally { ocupado(b, false); pintar(); } },
  async atualizar(b){ ocupado(b, true); try { await pedir("POST", "atualizar", {}); await carregar(); toast("Números e cópias atualizados", {tipo:"ok"}); } catch(e) { toast(e.message, {tipo:"erro"}); } finally { ocupado(b, false); } },
  periodo(b){ pref("gper", {...(PREF.gper || {}), [b.dataset.nome]:Number(b.dataset.v)}); pintar(); },
  filtro(b){ S.filtro = b.dataset.v; pintar(); },
  tema(b){ const t = b.dataset.v; pref("tema", t); const esc2 = t === "escuro" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); document.documentElement.dataset.tema = esc2 ? "escuro" : "claro"; pintar(); },
  imprimir(){ window.print(); },
  planilha(){ const n = c => (c/100).toFixed(2).replace(".", ","); baixarArquivo(`gestao-${S.r.hoje}.csv`, "\ufeff" + [["Mês", "Receita", "Custo", "Resultado", "Clientes", "Residências", "Empresas", "Novos", "Saídas"], ...S.r.historico.map(x => [x.mes, n(x.receita), n(x.custo), n(x.lucro), x.clientes, x.residencias, x.empresas, x.novas, x.saidas])].map(l => l.join(";")).join("\r\n"), "text/csv;charset=utf-8"); },
  simular(){ const s = {clientes:lerNum(v("sm-c")), pessoas:lerNum(v("sm-p")), horasDia:lerNum(v("sm-h")), publicacoes:lerNum(v("sm-d"))}; if (Object.values(s).some(x => !(x >= 0)) || s.horasDia > 24) { toast("Preencha os quatro campos com números. As horas vão até 24.", {tipo:"erro"}); return; } S.sim = s; pintar(); },

  leitura(){ folha("Leitura do Netlify", `<p class="ajuda" style="margin-top:0">No Netlify, abra a equipe e entre em "Usage &amp; billing". Copie os números do ciclo atual.</p><div class="duas">${campo("Data", ent("le-data", S.r.hoje, `type="date" max="${S.r.hoje}"`))}${campo("Créditos usados no ciclo", ent("le-usados", "", `inputmode="decimal" placeholder="ex.: 45,8" autofocus`))}${campo("Publicações no ciclo", ent("le-pub", "", `inputmode="numeric" placeholder="ex.: 3"`))}</div><div id="fo-e" role="alert"></div>`, {pe:btn("Salvar leitura", `data-act="leitura-salvar"`, {cls:"pri"})}); },
  async "leitura-salvar"(b){ const usados = lerNum(v("le-usados")), publicacoes = v("le-pub") ? lerNum(v("le-pub")) : 0; if (isNaN(usados) || isNaN(publicacoes)) { erroEm("fo-e", "Use só números, como 45,8."); return; } await enviar(b, "leitura", {data:v("le-data"), usados, publicacoes}, "Leitura registrada"); },
  async "leitura-excluir"(b){ if (await confirmar({titulo:"Retirar esta leitura?", texto:"Ela sai dos cálculos. O histórico mostra que foi retirada.", ok:"Retirar", perigo:true})) await enviar(b, "leitura", {op:"excluir", id:b.dataset.id}, "Leitura retirada"); },

  contrato(b){ const x = item("contratos", b.dataset.id), casas = Object.entries(S.r.casas);
    folha(x ? x.cliente : "Novo contrato", `${campo("Cliente", ent("it-nome", x ? x.cliente : "", `maxlength="80" autocomplete="off" ${x ? "" : "autofocus"}`), {dica:"só o nome, sem CPF ou CNPJ"})}${campo("Tipo", sel("it-tipo", [["residencia", "Residência"], ["empresa", "Empresa"]], x ? x.tipo : "residencia"))}${camposValor(x, "Valor mensal em reais")}${casas.length ? `<div class="campo"><span>Casas no aplicativo <small>para calcular o custo deste cliente</small></span><div class="casas-l">${casas.map(([id, c]) => `<label><input type="checkbox" name="it-casa" value="${id}" ${x && (x.casas || []).includes(id) ? "checked" : ""}>${esc(c.nome)}<small>${plural(c.pessoas, "pessoa", "pessoas")}</small></label>`).join("")}</div></div>` : ""}${campo("Observação", `<textarea class="ent" id="it-obs" maxlength="300">${esc(x ? x.obs : "")}</textarea>`)}<div id="fo-e" role="alert"></div>`, {sub:x ? "Contrato" : "", pe:peEdicao(x, "contrato")}); },
  despesa(b){ const x = item("despesas", b.dataset.id);
    folha(x ? x.servico : "Nova despesa", `${campo("Serviço", ent("it-nome", x ? x.servico : "", `maxlength="80" autocomplete="off" ${x ? "" : "autofocus"}`))}<div class="duas">${campo("Moeda", sel("it-moeda", [["BRL", "Real"], ["USD", "Dólar"]], x ? x.moeda : "BRL"))}${campo("Cobrança", sel("it-repete", [["mensal", "Todo mês"], ["unica", "Uma vez só"]], x ? x.repete : "mensal"))}</div>${camposValor(x, "Valor")}${campo("Observação", `<textarea class="ent" id="it-obs" maxlength="300">${esc(x ? x.obs : "")}</textarea>`)}<div id="fo-e" role="alert"></div>`, {sub:x ? "Despesa" : "", pe:peEdicao(x, "despesa")}); },
  async "item-salvar"(b){
    const tipo = b.dataset.tipo, valor = lerValor(v("it-valor")); if (isNaN(valor)) { erroEm("fo-e", "Confira o valor. Exemplo: 450,00."); return; }
    const c = {op:"salvar", id:b.dataset.id, inicio:v("it-inicio"), valor, obs:v("it-obs"), ...(b.dataset.id ? {desde:v("it-desde") < v("it-inicio") ? v("it-inicio") : v("it-desde")} : {})};
    Object.assign(c, tipo === "contrato" ? {cliente:v("it-nome"), tipo:v("it-tipo"), casas:$$("[name=it-casa]:checked").map(x => x.value)} : {servico:v("it-nome"), moeda:v("it-moeda"), repete:v("it-repete")});
    await enviar(b, tipo, c, tipo === "contrato" ? "Contrato salvo. Projeções refeitas" : "Despesa salva");
  },
  async "item-op"(b){
    const {tipo, id, op} = b.dataset, x = item(tipo === "contrato" ? "contratos" : "despesas", id), nome = x.cliente || x.servico; let fim;
    if (op === "encerrar") { const c = folha(`Encerrar ${nome}?`, `${campo("Último dia", ent("en-fim", S.r.hoje, `type="date"`))}<p class="ajuda">O passado continua nos relatórios.</p><div id="en-e" role="alert"></div>`, {tipo:"dialogo", pe:btn("Cancelar", `data-act="fechar"`) + btn("Encerrar", `data-act="encerrar-ok" data-tipo="${tipo}" data-id="${esc(id)}"`, {cls:"per cheio"})}); return c; }
    if (op === "arquivar" && !(await confirmar({titulo:`Arquivar ${nome}?`, texto:"Sai das contas, inclusive dos meses passados. Dá para tirar do arquivo depois. Se o contrato ou serviço acabou, use Encerrar.", ok:"Arquivar", perigo:true}))) return;
    await enviar(b, tipo, {op, id, fim}, {arquivar:"Arquivado", desarquivar:"De volta às contas", reabrir:"Reaberto"}[op]);
  },
  async "encerrar-ok"(b){ await enviar(b, b.dataset.tipo, {op:"encerrar", id:b.dataset.id, fim:v("en-fim")}, "Encerrado", {erro:"en-e"}); },

  async config(b){ const cot = v("cf-cot") ? lerNum(v("cf-cot")) : null, orc = v("cf-orc") ? lerValor(v("cf-orc")) : null, ven = v("cf-ven") ? lerNum(v("cf-ven")) : null, dia = lerNum(v("cf-dia")); if ([cot, orc, ven, dia].some(x => x !== null && isNaN(x))) { toast("Há um campo com valor que não é número.", {tipo:"erro"}); return; } const c = S.d.config || {}; await enviar(b, "config", {plano:v("cf-plano"), cicloDia:dia, orcamento:orc, vendasMes:ven, ...(cot === (c.cotacao ? c.cotacao.valor : null) ? {} : {cotacao:cot})}, "Ajustes salvos"); },
  sair(){ confirmar({titulo:"Sair do painel?", texto:"Para voltar, você vai precisar da sua chave de acesso.", ok:"Sair"}).then(s => { if (s) { guardarSessao(null); S.d = S.r = null; history.replaceState(null, "", location.pathname); pintar(); } }); },
  async "gestor-convidar"(b){ ocupado(b, true); try { const d = await pedir("POST", "gestor", {op:"convidar"}), l = `${location.origin}/gestor/#convite/${d.convite}`; folha("Convite para administrar", `<p class="codigo" style="font-size:15px">${esc(l)}</p><p class="ajuda">Vale 2 dias e uma vez só. Quem entrar verá receitas, custos e clientes.</p>`, {tipo:"dialogo", pe:btn("Fechar", `data-act="fechar"`) + btn("Copiar convite", `data-act="convite-copiar" data-v="${esc(l)}"`, {cls:"pri", ic:"copy"})}); } catch(e) { toast(e.message, {tipo:"erro"}); } finally { ocupado(b, false); } },
  "convite-copiar"(b){ copiar(b.dataset.v, "Convite copiado"); },
  async "gestor-retirar"(b){ const g = S.d.gestores.find(x => x.id === b.dataset.id); if (await confirmar({titulo:`Retirar o acesso de ${g.nome}?`, texto:"Vale na hora, em todos os aparelhos.", ok:"Retirar", perigo:true})) await enviar(b, "gestor", {op:"desativar", id:g.id}, "Acesso retirado"); },
  async "nova-chave"(b){ if (!(await confirmar({titulo:"Trocar a chave de acesso?", texto:"A chave atual deixa de valer, e os outros aparelhos saem do painel.", ok:"Trocar"}))) return; const d = await enviar(b, "gestor", {op:"nova-chave"}); if (d) mostrarChave(d.chave); },
  async "sair-outros"(b){ await enviar(b, "gestor", {op:"sair-outros"}, "Os outros aparelhos saíram do painel"); },
  "chave-copiar"(b){ copiar(b.dataset.v, "Chave copiada"); },
  "chave-baixar"(b){ baixarArquivo("chave-painel-gestao.txt", `Painel da gestão ROTINA GERAL\r\n${location.origin}/gestor/\r\n\r\nChave de acesso: ${b.dataset.v}\r\n\r\nNão envie este arquivo a ninguém.\r\n`, "text/plain;charset=utf-8"); },

  async baixar(b){
    ocupado(b, true); try {
      const arq = {formato:"rotina-geral-copia-plataforma", versao:1, em:new Date().toISOString(), gestao:{config:S.d.config, leituras:S.d.leituras, contratos:S.d.contratos, despesas:S.d.despesas}, casas:{}};
      for (const id of Object.keys(S.r.casas)) { let desde = 0; const docs = arq.casas[id] = {}; while (desde !== null) { const d = await pedir("GET", `externa?casa=${id}&desde=${desde}`); Object.assign(docs, d.docs); desde = d.prox; } }
      baixarArquivo(`copia-plataforma-${S.r.hoje}.json`, JSON.stringify(arq), "application/json"); await pedir("POST", "externa-feita", {}); await carregar(); toast(`Cópia de ${plural(Object.keys(arq.casas).length, "casa", "casas")} baixada`, {tipo:"ok"});
    } catch(e) { toast(e.message, {tipo:"erro"}); } finally { ocupado(b, false); }
  },
  "enviar-arquivo"(){ $("#arq").click(); },
  async "voltar-casa"(b){
    const id = b.dataset.id, c = S.r.casas[id], nome = c ? c.nome : "Contratos, despesas e ajustes"; ocupado(b, true);
    try { const {rotulos} = await pedir("GET", "copias?casa=" + id), rot = r => `${diaMes(r.slice(0, 10))}${r.includes("-antes-") ? `, antes de voltar (${r.slice(-6, -4)}:${r.slice(-4, -2)})` : r.includes("-arquivo-") ? ", vinda do computador" : ""}`;
      folha(nome, rotulos.length ? `<p class="ajuda" style="margin-top:0">${c ? "A rotina e os registros voltam ao que eram. Pessoas e PINs não mudam, e dias registrados depois da cópia continuam." : "Contratos, despesas, leituras e ajustes voltam ao que eram."} Antes, a situação atual é guardada, e dá para desfazer.</p>${campo("Voltar à cópia de", sel("vo-rot", rotulos.map(r => [r, rot(r)]), rotulos[0]))}${campo(c ? `Para confirmar, escreva: ${nome}` : "Para confirmar, escreva: GESTAO", ent("vo-conf", "", `autocomplete="off"`))}<div id="fo-e" role="alert"></div>` : vazio("list", "Nenhuma cópia ainda", "A primeira é feita pela rotina automática, a cada 3 horas."), {sub:"Cópias de segurança", pe:rotulos.length ? btn("Voltar a esta cópia", `data-act="voltar-ok" data-id="${id}"`, {cls:"per cheio"}) : ""});
    } catch(e) { toast(e.message, {tipo:"erro"}); } finally { ocupado(b, false); }
  },
  async "voltar-ok"(b){ await enviar(b, "restaurar", {casa:b.dataset.id, rotulo:v("vo-rot"), confirmar:v("vo-conf")}, "Pronto: voltou à cópia escolhida"); },
  async "arquivo-ok"(b){
    const a = S.arquivo, id = v("ar-casa"); if (v("ar-conf").toLowerCase() !== "recuperar") { erroEm("fo-e", "Escreva RECUPERAR para confirmar."); return; } ocupado(b, true);
    try { const rotulo = await casasEnvio(id, a.casas[id]), existe = S.r.casas[id]; await pedir("POST", "restaurar", {casa:id, rotulo, confirmar:existe ? existe.nome : id}); await pedir("POST", "atualizar", {}); let link = ""; if (!existe) { const d = await pedir("POST", "convite-casa", {casa:id}); link = `${location.origin}/#/convite/${id}/${d.convite}`; }
      S.arquivo = null; fecharTudo(); await carregar(); if (link) folha("Casa recuperada", `<p style="margin-top:0">Os PINs não ficam na cópia. Envie este convite a quem administra a casa: ele permite criar um PIN novo e convidar as outras pessoas.</p><p class="codigo" style="font-size:15px">${esc(link)}</p>`, {tipo:"dialogo", pe:btn("Fechar", `data-act="fechar"`) + btn("Copiar convite", `data-act="convite-copiar" data-v="${esc(link)}"`, {cls:"pri", ic:"copy"})}); else toast("Casa recuperada a partir do arquivo", {tipo:"ok"});
    } catch(e) { erroEm("fo-e", e.message); } finally { if (b.isConnected) ocupado(b, false); }
  },
};
document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; const f = ACOES[b.dataset.act]; if (f) { if (b.tagName === "A") e.preventDefault(); f(b); } });
document.addEventListener("submit", async e => {
  e.preventDefault(); const b = $("button[type=submit]", e.target), c = convidada(); ocupado(b, true); erroEm("p-e", "");
  try {
    if (e.target.id === "f-entrar") { const d = await pedir("POST", "entrar", {chave:v("en-chave")}); guardarSessao({token:d.token}); abrirPainel(); return; }
    const d = await pedir("POST", c[1] === "ativar" ? "ativar" : "aceitar", {codigo:c[2], nome:v("at-nome")}); guardarSessao({token:d.token}); history.replaceState(null, "", location.pathname); mostrarChave(d.chave, abrirPainel);
  } catch(x) { erroEm("p-e", x.message); } finally { if (b.isConnected) ocupado(b, false); }
});
$("#arq").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return; let a = null; try { a = JSON.parse(await f.text()); } catch(x) {}
  if (!a || a.formato !== "rotina-geral-copia-plataforma" || !a.casas || !Object.keys(a.casas).length) { toast("Este arquivo não é uma cópia completa da plataforma.", {tipo:"erro"}); return; }
  S.arquivo = a; const nomes = Object.entries(a.casas).map(([id, d]) => [id, `${(d.meta && d.meta.nome) || id}${S.r.casas[id] ? "" : " (não existe mais no servidor)"}`]);
  folha("Recuperar de um arquivo", `<p class="ajuda" style="margin-top:0">Cópia feita em ${quando(Date.parse(a.em))}. A casa volta ao que era nessa data; antes, a situação atual é guardada.</p>${campo("Casa", sel("ar-casa", nomes, nomes[0][0]))}${campo("Para confirmar, escreva: RECUPERAR", ent("ar-conf", "", `autocomplete="off"`))}<div id="fo-e" role="alert"></div>`, {pe:btn("Recuperar casa", `data-act="arquivo-ok"`, {cls:"per cheio"})});
});
window.addEventListener("hashchange", () => { if (!sessao && convidada()) { delete $("#app").dataset.porta; } if (!camadas.length) { pintar(); window.scrollTo(0, 0); } });
window.addEventListener("scroll", () => $("#topo") && $("#topo").classList.toggle("rolado", window.scrollY > 6), {passive:true});
function abrirPainel(){ S.erro = ""; pintar(); if (sessao) carregar().catch(e => { S.erro = e.message; if (sessao) pintar(); }); }
abrirPainel();
