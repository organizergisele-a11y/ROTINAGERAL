// Central de Instruções: junta o conteúdo de fábrica (central-base.mjs) com o que a casa mudou e confere cada alteração.
// Na casa (h/{casa}/central) fica só o que foi alterado: {rev, itens:{tipo:{id:item}}, cores:{área:{cor, itens, obs}}, hist:[...]}.
// Funções puras, sem acesso ao armazenamento: quem lê, grava e confere a permissão é a API.
import { BASE } from "./central-base.mjs";
export { BASE };

export const TIPOS = {categorias:"Categoria", produtos:"Produto", equipamentos:"Equipamento", atividades:"Atividade", alertas:"Alerta"};
export const LIM_ITENS = 400, LIM_CENTRAL = 2_000_000, LIM_HIST = 300;
const SIT_USO = ["pendente", "aprovada", "contraindicada"], SIT_ITEM = ["pendente", "validar", "aprovada"], TONS = ["azul", "verde", "ouro", "grafite", "terra", "vinho", "lilas", "turquesa", "vermelho", "oliva"];
const NOME_SIT = {pendente:"pendente de validação", validar:"visível, a validar", aprovada:"aprovada", contraindicada:"contraindicada"};
export const CORES = ["", "azul", "verde", "amarelo", "vermelho", "rosa", "roxo", "laranja", "marrom", "bege", "cinza", "branco", "preto"];
const interna = id => id === "prototype" || id in Object.prototype, dono = (o, k) => o && Object.hasOwn(o, k) ? o[k] : undefined;
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, n);
const linhas = (v, n = 40, m = 400) => (Array.isArray(v) ? v : []).map(x => txt(x, m)).filter(Boolean).slice(0, n);
const idOk = s => typeof s === "string" && /^[\w-]{1,40}$/.test(s) && !interna(s), ids = (v, n = 60) => [...new Set((Array.isArray(v) ? v : []).filter(idOk))].slice(0, n);
const caminhos = v => [...new Set((Array.isArray(v) ? v : []).filter(s => typeof s === "string" && /^[\w-]{1,40}(\/[\w-]{1,40})?$/.test(s)))].slice(0, 30);
const seguro = u => { const s = txt(u, 500); return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : ""; };
const fontes = v => (Array.isArray(v) ? v : []).map(f => ({t:txt(f && f.t, 200), u:seguro(f && f.u)})).filter(f => f.t).slice(0, 20);
const foto = v => typeof v === "string" && /^(m:[A-Z2-9]{16}|[a-z0-9-]{1,60}\.(webp|png|jpg))$/.test(v) ? v : "";
const icone = v => typeof v === "string" && /^[a-z]{2,20}$/.test(v) ? v : "book";

