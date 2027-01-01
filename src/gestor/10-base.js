/* ---------- painel da gestão: estado, servidor e formatos ---------- */
const S = {d:null, r:null, filtro:"ativos", sim:null}, GKEY = "rotinaGeral.gestor", hydratePhotos = () => {};
const {resumir, clientesEm, valorEm, despesasDoMes, historicoFinanceiro, simular, creditosDeUso, somaDias, entreDias, mesDe, diaBR, PLANOS, CUSTO, FONTES, CONFERIDO, LIMITE_POR_REDE} = CALC;
let sessao = null; try { sessao = JSON.parse(localStorage.getItem(GKEY) || "null"); } catch(e) {}
function guardarSessao(s){ sessao = s; try { s ? localStorage.setItem(GKEY, JSON.stringify(s)) : localStorage.removeItem(GKEY); } catch(e) {} }
async function pedir(metodo, rota, corpo){
  let r; try { r = await fetch("/gestor-api/" + rota, {method:metodo, headers:{...(corpo ? {"Content-Type":"application/json"} : {}), ...(sessao ? {Authorization:"Bearer " + sessao.token} : {})}, body:corpo ? JSON.stringify(corpo) : undefined, signal:AbortSignal.timeout(65000)}); }
  catch(e) { throw new Error("Sem conexão com o servidor. Nada foi alterado."); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && sessao) { guardarSessao(null); S.d = S.r = null; fecharTudo({semHist:true}); pintar(); }
  if (!r.ok) throw new Error(d.erro || (r.status === 429 ? "Muitos pedidos seguidos. Espere um minuto." : "O servidor não respondeu. Tente de novo."));
  if (d.token && sessao) guardarSessao({...sessao, token:d.token});
  return d;
}
async function carregar(){ S.d = await pedir("GET", "painel"); recalcular(); }
function recalcular(){ S.r = resumir(S.d, Date.now()); pintar(); }

const reais = (c, casas = 2) => (c/100).toLocaleString("pt-BR", {style:"currency", currency:"BRL", minimumFractionDigits:casas, maximumFractionDigits:casas}), dolar = v => "US$\u00a0" + v.toLocaleString("pt-BR", {minimumFractionDigits:v % 1 ? 2 : 0, maximumFractionDigits:2});
const nr = (v, c = 0) => v.toLocaleString("pt-BR", {maximumFractionDigits:c}), diaMes = d => d.split("-").reverse().join("/"), curto = c => Math.abs(c) >= 1e6 ? "R$ " + nr(c/1e5, 1) + " mil" : "R$ " + nr(c/100), mesNome = m => new Date(m + "-15T12:00:00").toLocaleDateString("pt-BR", {month:"short"}).replace(".", ""), mesLongo = m => cap(new Date(m + "-15T12:00:00").toLocaleDateString("pt-BR", {month:"long", year:"numeric"}));
const quando = ms => new Date(ms).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
// "1.234,56", "1234.56" e "450" viram centavos; outra coisa é erro, não zero
function lerValor(t){ let s = String(t).replace(/[R$US\s]/g, ""); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s)*100) : NaN; }
const lerNum = t => { const s = String(t).trim(); return /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN; }, paraCampo = c => c === null || c === undefined ? "" : (c/100).toFixed(2).replace(".", ",");

