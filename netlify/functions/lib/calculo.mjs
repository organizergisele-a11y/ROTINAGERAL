// Cálculos da gestão da plataforma: preços, ciclo de créditos, previsão, clientes, custos e recomendações.
// Só contas, sem acesso a dados: o servidor e o painel usam este mesmo arquivo, para nunca mostrarem números diferentes.

/* ---------- preços e regras do Netlify ----------
   Conferidos na documentação oficial na data abaixo. Mudou lá? Mude aqui, com a data nova. */
export const CONFERIDO = "2027-01-01";
export const FONTES = {
  planos: "https://www.netlify.com/pricing/",
  creditos: "https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/",
  contrato: "https://www.netlify.com/pdf/self-serve-subscription-agreement.pdf",
};
export const PLANOS = [
  {id: "free", nome: "Free", usd: 0, creditos: 300, pacote: null},
  {id: "personal", nome: "Personal", usd: 9, creditos: 1000, pacote: {creditos: 500, usd: 5}},
  {id: "pro", nome: "Pro", usd: 20, creditos: 3000, pacote: {creditos: 1500, usd: 10}},
];
export const CUSTO = {publicacao: 15, gbHora: 10, gb: 20, pedidos10mil: 2}; // em créditos; a função usa 1 GB de memória
export const LIMITE_POR_REDE = 300; // pedidos por minuto de um mesmo endereço de internet (rateLimit da API)
// medido pelo próprio medidor, na prévia, com 293 pedidos de 6 pessoas de teste. Vale enquanto não há uso real suficiente.
// pedidosPorHora: uma tela em uso consulta a cada 15 segundos
export const REFERENCIA = {em: "2027-01-01", msPorPedido: 80, bytesPorPedido: 2200, pedidosPorHora: 240};

export const NIVEIS = ["verde", "amarelo", "laranja", "vermelho"];
export const nivelDe = pct => pct === null || pct === undefined || Number.isNaN(pct) ? null : pct > 85 ? "vermelho" : pct > 70 ? "laranja" : pct > 50 ? "amarelo" : "verde";
export const pior = lista => NIVEIS[Math.max(0, ...lista.filter(Boolean).map(n => NIVEIS.indexOf(n)))];
export const creditosDeUso = ({n = 0, ms = 0, bytes = 0} = {}) => ms / 3.6e6 * CUSTO.gbHora + n / 1e4 * CUSTO.pedidos10mil + bytes / 1e9 * CUSTO.gb;

/* ---------- datas (texto AAAA-MM-DD) ---------- */
export const somaDias = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const entreDias = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
export const mesDe = d => d.slice(0, 7);
export const somaMeses = (m, n) => { const [a, b] = m.split("-").map(Number), x = new Date(Date.UTC(a, b - 1 + n, 1)); return x.toISOString().slice(0, 7); };
export const fimDoMes = m => somaDias(somaMeses(m, 1) + "-01", -1);
// horário de Brasília: sem horário de verão desde 2019
export const diaBR = ms => new Date(ms - 3 * 36e5).toISOString().slice(0, 10);

// ciclo de cobrança: começa no dia informado e termina na véspera do mês seguinte
export function cicloDe(hoje, dia = 12){
  const m = mesDe(hoje), d = String(dia).padStart(2, "0"), ini = hoje.slice(8) >= d ? `${m}-${d}` : `${somaMeses(m, -1)}-${d}`, fim = somaDias(`${somaMeses(mesDe(ini), 1)}-${d}`, -1);
  return {ini, fim, total: entreDias(ini, fim) + 1, passados: entreDias(ini, hoje) + 1, restantes: entreDias(hoje, fim)};
}

/* ---------- consumo e previsão ---------- */
// junta os dias medidos de todos os meses, do mais antigo para o mais novo
export const diasMedidos = meses => Object.values(meses || {}).flatMap(m => Object.entries((m && m.dias) || {}).map(([data, v]) => ({data, ...v}))).sort((a, b) => a.data < b.data ? -1 : 1);
export const publicacoesMedidas = meses => Object.values(meses || {}).flatMap(m => Object.values((m && m.deploys) || {})).sort((a, b) => a - b);

