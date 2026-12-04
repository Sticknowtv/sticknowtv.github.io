# Pendências – CatPlay Lite

## Bloco 3 da versão 2 (anotado em 04/12/2026; aplicar só quando pedir)
1. **Conteúdos adicionados no dia e na semana.** Em Filmes e Séries, no topo da coluna de categorias (abaixo de Pesquisar/Continuar/Favoritos): "Adicionados hoje (N)" e "Novos da semana (N)", com as capas mais novas primeiro. No Início, mostrar "+N hoje" embaixo dos botões Filmes e Séries. Usa a data de inclusão que o servidor informa (filmes: "added"; séries: "last_modified"). Precisa baixar a lista completa uma vez (pode demorar alguns segundos em servidores grandes); fica guardada enquanto o app estiver aberto.

## Situação do Bloco 2 da versão 2 (aplicado em 04/12/2026, versão 2.2.0, falta testar na TV)
- Itens 1 a 4 feitos e conferidos no navegador: botões sem zoom (sem corte); "Voltar" do topo selecionável com ▲ (TV, Filmes, Séries, detalhe, Ajustes); nome só "CatPlay"; na TV ao vivo passar pelos canais só mostra o guia, OK toca na prévia e OK de novo abre a tela cheia.
- Extra (oferecido e aceito com "aplicar tudo"): fundo dos logos dos canais em cinza escuro, para logos claros não sumirem.

## Bloco 2 da versão 2 (anotado em 04/12/2026)
1. **Botão selecionado ainda cortado na página da série/filme** (foto: "Continuar T1 E1" com a borda esquerda cortada). Causa: os botões (Continuar, Favoritar, T1, T2...) ainda crescem ao serem selecionados e passam da borda da área de informações, que esconde o que sai fora. Correção: tirar o zoom também dos botões (só borda e cor) e dar folga na área de informações.

2. **Botão "Voltar" selecionável no topo.** Hoje o "‹ Voltar" de cima só funciona com toque/ponteiro; pelo controle não dá para chegar nele. Fazer ele selecionável: na página do filme/série, ao apertar ▲ a partir dos botões de cima, a seleção vai para o "Voltar" do topo; OK volta para a tela anterior. Aplicar o mesmo em TV ao vivo, Filmes, Séries e Ajustes (▲ a partir do primeiro item da coluna da esquerda).

3. **Nome só "CatPlay"** (sem "Lite") no app inteiro e na tela de entrada do MSX: topo das telas, título da página, botão "Abrir CatPlay", nome no Start Parameter (start.json) e textos.

4. **Prévia só troca com OK** (TV ao vivo). Hoje, só de passar pelo canal a prévia já muda de canal. Mudar para: passar pelos canais só mostra o guia (AGORA/A SEGUIR); **OK** toca o canal na prévia; **OK de novo** no canal que já está tocando abre em tela cheia. Teste na TV LG (04/12/2026): a prévia tocou o canal (Animal Planet HD) e o guia apareceu.

## Situação do Bloco 1 da versão 2 (aplicado em 04/12/2026, versão 2.1.0, falta testar na TV)
- Itens 1 a 5 feitos e conferidos no navegador: Voltar vai de tela em tela pelo histórico (no Início sai para o MSX); capas e episódios rolam até o fim; episódios ocupam a tela toda (~7 por vez); listas sem zoom e com folga (sem corte); ícones desenhados em SVG no lugar dos símbolos.
- Item 6 (Link Validation): sem mudança no código; continua para conferir.