const NIVEL = {verde:["Verde", "Tudo sob controle", "certo"], amarelo:["Amarelo", "Acompanhar", "clock"], laranja:["Laranja", "Planejar e otimizar", "alert"], vermelho:["Vermelho", "Agir agora", "bloqueado"]};
const luz = (n, cls = "") => `<span class="luz n-${n} ${cls}">${icon(NIVEL[n][2])}</span>`;
const tile = (rotulo, valor, sub = "", {extra = "", cls = ""} = {}) => `<div class="tile ${cls}"><small>${esc(rotulo)}</small><b class="${valor === null ? "sem" : "num"}">${valor === null ? "Sem dados ainda" : esc(valor)}</b>${extra}${sub ? `<span>${esc(sub)}</span>` : ""}</div>`;
const par = (a, b) => `<div class="par"><span>${esc(a)}</span><b>${b === null || b === undefined ? "sem dados" : esc(b)}</b></div>`;
const barraNivel = (pct, n, cls = "") => `<div class="medidor nv ${n ? "n-" + n : ""} ${cls}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="--v:${Math.min(100, Math.max(.5, pct))}%"></i></div>`;
const tabela = (cabs, linhas, rotulo = "Ver em tabela", aberta = false) => `<details class="tabela" ${aberta ? "open" : ""}><summary>${rotulo}</summary><div class="tab-r"><table class="tab"><thead><tr>${cabs.map((c, i) => `<th class="${i ? "dir" : ""}">${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td class="${i ? "dir" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
const legenda = l => `<div class="leg">${l.map(([c, t]) => `<span><i class="${c}"></i>${esc(t)}</span>`).join("")}</div>`;

/* ---------- gráficos ---------- */
const teto = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(x => x*p).find(x => x >= v); };
// colunas com um só eixo; cada coluna responde ao mouse, ao toque e ao teclado
function colunas(itens, series, {fmt, eixo = fmt, inteiro = false} = {}){
  const cheio = m => inteiro && m % 2 ? m + 1 : m, max = cheio(teto(Math.max(...itens.flatMap(i => series.map(s => i[s.k] || 0))))), cada = Math.ceil(itens.length/(telaPequena() ? 6 : 13));
  return `<div class="cg"><div class="cg-p">${[1, .5].map(f => `<div class="cg-l" style="bottom:${f*100}%"><span>${esc(eixo(max*f))}</span></div>`).join("")}${itens.map(i => `<div class="cg-c ${series.length === 1 ? "so" : ""}" tabindex="0" role="img" aria-label="${esc(i.titulo + ": " + series.map(s => `${s.nome} ${fmt(i[s.k] || 0)}`).join(", "))}" data-dica="${esc(`<b>${esc(i.titulo)}</b>` + series.map(s => `${esc(s.nome)}: ${esc(fmt(i[s.k] || 0))}`).join("<br>") + (i.dica ? "<br>" + esc(i.dica) : ""))}">${series.map(s => `<i class="${s.cor}" style="--v:${Math.max(0, (i[s.k] || 0)/max*100).toFixed(2)}%"></i>`).join("")}</div>`).join("")}</div>
    <div class="cg-x" aria-hidden="true">${itens.map((i, n) => `<span>${(itens.length - 1 - n) % cada === 0 ? esc(i.x) : ""}</span>`).join("")}</div></div>`;
}
// créditos do ciclo: o que já foi usado, a previsão até o fim e o limite do plano
function graficoCiclo(r){
  const c = r.creditos, k = r.ciclo, W = telaPequena() ? 360 : 720, H = 220, E = 8, D = 54, T = 18, B = 26, max = teto(Math.max(c.total, c.fim || 0)*1.04), X = n => E + (W - E - D)*n/(k.total - 1 || 1), Y = v => T + (H - T - B)*(1 - v/max), n = d => entreDias(k.ini, d);
  const pts = [{d:k.ini, v:0}, ...(S.d.leituras || {itens:[]}).itens.filter(l => l.data > k.ini && l.data < r.hoje).map(l => ({d:l.data, v:l.usados, of:true})), {d:r.hoje, v:c.usado, of:c.leitura && c.leitura.data === r.hoje}], fim = {d:k.fim, v:c.fim}, lin = l => l.map((p, i) => `${i ? "L" : "M"}${X(n(p.d)).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(""), ponto = (p, rot) => `<circle cx="${X(n(p.d))}" cy="${Y(p.v)}" r="4.5" fill="var(--s1)" stroke="var(--sup)" stroke-width="2"/><circle cx="${X(n(p.d))}" cy="${Y(p.v)}" r="16" fill="transparent" tabindex="0" data-dica="${esc(`<b>${diaMes(p.d)}</b>${nr(p.v, 1)} créditos<br>${rot}`)}"/>`;
  return `<svg class="linha-g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Créditos usados no ciclo: ${nr(c.usado, 1)} de ${c.total}. Previsão para ${diaMes(k.fim)}: ${nr(c.fim, 1)}.">
    ${[0, .5, 1].map(f => `<line x1="${E}" x2="${W - D}" y1="${Y(max*f)}" y2="${Y(max*f)}" stroke="var(--linha${f ? "" : "2"})"/><text x="${W - D + 8}" y="${Y(max*f) + 4}">${nr(max*f)}</text>`).join("")}
    <line x1="${E}" x2="${W - D}" y1="${Y(c.total)}" y2="${Y(c.total)}" stroke="var(--tinta2)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="lim" x="${E}" y="${Y(c.total) - 6}">Limite do plano: ${nr(c.total)}</text>
    <path d="${lin([pts.at(-1), fim])}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-dasharray="5 5" opacity=".75"/><path d="${lin(pts)}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.slice(1).map(p => ponto(p, p.of ? "leitura do Netlify" : "estimativa do aplicativo")).join("")}${ponto(fim, "previsão")}
    <text x="${E}" y="${H - 6}">${dm(k.ini)}</text><text x="${W - D}" y="${H - 6}" text-anchor="end">${dm(k.fim)}</text>${n(r.hoje) > 4 && k.restantes > 4 ? `<text x="${X(n(r.hoje))}" y="${H - 6}" text-anchor="middle">hoje</text>` : ""}</svg>${legenda([["s1", "Usado"], ["pont", "Previsão"]])}`;
}
