// Conta as operações no armazenamento simulado, versão 3.1.3 x 4.0 (as mesmas chamadas, na mesma ordem).
import {readFileSync} from "node:fs";
import {HOJE, wd, check, aid, fim, cliente, casaNova, titulo} from "./comum.mjs";
console.warn = console.error = () => {};
const rotina = JSON.parse(readFileSync(new URL("../../src/dados/rotina-modelo.json", import.meta.url), "utf8")), ops = globalThis, res = {};
for (const [nome, arq] of [["3.1.3", "./api-3.1.3.mjs"], ["4.0", "./api.mjs"]]) {
  const call = cliente((await import(arq)).default), A = await casaNova(call, "Casa " + nome, {rotina}), m = await A.novaPessoa("Maria");
  const t = rotina.days.find(d => d.id === wd(HOJE)).blocks[0].tasks[0].id;
  const medir = async fn => { const o = ops.__OPS__; o.leituras = o.escritas = o.bytes = 0; await fn(); return [o.leituras, o.escritas, Math.round(o.bytes / 1024)]; };
  const est = tk => call("GET", `estado?data=${HOJE}&rr=1&dr=0`, undefined, tk);
  res[nome] = {"estado, 1ª consulta do dia (administradora)": await medir(() => est(A.adm)), "estado, consulta seguinte (administradora)": await medir(() => est(A.adm)), "estado, consulta seguinte (colaboradora)": await medir(() => est(m.token)),
    "registrar uma observação": await medir(() => call("POST", "acao", {id: aid(), tipo: "obs", data: HOJE, tarefa: t, txt: "x"}, m.token)),
    "salvar a rotina (1ª gravação da edição)": await medir(() => call("POST", "rotina", {rotina, base: 1}, A.adm)), "salvar a rotina (gravações seguintes)": await medir(() => call("POST", "rotina", {rotina, base: 2}, A.adm)),
    "entrar com PIN": await medir(() => call("POST", "entrar", {casa: A.casa, usuario: m.id, pin: m.pin}))};
}
titulo("D1 · Operações no armazenamento (leituras / escritas / KB lidos)");
for (const k of Object.keys(res["4.0"])) console.log(`  ${k.padEnd(46)} 3.1.3: ${res["3.1.3"][k].join(" / ").padEnd(14)} 4.0: ${res["4.0"][k].join(" / ")}`);
const nomes = Object.keys(res["4.0"]), menos = (k, i) => res["4.0"][k][i] < res["3.1.3"][k][i];
check(menos(nomes[0], 0) && res["4.0"][nomes[0]][2] <= res["3.1.3"][nomes[0]][2], nomes[0] + ": menos leituras, sem baixar mais dados");
for (const k of nomes.slice(1, 4)) check(menos(k, 0) && menos(k, 2), k + ": menos leituras e menos dados");
fim("desempenho");
