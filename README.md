# ROTINA GERAL

Gestão da rotina de organização e manutenção residencial. Gisele Oliveira · Gestora de Organização Alto Padrão.

**Aplicativo:** https://rotinageral.netlify.app · **Versões publicadas:** aba [Releases](../../releases) · **O que mudou:** [CHANGELOG.md](CHANGELOG.md)

## Como uma melhoria chega ao ar

1. A melhoria é pedida ao Claude Code, aberto nesta pasta.
2. O agente [devops-deployment](.claude/agents/devops-deployment.md) desenvolve em um ramo separado, testa e envia ao GitHub.
3. O GitHub roda todos os testes e o Netlify cria uma prévia, com dados separados dos reais.
4. Com tudo aprovado, a alteração entra em `main` e o Netlify publica sozinho.
5. O GitHub confere o site de verdade, registra a versão e avisa se houver problema.

Ninguém precisa enviar arquivos à mão. Alterações diretas em `main` são recusadas.

## Pastas

| Pasta | O que tem |
|---|---|
| `src/` | Código do aplicativo: `js/` (na ordem dos números), `estilo/`, `pagina.html`, `sw.js`, `dados/rotina-modelo.json` |
| `publico/` | Ícones, logos e dados de instalação |
| `netlify/functions/api.mjs` | Servidor: contas com PIN, permissões, registros, fotos, versões da rotina, cópia de segurança |
| `ferramentas/` | Montagem, testes, conferência do site, registro de versão, recuperação |
| `testes/` | Regras, ferramentas, API (inclui segurança e compatibilidade) e telas no navegador |
| `docs/` | [Arquitetura e decisões](docs/arquitetura.md) · [Publicação](docs/publicacao.md) · [Capacidade e custos](docs/capacidade.md) · [Recuperação](docs/recuperacao.md) · [Relatório da 4.0](docs/relatorio-4.0.md) |
| `dist/` | Resultado da montagem; não é guardado no GitHub |

## Comandos

```
npm run teste       monta o app e roda todos os testes (cerca de 1 minuto)
npm run servidor    abre o app neste computador, com dados de mentira, em http://localhost:8765
npm run conferir -- https://rotinageral.netlify.app    confere o site publicado (só lê)
```

Precisa de Node 22 ou mais novo e do Google Chrome. Não é preciso instalar mais nada.
