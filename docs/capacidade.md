# Capacidade, custos e cópias

O painel da gestão (`/gestor/`) é separado do aplicativo das casas. Só entra quem tem uma chave de gestão. Quem administra uma residência não tem acesso a ele.

## O que é automático

| O quê | Quando | Onde |
|---|---|---|
| Medir pedidos, tempo, tráfego, erros e pessoas ao mesmo tempo | A cada uso | `lib/medidor.mjs`, sem nomes |
| Somar o consumo, calcular o nível e copiar os dados | A cada 3 horas | `rotina-plataforma.mjs` |
| Conferir se o site está no ar | A cada 30 minutos, conforme a fila do GitHub | `vigia.yml` |
| Abrir aviso de capacidade laranja ou vermelha | Junto com o vigia | `ferramentas/capacidade.mjs` |

## O que depende de uma pessoa ou de uma sessão do Claude

- Ler os créditos na página do Netlify, porque não há consulta pública para isso. Entre uma leitura e outra, o painel soma o que o próprio aplicativo mediu.
- Cadastrar contratos, despesas, cotação e orçamento.
- Baixar uma cópia completa por mês: a cópia automática fica no próprio Netlify.
- Contratar ou mudar de plano.

## Níveis

Verde até 50%, amarelo até 70%, laranja até 85%, vermelho acima, pela previsão do fim do ciclo. Créditos que acabam em 7 dias ou menos são vermelho. O endereço público `/api/saude` mostra só a cor.

## Cópias

- Uma por dia, guardada por 30 dias, e a primeira de cada mês por um ano.
- Traz rotina, pessoas, registros e a Central de Instruções com as fotografias dela. As fotos das atividades não entram. O arquivo baixado não traz os PINs: quem administra recebe um convite novo.
- Voltar a uma cópia guarda antes o estado atual, então dá para desfazer.

## Capacidade medida

- `testes/api/carga.test.mjs`: 30 residências e 120 pessoas com 840 pedidos ao mesmo tempo, sem perda nem mistura de dados, em toda alteração. O armazenamento é simulado: prova a correção, não a velocidade do Netlify.
- Central de Instruções: até 2 MB de texto e 300 fotografias de 600 KB por casa. O aparelho baixa de novo só quando algo muda (cerca de 110 KB antes da compressão).
- Limite de segurança: 300 pedidos por minuto por rede. Uma tela em uso faz 4 por minuto e cada registro soma mais um.
- Medido na prévia, com o armazenamento do Netlify (01/01/2027, 293 pedidos, 6 pessoas): média de 80 ms de servidor e 2,2 KB por pedido, sem erro do servidor. São os valores de `REFERENCIA`, em `lib/calculo.mjs`, usados pelo simulador. Com 200 pedidos reais em uma semana, o painel passa a usar os do próprio aplicativo.

## Ativar o painel

`node ferramentas/ativar-gestao.mjs producao <pasta fora do repositório>` grava o link em um arquivo dessa pasta e só o resumo criptográfico no código. Vale uma vez, depois de publicado. Perdeu a chave e não há outra pessoa na gestão: gere um código novo e publique.
