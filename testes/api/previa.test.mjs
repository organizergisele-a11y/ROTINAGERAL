// A prévia (Deploy Preview) nunca lê nem grava nos dados de verdade. Os armazéns do Netlify Blobs são do site inteiro,
// por isso a separação é feita na API, pelo ambiente da publicação.
import {check, titulo, fim, casaNova, mem} from "./comum.mjs";
const api = (await import("./api.mjs")).default, previa = () => globalThis.__OUTROS__["rotina-geral-previa"] || new Map();
const cliente = ctx => async (method, path, body, token) => { const r = await api(new Request("https://x.test/api/" + path, {method, headers:{"Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {})}, body:body && JSON.stringify(body)}), ctx), t = await r.text(); let data = null; try { data = JSON.parse(t); } catch(e) {} return {status:r.status, data}; };
const real = cliente({deploy:{context:"production"}}), teste = cliente({deploy:{context:"deploy-preview"}}), ramo = cliente({deploy:{context:"branch-deploy"}});

titulo("Ambiente informado por /saude");
check((await real("GET", "saude")).data.ambiente === "producao", "a publicação principal diz que é produção");
check((await teste("GET", "saude")).data.ambiente === "previa", "a prévia diz que é prévia");
check((await ramo("GET", "saude")).data.ambiente === "previa", "a publicação de outro ramo também é prévia");

titulo("Dados separados");
const a = await casaNova(real, "Casa Real"), foto = JSON.stringify([...mem()].map(([k, v]) => [k, v.etag]));
check(mem().size > 0 && previa().size === 0, "casa criada na produção fica só na produção");
const b = await casaNova(teste, "Casa da Prévia");
check(previa().size > 0 && JSON.stringify([...mem()].map(([k, v]) => [k, v.etag])) === foto, "casa criada na prévia não altera nenhum dado real");
check((await real("GET", `usuarios?casa=${a.casa}`)).status === 200, "a produção enxerga a casa real");
check((await teste("GET", `usuarios?casa=${a.casa}`)).status === 404, "a prévia não enxerga a casa real");
check((await real("GET", `usuarios?casa=${b.casa}`)).status === 404, "a produção não enxerga a casa da prévia");
check((await teste("GET", "estado?data=2027-01-01", undefined, a.adm)).status === 401, "a sessão da casa real não abre nada na prévia");
check((await real("GET", "estado?data=2027-01-01", undefined, b.adm)).status === 401, "a sessão da prévia não abre nada na produção");
check(JSON.stringify([...mem()].map(([k, v]) => [k, v.etag])) === foto, "no fim, os dados reais continuam iguais");
fim("prévia");
