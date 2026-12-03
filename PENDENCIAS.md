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

## Observações
- Sem teste grátis neste CatPlay: entra direto com o login do cliente.
- Verificação técnica durante a construção (não é etapa à parte): confirmar que NOW, UNION e Hyper aceitam chamadas vindas de página web; se algum bloquear, usar um intermediário gratuito (Cloudflare Worker) só para ele.
- O visual, a navegação e o player são os do MSX: recursos muito personalizados do app Android (segurar para avançar 30 s, troca automática de player) ficam de fora ou mais simples.
- Endereço de início: testar `sticknowtv.github.io/catplay-msx`. Se o MSX só aceitar o domínio, a alternativa é renomear este repositório para `msx` (aí o cliente digita só `sticknowtv.github.io`).