export function preverCreditos({plano, ciclo, hoje, leituras = [], dias = [], publicacoes = [], agora}){
  const total = plano.creditos, leitura = leituras.filter(l => l.data >= ciclo.ini && l.data <= ciclo.fim).sort((a, b) => a.em - b.em).pop() || null;
  const noCiclo = dias.filter(d => d.data >= ciclo.ini && d.data <= hoje), inicioMs = Date.parse(ciclo.ini + "T03:00:00Z");
  let usado, pubs;
  if (leitura) {
    // do que o Netlify mostrou em diante: o que o próprio app mediu e as publicações que apareceram
    const depois = publicacoes.filter(p => p > leitura.em).length, parcial = noCiclo.filter(d => d.data > leitura.data).reduce((a, d) => a + creditosDeUso(d), 0);
    usado = leitura.usados + parcial + depois * CUSTO.publicacao; pubs = (leitura.publicacoes || 0) + depois;
  } else if (dias.some(d => d.data <= ciclo.ini)) { // só quando a medição cobre o ciclo inteiro: começada no meio, mostraria uma folga falsa
    pubs = publicacoes.filter(p => p >= inicioMs).length; usado = noCiclo.reduce((a, d) => a + creditosDeUso(d), 0) + pubs * CUSTO.publicacao; }
  else return {total, usado: null, pct: null, fim: null, fimPct: null, esgota: null, nivel: null, leitura: null};
  // ritmo do uso: média dos últimos 7 dias completos; sem eles, o que a leitura oficial permite calcular
  const completos = dias.filter(d => d.data < hoje).slice(-7), decorrido = Math.max(7, ciclo.passados);
  const usoDia = completos.length >= 3 ? completos.reduce((a, d) => a + creditosDeUso(d), 0) / completos.length : leitura ? Math.max(0, leitura.usados - (leitura.publicacoes || 0) * CUSTO.publicacao) / Math.max(1, entreDias(ciclo.ini, leitura.data) + 1) : usado / decorrido;
  const pubDia = pubs / decorrido, ritmo = usoDia + pubDia * CUSTO.publicacao, fim = usado + ritmo * ciclo.restantes, sobra = total - usado;
  const faltam = ritmo > 0 ? Math.ceil(sobra / ritmo) : Infinity, esgota = sobra <= 0 ? hoje : faltam <= ciclo.restantes ? somaDias(hoje, faltam) : null;
  const pct = usado / total * 100, fimPct = fim / total * 100;
  // o nível olha para o fim do ciclo, não só para hoje; faltando 7 dias ou menos para acabar, é vermelho
  const nivel = esgota && entreDias(hoje, esgota) <= 7 ? "vermelho" : nivelDe(fimPct);
  return {total, usado, pct, fim, fimPct, esgota, nivel, leitura, estimado: !leitura, usoDia, pubDia, publicacoes: pubs, publicacoesPossiveis: Math.max(0, Math.floor((sobra - usoDia * ciclo.restantes) / CUSTO.publicacao))};
}

