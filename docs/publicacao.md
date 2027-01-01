# Publicação

## Caminho normal

Pedido → ramo → testes no computador → commit → GitHub → testes e prévia → `main` → Netlify → conferência do site → registro da versão.

| Etapa | Quem faz | Onde |
|---|---|---|
| Testes, segredos, dependências | GitHub | `.github/workflows/testes.yml` |
| Montar a prévia | Netlify; o GitHub confirma | `https://deploy-preview-N--rotinageral.netlify.app` |
| Usar a prévia de verdade, com dados separados | Agente, no navegador | As prévias pedem entrada no Netlify; essa proteção fica ligada |
| Montar e publicar | Netlify | `netlify.toml` |
| Conferir o site, registrar a versão, avisar | GitHub | `.github/workflows/publicacao.yml` |
| Vigiar: a cada 30 minutos, e completo uma vez por dia | GitHub | `.github/workflows/vigia.yml` |
| Propor atualização de dependências | GitHub | `.github/dependabot.yml` |

`main` é protegida: só recebe alteração por pedido (pull request) com o item **Tudo certo** aprovado.

## Regras

- Toda mudança no aplicativo leva número novo em `package.json` **e** em `VERSAO` de `netlify/functions/api.mjs` (a montagem reprova se forem diferentes) e um texto no `CHANGELOG.md`.
  Correção: 4.0.**1**. Novidade: 4.**1**.0. Mudança que impede voltar: **5**.0.0.
- Mudança só em documentação ou testes não publica de novo (`ignore` em `netlify.toml`).
- Cada publicação na produção gasta 15 dos 300 créditos mensais do plano gratuito. Prévias e voltas não gastam. Junte mudanças pequenas.
- Dados reais nunca são usados em teste. `conferir.mjs --gravar` se recusa a rodar fora da prévia.

## Registro

Cada versão publicada vira uma entrada em Releases: data e hora, código, resultado dos testes, situação da publicação, link e o que mudou.

## Limites das automações

- O GitHub desliga tarefas agendadas (a vigia) depois de 60 dias sem alterações em repositório público. Ele avisa por e-mail; para religar: Actions → Vigia do site → Enable workflow.
- As automações testam, publicam, conferem e avisam com o Claude fechado. Desenvolver ou corrigir código precisa de uma sessão do Claude aberta.
- Os avisos são abertos em Issues, com a etiqueta `alerta`. O e-mail depende das notificações da conta do GitHub.
