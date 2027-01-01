# Recuperação

Voltar a versão troca só o aplicativo. Os dados das casas não são alterados.

## Publicação que falhou ao montar

Nada a fazer com urgência: o Netlify mantém no ar a versão anterior. Veja o motivo em Netlify → Deploys.

## Versão no ar com problema

**Pelo painel (imediato, sem créditos):** Netlify → rotinageral → Deploys → abra a última publicação boa → **Publish deploy**.

**Pelo GitHub, sozinho:** se a conferência reprovar a versão nova, a automação volta para a última estável da mesma linha (4.x para 4.x). Precisa da chave `NETLIFY_TOKEN` nos segredos do repositório. Sem ela, a automação só abre o aviso com as instruções.

Depois de voltar, a próxima publicação de `main` coloca de novo o código com problema. Por isso, em seguida, corrija ou desfaça em `main`:

1. `git switch -c corrige/descricao origin/main`
2. `git revert -m 1 <código da junção>` ou a correção
3. número de versão novo, `CHANGELOG.md`, `npm run teste`, envio e pedido de alteração

## Voltar da 4.x para a 3.1.1

Só com decisão de uma pessoa. Casas, registros, fotos, rotina e sessões continuam funcionando. Porém:

- quem criou, trocou ou usou o PIN na 4.0 não entra com ele na 3.1.1 e precisa de um convite novo;
- as correções de segurança da 4.0 deixam de valer.

O código da 3.1.1 está marcado como `v3.1.1`.

## Dados

- **Rotina:** Administrar a casa → Cópias e versões → escolher uma versão anterior.
- **Cópia da casa:** a mesma tela gera um arquivo com rotina, pessoas e registros. Gere uma por mês e guarde fora do computador.
- **Cópia automática:** painel da gestão → Ajustes → Cópias de segurança → escolher a casa e a data. Guarda antes o estado atual. Veja `docs/capacidade.md`.
- **PIN esquecido:** quem administra gera um convite novo. Se for a única pessoa administradora, só o código de recuperação resolve: gere e guarde em Minha conta → Segurança.

## Aviso de site fora do ar

1. Abra o aviso em Issues e veja o item com ❌.
2. Confira https://www.netlifystatus.com.
3. Página abre, mas "Servidor de dados" falha: veja Netlify → Logs → Functions → `api`.
4. Nada abre, e o Netlify está normal: veja os créditos do mês. Quando acabam, o site é pausado até o próximo ciclo ou a troca de plano.
5. O aviso se encerra sozinho quando a conferência volta a passar.
