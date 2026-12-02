# Pendências do CatPlay no MSX

Juntar pedidos em blocos e implementar só quando for pedido ("pode fazer o bloco").

## Bloco 1 (anotado em 02/12/2026; aplicar só quando pedir)
1. **Teste de conexão com os servidores (primeiro passo).** Dentro do MSX o CatPlay roda como página web. Testar se NOW, UNION e Hyper aceitam chamadas vindas de página web (player_api.php e EPG). Se algum bloquear, criar um intermediário gratuito (Cloudflare Worker) só para as chamadas desse servidor.
2. **Login com servidor automático.** Tela de login (usuário e senha) no MSX. Ler a lista de servidores do `config.json` do painel e testar o login em cada um, na ordem; entrar no primeiro que aceitar e guardar a escolha. Próximas vezes: entra direto. Troca de DNS no painel vale sozinha.
3. **Menu lateral:** Início, TV ao vivo, Filmes, Séries, Favoritos, Pesquisar, Minha conta (com o logo do gatinho e "CatPlay Lite").
4. **Início:** cards TV ao vivo, Filmes e Séries com "+N hoje", "N novos na semana", fileiras "Adicionados hoje" e "Continuar assistindo".
5. **TV ao vivo:** categorias, lista de canais com o programa atual, miniatura com AGORA (barra de progresso) e A SEGUIR; OK abre em tela cheia.
6. **Filmes e Séries:** grade de capas por categoria; detalhe com capa, sinopse, ano, nota; séries com temporadas e episódios; "Continuar de onde parou" (mais simples que no Android).
7. **Controle parental** com PIN nas categorias adultas (padrão 0000).
8. **Aviso de vencimento** quando faltar 5 dias ou menos.
9. **Visual:** cores do CatPlay (roxo/azul-noite), logo do gatinho; dentro dos limites do visual do MSX.

## Observações
- O visual, a navegação e o player são os do MSX: recursos muito personalizados do app Android (segurar para avançar 30 s, troca automática de player) ficam de fora ou mais simples.
- Endereço de início: testar `sticknowtv.github.io/catplay-msx`. Se o MSX só aceitar o domínio, a alternativa é renomear este repositório para `msx` (aí o cliente digita só `sticknowtv.github.io`).
