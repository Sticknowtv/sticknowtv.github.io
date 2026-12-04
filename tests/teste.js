// Teste do plugin com MSX e servidores Xtream simulados.
var assert = require("assert");
var path = process.argv[2];

var relogio = Date.now();
var RealDate = Date;
global.Date = function (a) { return a === undefined ? new RealDate(relogio) : new RealDate(a); };
global.Date.prototype = RealDate.prototype;
global.Date.now = function () { return relogio; };

var mem = {};
var acoes = [];
global.window = global;
global.location = { href: "https://sticknowtv.github.io/catplay-msx/plugin.html", protocol: "https:" };
Object.defineProperty(global, "navigator", { value: { userAgent: "Mozilla/5.0 (Web0S; Linux/SmartTV)" }, writable: true, configurable: true });
global.TVXServices = { storage: {
    get: function (k, d) { return k in mem ? mem[k] : d; },
    set: function (k, v) { mem[k] = String(v); },
    remove: function (k) { delete mem[k]; }
} };
global.TVXInteractionPlugin = {
    executeAction: function (a) { acoes.push(a); },
    startLoading: function () { }, stopLoading: function () { },
    requestDeviceId: function (cb) { cb({ deviceId: "tv-123" }); }
};

var hoje = Math.floor(relogio / 1000);
var SERV = {
    "http://t.smts.top:8880": {},
    "http://ultraclaro.store": { cliente: "123" },
    "http://unionhiper.xyz": {},
    "http://outro.com:8080": { amigo: "x" }
};
var pedidos = [];
function responder(url) {
    pedidos.push(url);
    if (url.indexOf("config.json") >= 0) {
        return { servidores: [
            { id: "a", nome: "NOW", url: "http://t.smts.top:8880" },
            { id: "b", nome: "UNION", url: "http://ultraclaro.store/" },
            { id: "c", nome: "Hyper", url: "http://unionhiper.xyz" }] };
    }
    var m = /^(http:\/\/[^/]+)\/player_api\.php\?(.*)$/.exec(url);
    if (!m) { return null; }
    var q = {};
    m[2].split("&").forEach(function (kv) { var p = kv.split("="); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1]); });
    var contas = SERV[m[1]];
    if (contas[q.username] !== q.password) { return { user_info: { auth: 0 } }; }
    switch (q.action) {
        case undefined: return { user_info: { auth: 1, status: "Active", exp_date: String(hoje + 3 * 86400), max_connections: "1", allowed_output_formats: ["m3u8", "ts"] }, server_info: {} };
        case "get_live_categories": return [{ category_id: "1", category_name: "Abertos" }, { category_id: "99", category_name: "ADULTOS +18" }];
        case "get_vod_categories": return [{ category_id: "10", category_name: "Lançamentos" }];
        case "get_series_categories": return [{ category_id: "20", category_name: "Netflix" }];
        case "get_live_streams": return [{ stream_id: 5, num: 1, name: "Globo SP", stream_icon: "http://x/g.png", category_id: "1", added: String(hoje) },
                                         { stream_id: 6, num: 2, name: "Canal Adulto", category_id: "99", added: "1" }];
        case "get_vod_streams": return [{ stream_id: 100, name: "Filme Novo {X}", stream_icon: "http://x/f.jpg", category_id: "10", added: String(hoje - 10), container_extension: "mkv" },
                                        { stream_id: 101, name: "Filme Velho", category_id: "10", added: String(hoje - 5 * 86400) }];
        case "get_series": return [{ series_id: 200, name: "Série Ótima", cover: "http://x/s.jpg", category_id: "20", last_modified: String(hoje - 100) }];
        case "get_short_epg": return { epg_listings: [
            { title: Buffer.from("Jornal Hoje").toString("base64"), start_timestamp: String(hoje - 600), stop_timestamp: String(hoje + 1200) },
            { title: Buffer.from("Novela das Seis").toString("base64"), start_timestamp: String(hoje + 1200), stop_timestamp: String(hoje + 4800) }] };
        case "get_vod_info": return { info: { plot: "Um filme.", releasedate: "2026-01-01", rating: "7.5", duration: "01:50:00", genre: "Ação" }, movie_data: { stream_id: 100, name: "Filme Novo", container_extension: "mkv" } };
        case "get_series_info": return { info: { name: "Série Ótima", plot: "Boa." }, episodes: { "1": [{ id: "900", episode_num: 1, title: "Piloto", container_extension: "mp4", info: { duration: "00:45:00" } }], "2": [] } };
    }
    return [];
}
global.XMLHttpRequest = function () {
    var x = this;
    x.open = function (m, u) { x.url = u; };
    x.send = function () {
        setTimeout(function () {
            var r = responder(x.url);
            x.readyState = 4;
            x.status = r ? 200 : 404;
            x.responseText = JSON.stringify(r);
            x.onreadystatechange();
        }, 1);
    };
    x.abort = function () { };
};