## Bloco 1 da versão 2 (anotado em 04/12/2026)
1. **Bug: o botão Voltar do controle sai do app** (TV LG, aberto pelo MSX) em vez de voltar para a tela anterior. Causa provável: na LG, o Voltar faz o navegador "voltar uma página", o que sai do CatPlay direto para o MSX. Correção: o app passa a registrar cada tela no histórico do navegador (History API) e trata o "voltar" como volta de tela; só no Início o Voltar sai para o MSX. Vale também para fechar o PIN e sair da tela cheia.
2. **Bug: as capas não descem.** Em Filmes/Séries, ao apertar ▼ o foco vai para capas fora da tela e a grade não rola. Reproduzido no teste do navegador (rolagem ficou em 0). Causa encontrada: a rotina que rola a tela procura a caixa com a classe "grade", mas acha antes a caixa interna "grade-in" (o nome parecido engana a busca), que não rola. Correção: buscar a classe exata.
3. **Episódios da série: lista curta e não desce até o fim** (foto da TV, série Reacher). A caixa dos episódios tem altura fixa (só cabem 3) e sobra metade da tela vazia embaixo. Correção: a lista ocupa todo o espaço até o rodapé (cabem uns 8 por vez) e rola até o último episódio; usar a mesma correção de rolagem do item 2.
4. **Item selecionado fica cortado nas pontas.** Quando a seleção está num item (episódio, canal, categoria, capa), o começo e o fim dele aparecem cortados. Causa: o item selecionado cresce um pouco (efeito de zoom) e passa da borda da caixa, que esconde o que sai fora. Correção: dar uma folga interna nas caixas de lista e de capas, e nas listas largas trocar o zoom por só borda e cor de destaque.
5. **Ícones aparecem como quadrado com X** (foto: botão Recarregar). A fonte da TV LG não tem os símbolos usados (↻ recarregar, 🔍 pesquisar, 🔒 cadeado, e possivelmente ★ ▶ ▦ ‹ ▲▼). Correção: trocar todos os símbolos por ícones desenhados (SVG) no estilo do tema, que aparecem em qualquer TV.
6. **Tela "Link Validation" do MSX** ao abrir o app: não há opção documentada no MSX para tirar. Conferir se a Union TV também mostra essa tela e se há opção nas configurações do MSX.

## Versão 2.0.0 – app próprio aberto pelo MSX (feito em 04/12/2026, falta testar na TV)
Decisão do dono (04/12/2026): refazer no modelo da Union TV (o MSX só abre o app com `link:`), apagando as telas nativas do MSX, com o tema 18 "Ardósia" e os gatinhos.
- Feito e conferido em navegador com servidores simulados (capturas na conversa): login com servidor automático, login de outro servidor (DNS + teste de 3 dias + código da TV), Início (TV ao vivo, Filmes, Séries, Ajustes, Recarregar, relógio, versão e código), TV ao vivo em 3 colunas (categorias com quantidade, canais com número/logo/estrela, prévia tocando + guia AGORA/A SEGUIR), tela cheia com troca de canal, Filmes e Séries (categorias + capas 6 por linha, Pesquisar, Continuar assistindo, Favoritos), detalhe do filme (Assistir/Continuar/Favoritar), série (temporadas e episódios na mesma tela), Ajustes (informações da conta e do aparelho, formato dos canais, trocar PIN, sair), PIN 0000 nas categorias adultas, aviso de vencimento.
- **Passo do dono:** atualizar o Worker `catplay-proxy` com o novo `cloudflare/worker.js` (ele passa a entregar o app em HTTP).
- **Conferir na TV LG:** (1) o botão "Abrir CatPlay Lite" abre o app; (2) setas, OK e Voltar funcionam; (3) a prévia e a tela cheia tocam os canais; (4) filme e episódio tocam; (5) o campo de usuário/senha/pesquisa abre o teclado da TV; (6) Voltar no Início volta para o MSX. Se o primeiro botão não abrir, testar o segundo ("endereço seguro").
- Continua de fora: painel de ativação (repositório do WM Player + servidor de ativação a construir).

---
# Histórico (versão 1, telas nativas do MSX – substituída pela 2.0.0)

## Bloco 6 (anotado em 04/12/2026)
1. **Ícones de gatinho (desenho próprio, escolhido em 04/12/2026).** Seis ícones: TV ao vivo (gatinho com TV), Filmes (claquete), Séries (pipoca), Favoritos (estrela), Pesquisar (lupa), Minha conta (engrenagem). Usar nos 3 botões grandes do Início e no menu lateral (o MSX aceita imagem no item do menu, 32×48 px). Caprichar no desenho final e salvar como imagem em `img/icones/`.
2. **Cores:** tema 18 "Ardósia" (cinza azulado bem escuro), escolhido em 04/12/2026 entre 18 opções. O gatinho acompanha o tema.