/* só os campos conhecidos entram, com tamanho limitado: nada de fora vira campo novo no cadastro */
const LIMPAR = {
  categorias:b => ({nome:txt(b.nome, 80), desc:txt(b.desc, 240), ic:icone(b.ic), tom:TONS.includes(b.tom) ? b.tom : "ouro", subs:(Array.isArray(b.subs) ? b.subs : []).filter(s => s && idOk(s.id) && txt(s.nome, 80)).slice(0, 40).map(s => ({id:s.id, nome:txt(s.nome, 80)}))}),
  produtos:b => ({nome:txt(b.nome, 100), versao:txt(b.versao, 140), marca:txt(b.marca, 60), foto:foto(b.foto), ic:icone(b.ic), cats:caminhos(b.cats), finalidade:txt(b.finalidade, 600), preferencia:txt(b.preferencia, 400),
    versoes:(Array.isArray(b.versoes) ? b.versoes : []).map(v => ({n:txt(v && v.n, 140), i:txt(v && v.i, 300)})).filter(v => v.n).slice(0, 20),
    usos:(Array.isArray(b.usos) ? b.usos : []).filter(u => u && idOk(u.id)).slice(0, 40).map(u => ({id:u.id, nome:txt(u.nome, 120), situacao:SIT_USO.includes(u.situacao) ? u.situacao : "pendente", atividades:ids(u.atividades), local:u.local === "roupas" ? "roupas" : "casa", como:linhas(u.como, 20), dil:txt(u.dil, 300), tempo:txt(u.tempo, 200), cuidados:linhas(u.cuidados, 20), fontes:fontes(u.fontes), nota:txt(u.nota, 800)})),
    naoUsar:linhas(b.naoUsar), cuidados:linhas(b.cuidados), equipamentos:ids(b.equipamentos), armazenamento:linhas(b.armazenamento), pops:ids(b.pops), videos:linhas(b.videos, 10, 500).map(seguro).filter(Boolean), fontes:fontes(b.fontes), chaves:linhas(b.chaves, 40, 60)}),
  equipamentos:b => ({nome:txt(b.nome, 100), foto:foto(b.foto), ic:icone(b.ic), cats:caminhos(b.cats), situacao:SIT_ITEM.includes(b.situacao) ? b.situacao : "pendente", finalidade:txt(b.finalidade, 600), ambientes:ids(b.ambientes), uso:linhas(b.uso), higiene:linhas(b.higiene), armazenamento:txt(b.armazenamento, 400), cuidados:linhas(b.cuidados), pops:ids(b.pops), videos:linhas(b.videos, 10, 500).map(seguro).filter(Boolean), fontes:fontes(b.fontes), chaves:linhas(b.chaves, 40, 60)}),
  atividades:b => ({nome:txt(b.nome, 120), foto:foto(b.foto), ic:icone(b.ic), cats:caminhos(b.cats), situacao:SIT_ITEM.includes(b.situacao) ? b.situacao : "pendente", ambientes:ids(b.ambientes), area:BASE.areas.some(a => a.id === b.area) ? b.area : "", objetivo:txt(b.objetivo, 600), passos:linhas(b.passos), checklist:linhas(b.checklist), equipamentos:ids(b.equipamentos), cuidados:linhas(b.cuidados), evitar:linhas(b.evitar), semProduto:txt(b.semProduto, 400), pops:ids(b.pops), videos:linhas(b.videos, 10, 500).map(seguro).filter(Boolean), fontes:fontes(b.fontes), chaves:linhas(b.chaves, 40, 60)}),
  alertas:b => ({nome:txt(b.nome, 120), ic:icone(b.ic), nivel:b.nivel === "perigo" ? "perigo" : "atencao", situacao:SIT_ITEM.includes(b.situacao) ? b.situacao : "pendente", texto:txt(b.texto, 400), itens:linhas(b.itens), pops:ids(b.pops), fontes:fontes(b.fontes)})
};
const CAMPOS = {nome:"nome", desc:"descrição", ic:"ícone", tom:"cor da categoria", subs:"subcategorias", versao:"versão", marca:"marca", foto:"fotografia", cats:"categorias", finalidade:"finalidade", preferencia:"preferência", versoes:"versões do produto", usos:"aplicações", naoUsar:"onde não usar", cuidados:"cuidados", equipamentos:"equipamentos", armazenamento:"armazenamento", pops:"POPs", videos:"vídeos", fontes:"fontes", chaves:"palavras de busca", situacao:"situação", ambientes:"ambientes", uso:"modo de uso", higiene:"higienização", area:"área de cor", objetivo:"objetivo", passos:"passo a passo", checklist:"checklist", evitar:"o que evitar", semProduto:"aviso sobre produtos", nivel:"nível", texto:"texto", itens:"itens"};

export const baseDe = (tipo, id) => BASE.tipos[tipo].find(x => x.id === id);
const naCasa = (doc, tipo, id) => dono(dono((doc && doc.itens) || {}, tipo) || {}, id);
export const itemAtual = (doc, tipo, id) => naCasa(doc, tipo, id) || baseDe(tipo, id);