global.CATPLAY_CONFIG = { painelConfig: "https://sticknowtv.github.io/catplay-site/api/config.json", proxy: "", ativacao: "", diasTeste: 3, pinPadrao: "0000", avisoVencimentoDias: 5, nomeApp: "CatPlay MSX" };
var app = require(path);
var h = new app.Handler();

function pede(id) { return new Promise(function (ok) { h.handleRequest(id, {}, ok); }); }
function comando(d) { h.handleData({ data: d }); }
function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms || 30); }); }
function digita(txt, ctx) { txt.split("").forEach(function (c) { comando({ a: "tecla", ctx: ctx || "login", v: c }); }); }

// Valida layouts (grade 12x6) e ausência de "undefined"
function validar(nome, r) {
    var s = JSON.stringify(r);
    assert(s.indexOf("undefined") < 0 && s.indexOf("NaN") < 0, nome + ": texto com undefined/NaN");
    (r.pages || []).forEach(function (p) {
        p.items.forEach(function (it) {
            if (!it.layout) { return; }
            var l = it.layout.split(",").map(Number);
            assert(l[0] >= 0 && l[1] >= 0 && l[0] + l[2] <= 12 && l[1] + l[3] <= 6, nome + ": layout fora da tela " + it.layout);
        });
    });
    // itens sobrepostos na mesma página
    (r.pages || []).forEach(function (p, pi) {
        var ocup = {};
        p.items.forEach(function (it) {
            if (!it.layout) { return; }
            var l = it.layout.split(",").map(Number);
            for (var x = l[0]; x < l[0] + l[2]; x++) for (var y = l[1]; y < l[1] + l[3]; y++) {
                assert(!ocup[x + "," + y], nome + " p" + pi + ": sobreposição em " + x + "," + y + " (" + it.layout + ")");
                ocup[x + "," + y] = 1;
            }
        });
    });
    return r;
}