## Situação do Bloco 5 (implementado em 04/12/2026, versão 1.4.0, falta testar)
- TV ao vivo, Filmes e Séries usam o **menu lateral do MSX** para as categorias (todas, descendo com o controle). Abre pelos 3 botões do Início ou pelo botão "Categorias" no conteúdo. "Voltar ao menu" no topo traz o menu principal. Filmes entrou junto (o dono perguntou se dava para fazer igual em Filmes e Séries).
- Canais em grade de logos (4 por linha, logo inteiro, nome embaixo). Filmes e séries em capas com o nome embaixo (tipo `separate` do MSX).
- Minha conta: só Situação e Código da TV; o resto em "Informações técnicas". Textos de várias linhas separados com `{br}`.
- **Conferir na TV:** (1) se o menu troca para as categorias ao tocar nos botões do Início; (2) se "Voltar ao menu" volta (o MSX pode carregar o conteúdo só de passar o cursor por cima); (3) se o nome aparece embaixo da capa (e não duas vezes); (4) a categoria adulta pelo menu: PIN e depois os canais.
- Descoberta: o menu lateral do MSX aceita **imagem própria** no lugar do ícone (32×48 px). Os ícones de gatinho podem ir para o menu também.
- Ainda não escolhidos (não aplicados): estilo de cores (1, 2 ou 3), conjunto de ícones e os gatinhos.

## Bloco 5 (anotado em 02/12/2026)
1. **Séries em 1 tela com as categorias na lateral.** Hoje a lista de séries abre primeiro as categorias e depois as capas. Mudar para: categorias numa coluna à esquerda (como a TV ao vivo: a atual destacada, até 5 + "Todas"), capas das séries à direita com o nome embaixo. Trocar de categoria muda as capas na mesma tela. Categoria adulta pede PIN. A página de cada série continua como no Bloco 4.

2. **TV ao vivo com as categorias no menu lateral do MSX + grade de logos (opção B, escolhida em 04/12/2026; desenho mostrado na conversa).** Teste na TV: a tela atual mostra só 3 canais por página, logo grande e cortado, e espaço vazio quando não há guia. Mudar para:
   - Ao entrar em TV ao vivo, o menu lateral do MSX troca o menu principal pelas **categorias de canais** (todas, descendo com o controle, sem botão "Todas"). No topo, "← Voltar" restaura o menu principal. A categoria atual fica destacada; a adulta pede PIN.
   - Os canais ocupam a tela inteira em **grade de logos**: 12 por página (4 × 3), logo inteiro (sem cortar) com o nome embaixo; o canal escolhido destacado. O "Agora:" sai da grade (pode aparecer no player).
   - Sai a coluna de categorias de dentro da tela.

3. **Minha conta mais limpa (pedido em 04/12/2026, foto da TV LG).** Hoje o quadro mostra tudo grudado numa linha só ("Usuário: 814115Servidor: UNIONSituação...") e um ícone enorme no meio. Mudar para:
   - Mostrar só: **Situação** (ex.: "Ativo até 20/12/2026") e **Código da TV** (o cliente precisa dele para pedir ajuda/ativação).
   - Ocultar usuário, servidor, telas simultâneas, aparelho e versão atrás de um botão **"Informações técnicas"** (para suporte). A versão fica pequena no rodapé.
   - Quadro menor, sem o ícone gigante.
4. **Bug: textos de várias linhas aparecem grudados.** Na TV, as linhas do quadro de Minha conta saíram coladas umas nas outras. O mesmo pode acontecer na página do filme e da série (ano/nota/sinopse). Correção: separar as linhas com a quebra de linha do MSX (`{br}`).

## Situação do Bloco 4 (implementado em 02/12/2026, versão 1.3.0, falta testar)
- Itens 1 a 4 feitos e aprovados no teste automático.
- Item 1: o `plugin.html` agora busca o `app.js` e o `config.js` sempre novos (com a hora no endereço). Esta primeira vez ainda pode precisar de "Limpar cache"; das próximas, basta fechar e abrir o MSX.
- Séries: a lista de séries por categoria continua como antes (só a página da série mudou).

## Bloco 4 (anotado em 02/12/2026)
1. **Sempre buscar a versão nova sozinho.** Teste: o celular continuou na 1.1.0 mesmo com a 1.2.0 publicada (o MSX guardou a versão antiga). Correção: o `start.json` e o `plugin.html` passam a carregar os arquivos com um número de versão no endereço (ex.: `js/app.js?v=1.2.0`), trocado a cada publicação, e o `plugin.html` com aviso para não ficar guardado. Assim, basta fechar e abrir o MSX para pegar a versão nova, sem limpar cache.

