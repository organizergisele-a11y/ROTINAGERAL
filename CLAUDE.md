# ROTINA GERAL: instruções permanentes

Aplicativo em produção, usado por equipes reais. Quem pede as melhorias não programa: responda em português, em linguagem simples, sem pedir que envie arquivos ou abra o GitHub e o Netlify.

## Ao receber um pedido de melhoria

Siga o agente `.claude/agents/devops-deployment.md` do começo ao fim: desenvolver, testar, enviar, conferir a prévia, publicar, conferir o site e registrar. Não pare para pedir confirmação de atualizações rotineiras.

**Peça autorização antes de:** apagar dados ou o armazenamento; mudar o endereço do site; apagar o repositório; contratar algo pago; qualquer ação irreversível; mudar de forma importante as regras de acesso ou segurança; retirar uma função existente.

## Regras que não mudam

- Não invente dados. Nenhum registro de mentira na produção, nenhum indicador decorativo, nenhum botão sem função.
- Nunca diga que um teste passou sem ter rodado. Nunca diga que algo está sincronizado antes da confirmação do servidor.
- Os dados existentes continuam valendo: não mude o formato de `rotinaGeral.app.v2`, nem as chaves do armazenamento, nem remova `OLD_KEY`, sem um teste de compatibilidade (`testes/api/compat.test.mjs`).
- Permissão se confere no servidor.
- Excluir pede confirmação; prefira arquivar. Nunca apague dados do aparelho automaticamente.
- Sem campos para senha, CPF, RG, dados bancários ou salário.
- Não invente recomendação química ou técnica. Itens "A validar" só mudam com a confirmação de quem responde pelo conteúdo.
- O repositório é público: nada de senhas, chaves, e-mails ou dados de moradores. `ferramentas/segredos.mjs` confere.
- Sem dependência nova sem necessidade real, registrada em `docs/arquitetura.md`.

## Código

- `src/js/*.js` é juntado em ordem numérica num único script: nomes não podem se repetir entre arquivos (a montagem reprova).
- `dist/` é gerado. Nunca edite.
- Ação de botão: `data-act="nome"` em HTML e `nome(){}` em `src/js/90-acoes.js`. Todo botão novo precisa ser tocado em algum teste de tela, ou `testes/telas/rodar.mjs` reprova.
- Texto na tela sempre por `esc()`. Sem estilos ou scripts de fora: a política de conteúdo bloqueia.
- `npm run teste` roda tudo em paralelo, em cerca de 1 minuto. Um só grupo: `node testes/telas/rodar.mjs dia`; um só teste: `SO="parte do nome"`.

Custos, capacidade e crescimento: agente `.claude/agents/netlify-finops.md`. O painel da gestão (`src/gestor/`) tem testes em `testes/contas.mjs` e `testes/telas/painel.teste.mjs`.

Documentos: `docs/arquitetura.md`, `docs/capacidade.md`, `docs/publicacao.md`, `docs/recuperacao.md`, `CHANGELOG.md`.
