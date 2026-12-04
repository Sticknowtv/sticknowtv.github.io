# CatPlay Lite (aberto pelo Media Station X)

Desde a versão 2.0.0 o CatPlay é um **app próprio em HTML** (pasta `tv/`). O MSX só serve de porta de entrada:
mostra um botão "Abrir CatPlay Lite" que abre o app (ação `link:` do MSX), do mesmo jeito que outros apps fazem.

## Como o cliente configura
MSX › Configurações › Start Parameter › Setup, com o cadeado ligado: `sticknowtv.github.io`

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `msx/start.json` | Lido pelo MSX; abre `msx/abrir.json`. |
| `msx/abrir.json` | Tela de entrada no MSX com o botão que abre o app. |
| `tv/index.html`, `tv/app.css`, `tv/app.js` | O app: login, Início, TV ao vivo com prévia e guia, Filmes, Séries, player, Ajustes, PIN, teste de 3 dias. |
| `tv/config.js` | Configurações editáveis (servidores do painel, intermediário, ativação, dias de teste, PIN padrão). |
| `tv/img/` | Logo, gatinhos (tema Ardósia), capa padrão. |
| `cloudflare/worker.js` | Worker `catplay-proxy`: entrega o app em HTTP em `/tv/` e faz a ponte da API em `/?u=`. |

## Endereços do app
- Principal (HTTP, pelo Worker): `http://catplay-proxy.sticknowtv.workers.dev/tv/`. Em HTTP a TV toca vídeo e fala com servidores HTTP sem bloqueio.
- Reserva (HTTPS, GitHub Pages): `https://sticknowtv.github.io/tv/`.

## Atualizar o Worker
Cloudflare › Workers e Pages › `catplay-proxy` › Editar código › colar `cloudflare/worker.js` › Implantar.

## Controle remoto
Setas e OK navegam; Voltar volta; no canal em tela cheia, ▲▼ ou CH+/CH− trocam de canal; botão amarelo favorita o canal.
No filme: OK pausa, ◀▶ voltam/avançam 10 s. Magic Remote (LG) também funciona apontando e clicando.

## Versão anterior
As telas nativas do MSX (até 1.5.0) estão guardadas no histórico do repositório (marcador `v1.5.0-msx-nativo`).