2. **Início sem "Continuar assistindo" e sem Favoritos (escolhido em 02/12/2026).** Tirar as duas fileiras do Início. Fica: linha de saudação/aviso no topo, os 3 botões grandes ocupando a tela (TV ao vivo, Filmes, Séries, com "+N hoje") e um botão "Pesquisar canais, filmes e séries" no rodapé. Favoritos volta para o menu lateral como item próprio (decidido em 02/12/2026), ficando: Início, TV ao vivo, Filmes, Séries, Favoritos, Pesquisar e Minha conta; o "continuar de onde parou" dentro do filme/série continua.

3. **Filmes em 1 tela (aprovado em 02/12/2026, desenho mostrado na conversa).** Categorias numa faixa em cima (a atual destacada, até 3 + botão "Todas") e as capas embaixo com o nome do filme abaixo da capa. Escolher outra categoria troca as capas na mesma tela, como já é na TV ao vivo. Categoria adulta continua pedindo PIN.
4. **Série em 1 tela (aprovado em 02/12/2026).** Capa, sinopse, "Continuar T? E?", Favoritar, botões de temporada (T1, T2...) e os episódios na mesma tela. Escolher a temporada troca os episódios sem abrir outra tela. Os primeiros episódios aparecem junto da capa; os demais seguem nas páginas para o lado.

## Situação do Bloco 3 (implementado em 02/12/2026, versão 1.2.0, falta testar)
- Item 1: no Android e Fire TV, o formato Automático abre o canal no player do aparelho (VLC, MX ou o player do sistema). Se nenhum abrir, o app avisa para instalar o VLC ou trocar o formato. Nas TVs LG e Samsung continua o HLS direto. Ainda não confirmado em aparelho.
- Itens 2 e 3: canais passaram a usar a ação direta do MSX (sem o aviso ao plugin), com nome do canal + "Agora: programa" no player, fundo do CatPlay e logo pequeno do gatinho nas informações. Filmes e episódios continuam com "Continuar assistindo".

## Bloco 3 (anotado em 02/12/2026)
1. **Canais no celular Android:** testado em 02/12/2026. Automático (HLS direto): erro "source is not supported". HLS pelo player do MSX: começa a carregar e depois dá "HLS error: Fatal network error" (provável bloqueio do navegador ao buscar os pedaços do vídeo em HTTP/sem CORS). Falta testar "Player do aparelho (VLC/MX)" e "TS". Correção: deixar como padrão do Android o formato que funcionar.
2. **Nome do canal no player:** na barra de baixo do player aparece o endereço (`hls.html?url=http...`, com usuário e senha do cliente) em vez do nome do canal. Mostrar o nome do canal (e o "Agora: programa", se houver). Também tira a senha da tela.
3. **Tirar a imagem de fundo do player (pedido do dono):** o player mostra o logo do canal enorme e borrado (o ícone de play cinza). Não usar o logo do canal como fundo; usar o fundo do CatPlay (roxo/azul-noite).

## Situação do Bloco 2 (implementado em 02/12/2026, versão 1.1.0, falta testar)
- Itens 1 a 5 feitos e aprovados no teste automático.
- Canais: em **Minha conta › Canais** dá para trocar o formato a cada toque: Automático (HLS) → TS → HLS pelo player do MSX → Player do aparelho (VLC/MX, só Android e Fire TV, abre o app de vídeo instalado). Testar qual funciona em cada aparelho e anotar aqui.
- "Voltar encerra o vídeo" usa o gatilho `trigger:back` do MSX; se no aparelho o Voltar parar de funcionar no player, remover.

### Conferir no aparelho
1. Depois de entrar, a tela vai sozinha para o Início.
2. Início com 3 botões grandes e a fileira Continuar assistindo (ou Favoritos).
3. TV ao vivo: categorias à esquerda, canais à direita; trocar de categoria; "Todas".
4. Canais: testar os 4 formatos em Minha conta.
5. Filme: ao apertar Voltar, o vídeo para.

## Bloco 2 (anotado em 02/12/2026)
1. **Bug: a tela não sai do login depois de entrar.** Teste na TV: o login funcionou (aviso "Conectado ao servidor UNION", passando pelo intermediário), mas a tela continuou no teclado. Causa provável: o comando `reload:menu` não troca o conteúdo que está aberto. Correção: usar `reload` (reinicia o app dentro do MSX) depois de entrar, conectar por DNS, sair da conta, continuar no teste, verificar ativação e atualizar dados. A sessão já fica salva, então ao reabrir o MSX o app entra direto (é o paliativo até aplicar).

