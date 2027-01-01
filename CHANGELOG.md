# Histórico de versões

Cada versão publicada também fica registrada na aba Releases, com data, hora, código, testes e situação da publicação.

## 4.1.1 · janeiro de 2027

- O título profissional agora é "Gestora de Organização Alto Padrão" também na folha impressa, nos relatórios do dia e da semana e na descrição de instalação.

## 4.1.0 · janeiro de 2027

### Marca
- Logo nova, dourada, "Gestora de Organização Alto Padrão", na entrada, no menu, na aba do navegador e no ícone do aplicativo.
- A tela de entrada usa o mesmo fundo da logo, e ela ficou maior no celular.

### Correções
- No celular, o título "Execução" do Início não fica mais espremido ao lado dos períodos.

### Manutenção
- Biblioteca de armazenamento do Netlify atualizada para a versão 11.

## 4.0.0 · janeiro de 2027

Modernização completa do aplicativo. Todas as funções de quem entra com PIN foram mantidas e os dados existentes continuam valendo.

### Novidades
- Visual novo, claro e escuro, com identidade própria no computador, no tablet e no celular.
- Menu lateral por assuntos, que recolhe e lembra a escolha; no celular, barra inferior com o que mais se usa.
- Início como central de controle: andamento do dia, próxima atividade, o que precisa de atenção, execução por período e equipe, tudo calculado dos registros reais.
- Busca geral (Ctrl K) em atividades, instruções, regras e páginas; atalhos de teclado.
- Central de avisos e menu de perfil.
- Relatórios por período, com impressão e planilha.
- Versões da rotina: consultar e voltar a uma versão anterior.
- Cópia de segurança completa da residência, com restauração da rotina.
- Sair dos outros aparelhos e recuperar o PIN com código de uso único.

### Correções
- Duas administradoras podem editar a rotina ao mesmo tempo: as duas alterações são mantidas. Antes, a segunda era perdida.
- O Início volta a acompanhar o dia de hoje depois de consultar outra data.
- Quando a gravação falha, o app tenta de novo em 3 segundos e mostra a situação; a alteração fica guardada no aparelho.
- Sessão vencida: o registro fica guardado e segue depois de entrar de novo.

### Segurança
- Revisão completa do servidor, com validação de tudo o que entra e bloqueio de tentativas repetidas de PIN.
- Só os scripts do próprio app podem rodar na página.
- As prévias usam dados separados dos reais.

### Desempenho
- As consultas seguintes do dia baixam cerca de 1 KB, em vez de 68 KB, quando a rotina não mudou.

### Publicação
- Testes automáticos, prévia, publicação, conferência do site, registro de versão, vigia e aviso de falhas.

### O que mudou no uso sem conta
- O aplicativo agora funciona sempre com entrada por PIN. Com isso, saíram três botões que só apareciam sem conta: reiniciar o checklist do dia, apagar o histórico do aparelho e senha de edição.
- Quem usava sem conta não perde nada: o que está no aparelho é reconhecido e pode ser enviado à residência.

### Atenção ao voltar para a 3.1.1
- Quem criou ou usou o PIN na 4.0 precisa de um convite novo. Veja [docs/recuperacao.md](docs/recuperacao.md).

## 3.1.1 · 26/10/2026

- Última versão enviada à mão. Código `25cd141`.