// tudo junto, na ordem: itens de fábrica (com a versão da casa, quando houver) e depois os criados pela casa
function juntarTipo(doc, tipo){
  const meus = ((doc && doc.itens) || {})[tipo] || {}, fabrica = new Set(BASE.tipos[tipo].map(x => x.id));
  const pronto = (x, deFabrica) => ({rev:0, ativo:true, ...x, fabrica:deFabrica, editado:deFabrica && Object.hasOwn(meus, x.id)});
  return [...BASE.tipos[tipo].map(x => pronto(dono(meus, x.id) || x, true)), ...Object.values(meus).filter(x => !fabrica.has(x.id)).map(x => pronto(x, false))];
}
// a equipe recebe só o que está ativo e liberado: aplicação pendente e anotação interna não saem do servidor
export function montar(doc, admin){
  const itens = Object.fromEntries(Object.keys(TIPOS).map(t => [t, juntarTipo(doc, t)])), cores = Object.fromEntries(BASE.areas.map(a => [a.id, {cor:"", itens:"", obs:"", ...(((doc && doc.cores) || {})[a.id] || {})}]));
  const out = {ambientes:BASE.ambientes, areas:BASE.areas, cores};
  if (admin) return {...out, ...itens, hist:((doc && doc.hist) || []).slice(0, LIM_HIST)};
  const limpo = ({rev, fabrica, editado, ativo, ...x}) => x;
  for (const t of Object.keys(TIPOS)) out[t] = itens[t].filter(x => x.ativo !== false && x.situacao !== "pendente").map(limpo);
  out.produtos = out.produtos.map(p => ({...p, usos:p.usos.filter(u => u.situacao !== "pendente").map(({nota, ...u}) => u)}));
  for (const a of Object.keys(out.cores)) { const {por, ...c} = out.cores[a]; out.cores[a] = c; }
  return out;
}

/* trava de segurança: modo de usar que junta produtos que liberam gás ou reagem entre si não chega à equipe.
   Linhas que proíbem a mistura ("não use com…") não contam. Não substitui a conferência do rótulo: pega só os casos conhecidos. */
const QUIMICA = {cloro:/\b(agua sanitaria|cloro|hipoclorito|candida|qboa|q boa|cloreto de cal)\b/, acido:/\b(vinagre|limao|acido|desincrustante|removedor de calcario)\b/, amonia:/\b(amonia|amoniaco|amoniacal)\b/, alcool:/\balcool\b/, peroxido:/\b(percarbonato|agua oxigenada|peroxido)\b/};
const REAGEM = [["cloro", "acido"], ["cloro", "amonia"], ["cloro", "alcool"], ["cloro", "peroxido"], ["peroxido", "acido"]], NOME_QUIM = {cloro:"água sanitária (cloro)", acido:"vinagre ou outro ácido", amonia:"amônia", alcool:"álcool", peroxido:"percarbonato ou água oxigenada"};
export function misturaPerigosa(linhas){
  const t = linhas.filter(Boolean).map(l => String(l).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/vinagre (branco )?de alcool/g, "vinagre").replace(/[^a-z0-9]+/g, " ")).filter(l => !/\b(nunca|nao|jamais|evite|evitar|sem cloro)\b/.test(l)).join(" | ");
  const r = REAGEM.find(([a, b]) => QUIMICA[a].test(t) && QUIMICA[b].test(t)); return r ? [NOME_QUIM[r[0]], NOME_QUIM[r[1]]] : null;
}

