# Arquitetura e decisões

## Como funciona

- **Aplicativo:** uma página só (`dist/index.html`), sem framework, montada por `ferramentas/build.mjs` a partir de `src/`. Instala no celular e funciona sem internet (`src/sw.js`).
- **No aparelho:** dados em `localStorage` (`rotinaGeral.app.v2`, o mesmo formato desde a versão 3) e fotos em IndexedDB até o envio. Registros feitos sem conexão entram numa fila e só aparecem como enviados depois da confirmação do servidor.
- **Servidor:** uma função (`netlify/functions/api.mjs`) e o Netlify Blobs. Gravação com conferência de versão (etag): duas gravações ao mesmo tempo não se sobrepõem.
- **Gestão da plataforma:** painel separado (`/gestor/`), com servidor (`netlify/functions/gestor.mjs`), chave e armazéns próprios (`rotina-geral-gestao` e `rotina-geral-copias`). Contas em `lib/calculo.mjs`, usadas pelo servidor e pela tela. Veja `docs/capacidade.md`.
- **Central de Instruções:** o conteúdo de fábrica fica em `netlify/functions/lib/central-base.mjs` e cada casa guarda só o que mudou (`h/{casa}/central`), com as fotografias em `h/{casa}/midia/{id}`. `lib/central.mjs` junta os dois e filtra pelo perfil. O aparelho guarda a última versão em IndexedDB e só baixa de novo quando `/api/estado` avisa que mudou (`centralV`). Telas em `src/js/86` a `88`.
- **Rotina automática:** `rotina-plataforma.mjs`, a cada 3 horas: soma o consumo, calcula o nível e faz as cópias.
- **Permissões:** decididas no servidor a cada pedido. Esconder um botão nunca é a proteção.

## Decisões

| Decisão | Motivo |
|---|---|
| Manter JavaScript puro | O app tem mais de 150 controles e pesa 465 KB com a rotina modelo. Um framework traria centenas de dependências, sem ganho para quem usa |
| Uma só dependência (`@netlify/blobs`) | Menos falhas de segurança e menos manutenção |
| Manter o Netlify e o formato dos dados | Nada a migrar: as casas, pessoas, fotos e registros continuam valendo |
| Prévia com armazém separado (`rotina-geral-previa`) | O Netlify Blobs é do site inteiro; sem isso, uma prévia gravaria nos dados reais. `/api/saude` informa o ambiente |
| Juntar edições feitas ao mesmo tempo | A rotina é comparada com a última versão em comum, item por item. Se as duas pessoas mudam a mesma parte, fica a do aparelho que salvou por último e a outra continua em Versões da rotina |
| Painel da gestão fora do aplicativo das casas | Nenhuma casa baixa esse código nem enxerga dados de outra; uma falha no painel não afeta quem está usando |
| Central: fábrica no código, mudanças da casa no armazenamento | Uma correção de conteúdo chega a todas as casas sem apagar o que cada uma mudou. Ao mudar textos em `central-base.mjs`, aumente `versao` |
| Aplicação pendente não sai do servidor para a equipe | Esconder na tela não bastaria. Aprovar exige modo de usar e fonte, e fica registrado quem aprovou |
| Busca por palavras no próprio aparelho | Funciona sem internet, sem custo e sem serviço de fora, e só responde com o que está cadastrado |
| A atividade da rotina aceita o campo opcional `guia` | Liga a atividade a uma instrução. Sem ele, o app sugere pelo nome e avisa que é sugestão. Versões anteriores ignoram o campo |
| Trava de mistura perigosa por palavras | Pega só os casos conhecidos. Não substitui a leitura do rótulo |
| Consumo medido por cada cópia da função e somado depois | Contar em um só lugar faria os pedidos disputarem a mesma gravação. A medição não aumenta as leituras de cada pedido |
| Testes de tela sem bibliotecas | `ferramentas/chrome.mjs` controla o Chrome diretamente. O teste reprova se algum botão do código nunca foi tocado |
| A montagem reprova nomes repetidos, ícones e botões inexistentes | São erros que passam despercebidos na leitura |

## Bibliotecas pesquisadas

Consultadas em dezembro de 2026, pela licença, manutenção e peso. Serviram de referência; nenhuma foi incorporada.

- **Componentes e estilo:** shadcn/ui, Radix, Base UI, Mantine, Tailwind, Web Awesome. Shoelace foi arquivado.
- **Telas leves:** Alpine, Preact, Lit, idiomorph.
- **Dados e rotas:** TanStack Query e Router.
- **Gráficos:** Recharts, uPlot, Frappe Charts.
- **Ícones:** Lucide, Phosphor. **Animação:** Motion.
- **Uso sem internet e avisos:** Workbox, web-push.

## Limites conhecidos

- Avisos com o aplicativo fechado (push) não existem: exigem chaves e um serviço de envio. No iPhone, só funcionariam com o app instalado (iOS 16.4 ou mais novo).
- Sem a variável `ROTINA_CHAVE` no Netlify, qualquer pessoa com o link pode criar uma residência nova. Ela não vê as existentes.
- **Marca:** a arte enviada está em `docs/marca/original.png`. As imagens de `publico/` saem dela sem recolorir: logo completa na entrada e no ícone; só a flor com o monograma no menu e na aba, onde o texto ficaria ilegível. O fundo das telas que recebem a logo é o da própria arte (`#33332B`). Ao trocar a marca, use nomes de arquivo novos: é o endereço do ícone que avisa o Android de que ele mudou.
- O Netlify injeta na página o selo do plano gratuito. A política de conteúdo o bloqueia, e aparece um aviso inofensivo no console do navegador.
- `ROTINA_SEGREDO` é opcional. Sem ela, o servidor gera e guarda um segredo próprio. Trocar o segredo encerra todas as sessões.
