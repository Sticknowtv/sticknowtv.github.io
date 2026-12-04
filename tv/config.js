/* Configuração do CatPlay Lite (app aberto pelo MSX). Edite só os valores entre aspas. */
var CATPLAY_CONFIG = {
    // Lista de servidores (DNS) do painel. Mesmo arquivo do app Android.
    painelConfig: "https://sticknowtv.github.io/catplay-site/api/config.json",

    // Intermediário (Cloudflare Worker) para falar com servidores HTTP a partir de página HTTPS.
    proxy: "https://catplay-proxy.sticknowtv.workers.dev",

    // Servidor de ativação (ainda não construído). Deixe "".
    ativacao: "",

    diasTeste: 3,
    pinPadrao: "0000",
    avisoVencimentoDias: 5,
    nomeApp: "CatPlay MSX"
};