2. **Bug: os canais não tocam.** (testado no MSX do celular Android) O player abre com fundo cinza e um ícone grande de play, e o canal não carrega. Filmes tocam. Causa provável: canal usa lista HLS (`.m3u8`), que o MSX carrega por dentro da página. Essa página é HTTPS e os servidores são HTTP, então a TV bloqueia. Filme é arquivo direto, por isso passa. Correção: tentar o canal em `.ts` e sem extensão, e pôr em Minha conta uma opção "Formato dos canais" (Automático / HLS / TS) para testar na TV qual funciona. Passar vídeo pelo intermediário da Cloudflare não serve (estoura o limite grátis e as regras deles).
3. **Bug: o filme continua tocando ao sair.** Ao voltar do player, o vídeo segue tocando no fundo. Correção: ao apertar Voltar no player, encerrar o vídeo (gatilho `trigger:back` com `player:eject`). Paliativo até lá: o botão ⏏ no canto de baixo à esquerda para o vídeo.
4. **Fundo do player:** usar o fundo do CatPlay (roxo/azul-noite) enquanto o vídeo carrega, em vez do cinza com ícone de play.

5. **Layout mais simples (aprovado em 02/12/2026, desenho mostrado na conversa).**
   - **Início:** só 3 botões grandes (TV ao vivo, Filmes, Séries, com "+N hoje") e uma fileira "Continuar assistindo". Sem textos extras e sem a página separada de novidades. Aviso de vencimento/teste em uma linha no topo.
   - **TV ao vivo em uma tela só:** categorias numa coluna à esquerda e canais à direita. Cada canal mostra nome, "Agora: programa" e a barra de progresso.
   - **Menu enxuto:** Início, TV ao vivo, Filmes, Séries e Pesquisar. Favoritos vira uma fileira no Início; Minha conta vai para a engrenagem.
   - **Não mudar o login:** o teclado do usuário e da senha continua com letras e números, como está (o teclado só numérico foi recusado).

## Situação do Bloco 1 (implementado em 02/12/2026, falta testar na TV)
- Itens 1 a 9: feitos em `js/app.js` e aprovados no teste automático com servidores simulados (`tests/teste.js`).
- Item 10 (painel, aba "Testes e logins"): **não feito**. O painel fica no repositório do WM Player e o servidor de ativação ainda não existe. A TV já está pronta: registra o teste e consulta a ativação assim que `ativacao` for preenchido em `js/config.js` (contrato no README).
- Enquanto não houver servidor de ativação, o teste de 3 dias é contado só na TV (sair e entrar de novo não reinicia o teste) e o botão "Já ativei, verificar" avisa que a verificação ainda não está disponível.
- Verificação técnica: os três servidores são HTTP e a página é HTTPS, então a TV bloqueia o acesso direto. Por isso foi criado o intermediário em `cloudflare/worker.js`, que precisa ser publicado e ter o endereço colado em `proxy` no `js/config.js` (passo a passo no README). O app tenta direto e, se não der, usa o intermediário.
- Simplificações em relação ao Android: o EPG (AGORA/A SEGUIR) aparece na lista de canais, sem miniatura de vídeo, porque o MSX não avisa o plugin qual canal está em foco. O guia carrega para os 48 primeiros canais de cada categoria. "Continuar de onde parou" usa o recurso de retomar do próprio MSX. O logo do gatinho é provisório (`img/logo.png`); para usar o oficial, é só trocar o arquivo.

### Conferir na TV
1. Abre a tela "Entrar" e o teclado funciona.
2. O login de um cliente entra sozinho no servidor certo (depende do intermediário).
3. Início com os cards "+N hoje", Adicionados hoje e Continuar assistindo.
4. TV ao vivo: AGORA/A SEGUIR e o vídeo abre em tela cheia.
5. Filme, série e episódio tocam, e ao reabrir oferecem continuar de onde parou.
6. Categoria adulta pede PIN (0000).
7. Login de outro servidor: pede DNS e mostra o código da TV.

## Bloco 1 (anotado em 02/12/2026)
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
- Endereço de início: `sticknowtv.github.io` (decidido em 02/12/2026). Para isso o repositório foi renomeado de `catplay-msx` para `sticknowtv.github.io` (site principal da conta). O `catplay-site` continua em `sticknowtv.github.io/catplay-site`.
