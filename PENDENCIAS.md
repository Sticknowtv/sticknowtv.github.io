# Pendências do CatPlay no MSX

Juntar pedidos em blocos e implementar só quando for pedido ("pode fazer o bloco").

## Bloco 1 (anotado em 02/12/2026; aplicar só quando pedir)
1. **Login com servidor automático.** Tela de login (usuário e senha) no MSX. Ler a lista de servidores do `config.json` do painel e testar o login em cada um, na ordem; entrar no primeiro que aceitar e guardar a escolha. Próximas vezes: entra direto. Troca de DNS no painel vale sozinha.
2. **Menu lateral:** Início, TV ao vivo, Filmes, Séries, Favoritos, Pesquisar, Minha conta (com o logo do gatinho e "CatPlay Lite").
3. **Início:** cards TV ao vivo, Filmes e Séries com "+N hoje", "N novos na semana", fileiras "Adicionados hoje" e "Continuar assistindo".
4. **TV ao vivo:** categorias, lista de canais com o programa atual, miniatura com AGORA (barra de progresso) e A SEGUIR; OK abre em tela cheia.
5. **Filmes e Séries:** grade de capas por categoria; detalhe com capa, sinopse, ano, nota; séries com temporadas e episódios; "Continuar de onde parou" (mais simples que no Android).
6. **Controle parental** com PIN nas categorias adultas (padrão 0000).
7. **Aviso de vencimento** quando faltar 5 dias ou menos.
8. **Visual:** cores do CatPlay (roxo/azul-noite), logo do gatinho; dentro dos limites do visual do MSX.
9. **Teste para conhecidos que não são meus clientes (login de outros servidores).** Se o login não for de nenhum dos meus servidores, o app pede o DNS do servidor da pessoa e libera em **modo teste por 3 dias** (faixa "Modo teste: restam N dias"). Tela "Ative o seu acesso": código da TV bem grande + usuário, texto "informe o código abaixo para quem te passou o app", botões "Continuar no teste" e "Já ativei, verificar". **Sem QR code e sem WhatsApp** (é só para conhecidos; o pagamento é combinado direto comigo). Acabou o teste sem ativação: só a tela de ativação, sem conteúdo.
10. **Painel de ativação (o mesmo do WM Player): aba "Testes e logins".** Lista de quem entrou com login de outro servidor: usuário, código da TV, servidor (DNS), aparelho, app (CatPlay MSX / WM Player), quando entrou, situação (Teste · N dias / Ativo até dd/mm/aaaa / Teste acabou). Filtros: Todos, Em teste, Ativos, Expirados. Ações: **Ativar 12 meses**, **+ dias de teste**, **Excluir** (bloqueia o aparelho), **Renovar** (para ativos). A TV libera sozinha após ativar. **A senha do cliente não é guardada nem mostrada no painel** (só fica na TV dele). Precisa do servidor de ativação compartilhado com o WM Player.

## Observações
- Meus clientes (login dos meus servidores) entram direto, sem teste e sem pagar. O teste de 3 dias é só para quem tem login de outro servidor (item 9).
- Verificação técnica durante a construção (não é etapa à parte): confirmar que NOW, UNION e Hyper aceitam chamadas vindas de página web; se algum bloquear, usar um intermediário gratuito (Cloudflare Worker) só para ele.
- O visual, a navegação e o player são os do MSX: recursos muito personalizados do app Android (segurar para avançar 30 s, troca automática de player) ficam de fora ou mais simples.
- Endereço de início: testar `sticknowtv.github.io/catplay-msx`. Se o MSX só aceitar o domínio, a alternativa é renomear este repositório para `msx` (aí o cliente digita só `sticknowtv.github.io`).
