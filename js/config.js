/* Configuração do CatPlay Lite no MSX.
   Edite só os valores entre aspas. */
var CATPLAY_CONFIG = {
    // Lista de servidores (DNS) do painel. É o mesmo arquivo do app Android.
    painelConfig: "https://sticknowtv.github.io/catplay-site/api/config.json",

    // Intermediário (Cloudflare Worker) para servidores que não aceitam conexão
    // vinda de página web. Deixe "" enquanto não existir.
    // Exemplo: "https://catplay-proxy.SEU-USUARIO.workers.dev"
    proxy: "https://catplay-proxy.sticknowtv.workers.dev",

    // Servidor de ativação (o mesmo do WM Player). Ainda não construído: deixe "".
    ativacao: "",

    diasTeste: 3,
    pinPadrao: "0000",
    avisoVencimentoDias: 5,
    nomeApp: "CatPlay MSX"
};
