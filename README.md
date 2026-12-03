# CatPlay Lite no Media Station X (MSX)

Versão do CatPlay Lite que roda dentro do app **Media Station X**, disponível nas lojas de TVs LG, Samsung, Fire TV e Android TV.
O cliente instala o MSX, coloca o endereço de início do CatPlay nas configurações e entra com login e senha.

## Como o cliente configura
No MSX: **Configurações › Parâmetro de início (Start Parameter) › Setup**, ligar o cadeado (HTTPS) e digitar:
`sticknowtv.github.io`

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `msx/start.json` | Lido pelo MSX ao abrir; carrega o `plugin.html`. |
| `plugin.html` | Página do plugin (o MSX abre em segundo plano). |
| `js/app.js` | Todo o app: login, menu, telas, PIN, teste de 3 dias. |
| `js/config.js` | **Configurações editáveis**: intermediário (proxy), servidor de ativação, dias de teste, PIN padrão. |
| `img/` | Logo do gatinho, fundo roxo/azul-noite, capa padrão. |
| `cloudflare/worker.js` | Intermediário gratuito (Cloudflare Worker). |
| `tests/teste.js` | Teste automático com servidores simulados (`node tests/teste.js ../js/app.js`). |
| `PENDENCIAS.md` | Blocos de trabalho. |

- Os servidores (DNS) vêm do painel: `https://sticknowtv.github.io/catplay-site/api/config.json` (mesmo arquivo do app Android).
- Publicado pelo GitHub Pages como site principal da conta (repositório `sticknowtv.github.io`): `https://sticknowtv.github.io/`.

## Intermediário (Cloudflare Worker): por que e como ligar
A página do CatPlay é HTTPS (o GitHub Pages obriga) e os servidores NOW, UNION e Hyper são HTTP.
O navegador da TV bloqueia uma página HTTPS de buscar dados em HTTP, então o login e as listas
precisam passar por um intermediário HTTPS. O vídeo **não** passa por ele (vai direto do servidor para a TV).

1. Criar conta grátis em `dash.cloudflare.com`.
2. **Workers & Pages › Create › Create Worker**, nome `catplay-proxy`, **Deploy**.
3. **Edit code**, apagar tudo, colar o conteúdo de `cloudflare/worker.js`, **Deploy**.
4. Copiar o endereço (ex.: `https://catplay-proxy.SEU-USUARIO.workers.dev`) e colar em `proxy` no `js/config.js`.

O plano gratuito aceita 100 mil chamadas por dia. A Cloudflare só conecta em algumas portas HTTP
(80, 8080, 8880, 2052, 2082, 2086, 2095); servidores em outras portas não passam pelo Worker.

## Servidor de ativação (ainda não existe)
O app já chama estes endereços quando `ativacao` estiver preenchido no `js/config.js`:

- `GET {ativacao}/api/teste/registrar?codigo=&usuario=&servidor=&aparelho=&app=` (quando um login de outro servidor entra)
- `GET {ativacao}/api/teste/status?codigo=&usuario=` (ao abrir o app e no botão "Já ativei, verificar")

Resposta esperada (JSON): `{"status": "teste" | "ativo" | "expirado" | "bloqueado", "ate": <ms>, "fim_teste": <ms>}`.
A senha do cliente nunca é enviada.