/* ---------- clientes, receita e despesas (valores em centavos) ---------- */
export const valorEm = (x, data) => { let v = 0; for (const r of [...(x.valores || [])].sort((a, b) => a.desde < b.desde ? -1 : 1)) if (r.desde <= data) v = r.valor; return v; };
export const vigente = (x, data) => !x.arquivado && x.inicio <= data && (!x.fim || x.fim >= data);
export function clientesEm(contratos, data){
  const a = (contratos || []).filter(c => vigente(c, data)), por = t => a.filter(c => c.tipo === t);
  return {total: a.length, residencias: por("residencia").length, empresas: por("empresa").length, receita: a.reduce((s, c) => s + valorEm(c, data), 0), lista: a};
}
// despesa do mês: as mensais valem enquanto vigentes; as únicas, só no mês em que ocorreram. Dólar sem cotação não vira número inventado.
export function despesasDoMes(despesas, mes, cotacao, ate = fimDoMes(mes)){
  let centavos = 0, semCotacao = 0; const itens = [];
  for (const d of despesas || []) {
    if (d.arquivado) continue;
    const cabe = d.repete === "unica" ? mesDe(d.inicio) === mes && d.inicio <= ate : d.inicio <= ate && (!d.fim || d.fim >= mes + "-01"); if (!cabe) continue;
    const v = valorEm(d, ate) || valorEm(d, d.fim || ate); if (d.moeda === "USD" && !cotacao && v) { semCotacao++; continue; }
    const c = d.moeda === "USD" ? Math.round(v * (cotacao || 0)) : v; centavos += c; itens.push({id: d.id, servico: d.servico, centavos: c});
  }
  return {centavos, semCotacao, itens};
}
export const mesesAte = (hoje, n) => Array.from({length: n}, (_, i) => somaMeses(mesDe(hoje), i - n + 1));
export function historicoFinanceiro({contratos, despesas, cotacao, hoje, n = 12}){
  return mesesAte(hoje, n).map(mes => {
    const ate = mes === mesDe(hoje) ? hoje : fimDoMes(mes), c = clientesEm(contratos, ate), d = despesasDoMes(despesas, mes, cotacao, ate), ativos = (contratos || []).filter(x => !x.arquivado);
    return {mes, clientes: c.total, residencias: c.residencias, empresas: c.empresas, receita: c.receita, custo: d.centavos, lucro: c.receita - d.centavos, novas: ativos.filter(x => mesDe(x.inicio) === mes && x.inicio <= ate).length, saidas: ativos.filter(x => x.fim && mesDe(x.fim) === mes && x.fim < ate).length};
  });
}

/* ---------- planos ---------- */
export function custoDoPlano(plano, creditos){
  if (creditos <= plano.creditos) return {usd: plano.usd, pacotes: 0};
  if (!plano.pacote) return null; // no Free não há compra de créditos: o site sai do ar
  const pacotes = Math.ceil((creditos - plano.creditos) / plano.pacote.creditos); return {usd: plano.usd + pacotes * plano.pacote.usd, pacotes};
}
export function compararPlanos(creditosMes, {pagantes = 0, folga = 1.25} = {}){
  const preciso = Math.ceil((creditosMes || 0) * folga);
  const opcoes = PLANOS.map(p => { const c = custoDoPlano(p, preciso), contrato = p.id === "free" && pagantes > 0; return {...p, custo: c ? c.usd : null, pacotes: c ? c.pacotes : 0, serve: !!c && !contrato, motivo: !c ? "Não cobre o consumo previsto" : contrato ? "O contrato permite suspender sites gratuitos sem aviso" : c.pacotes ? `Cobre com ${c.pacotes} pacote${c.pacotes > 1 ? "s" : ""} extra${c.pacotes > 1 ? "s" : ""} de créditos` : "Cobre com folga"}; });
  const escolha = opcoes.filter(o => o.serve).sort((a, b) => a.custo - b.custo || b.creditos - a.creditos)[0];
  return {preciso, opcoes, escolha};
}
// quanto consome uma operação de determinado tamanho (simulador)
export function simular({clientes, pessoas, horasDia, diasMes = 22, publicacoes = 4, porPedido = REFERENCIA}){
  const pedidos = clientes * pessoas * horasDia * diasMes * porPedido.pedidosPorHora;
  const uso = creditosDeUso({n: pedidos, ms: pedidos * porPedido.msPorPedido, bytes: pedidos * porPedido.bytesPorPedido}), creditos = uso + publicacoes * CUSTO.publicacao;
  return {pedidos, uso, creditos, ...compararPlanos(creditos, {pagantes: clientes})};
}

