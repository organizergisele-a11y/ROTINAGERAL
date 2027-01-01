// Tarefa agendada do Netlify: a cada 3 horas, só na publicação de produção (as prévias não rodam tarefas agendadas).
import { abrirCasas, abrirCopias, abrirGestao } from "./lib/armazem.mjs";
import { rodarPlataforma } from "./lib/plataforma.mjs";
export default async () => {
  try { const r = await rodarPlataforma({casas: abrirCasas(true), gestao: abrirGestao(true), copias: abrirCopias(true), buscar: fetch, limite: 15000}); console.log(JSON.stringify({nivel: "info", evento: "rotina-plataforma", ...r})); }
  catch (e) { console.error(JSON.stringify({nivel: "erro", evento: "rotina-plataforma", msg: String(e && e.message).slice(0, 300)})); throw e; }
};
export const config = {schedule: "10 */3 * * *"};