/* ---------- alterações (a API já conferiu que é a administradora) ---------- */
// quem: {id, nome, hoje (AAAA-MM-DD), agora (ms), novoId()}; falhar(status, mensagem, extra) interrompe.
export function alterar(doc, b, quem, falhar){
  doc = doc || {rev:0, itens:{}, cores:{}, hist:[]}; doc.itens ||= {}; doc.cores ||= {}; doc.hist ||= [];
  const op = txt(b.op, 20), registra = (acao, tipo, id, nome, det) => { doc.hist.unshift({id:quem.novoId(), em:quem.agora, por:quem.id, nome:quem.nome, acao, tipo, item:id, titulo:nome, det:txt(det, 400)}); doc.hist = doc.hist.slice(0, LIM_HIST); return {doc, resumo:`Central de Instruções: ${nome}, ${det}`, tipo, id}; };
  if (op === "cor") {
    const area = BASE.areas.find(a => a.id === b.area) || falhar(400, "Área desconhecida."), cor = CORES.includes(b.cor) ? b.cor : falhar(400, "Escolha uma cor da lista.");
    const nova = {cor, itens:txt(b.itens, 200), obs:txt(b.obs, 300), por:quem.id, nome:quem.nome, em:quem.agora}, antes = doc.cores[area.id] || {cor:"", itens:"", obs:""};
    if (antes.cor === nova.cor && antes.itens === nova.itens && antes.obs === nova.obs) return null;
    doc.cores[area.id] = nova; doc.rev++; return registra("cor", "cores", area.id, area.nome, cor ? `cor definida: ${cor}` : "cor voltou a ficar a definir");
  }
  const tipo = Object.hasOwn(TIPOS, String(b.tipo)) ? b.tipo : falhar(400, "Tipo de cadastro desconhecido."), meus = doc.itens[tipo] ||= {};
  const guardar = (item, atual, acao, det) => {
    item.rev = (Number(atual && atual.rev) || 0) + 1; item.ativo = item.ativo !== false; item.revisao = quem.hoje; item.revisor = quem.nome;
    meus[item.id] = item; doc.rev++;
    if (JSON.stringify(doc).length > LIM_CENTRAL) falhar(413, "A Central passou do tamanho máximo. Desative ou resuma alguns cadastros.");
    return registra(acao, tipo, item.id, item.nome, det);
  };
  // aprovar exige o modo de usar e a fonte: instrução sem origem não chega à equipe como aprovada
  const podeAprovar = (x, comUso) => { const como = comUso ? x.como : tipo === "atividades" ? x.passos : tipo === "equipamentos" ? x.uso : x.itens; if (!como || !como.length) falhar(400, `Para aprovar “${x.nome}”, escreva o modo de usar.`); if (!x.fontes || !x.fontes.length) falhar(400, `Para aprovar “${x.nome}”, informe a fonte: rótulo, fabricante ou quem confirmou.`); };
  const semMistura = (nome, linhas) => { const m = misturaPerigosa(linhas); if (m) falhar(400, `“${nome}” usa ${m[0]} junto com ${m[1]}. Essa combinação é perigosa e não pode ser liberada para a equipe. Corrija o texto ou deixe como pendente.`); };
  const carimbar = (novo, velho) => { if (velho && velho.situacao === novo.situacao) { if (velho.por) Object.assign(novo, {por:velho.por, em:velho.em}); } else if (velho || novo.situacao !== "pendente") Object.assign(novo, {por:quem.nome, em:quem.agora}); };
  const existente = id => { const x = idOk(id) ? itemAtual(doc, tipo, id) : null; if (!x) falhar(404, "Este cadastro não existe mais."); return x; };
  const conferirRev = x => { if (b.rev !== undefined && Number(b.rev) !== (Number(x.rev) || 0)) falhar(409, "Outra pessoa alterou este cadastro agora há pouco. Abra de novo para ver a versão atual."); };

  if (op === "salvar") {
    const bruto = b.item && typeof b.item === "object" && !Array.isArray(b.item) ? b.item : falhar(400, "Dados inválidos."), novo = !bruto.id, atual = novo ? null : existente(bruto.id);
    if (novo && Object.keys(meus).filter(id => !baseDe(tipo, id)).length >= LIM_ITENS) falhar(400, `O limite é de ${LIM_ITENS} cadastros novos por tipo.`);
    if (atual) conferirRev(atual);
    const limpo = LIMPAR[tipo](bruto); if (limpo.nome.length < 2) falhar(400, "Informe o nome.");
    if (tipo === "categorias") { const vistos = new Set(); for (const s of limpo.subs) { if (vistos.has(s.id)) falhar(400, "Há subcategorias repetidas."); vistos.add(s.id); } }
    else if (tipo !== "alertas" && !limpo.cats.length) falhar(400, "Escolha ao menos uma categoria.");
    if (tipo === "produtos") { const vistos = new Set(); for (const u of limpo.usos) {
      if (u.nome.length < 2) falhar(400, "Dê um nome para cada aplicação."); if (vistos.has(u.id)) falhar(400, "Há aplicações repetidas."); vistos.add(u.id);
      const v = atual && atual.usos.find(x => x.id === u.id); if (u.situacao === "aprovada" && !(v && v.situacao === "aprovada" && JSON.stringify({...v, por:0, em:0}) === JSON.stringify({...u, por:0, em:0}))) podeAprovar(u, true); if (u.situacao === "aprovada") semMistura(`${limpo.nome}: ${u.nome}`, [...u.como, u.dil]); carimbar(u, v);
    } } else if (limpo.situacao) { if (limpo.situacao === "aprovada") podeAprovar(limpo); if (limpo.situacao !== "pendente" && tipo !== "alertas") semMistura(limpo.nome, [...(limpo.passos || limpo.uso), ...(limpo.checklist || limpo.higiene)]); carimbar(limpo, atual); }
    const item = {id:novo ? "n" + quem.novoId().toLowerCase() : atual.id, ...limpo, ativo:atual ? atual.ativo !== false : true};
    const igual = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null), semCarimbo = l => (l || []).map(({por, em, ...u}) => u), mudou = novo ? [] : Object.keys(limpo).filter(k => CAMPOS[k] && !(k === "usos" ? igual(semCarimbo(atual.usos), semCarimbo(limpo.usos)) : igual(atual[k], limpo[k])));
    if (!novo && !mudou.length) return null;
    const trocas = novo || tipo !== "produtos" ? [] : limpo.usos.filter(u => { const v = atual.usos.find(x => x.id === u.id); return v && v.situacao !== u.situacao; }).map(u => `${u.nome}: ${NOME_SIT[u.situacao]}`);
    return guardar(item, atual, novo ? "criar" : "editar", novo ? "cadastro novo" : "mudou " + mudou.map(k => CAMPOS[k]).join(", ") + (trocas.length ? ` (${trocas.join("; ")})` : ""));
  }
  if (op === "situacao") {
    const atual = existente(b.id); conferirRev(atual); const item = structuredClone(atual);
    const alvo = tipo === "produtos" ? item.usos.find(u => u.id === b.uso) || falhar(404, "Esta aplicação não existe mais.") : tipo === "categorias" ? falhar(400, "Categoria não tem aprovação.") : item;
    const nova = (tipo === "produtos" ? SIT_USO : SIT_ITEM).includes(b.situacao) ? b.situacao : falhar(400, "Situação inválida.");
    if (alvo.situacao === nova) return null;
    const fonte = txt(b.fonte, 200);
    if (nova === "aprovada") { if (fonte) alvo.fontes = [...(alvo.fontes || []), {t:fonte, u:""}].slice(-20); podeAprovar(alvo, tipo === "produtos"); }
    if (tipo === "produtos" ? nova === "aprovada" : nova !== "pendente" && tipo !== "alertas") semMistura(alvo.nome, tipo === "produtos" ? [...alvo.como, alvo.dil] : [...(alvo.passos || alvo.uso), ...(alvo.checklist || alvo.higiene || [])]);
    alvo.situacao = nova; alvo.por = quem.nome; alvo.em = quem.agora;
    return guardar(item, atual, nova === "aprovada" ? "aprovar" : nova === "contraindicada" ? "contraindicar" : "editar", `${tipo === "produtos" ? alvo.nome + ": " : ""}${NOME_SIT[nova]}${nova === "aprovada" && fonte ? `, confirmada em: ${fonte}` : ""}`);
  }
  if (op === "ativo") {
    const atual = existente(b.id); conferirRev(atual); const ativo = b.ativo !== false; if ((atual.ativo !== false) === ativo) return null;
    return guardar({...structuredClone(atual), ativo}, atual, ativo ? "ativar" : "desativar", ativo ? "cadastro reativado" : "cadastro desativado");
  }
  if (op === "original") {
    const base = idOk(b.id) && baseDe(tipo, b.id) || falhar(404, "Só o conteúdo de fábrica pode voltar ao original."), atual = existente(b.id); if (!naCasa(doc, tipo, base.id)) return null; conferirRev(atual);
    const r = guardar({...structuredClone(base), ativo:atual.ativo !== false}, atual, "original", "voltou ao conteúdo original"); r.doc.itens[tipo][base.id].revisao = base.revisao; delete r.doc.itens[tipo][base.id].revisor; return r;
  }
  return falhar(400, "Operação desconhecida.");
}