/* ---------- crescimento: 30, 60 e 90 dias ---------- */
export function projetarCrescimento({contratos, hoje, vendasMes = null, usoMes = null, publicacoesMes = 0, n = 3}){
  const agora = clientesEm(contratos, hoje), datas = (contratos || []).filter(c => !c.arquivado).map(c => c.inicio).sort(), idade = datas.length ? entreDias(datas[0], hoje) : 0;
  // só há tendência com pelo menos 60 dias de história; antes disso vale a meta informada, como hipótese
  let ritmo = null, base = null;
  if (idade >= 60) { const janela = Math.min(90, idade), antes = clientesEm(contratos, somaDias(hoje, -janela)).total; ritmo = (agora.total - antes) / janela * 30; base = "historico"; }
  else if (vendasMes !== null && vendasMes !== undefined) { ritmo = vendasMes; base = "meta"; }
  const ticket = agora.total ? agora.receita / agora.total : null, porCliente = agora.total && usoMes !== null ? usoMes / agora.total : null;
  return {ritmo, base, ticket, pontos: [30, 60, 90].slice(0, n).map(d => {
    if (ritmo === null) return {dias: d, clientes: null};
    const clientes = Math.max(0, Math.round(agora.total + ritmo * d / 30)), creditos = porCliente === null ? null : porCliente * clientes + publicacoesMes * CUSTO.publicacao;
    return {dias: d, clientes, receita: ticket === null ? null : Math.round(ticket * clientes), creditos, plano: creditos === null ? null : compararPlanos(creditos, {pagantes: clientes}).escolha};
  })};
}

/* ---------- retrato completo: o que o painel mostra e o que o alerta usa ---------- */
const LIM_HIST = [50, 100, 200, 400, 800, 1600, 3200, 6400, 15000];
export const faixa = ms => { const i = LIM_HIST.findIndex(l => ms <= l); return i < 0 ? LIM_HIST.length - 1 : i; };
export const percentil = (hist, p) => { const tot = (hist || []).reduce((a, b) => a + b, 0); if (!tot) return null; let s = 0; for (let i = 0; i < hist.length; i++) { s += hist[i]; if (s >= tot * p) return LIM_HIST[i]; } return LIM_HIST.at(-1); };
const brl = c => (c / 100).toLocaleString("pt-BR", {style: "currency", currency: "BRL"}), dataBR = d => d.split("-").reverse().join("/"), num = (v, c = 0) => v.toLocaleString("pt-BR", {maximumFractionDigits: c, minimumFractionDigits: c});

