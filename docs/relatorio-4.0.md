# Relatório da versão 4.0.0

Publicada em 01/01/2027, às 15:12. Código `6fda518`. https://rotinageral.netlify.app

## 1. Melhorias

- **Visual:** identidade nova, clara e escura, com telas próprias para computador, tablet e celular.
- **Navegação:** menu por assuntos, página ativa em destaque, barra inferior no celular, busca geral (Ctrl K) e atalhos.
- **Início:** andamento do dia, próxima atividade, o que precisa de atenção, execução por período e equipe, sempre calculados dos registros.
- **Gestão:** relatórios, versões da rotina, cópia de segurança completa, convites, recuperação do PIN e saída dos outros aparelhos.
- **Estabilidade:** fila sem internet, nova tentativa automática, sessão vencida sem perda, registro de erros, consulta de saúde do servidor.

## 2. Problemas encontrados e corrigidos

| Problema | Correção |
|---|---|
| Duas administradoras editando a rotina: a segunda perdia a alteração | As duas são juntadas, item por item |
| Início desatualizado depois de consultar outra data | Volta a acompanhar o dia de hoje |
| Aviso rápido cobria os botões da atividade no celular | Aparece no alto quando há janela aberta |
| Gravação interrompida esperava 20 segundos | Tenta de novo em 3, 8 e 20 segundos |
| Era preciso tocar no campo do PIN antes de digitar | O campo já vem pronto |
| Prévias gravariam nos dados reais | Dados separados por ambiente |
| Nome de uma residência no código público | Trocado por nome neutro |

## 3. Tecnologias

JavaScript, HTML e CSS sem framework; Netlify Functions e Netlify Blobs; GitHub Actions e Dependabot. Uma dependência: `@netlify/blobs`.

## 4. Repositórios pesquisados

Lista e motivos em [arquitetura.md](arquitetura.md#bibliotecas-pesquisadas). Nenhum foi incorporado.

## 5. Quem fez o quê

Dois agentes trabalharam em paralelo: **backend, segurança e testes da API** e **pesquisa de tecnologias e repositórios**. Consultas à documentação do Netlify foram feitas por agentes de leitura. Arquitetura, interface, desempenho, testes de tela e publicação foram executados pelo agente principal, em sequência, porque mexiam nos mesmos arquivos.

O **devops-deployment** foi criado nesta versão e fica no repositório para as próximas.

## 6. Antes e depois

| | 3.1.1 | 4.0.0 |
|---|---|---|
| Página comprimida (gzip) | 150 KB | 112 KB |
| Consultas seguintes do dia, com a rotina igual | 68 KB | 1 KB |
| Testes automáticos no repositório | 0 | 310 |
| Publicação | envio manual de arquivos | automática, depois dos testes |
| Aviso quando o site cai | não havia | a cada 30 minutos |

Os botões do uso sem conta saíram; veja o [CHANGELOG](../CHANGELOG.md).

## 7. Testes

- **Regras do app:** 12. **Ferramentas de publicação:** 10. **API:** 216. **Telas:** 72, com os 136 botões e controles tocados, seis tamanhos de tela e os dois temas. Todos aprovados.
- **Na prévia, com o armazenamento de verdade:** criar casa, convite, entrada, cinco registros simultâneos, fotos, permissões, cópia e planilha.
- **Atualização:** aparelho com a 3.1.1 aberta funciona com o servidor novo e passa para a 4.0 sem sair da conta.
- **Publicação:** a proteção segurou uma versão com teste reprovado e recusou envio direto em `main`. A vigia abriu e encerrou um aviso em uma falha simulada.

**Não testado:** Safari, Firefox e aparelhos físicos. A volta automática de versão foi testada só contra um Netlify simulado.

## 8. Segurança e desempenho

- Validação de tudo o que entra no servidor, limite de tamanho, bloqueio de PIN que resiste a tentativas simultâneas, planilha protegida contra fórmulas, fotos conferidas pelo conteúdo.
- Só os scripts do próprio app rodam na página. Como efeito, o selo "Powered by Netlify" não aparece; a documentação do Netlify descreve esse caso e diz que nada mais é afetado.
- O GitHub bloqueia segredos no envio e avisa sobre dependências com falhas. Pedidos de pessoas de fora exigem aprovação no Netlify.

## 9. Pendências

- `ROTINA_CHAVE` não configurada: qualquer pessoa com o link pode criar uma residência nova (sem ver as existentes).
- `NETLIFY_TOKEN` não configurado: sem ele, a volta automática de versão não age; o aviso traz o passo a passo.
- Avisos com o aplicativo fechado.
- Instruções marcadas "A validar".
- `@netlify/blobs` 11: compatível, segue com a próxima melhoria.

## 10. Manutenção

- Gere uma cópia da casa por mês.
- Junte mudanças pequenas: cada publicação gasta 15 dos 300 créditos mensais.
- A cada três meses, confira se a Vigia continua ligada e teste a entrada em um iPhone.
- Próximos passos sugeridos: avisos com o app fechado e testes no Safari.