(async function () {
    var r = validar("init", await pede("init"));
    assert.deepStrictEqual(r.menu.map(function (m) { return m.label; }), ["Entrar"]);

    validar("login", await pede("login"));
    digita("cliente");
    comando({ a: "campo", v: "p" });
    digita("123");
    var lg = validar("login2", await pede("login"));
    assert(lg.pages[0].items[1].label.indexOf("•••") >= 0, "senha escondida");
    comando({ a: "entrar" });
    await espera(80);
    assert(acoes.indexOf("reload") >= 0, "login automático reiniciou o app");
    assert(acoes.some(function (a) { return a === "success:Conectado ao servidor UNION"; }), "entrou no UNION (2º servidor)");
    assert(pedidos.some(function (u) { return u.indexOf("t.smts.top") >= 0; }), "testou o NOW antes");

    r = validar("menu", await pede("init"));
    assert.deepStrictEqual(r.menu.filter(function (m) { return m.label; }).map(function (m) { return m.label; }),
        ["Início", "TV ao vivo", "Filmes", "Séries", "Favoritos", "Pesquisar", "Minha conta"]);
    assert(/vence em 3 dias/.test(r.extension), "aviso de vencimento: " + r.extension);
    var r0menu = r;

    var ini = validar("inicio", await pede("inicio"));
    var txt = JSON.stringify(ini);
    assert(txt.indexOf("+1 hoje") >= 0, "contador +N hoje");
    assert.strictEqual(ini.pages[0].items.filter(function (i) { return /^(TV ao vivo|Filmes|Séries)/.test(i.titleFooter || "") && /img\/icones\//.test(i.image || ""); }).length, 3, "3 botões grandes com gatinho");
    assert(/img\/icones\/inicio-menu\.png$/.test(r0menu.menu[0].image), "gatinho no menu");

    // Início abre o menu de categorias
    assert(/menu:request:interaction:menu_tv/.test(JSON.stringify(ini)), "Início abre categorias no menu");
    // Menu lateral de categorias da TV
    var mtv = await pede("menu_tv");
    var labels = mtv.menu.map(function (m) { return m.label; });
    assert.strictEqual(labels[0], "Voltar ao menu");
    assert(labels.indexOf("Abertos") >= 0 && labels.indexOf("ADULTOS +18") >= 0, "todas as categorias no menu");
    var mAd = mtv.menu.filter(function (m) { return m.label === "ADULTOS +18"; })[0];
    assert(/pin_tvsel_99$/.test(mAd.data) && mAd.icon === "lock", "adulto pede PIN");
    assert(mtv.menu.filter(function (m) { return m.focus; })[0].label === "Abertos", "categoria atual em foco");
    // Grade de logos
    var tv = validar("tvsel", await pede("tvsel_1"));
    assert.strictEqual(tv.type, "list");
    assert.strictEqual(tv.template.layout, "0,0,3,2", "4 logos por linha");
    var canal = tv.items.filter(function (i) { return /Globo/.test(i.titleFooter || ""); })[0];
    assert(canal.imageFiller === "fit", "logo inteiro");
    assert(/^video:http:\/\/ultraclaro\.store\/live\/cliente\/123\/5\.m3u8$/.test(canal.action), canal.action);
    assert(/^Globo SP$/.test(canal.playerLabel), "nome do canal no player: " + canal.playerLabel);
    assert.strictEqual(canal.properties["trigger:back"], "player:eject");
    assert(/fundo\.jpg$/.test(canal.background));
    var tvMenu = validar("tv", await pede("tv"));
    assert(/menu_tv/.test(tvMenu.items[0].action), "atalho Categorias no conteúdo do menu principal");
    // Voltar
    var vt = await pede("voltar");
    assert.strictEqual(acoes[acoes.length - 1], "menu:request:interaction:principal");
    assert.strictEqual((await pede("principal")).menu[0].label, "Início");

    // PIN na categoria adulta (pelo menu)
    validar("pin", await pede("pin_tvsel_99"));
    "0000".split("").forEach(function (d) { comando({ a: "pinTecla", v: d }); });
    assert.strictEqual(acoes[acoes.length - 1], "reload:content");
    var tvAd = validar("tvAdulto", await pede("pin_tvsel_99"));
    assert(/Canal Adulto/.test(JSON.stringify(tvAd)), "categoria adulta liberada no mesmo item do menu");

    // Formato dos canais
    function globo(r) { return r.items.filter(function (i) { return /Globo/.test(i.titleFooter || ""); })[0]; }
    comando({ a: "formato" });
    assert(/^video:.*\/5\.ts$/.test(globo(await pede("tvsel_1")).action));
    comando({ a: "formato" });
    assert(/^video:plugin:http:\/\/msx\.benzac\.de\/plugins\/hls\.html\?url=http%3A/.test(globo(await pede("tvsel_1")).action));
    comando({ a: "formato" });
    var cE = globo(await pede("tvsel_1"));
    assert(cE.action === "system:tvx:launch" && /5\.ts$/.test(cE.data.uri));
    comando({ a: "formato" });
    assert(/Automático \(HLS\)/.test(JSON.stringify(await pede("conta"))), "voltou ao automático");
    navigator.userAgent = "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36";
    assert(globo(await pede("tvsel_1")).action === "system:tvx:launch", "Android usa o player do aparelho");
    navigator.userAgent = "Mozilla/5.0 (Web0S; Linux/SmartTV)";

    // Filmes e Séries
    var mf = await pede("menu_filmes");
    assert(mf.menu.some(function (m) { return m.label === "Lançamentos" && /fsel_10$/.test(m.data); }));
    var fl = validar("fsel", await pede("fsel_10"));
    assert.strictEqual(fl.template.type, "separate", "nome embaixo da capa");
    var capa1 = fl.items.filter(function (i) { return /f_100$/.test(i.action || ""); })[0];
    assert(capa1 && capa1.label.indexOf("{") < 0, "chaves escapadas");
    validar("filmes", await pede("filmes"));
    var ms = await pede("menu_series");
    assert(ms.menu.some(function (m) { return m.label === "Netflix" && /ssel_20$/.test(m.data); }));
    var sl = validar("ssel", await pede("ssel_20"));
    assert(sl.items.some(function (i) { return /s_200$/.test(i.action || ""); }), "séries da categoria");

    var f = validar("filme", await pede("f_100"));
    var play = f.pages[0].items[2];
    assert(/movie\/cliente\/123\/100\.mkv/.test(play.action), play.action);
    comando(play.data);
    comando(f.pages[0].items[3].data);
    var fav = validar("favoritos", await pede("favoritos"));
    assert.strictEqual(fav.items.length, 1);

    var se = validar("serie", await pede("s_200"));
    var sItens = se.pages[0].items;
    var t1 = sItens.filter(function (i) { return /^T1$/.test(i.label || ""); })[0];
    assert(t1 && t1.color, "botão T1 destacado");
    assert(sItens.filter(function (i) { return /^T2$/.test(i.label || ""); }).length === 1, "botão T2");
    var ep1 = sItens.filter(function (i) { return /E01/.test(i.headline || ""); })[0];
    assert(ep1 && /series\/cliente\/123\/900\.mp4/.test(ep1.action), "episódio na mesma tela");
    comando(ep1.data);
    comando({ a: "temp", sid: "200", v: "2" });
    var seT2 = validar("serieT2", await pede("s_200"));
    assert(/Nenhum episódio/.test(JSON.stringify(seT2)), "trocou para T2 na mesma tela");
    comando({ a: "temp", sid: "200", v: "1" });
    var ini2 = validar("inicio2", await pede("inicio"));
    assert(JSON.stringify(ini2).indexOf("Continuar") < 0, "Início sem Continuar assistindo");
    assert(/Pesquisar canais/.test(JSON.stringify(ini2)), "botão Pesquisar no Início");
    var se2 = validar("serie2", await pede("s_200"));
    assert(JSON.stringify(se2).indexOf("Continuar T1 E1") >= 0);

    digita("serie", "busca");
    var bu = validar("busca", await pede("pesquisar"));
    assert(JSON.stringify(bu).indexOf("Série Ótima") >= 0, "pesquisa sem acento acha Série Ótima");
    assert(JSON.stringify(bu).indexOf("Canal Adulto") < 0);

    validar("conta", await pede("conta"));
    comando({ a: "trocarPin" });
    var pt = validar("pintrocar", await pede("pin_trocar"));
    assert(/PIN atual/.test(pt.headline));

    // Sair e entrar com login de outro servidor -> teste de 3 dias
    comando({ a: "sair" });
    r = await pede("init");
    assert.strictEqual(r.menu[0].label, "Entrar");
    digita("amigo");
    comando({ a: "campo", v: "p" });
    digita("x");
    comando({ a: "entrar" });
    await espera(80);
    var dns = validar("dns", await pede("login"));
    assert(/DNS/.test(dns.headline), "pede o DNS");
    digita("outro.com:8080");
    comando({ a: "conectar" });
    await espera(50);
    r = validar("menuTeste", await pede("init"));
    assert.strictEqual(r.menu[0].label, "Ative o seu acesso");
    assert(/restam 3 dias/.test(r.extension), r.extension);
    var at = validar("ativacao", await pede("ativacao"));
    var ats = JSON.stringify(at);
    assert(ats.indexOf("Continuar no teste") >= 0 && ats.indexOf("verificar") >= 0);
    assert(!/qr|whats|pix/i.test(ats), "sem QR/WhatsApp/Pix");
    var cod = app.S.codigo;
    assert(/^[A-Z2-9]{6}$/.test(cod), cod);
    assert(ats.indexOf(cod) >= 0, "mostra o código");
    comando({ a: "continuarTeste" });
    r = await pede("init");
    assert.strictEqual(r.menu[0].label, "Início");
    var tvT = await pede("tv");
    assert(/outro\.com:8080\/live\/amigo\/x\/5/.test(JSON.stringify(tvT)));

    relogio += 4 * 86400000; // passou o teste
    r = validar("menuExpirado", await pede("init"));
    assert.deepStrictEqual(r.menu.filter(function (m) { return m.label; }).map(function (m) { return m.label; }), ["Ativar acesso", "Minha conta"]);
    var bloq = await pede("inicio");
    assert(JSON.stringify(bloq).indexOf("Continuar no teste") < 0 && JSON.stringify(bloq).indexOf("teste acabou") >= 0, "só a tela de ativação");

    // Sair e entrar de novo não reinicia o teste
    comando({ a: "sair" });
    app.S.login.u = "amigo"; app.S.login.p = "x"; app.S.login.etapa = "dns"; app.S.login.d = "outro.com:8080";
    comando({ a: "conectar" });
    await espera(50);
    r = await pede("init");
    assert.strictEqual(r.menu[0].label, "Ativar acesso", "teste não reinicia");

    assert.strictEqual(app.normalizarDns("srv.com:8080/player_api.php?x=1"), "http://srv.com:8080");
    console.log("TODOS OS TESTES PASSARAM (" + acoes.length + " ações enviadas ao MSX)");
})().catch(function (e) { console.error("FALHOU:", e.message); process.exit(1); });