export function resumir(d, agora){
  const hoje = diaBR(agora), cfg = d.config || {}, plano = PLANOS.find(p => p.id === cfg.plano) || PLANOS[0], ciclo = cicloDe(hoje, cfg.cicloDia || 12), cotacao = cfg.cotacao ? cfg.cotacao.valor : null;
  const contratos = (d.contratos || {}).itens || [], despesas = (d.despesas || {}).itens || [], casas = (d.residencias || {}).casas || {}, leituras = (d.leituras || {}).itens || [];
  const dias = diasMedidos(d.meses), publicacoes = publicacoesMedidas(d.meses), creditos = preverCreditos({plano, ciclo, hoje, leituras, dias, publicacoes, agora});
  const clientes = clientesEm(contratos, hoje), custo = despesasDoMes(despesas, mesDe(hoje), cotacao, hoje), hist = historicoFinanceiro({contratos, despesas, cotacao, hoje, n: 12}), lucro = clientes.receita - custo.centavos;

  // custo por cliente: dividido pelo uso medido de cada casa; sem medição, em partes iguais
  const uso = {}; for (const m of Object.values(d.meses || {}).slice(-2)) for (const [c, v] of Object.entries((m && m.casas) || {})) uso[c] = (uso[c] || 0) + v[1];
  const peso = c => (c.casas || []).reduce((s, x) => s + (uso[x] || 0), 0), somaPeso = clientes.lista.reduce((s, c) => s + peso(c), 0);
  const custoMedio = tipo => { const l = clientes.lista.filter(c => c.tipo === tipo); if (!l.length || custo.semCotacao) return null; return Math.round(custo.centavos * (somaPeso ? l.reduce((s, c) => s + peso(c), 0) / somaPeso : l.length / clientes.total) / l.length); };

  const ult7 = dias.slice(-7), ult30 = dias.slice(-30), soma = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0), hist7 = ult7.reduce((a, x) => (x.hist || []).map((v, i) => v + (a[i] || 0)), []), pedidos7 = soma(ult7, "n");
  const p95 = pedidos7 >= 50 ? percentil(hist7, .95) : null, erros = pedidos7 >= 50 ? soma(ult7, "e5") / pedidos7 * 100 : null, usoMes = ult30.length >= 3 ? ult30.reduce((a, x) => a + creditosDeUso(x), 0) / ult30.length * 30 : null;
  const pub30 = publicacoes.filter(p => p > agora - 30 * 864e5).length, pico = ult30.reduce((a, x) => (x.pico || 0) > a.v ? {v: x.pico, data: x.data, slot: x.picoSlot} : a, {v: 0}), picoCasa = ult30.reduce((a, x) => (x.picoCasa || 0) > a.v ? {v: x.picoCasa, casa: x.picoCasaId, data: x.data} : a, {v: 0});
  const medido = pedidos7 >= 200 ? {msPorPedido: soma(ult7, "ms") / pedidos7, bytesPorPedido: soma(ult7, "bytes") / pedidos7, pedidosPorHora: REFERENCIA.pedidosPorHora} : REFERENCIA;
  const crescimento = projetarCrescimento({contratos, hoje, vendasMes: cfg.vendasMes ?? null, usoMes, publicacoesMes: pub30}), creditosMes = (usoMes ?? (creditos.usoDia || 0) * 30) + Math.max(pub30, creditos.publicacoes || 0) * CUSTO.publicacao, planos = compararPlanos(creditosMes, {pagantes: clientes.total});

  const dv = Object.entries((d.disponibilidade || {}).dias || {}).filter(([x]) => x > somaDias(hoje, -30)).map(x => x[1]), certas = dv.reduce((a, x) => a + x[0], 0), falhas = dv.reduce((a, x) => a + x[1], 0), disponibilidade = certas + falhas ? {pct: certas / (certas + falhas) * 100, total: certas + falhas, falhas} : null;

  /* alertas: "publico" entra na cor que o GitHub enxerga (só a cor, nunca os números) */
  const A = [], al = (id, nivel, titulo, texto, x = {}) => A.push({id, nivel, titulo, texto, ...x});
  if (creditos.usado !== null && creditos.nivel !== "verde") al("creditos", creditos.nivel, creditos.esgota ? `Os créditos acabam em ${dataBR(creditos.esgota)}` : `Créditos devem fechar o ciclo em ${num(creditos.fimPct)}%`, creditos.nivel === "amarelo" ? "Acompanhe a tendência e junte as próximas mudanças em uma publicação só." : plano.pacote ? "Reduza publicações ou compre um pacote extra de créditos. Sem créditos, todos os sites da conta param." : "No plano Free não há compra de créditos: se acabarem, todos os sites da conta param até o próximo ciclo. Segure as publicações ou mude de plano.", {publico: true, acao: "capacidade"});
  if (creditos.usado === null) al("medicao", "amarelo", "Ainda sem leitura de consumo", "Registre a leitura do painel do Netlify para começar a previsão.", {acao: "capacidade"});
  const idadeLeitura = creditos.leitura ? entreDias(creditos.leitura.data, hoje) : null; if (creditos.usado !== null && (idadeLeitura === null || idadeLeitura > 7)) al("leitura", "amarelo", idadeLeitura === null ? "Sem leitura oficial neste ciclo" : `Última leitura oficial há ${idadeLeitura} dias`, "Os números abaixo são a estimativa do próprio aplicativo. Confirme com o painel do Netlify.", {acao: "capacidade"});
  if (p95 !== null && p95 > 800) al("lentidao", p95 > 3200 ? "vermelho" : p95 > 1600 ? "laranja" : "amarelo", "Respostas lentas do servidor", `5% dos pedidos levam mais de ${num(p95 / 1000, 1)} s. Peça ao agente uma análise de desempenho.`, {publico: true, acao: "capacidade"});
  if (erros !== null && erros > .5) al("erros", erros > 3 ? "vermelho" : erros > 1 ? "laranja" : "amarelo", "Erros no servidor acima do normal", `${num(erros, 1)}% dos pedidos dos últimos 7 dias falharam. Peça ao agente para investigar.`, {publico: true, acao: "capacidade"});
  if (disponibilidade && disponibilidade.total >= 100 && disponibilidade.pct < 99.5) al("fora", disponibilidade.pct < 98 ? "vermelho" : disponibilidade.pct < 99 ? "laranja" : "amarelo", "O site ficou fora do ar mais do que o normal", `${falhas} de ${disponibilidade.total} conferências falharam em 30 dias.`, {publico: true, acao: "inicio"});
  const pessoasPorRede = Math.floor(LIMITE_POR_REDE / 5), redePct = picoCasa.v / pessoasPorRede * 100; if (redePct > 50) al("rede", nivelDe(redePct), "Muitas pessoas ao mesmo tempo em um cliente", `${picoCasa.v} pessoas juntas. O limite de segurança por rede Wi-Fi comporta cerca de ${pessoasPorRede}. Peça ao agente para ajustar antes de crescer.`, {publico: true, acao: "capacidade"});
  const cop = d.copias || {}; if (Object.keys(casas).length && (!cop.data || entreDias(cop.data, hoje) > 2)) al("copia", "laranja", "Cópia automática atrasada", cop.data ? `A última cópia completa é de ${dataBR(cop.data)}.` : "Nenhuma cópia completa foi concluída ainda.", {publico: !!cop.data, acao: "copias"});
  if (Object.keys(casas).length && (!cop.externaEm || agora - cop.externaEm > 30 * 864e5)) al("externa", clientes.total ? "laranja" : "amarelo", cop.externaEm ? "Cópia fora do Netlify com mais de 30 dias" : "Nenhuma cópia guardada fora do Netlify", "A cópia automática fica no próprio Netlify. Baixe uma para o computador.", {acao: "copias"});
  if (clientes.total && plano.id === "free") al("gratuito", "laranja", "Cliente pagante em plano gratuito", "Pelo contrato, o Netlify pode suspender sites do plano Free sem aviso. O Personal (US$ 9 por mês) tira o aplicativo dessa regra e permite comprar créditos.", {acao: "capacidade"});
  if (custo.semCotacao) al("cotacao", "amarelo", "Falta a cotação do dólar", "Há despesas em dólar que não entraram na conta. Informe a cotação em Ajustes.", {acao: "ajustes"});
  if (clientes.total && lucro < 0) al("prejuizo", "laranja", "A receita não cobre a infraestrutura", `Faltam ${brl(-lucro)} por mês.`, {acao: "despesas"});
  if (cfg.orcamento !== undefined && cfg.orcamento !== null && custo.centavos > cfg.orcamento) al("orcamento", "laranja", "Custo acima do orçamento aprovado", `${brl(custo.centavos)} neste mês, para um orçamento de ${brl(cfg.orcamento)}.`, {acao: "despesas"});
  if (entreDias(CONFERIDO, hoje) > 45) al("precos", "amarelo", "Preços do Netlify conferidos há mais de 45 dias", `Última conferência em ${dataBR(CONFERIDO)}. Peça ao agente para conferir na documentação oficial.`, {acao: "capacidade"});
  A.sort((a, b) => NIVEIS.indexOf(b.nivel) - NIVEIS.indexOf(a.nivel));

  return {hoje, plano, ciclo, creditos, clientes, custo, lucro, margem: clientes.receita ? lucro / clientes.receita * 100 : null, custoResidencia: custoMedio("residencia"), custoEmpresa: custoMedio("empresa"), historico: hist, crescimento, planos, creditosMes, usoMes, medido, p95, erros,
    dias, pico, picoCasa, disponibilidade, pessoasAtivas: ult7.length ? Math.round(soma(ult7, "pessoas") / ult7.length) : null, casas, pessoasCadastradas: Object.values(casas).reduce((a, c) => a + (c.pessoas || 0), 0), colaboradoras: Object.values(casas).reduce((a, c) => a + (c.colaboradoras || 0), 0), alertas: A, nivel: pior(A.map(a => a.nivel)), nivelPublico: pior(A.filter(a => a.publico).map(a => a.nivel))};
}
