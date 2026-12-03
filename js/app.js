/******************************************************************************
 * CatPlay Lite no Media Station X (MSX) - plugin de interação
 * ES5 puro (TVs antigas não entendem ES6).
 ******************************************************************************/
(function (global) {
    "use strict";

    var C = global.CATPLAY_CONFIG || {};
    var DIA = 86400000;
    var VERSAO = "1.3.0";

    var COR = {
        destaque: "#6A3FD1",   // roxo
        card: "#2A1B5C",       // roxo escuro
        noite: "#122A4A",      // azul-noite
        aviso: "#B7791F"
    };

    var BASE = (function () {
        try {
            var h = String(global.location.href).split("#")[0].split("?")[0];
            return h.substring(0, h.lastIndexOf("/") + 1);
        } catch (e) {
            return "https://sticknowtv.github.io/";
        }
    })();

    /* ------------------------------------------------------------------ */
    /* Estado                                                              */
    /* ------------------------------------------------------------------ */
    var S = {
        cfg: null,          // config.json do painel
        sess: null,         // {u, p, modo:"cliente"|"teste", sid, nome, url}
        info: null,         // user_info do servidor
        codigo: null,       // código da TV
        listas: null,       // listas completas (para Início e Pesquisar)
        cache: {},          // cache de páginas/categorias da sessão
        serie: {},          // info de séries já abertas
        desbloqueado: false,
        viuAtivacao: false,
        login: { u: "", p: "", d: "", campo: "u", maius: false, etapa: "login", msg: "", verSenha: false },
        busca: { q: "", maius: false },
        pin: null,
        tvCat: null,
        fCat: null,
        temp: {},
        recarregar: false
    };

    /* ------------------------------------------------------------------ */
    /* Utilidades                                                          */
    /* ------------------------------------------------------------------ */
    var store = {
        get: function (k, def) {
            try {
                var v = TVXServices.storage.get("cp." + k, null);
                if (v === null || v === undefined || v === "") { return def; }
                return JSON.parse(v);
            } catch (e) { return def; }
        },
        set: function (k, v) {
            try { TVXServices.storage.set("cp." + k, JSON.stringify(v)); } catch (e) { }
        },
        del: function (k) {
            try { TVXServices.storage.remove("cp." + k); } catch (e) { }
        }
    };

    function agora() { return new Date().getTime(); }

    function inicioDoDia(t) {
        var d = new Date(t || agora());
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function pad(n) { return n < 10 ? "0" + n : "" + n; }

    function hora(ts) {
        var d = new Date(ts);
        return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    function data(ts) {
        var d = new Date(ts);
        return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear();
    }

    // Evita que chaves no texto virem "expressões" do MSX
    function esc(s) {
        if (s === null || s === undefined) { return ""; }
        return String(s).replace(/\{/g, "(").replace(/\}/g, ")");
    }

    function corta(s, n) {
        s = esc(s);
        return s.length > n ? s.substring(0, n - 1) + "…" : s;
    }

    function qs(o) {
        var r = [];
        for (var k in o) {
            if (o.hasOwnProperty(k) && o[k] !== undefined && o[k] !== null) {
                r.push(encodeURIComponent(k) + "=" + encodeURIComponent(o[k]));
            }
        }
        return r.join("&");
    }

    function num(v, def) {
        var n = parseFloat(v);
        return isNaN(n) ? def : n;
    }

    function b64(s) {
        if (!s) { return ""; }
        try {
            var bin = global.atob(s);
            try { return decodeURIComponent(escape(bin)); } catch (e1) { return bin; }
        } catch (e) { return s; }
    }

    function normalizarDns(d) {
        d = String(d || "").replace(/\s+/g, "");
        if (!d) { return ""; }
        if (!/^https?:\/\//i.test(d)) { d = "http://" + d; }
        d = d.replace(/\/(player_api\.php|get\.php|xmltv\.php).*$/i, "");
        d = d.replace(/\/+$/, "");
        return d;
    }

    var ADULTO = /(adult|adulto|xxx|\+ ?18|18 ?\+|er[oó]tic|porn|sexy|hot\b)/i;

    function aparelho() {
        var ua = "";
        try { ua = global.navigator.userAgent || ""; } catch (e) { }
        if (/web0s|webos/i.test(ua)) { return "TV LG (webOS)"; }
        if (/tizen/i.test(ua)) { return "TV Samsung (Tizen)"; }
        if (/AFT|fire ?tv/i.test(ua)) { return "Fire TV"; }
        if (/android/i.test(ua)) { return "Android TV"; }
        if (/vidaa|hisense/i.test(ua)) { return "TV Hisense"; }
        return "Navegador";
    }

    function gerarCodigo(semente) {
        var alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var h1 = 5381, h2 = 52711, i, c;
        semente = String(semente);
        for (i = 0; i < semente.length; i++) {
            c = semente.charCodeAt(i);
            h1 = ((h1 * 33) ^ c) >>> 0;
            h2 = ((h2 * 31) + c) >>> 0;
        }
        var out = "", n = h1, m = h2;
        for (i = 0; i < 6; i++) {
            if (i < 3) { out += alfabeto.charAt(n % 32); n = Math.floor(n / 32); }
            else { out += alfabeto.charAt(m % 32); m = Math.floor(m / 32); }
        }
        return out;
    }

    function plugin() { return global.TVXInteractionPlugin; }

    function acao(a, d) {
        try { plugin().executeAction(a, d); } catch (e) { }
    }

    function aviso(txt) { acao("warn:" + esc(txt)); }
    function sucesso(txt) { acao("success:" + esc(txt)); }
    function info(txt) { acao("info:" + esc(txt)); }

    function carregando(sim) {
        try {
            if (sim) { plugin().startLoading(); } else { plugin().stopLoading(); }
        } catch (e) { }
    }

    /* ------------------------------------------------------------------ */
    /* Rede                                                                */
    /* ------------------------------------------------------------------ */
    function http(url, tempo, cb) {
        var feito = false, x;
        try { x = new global.XMLHttpRequest(); } catch (e) { cb("rede"); return; }
        var t = setTimeout(function () {
            if (feito) { return; }
            feito = true;
            try { x.abort(); } catch (e) { }
            cb("tempo");
        }, tempo || 15000);
        x.onreadystatechange = function () {
            if (x.readyState !== 4 || feito) { return; }
            feito = true;
            clearTimeout(t);
            if (x.status >= 200 && x.status < 300) {
                var j;
                try { j = JSON.parse(x.responseText); } catch (e) { cb("json"); return; }
                cb(null, j);
            } else {
                cb(x.status === 0 ? "rede" : "http" + x.status);
            }
        };
        try {
            x.open("GET", url, true);
            x.send();
        } catch (e2) {
            if (!feito) { feito = true; clearTimeout(t); cb("rede"); }
        }
    }

    var via = {}; // base -> "direto" | "proxy"

    function precisaProxy(url) {
        try { return global.location.protocol === "https:" && /^http:/i.test(url); } catch (e) { return false; }
    }

    function urlProxy(url) {
        return String(C.proxy).replace(/\/+$/, "") + "/?u=" + encodeURIComponent(url);
    }

    // Chamada à API Xtream (player_api.php), direto ou pelo intermediário.
    function api(base, params, cb, tempo) {
        var url = base + "/player_api.php?" + qs(params);
        var ordem;
        if (via[base]) {
            ordem = [via[base]];
            if (C.proxy && via[base] === "direto") { ordem.push("proxy"); }
        } else if (C.proxy) {
            ordem = precisaProxy(url) ? ["proxy", "direto"] : ["direto", "proxy"];
        } else {
            ordem = ["direto"];
        }
        var i = 0;
        function tenta() {
            var modo = ordem[i++];
            http(modo === "proxy" ? urlProxy(url) : url, tempo || 20000, function (err, j) {
                if (!err) { via[base] = modo; cb(null, j); return; }
                if (err === "rede" && i < ordem.length) { tenta(); return; }
                cb(err);
            });
        }
        tenta();
    }

    function apiConta(params, cb, tempo) {
        var p = { username: S.sess.u, password: S.sess.p };
        for (var k in params) { if (params.hasOwnProperty(k)) { p[k] = params[k]; } }
        api(baseAtual(), p, cb, tempo);
    }

    /* ------------------------------------------------------------------ */
    /* Servidores e login                                                  */
    /* ------------------------------------------------------------------ */
    function carregarConfig(cb) {
        http(C.painelConfig + "?t=" + agora(), 10000, function (err, j) {
            if (!err && j && j.servidores && j.servidores.length) {
                S.cfg = j;
                store.set("config", j);
            } else {
                S.cfg = store.get("config", null);
            }
            cb(S.cfg);
        });
    }

    function servidores() {
        var r = [];
        var l = (S.cfg && S.cfg.servidores) || [];
        for (var i = 0; i < l.length; i++) {
            if (l[i] && l[i].url) {
                r.push({ id: l[i].id, nome: l[i].nome || ("Servidor " + (i + 1)), url: normalizarDns(l[i].url) });
            }
        }
        return r;
    }

    function baseAtual() {
        if (!S.sess) { return ""; }
        if (S.sess.modo === "cliente") {
            var l = servidores();
            for (var i = 0; i < l.length; i++) {
                if (l[i].id === S.sess.sid) { return l[i].url; }
            }
        }
        return S.sess.url;
    }

    function tentarLogin(base, u, p, cb) {
        api(base, { username: u, password: p }, function (err, j) {
            if (err) { cb(err); return; }
            if (j && j.user_info && String(j.user_info.auth) === "1") {
                var st = String(j.user_info.status || "Active");
                if (st !== "Active") { cb("status:" + st, j); return; }
                cb(null, j);
                return;
            }
            cb("negado");
        }, 12000);
    }

    // Testa o login em cada servidor do painel, na ordem; entra no primeiro que aceitar.
    function loginAuto(u, p, cb) {
        var lista = servidores();
        var i = 0, erros = [];
        function proximo() {
            if (i >= lista.length) {
                var soRede = erros.length > 0;
                for (var k = 0; k < erros.length; k++) {
                    if (erros[k] === "negado") { soRede = false; }
                }
                cb(soRede ? "conexao" : "negado");
                return;
            }
            var s = lista[i++];
            tentarLogin(s.url, u, p, function (err, j) {
                if (!err) { cb(null, s, j); return; }
                if (String(err).indexOf("status:") === 0) { cb(err, s, j); return; }
                erros.push(err);
                proximo();
            });
        }
        proximo();
    }

    function formatoLive() {
        var f = (S.info && S.info.allowed_output_formats) || [];
        if (!f.length) { return "m3u8"; }
        for (var i = 0; i < f.length; i++) { if (f[i] === "m3u8") { return "m3u8"; } }
        return f[0] === "rtmp" ? "ts" : f[0];
    }

    function salvarSessao(sess, j) {
        S.sess = sess;
        S.info = j ? j.user_info : null;
        S.cache = {};
        S.serie = {};
        S.listas = null;
        store.set("sess", sess);
        store.set("info", S.info);
        store.del("resumo");
    }

    function sair() {
        S.sess = null;
        S.info = null;
        S.cache = {};
        S.serie = {};
        S.listas = null;
        S.desbloqueado = false;
        S.viuAtivacao = false;
        S.login = { u: "", p: "", d: "", campo: "u", maius: false, etapa: "login", msg: "", verSenha: false };
        store.del("sess");
        store.del("info");
        store.del("resumo");
    }

    // Revalida a conta ao abrir o app (pega vencimento atualizado, segue troca de DNS).
    function atualizarConta(cb) {
        var s = S.sess;
        S.info = store.get("info", null);
        if (s.modo === "teste") {
            tentarLogin(baseAtual(), s.u, s.p, function (err, j) {
                if (!err) { S.info = j.user_info; store.set("info", S.info); }
                checarAtivacao(function () { cb(); });
            });
            return;
        }
        tentarLogin(baseAtual(), s.u, s.p, function (err, j) {
            if (!err) {
                S.info = j.user_info;
                store.set("info", S.info);
                cb();
                return;
            }
            if (err === "negado" || String(err).indexOf("status:") === 0) {
                // Pode ter mudado de servidor: tenta todos de novo
                loginAuto(s.u, s.p, function (e2, srv, j2) {
                    if (!e2) {
                        salvarSessao({ u: s.u, p: s.p, modo: "cliente", sid: srv.id, nome: srv.nome, url: srv.url }, j2);
                    } else if (e2 !== "conexao") {
                        sair();
                        S.login.u = s.u;
                        S.login.msg = String(e2).indexOf("status:") === 0 ?
                            "Seu acesso está vencido ou bloqueado. Fale com quem te vendeu." :
                            "Seu login não foi aceito. Entre novamente.";
                    }
                    cb();
                });
                return;
            }
            cb(); // sem conexão: segue com os dados guardados
        });
    }

    /* ------------------------------------------------------------------ */
    /* Teste de 3 dias e ativação (logins de outros servidores)            */
    /* ------------------------------------------------------------------ */
    function codigoTV(cb) {
        var c = store.get("codigo", null);
        if (c) { S.codigo = c; cb(c); return; }
        var feito = false;
        function fim(id) {
            if (feito) { return; }
            feito = true;
            c = gerarCodigo(id || (agora() + "-" + Math.random()));
            store.set("codigo", c);
            S.codigo = c;
            cb(c);
        }
        setTimeout(function () { fim(null); }, 3000);
        try {
            plugin().requestDeviceId(function (r) { fim(r && r.deviceId ? r.deviceId : null); });
        } catch (e) { fim(null); }
    }

    function estadoTeste() {
        var t = store.get("teste", null);
        if (!t) { return null; }
        var ag = agora();
        if (t.status === "bloqueado") { return { situacao: "bloqueado" }; }
        if (t.status === "ativo") {
            if (!t.ate || t.ate > ag) { return { situacao: "ativo", ate: t.ate || null }; }
            return { situacao: "expirado", venceu: true };
        }
        var fim = t.fimTeste || (t.inicio + (C.diasTeste || 3) * DIA);
        var resta = Math.ceil((fim - ag) / DIA);
        if (resta > 0) { return { situacao: "teste", dias: resta, fim: fim }; }
        return { situacao: "expirado" };
    }

    function iniciarTeste() {
        var t = store.get("teste", null);
        if (!t) {
            t = { inicio: agora() };
            store.set("teste", t);
        }
        return t;
    }

    function aplicarRespostaAtivacao(j) {
        if (!j || !j.status) { return; }
        var t = store.get("teste", null) || { inicio: agora() };
        t.status = j.status;                  // teste | ativo | expirado | bloqueado
        if (j.ate) { t.ate = num(j.ate, null); }
        if (j.fim_teste) { t.fimTeste = num(j.fim_teste, null); }
        store.set("teste", t);
    }

    function registrarTeste(cb) {
        if (!C.ativacao) { cb(); return; }
        var url = String(C.ativacao).replace(/\/+$/, "") + "/api/teste/registrar?" + qs({
            codigo: S.codigo, usuario: S.sess.u, servidor: S.sess.url,
            aparelho: aparelho(), app: C.nomeApp || "CatPlay MSX"
        });
        http(url, 10000, function (err, j) {
            if (!err) { aplicarRespostaAtivacao(j); }
            cb();
        });
    }

    function checarAtivacao(cb) {
        if (!C.ativacao || !S.codigo) { cb("indisponivel"); return; }
        var url = String(C.ativacao).replace(/\/+$/, "") + "/api/teste/status?" + qs({ codigo: S.codigo, usuario: S.sess ? S.sess.u : "" });
        http(url, 10000, function (err, j) {
            if (!err) { aplicarRespostaAtivacao(j); }
            cb(err);
        });
    }

    /* ------------------------------------------------------------------ */
    /* Avisos (teste e vencimento)                                         */
    /* ------------------------------------------------------------------ */
    function diasParaVencer() {
        if (!S.info || !S.info.exp_date) { return null; }
        var exp = num(S.info.exp_date, 0) * 1000;
        if (!exp) { return null; }
        return Math.ceil((exp - agora()) / DIA);
    }

    function textoAviso() {
        if (!S.sess) { return ""; }
        if (S.sess.modo === "teste") {
            var et = estadoTeste();
            if (et && et.situacao === "teste") {
                return "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias");
            }
            if (et && et.situacao === "ativo" && et.ate) {
                var d0 = Math.ceil((et.ate - agora()) / DIA);
                if (d0 <= (C.avisoVencimentoDias || 5)) { return "Seu acesso vence em " + d0 + (d0 === 1 ? " dia" : " dias"); }
            }
            return "";
        }
        var d = diasParaVencer();
        if (d !== null && d <= (C.avisoVencimentoDias || 5)) {
            if (d <= 0) { return "Seu acesso vence hoje"; }
            return "Seu acesso vence em " + d + (d === 1 ? " dia" : " dias");
        }
        return "";
    }

    /* ------------------------------------------------------------------ */
    /* Peças visuais                                                       */
    /* ------------------------------------------------------------------ */
    function img(u) {
        return u ? String(u) : BASE + "img/sem-capa.png";
    }

    function paginaMensagem(titulo, texto, botoes) {
        var itens = [{
            type: "default",
            layout: "0,0,12,4",
            color: "msx-glass",
            icon: "info",
            headline: esc(titulo),
            text: esc(texto)
        }];
        botoes = botoes || [];
        for (var i = 0; i < botoes.length; i++) {
            botoes[i].type = "button";
            botoes[i].layout = (i * 4) + ",5,4,1";
            itens.push(botoes[i]);
        }
        return { cache: false, type: "pages", headline: "CatPlay Lite", background: BASE + "img/fundo.jpg", pages: [{ items: itens }] };
    }

    function grade(titulo, itens, vazio) {
        if (!itens.length) {
            return paginaMensagem(titulo, vazio || "Nada por aqui ainda.");
        }
        return {
            cache: false,
            type: "list",
            headline: esc(titulo),
            extension: itens.length + (itens.length === 1 ? " item" : " itens"),
            background: BASE + "img/fundo.jpg",
            template: {
                type: "default",
                layout: "0,0,2,3",
                color: "msx-glass",
                imageFiller: "cover",
                enumerate: false
            },
            items: itens
        };
    }

    function listaBotoes(titulo, itens, vazio) {
        if (!itens.length) { return paginaMensagem(titulo, vazio || "Nada por aqui ainda."); }
        return {
            cache: false,
            type: "list",
            headline: esc(titulo),
            extension: itens.length + (itens.length === 1 ? " categoria" : " categorias"),
            background: BASE + "img/fundo.jpg",
            template: { type: "button", layout: "0,0,4,1", enumerate: false },
            items: itens
        };
    }

    function urlVideo(r, fmt) {
        var b = baseAtual(), u = encodeURIComponent(S.sess.u), p = encodeURIComponent(S.sess.p);
        if (r.t === "c") {
            var ext = (fmt === "ts" || fmt === "externo") ? "ts" : (fmt === "hlsjs" ? "m3u8" : formatoLive());
            return b + "/live/" + u + "/" + p + "/" + r.id + "." + ext;
        }
        if (r.t === "f") { return b + "/movie/" + u + "/" + p + "/" + r.id + "." + (r.ext || "mp4"); }
        return b + "/series/" + u + "/" + p + "/" + r.id + "." + (r.ext || "mp4");
    }

    // Item que toca o vídeo e avisa o plugin (para "Continuar assistindo").
    var PLUGIN_HLS = "http://msx.benzac.de/plugins/hls.html?url=";
    var FORMATOS = ["auto", "ts", "hlsjs", "externo"];
    var NOME_FORMATO = {
        auto: "Automático",
        ts: "TS",
        hlsjs: "HLS pelo player do MSX",
        externo: "Player do aparelho (VLC/MX)"
    };

    function ehAndroid() {
        var a = aparelho();
        return a === "Android TV" || a === "Fire TV";
    }

    function formatoCanal() {
        var f = store.get("fmtCanal", "auto");
        return NOME_FORMATO[f] ? f : "auto";
    }

    // Formato que vale de verdade: no Android o Automático usa o player do aparelho
    // (o HLS pelo navegador falhou no teste de 02/12/2026).
    function formatoEfetivo() {
        var f = formatoCanal();
        if (f === "auto" && ehAndroid()) { return "externo"; }
        return f;
    }

    function nomeFormato() {
        var f = formatoCanal();
        if (f === "auto") { return "Automático" + (ehAndroid() ? " (player do aparelho)" : " (HLS)"); }
        return NOME_FORMATO[f];
    }

    // Item que toca o vídeo. Filmes e episódios avisam o plugin (para "Continuar assistindo").
    // Canais usam a ação direta, para o player mostrar o nome do canal e o fundo do CatPlay.
    function comVideo(item, r) {
        var fmt = r.t === "c" ? formatoEfetivo() : "auto";
        var url = urlVideo(r, fmt);
        var rotulo = r.t === "e" ? (r.sn + " - " + r.nome) : r.nome;
        if (r.t === "c" && r.agora) { rotulo += " · Agora: " + r.agora; }
        item.playerLabel = esc(rotulo);
        item.background = BASE + "img/fundo.jpg";
        item.properties = r.t === "c" ?
            { "resume:position": "none" } :
            { "resume:key": "cp_" + r.t + "_" + r.id };
        item.properties["trigger:back"] = "player:eject";
        if (r.t === "c") {
            item.properties["info:image"] = BASE + "img/logo.png";
            if (fmt === "externo") {
                item.action = "system:tvx:launch";
                item.data = { id: "cp_externo", uri: url, type: "video/*" };
            } else if (fmt === "hlsjs") {
                item.action = "video:plugin:" + PLUGIN_HLS + encodeURIComponent(url);
            } else {
                item.action = "video:" + url;
            }
            return item;
        }
        item.action = "[interaction:commit|video:" + url + "]";
        item.data = { a: "assistido", r: r };
        return item;
    }

    function cartaoFilme(v) {
        return {
            image: img(v.stream_icon),
            titleFooter: corta(v.name, 40),
            action: "content:request:interaction:f_" + v.stream_id
        };
    }

    function cartaoSerie(s) {
        return {
            image: img(s.cover),
            titleFooter: corta(s.name, 40),
            action: "content:request:interaction:s_" + s.series_id
        };
    }

    function cartaoCanal(c) {
        var r = { t: "c", id: c.stream_id, nome: c.name, img: c.stream_icon };
        return comVideo({
            image: img(c.stream_icon),
            imageFiller: "fit",
            titleFooter: corta(c.name, 40)
        }, r);
    }

    function cartaoRegistro(r) {
        // Favoritos e Continuar assistindo
        if (r.t === "f" && r.acao !== "tocar") {
            return { image: img(r.img), titleFooter: corta(r.nome, 40), action: "content:request:interaction:f_" + r.id };
        }
        if (r.t === "s") {
            return { image: img(r.img), titleFooter: corta(r.nome, 40), action: "content:request:interaction:s_" + r.id };
        }
        if (r.t === "c") {
            return comVideo({ image: img(r.img), imageFiller: "fit", titleFooter: corta(r.nome, 40) }, r);
        }
        var rr = {};
        for (var k in r) { if (r.hasOwnProperty(k) && k !== "acao") { rr[k] = r[k]; } }
        return comVideo({
            image: img(r.img),
            titleFooter: corta(r.t === "e" ? r.sn : r.nome, 40),
            titleHeader: r.t === "e" ? esc("T" + r.temp + " E" + r.ep) : undefined
        }, rr);
    }

    function cartaoContinuar(r) {
        var c = {};
        for (var k in r) { if (r.hasOwnProperty(k)) { c[k] = r[k]; } }
        c.acao = "tocar";
        return cartaoRegistro(c);
    }

    /* ------------------------------------------------------------------ */
    /* Teclado na tela (login, DNS, pesquisa)                              */
    /* ------------------------------------------------------------------ */
    function teclado(ctx, y0, maius) {
        var linhas = ["abcdefghijkl", "mnopqrstuvwx", "yz0123456789"];
        var itens = [], x, y, ch;
        for (y = 0; y < linhas.length; y++) {
            for (x = 0; x < 12; x++) {
                ch = linhas[y].charAt(x);
                if (maius) { ch = ch.toUpperCase(); }
                itens.push({
                    type: "button",
                    layout: x + "," + (y0 + y) + ",1,1",
                    label: ch,
                    key: ch.toLowerCase(),
                    action: "interaction:commit",
                    data: { a: "tecla", ctx: ctx, v: ch }
                });
            }
        }
        var y3 = y0 + 3;
        itens.push({ type: "button", layout: "0," + y3 + ",2,1", label: maius ? "abc" : "ABC", action: "interaction:commit", data: { a: "maius", ctx: ctx } });
        var simb = [".", "-", "_", "@", ":", "/"];
        for (x = 0; x < simb.length; x++) {
            itens.push({ type: "button", layout: (2 + x) + "," + y3 + ",1,1", label: simb[x], action: "interaction:commit", data: { a: "tecla", ctx: ctx, v: simb[x] } });
        }
        itens.push({ type: "button", layout: "8," + y3 + ",2,1", label: "{ico:backspace} Apagar", key: "delete", action: "interaction:commit", data: { a: "apagar", ctx: ctx } });
        itens.push({ type: "button", layout: "10," + y3 + ",2,1", label: "{ico:clear} Limpar", action: "interaction:commit", data: { a: "limpar", ctx: ctx } });
        return itens;
    }

    function campoVisivel(valor, ativo, secreto) {
        var v = secreto ? new Array(valor.length + 1).join("•") : esc(valor);
        return (v || "") + (ativo ? "{txt:msx-white:_}" : "");
    }

    function paginaLogin() {
        var L = S.login, itens = [];
        if (L.etapa === "dns") {
            itens.push({
                type: "default", layout: "0,0,12,1", color: COR.destaque,
                headline: "DNS do servidor",
                text: campoVisivel(L.d, true, false) || "{txt:msx-white-soft:ex.: http://servidor.com:8080}"
            });
        } else {
            itens.push({
                type: "button", layout: "0,0,6,1", color: L.campo === "u" ? COR.destaque : "msx-glass",
                label: "Usuário: " + campoVisivel(L.u, L.campo === "u", false),
                action: "interaction:commit", data: { a: "campo", v: "u" }
            });
            itens.push({
                type: "button", layout: "6,0,6,1", color: L.campo === "p" ? COR.destaque : "msx-glass",
                label: "Senha: " + campoVisivel(L.p, L.campo === "p", !L.verSenha),
                action: "interaction:commit", data: { a: "campo", v: "p" }
            });
        }
        itens = itens.concat(teclado("login", 1, L.maius));
        if (L.etapa === "dns") {
            itens.push({ type: "button", layout: "0,5,4,1", label: "{ico:arrow-back} Voltar ao login", action: "interaction:commit", data: { a: "voltarLogin" } });
            itens.push({ type: "button", layout: "4,5,2,1", label: "http://", action: "interaction:commit", data: { a: "tecla", ctx: "login", v: "http://" } });
            itens.push({ type: "button", layout: "6,5,2,1", label: ".com", action: "interaction:commit", data: { a: "tecla", ctx: "login", v: ".com" } });
            itens.push({ type: "button", layout: "8,5,4,1", color: COR.destaque, label: "{ico:login} Conectar", action: "interaction:commit", data: { a: "conectar" } });
        } else {
            itens.push({ type: "button", layout: "0,5,4,1", label: L.verSenha ? "{ico:visibility-off} Ocultar senha" : "{ico:visibility} Mostrar senha", action: "interaction:commit", data: { a: "verSenha" } });
            itens.push({ type: "button", layout: "4,5,4,1", label: L.campo === "u" ? "Próximo: senha {ico:arrow-forward}" : "{ico:arrow-back} Voltar ao usuário", action: "interaction:commit", data: { a: "campo", v: L.campo === "u" ? "p" : "u" } });
            itens.push({ type: "button", layout: "8,5,4,1", color: COR.destaque, label: "{ico:login} Entrar", action: "interaction:commit", data: { a: "entrar" } });
        }
        return {
            cache: false,
            important: true,
            type: "pages",
            headline: L.etapa === "dns" ? "Seu login é de outro servidor? Digite o DNS" : "Entrar no CatPlay Lite",
            extension: esc(L.msg || ""),
            background: BASE + "img/fundo.jpg",
            pages: [{ items: itens }]
        };
    }

    /* ------------------------------------------------------------------ */
    /* Menu                                                                */
    /* ------------------------------------------------------------------ */
    function itemMenu(icone, rotulo, id) {
        return { icon: icone, label: rotulo, data: "request:interaction:" + id };
    }

    function raizMenu() {
        return {
            cache: false,
            headline: "CatPlay Lite",
            logo: BASE + "img/logo.png",
            logoSize: "small",
            background: BASE + "img/fundo.jpg",
            extension: "",
            menu: []
        };
    }

    function menuDeslogado() {
        var m = raizMenu();
        m.menu.push(itemMenu("login", "Entrar", "login"));
        return m;
    }

    function menuPrincipal() {
        var m = raizMenu();
        var av = textoAviso();
        if (av) { m.extension = "{ico:msx-yellow:warning} " + av; }
        var et = S.sess.modo === "teste" ? estadoTeste() : null;
        if (et && (et.situacao === "expirado" || et.situacao === "bloqueado")) {
            m.menu.push(itemMenu("vpn-key", "Ativar acesso", "ativacao"));
            m.menu.push({ type: "separator" });
            m.menu.push(itemMenu("account-circle", "Minha conta", "conta"));
            return m;
        }
        if (et && et.situacao === "teste" && !S.viuAtivacao) {
            m.menu.push(itemMenu("vpn-key", "Ative o seu acesso", "ativacao"));
        }
        m.menu.push(itemMenu("home", "Início", "inicio"));
        m.menu.push(itemMenu("live-tv", "TV ao vivo", "tv"));
        m.menu.push(itemMenu("movie", "Filmes", "filmes"));
        m.menu.push(itemMenu("video-library", "Séries", "series"));
        m.menu.push(itemMenu("star", "Favoritos", "favoritos"));
        m.menu.push(itemMenu("search", "Pesquisar", "pesquisar"));
        m.menu.push({ type: "separator" });
        if (et && et.situacao === "teste" && S.viuAtivacao) {
            m.menu.push(itemMenu("vpn-key", "Ative o seu acesso", "ativacao"));
        }
        m.menu.push(itemMenu("settings", "Minha conta", "conta"));
        return m;
    }

    function iniciar(cb) {
        S.viuAtivacao = store.get("viuAtivacao", false);
        codigoTV(function () {
            carregarConfig(function () {
                S.sess = store.get("sess", null);
                if (!S.sess) { cb(menuDeslogado()); return; }
                atualizarConta(function () {
                    cb(S.sess ? menuPrincipal() : menuDeslogado());
                });
            });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Listas completas e resumo do Início                                 */
    /* ------------------------------------------------------------------ */
    function marcarAdulto(cats) {
        var r = {};
        for (var i = 0; i < (cats || []).length; i++) {
            if (ADULTO.test(cats[i].category_name || "")) { r[cats[i].category_id] = true; }
        }
        return r;
    }

    function carregarListas(cb) {
        if (S.listas) { cb(S.listas); return; }
        var L = { live: [], vod: [], series: [], adulto: { live: {}, vod: {}, series: {} } };
        var pend = 6, falhas = 0;
        function fim(err) {
            if (err) { falhas++; }
            if (--pend === 0) {
                if (falhas < 6) { S.listas = L; }
                cb(S.listas);
            }
        }
        function pega(acaoApi, fn) {
            apiConta({ action: acaoApi }, function (err, j) {
                if (!err && j && j.length !== undefined) { fn(j); }
                fim(err);
            }, 90000);
        }
        pega("get_live_categories", function (j) { L.adulto.live = marcarAdulto(j); });
        pega("get_vod_categories", function (j) { L.adulto.vod = marcarAdulto(j); });
        pega("get_series_categories", function (j) { L.adulto.series = marcarAdulto(j); });
        pega("get_live_streams", function (j) { L.live = j; });
        pega("get_vod_streams", function (j) { L.vod = j; });
        pega("get_series", function (j) { L.series = j; });
    }

    function permitido(adulto, item) {
        return S.desbloqueado || !adulto[item.category_id];
    }

    function calcularResumo(L) {
        var hoje = inicioDoDia() / 1000, semana = (agora() - 7 * DIA) / 1000;
        var r = { t: agora(), dia: inicioDoDia(), live: { hoje: 0, semana: 0 }, vod: { hoje: 0, semana: 0 }, series: { hoje: 0, semana: 0 }, novos: [], novosHoje: 0 };
        var cand = [], i, a, x;
        for (i = 0; i < L.live.length; i++) {
            a = num(L.live[i].added, 0);
            if (a >= hoje) { r.live.hoje++; }
            if (a >= semana) { r.live.semana++; }
        }
        for (i = 0; i < L.vod.length; i++) {
            x = L.vod[i];
            a = num(x.added, 0);
            if (a >= hoje) { r.vod.hoje++; }
            if (a >= semana) {
                r.vod.semana++;
                if (permitido(L.adulto.vod, x)) {
                    cand.push({ t: "f", id: x.stream_id, nome: x.name, img: x.stream_icon, quando: a });
                }
            }
        }
        for (i = 0; i < L.series.length; i++) {
            x = L.series[i];
            a = num(x.last_modified, 0);
            if (a >= hoje) { r.series.hoje++; }
            if (a >= semana) {
                r.series.semana++;
                if (permitido(L.adulto.series, x)) {
                    cand.push({ t: "s", id: x.series_id, nome: x.name, img: x.cover, quando: a });
                }
            }
        }
        cand.sort(function (p, q) { return q.quando - p.quando; });
        for (i = 0; i < cand.length; i++) { if (cand[i].quando >= hoje) { r.novosHoje++; } }
        r.novos = cand.slice(0, 60);
        return r;
    }

    function resumo(cb) {
        var chave = S.sess.u + "@" + baseAtual();
        var r = store.get("resumo", null);
        if (r && r.chave === chave && r.dia === inicioDoDia() && agora() - r.t < 3 * 3600000 && !S.desbloqueado) {
            cb(r);
            return;
        }
        carregarListas(function (L) {
            if (!L) { cb(null); return; }
            r = calcularResumo(L);
            r.chave = chave;
            if (!S.desbloqueado) { store.set("resumo", r); }
            cb(r);
        });
    }

    /* ------------------------------------------------------------------ */
    /* Início                                                              */
    /* ------------------------------------------------------------------ */
    function textoCard(c) {
        if (!c) { return ["{txt:msx-white-soft:Abrir}"]; }
        return ["{txt:msx-white:+" + c.hoje + " hoje}", c.semana + (c.semana === 1 ? " novo" : " novos") + " na semana"];
    }

    function cartaoPoster(it, x, y, w, h) {
        it.type = "default";
        it.color = "msx-glass";
        if (!it.imageFiller) { it.imageFiller = "cover"; }
        it.layout = x + "," + y + "," + w + "," + h;
        return it;
    }

    function paginaInicio(cb) {
        resumo(function (r) {
            var itens = [];
            var av = textoAviso();
            if (av) {
                itens.push({
                    type: "button", layout: "0,0,12,1", color: COR.aviso,
                    label: "{ico:warning} " + av + (S.sess.modo === "teste" ? " · Ver código da TV" : ""),
                    action: S.sess.modo === "teste" ? "content:request:interaction:ativacao" : "content:request:interaction:conta"
                });
            } else {
                itens.push({ type: "space", layout: "0,0,12,1", headline: "Olá, " + esc(S.sess.u) });
            }
            var cards = [
                { t: "TV ao vivo", ic: "live-tv", id: "tv", c: r && r.live },
                { t: "Filmes", ic: "movie", id: "filmes", c: r && r.vod },
                { t: "Séries", ic: "video-library", id: "series", c: r && r.series }
            ];
            for (var i = 0; i < cards.length; i++) {
                itens.push({
                    type: "default", layout: (i * 4) + ",1,4,4", color: i === 0 ? COR.destaque : COR.card,
                    icon: cards[i].ic, iconSize: "large", headline: cards[i].t,
                    text: cards[i].c ? "{txt:msx-white:+" + cards[i].c.hoje + " hoje}" : "",
                    action: "content:request:interaction:" + cards[i].id
                });
            }
            itens.push({ type: "button", layout: "0,5,12,1", label: "{ico:search} Pesquisar canais, filmes e séries", action: "content:request:interaction:pesquisar" });
            cb({ cache: false, type: "pages", headline: "Início", background: BASE + "img/fundo.jpg", pages: [{ items: itens }] });
        });
    }

    function paginaNovos(cb) {
        resumo(function (r) {
            var itens = [], novos = (r && r.novos) || [], hoje = inicioDoDia() / 1000, soHoje = [];
            for (var i = 0; i < novos.length; i++) { if (novos[i].quando >= hoje) { soHoje.push(novos[i]); } }
            var l = soHoje.length ? soHoje : novos;
            for (i = 0; i < l.length; i++) { itens.push(cartaoRegistro(l[i])); }
            cb(grade(soHoje.length ? "Adicionados hoje" : "Novidades da semana", itens));
        });
    }

    /* ------------------------------------------------------------------ */
    /* Categorias (TV, Filmes, Séries) com controle parental               */
    /* ------------------------------------------------------------------ */
    function paginaCategorias(tipo, cb) {
        var acaoApi = { tv: "get_live_categories", filmes: "get_vod_categories", series: "get_series_categories" }[tipo];
        var prefixo = { tv: "tvcat_", filmes: "fcat_", series: "scat_" }[tipo];
        var titulo = { tv: "TV ao vivo", filmes: "Filmes", series: "Séries" }[tipo];
        var icone = { tv: "live-tv", filmes: "movie", series: "video-library" }[tipo];
        apiConta({ action: acaoApi }, function (err, j) {
            if (err || !j || j.length === undefined) {
                cb(paginaMensagem(titulo, "Não foi possível carregar as categorias. Verifique a internet e tente de novo.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            var itens = [];
            for (var i = 0; i < j.length; i++) {
                var c = j[i], destino = prefixo + encodeURIComponent(c.category_id), adulto = ADULTO.test(c.category_name || "");
                itens.push({
                    label: (adulto ? "{ico:lock} " : "{ico:" + icone + "} ") + corta(c.category_name, 34),
                    action: adulto && !S.desbloqueado ?
                        "content:request:interaction:pin_" + destino :
                        "content:request:interaction:" + destino
                });
            }
            cb(listaBotoes(titulo, itens, "Nenhuma categoria encontrada."));
        });
    }

    function epgCurto(ids, cb) {
        var res = {}, i = 0, ativos = 0, terminou = false;
        var limite = setTimeout(function () { if (!terminou) { terminou = true; cb(res); } }, 12000);
        function proximo() {
            if (terminou) { return; }
            if (i >= ids.length && ativos === 0) { terminou = true; clearTimeout(limite); cb(res); return; }
            while (ativos < 6 && i < ids.length) {
                (function (id) {
                    ativos++;
                    apiConta({ action: "get_short_epg", stream_id: id, limit: 3 }, function (err, j) {
                        ativos--;
                        if (!err && j && j.epg_listings) { res[id] = j.epg_listings; }
                        proximo();
                    }, 10000);
                })(ids[i++]);
            }
        }
        proximo();
    }

    function agoraESeguir(lista) {
        var ag = agora() / 1000, atual = null, seguinte = null;
        lista = (lista || []).slice().sort(function (a, b) { return num(a.start_timestamp, 0) - num(b.start_timestamp, 0); });
        for (var i = 0; i < lista.length; i++) {
            var ini = num(lista[i].start_timestamp, 0), fim = num(lista[i].stop_timestamp, 0);
            if (ini <= ag && ag < fim) { atual = lista[i]; seguinte = lista[i + 1] || null; break; }
            if (ini > ag && !seguinte) { seguinte = lista[i]; }
        }
        return { atual: atual, seguinte: seguinte };
    }

    function categoriasTv(cb) {
        if (S.cache.tvCats) { cb(null, S.cache.tvCats); return; }
        apiConta({ action: "get_live_categories" }, function (err, j) {
            if (err || !j || j.length === undefined) { cb(err || "vazio"); return; }
            S.cache.tvCats = j;
            cb(null, j);
        });
    }

    function acaoCategoriaTv(c, saindoDaLista) {
        var adulto = ADULTO.test(c.category_name || "");
        if (adulto && !S.desbloqueado) {
            return { action: (saindoDaLista ? "[back|" : "[") + "content:request:interaction:pin_tvsel_" + encodeURIComponent(c.category_id) + "]" };
        }
        return {
            action: saindoDaLista ? "[interaction:commit|back|reload:content]" : "[interaction:commit|reload:content]",
            data: { a: "tvcat", v: c.category_id }
        };
    }

    // TV ao vivo: categorias à esquerda, canais à direita.
    function paginaTv(cb) {
        categoriasTv(function (err, cats) {
            if (err) {
                cb(paginaMensagem("TV ao vivo", "Não foi possível carregar as categorias. Verifique a internet e tente de novo.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            if (!cats.length) { cb(paginaMensagem("TV ao vivo", "Nenhuma categoria encontrada.")); return; }
            var idx = -1, i;
            for (i = 0; i < cats.length; i++) { if (String(cats[i].category_id) === String(S.tvCat)) { idx = i; } }
            if (idx < 0 || (ADULTO.test(cats[idx].category_name || "") && !S.desbloqueado)) {
                idx = 0;
                for (i = 0; i < cats.length; i++) { if (!ADULTO.test(cats[i].category_name || "")) { idx = i; break; } }
                S.tvCat = cats[idx].category_id;
            }
            // coluna da esquerda: até 5 categorias em volta da atual + "Todas"
            var ini = Math.max(0, Math.min(idx - 2, cats.length - 5)), coluna = [];
            for (i = ini; i < cats.length && coluna.length < 5; i++) {
                var c = cats[i], adulto = ADULTO.test(c.category_name || "");
                var bt = acaoCategoriaTv(c, false);
                bt.type = "button";
                bt.layout = "0," + coluna.length + ",3,1";
                bt.label = (adulto ? "{ico:lock} " : "") + corta(c.category_name, 22);
                if (i === idx) { bt.color = COR.destaque; }
                coluna.push(bt);
            }
            coluna.push({ type: "button", layout: "0,5,3,1", label: "{ico:list} Todas (" + cats.length + ")", action: "content:request:interaction:tvcats" });

            apiConta({ action: "get_live_streams", category_id: S.tvCat }, function (err2, j) {
                var canais = (!err2 && j && j.length !== undefined) ? j : null;
                var ids = [];
                for (var a = 0; canais && a < canais.length && a < 48; a++) { ids.push(canais[a].stream_id); }
                epgCurto(ids, function (epg) {
                    var paginas = [], pag = null;
                    function novaPagina() {
                        pag = { items: [] };
                        for (var q = 0; q < coluna.length; q++) {
                            var copia = {};
                            for (var kk in coluna[q]) { if (coluna[q].hasOwnProperty(kk)) { copia[kk] = coluna[q][kk]; } }
                            pag.items.push(copia);
                        }
                        paginas.push(pag);
                    }
                    if (!canais || !canais.length) {
                        novaPagina();
                        pag.items.push({ type: "default", layout: "3,0,9,6", color: "msx-glass", icon: "info", headline: corta(cats[idx].category_name, 40), text: canais ? "Nenhum canal nesta categoria." : "Não foi possível carregar os canais." });
                    }
                    for (var k = 0; canais && k < canais.length; k++) {
                        if (k % 3 === 0) { novaPagina(); }
                        pag.items.push(itemCanal(canais[k], epg, (k % 3) * 2));
                    }
                    cb({
                        cache: false,
                        type: "pages",
                        headline: "TV ao vivo · " + corta(cats[idx].category_name, 30),
                        extension: canais ? canais.length + " canais" : "",
                        background: BASE + "img/fundo.jpg",
                        pages: paginas
                    });
                });
            });
        });
    }

    function itemCanal(c, epg, y) {
        var r = { t: "c", id: c.stream_id, nome: c.name, img: c.stream_icon };
        var e = agoraESeguir(epg[c.stream_id]);
        if (e.atual) { r.agora = corta(b64(e.atual.title), 40); }
        var texto, prog;
        if (e.atual) {
            var ini = num(e.atual.start_timestamp, 0) * 1000, fim = num(e.atual.stop_timestamp, 0) * 1000;
            texto = "Agora: " + corta(b64(e.atual.title), 40) + " {txt:msx-white-soft:" + hora(ini) + "–" + hora(fim) + "}";
            prog = Math.max(0, Math.min(1, (agora() - ini) / Math.max(1, fim - ini)));
        } else {
            texto = "{txt:msx-white-soft:Sem guia de programação}";
        }
        var it = comVideo({
            type: "default",
            layout: "3," + y + ",9,2",
            color: "msx-glass",
            image: img(c.stream_icon),
            imageFiller: "height-left",
            imageWidth: 2,
            headline: (c.num ? c.num + "  " : "") + corta(c.name, 40),
            text: texto,
            options: opcoesFavorito(r)
        }, r);
        if (prog !== undefined) {
            it.progress = prog;
            it.progressColor = COR.destaque;
        }
        return it;
    }

    function paginaTodasCategoriasTv(cb) {
        categoriasTv(function (err, cats) {
            if (err) { cb(paginaMensagem("TV ao vivo", "Não foi possível carregar as categorias.")); return; }
            var itens = [];
            for (var i = 0; i < cats.length; i++) {
                var bt = acaoCategoriaTv(cats[i], true);
                bt.label = (ADULTO.test(cats[i].category_name || "") ? "{ico:lock} " : "{ico:live-tv} ") + corta(cats[i].category_name, 34);
                if (String(cats[i].category_id) === String(S.tvCat)) { bt.color = COR.destaque; }
                itens.push(bt);
            }
            cb(listaBotoes("Categorias de TV", itens));
        });
    }

    function opcoesFavorito(r) {
        var fav = ehFavorito(r);
        return {
            headline: "Opções",
            items: [{
                type: "button", layout: "0,0,8,1",
                label: fav ? "{ico:star-border} Remover dos favoritos" : "{ico:star} Adicionar aos favoritos",
                action: "interaction:commit",
                data: { a: "fav", r: r }
            }]
        };
    }

    function categoriasFilmes(cb) {
        if (S.cache.fCats) { cb(null, S.cache.fCats); return; }
        apiConta({ action: "get_vod_categories" }, function (err, j) {
            if (err || !j || j.length === undefined) { cb(err || "vazio"); return; }
            S.cache.fCats = j;
            cb(null, j);
        });
    }

    function acaoCategoriaFilme(c, saindoDaLista) {
        if (ADULTO.test(c.category_name || "") && !S.desbloqueado) {
            return { action: (saindoDaLista ? "[back|" : "[") + "content:request:interaction:pin_fsel_" + encodeURIComponent(c.category_id) + "]" };
        }
        return {
            action: saindoDaLista ? "[interaction:commit|back|reload:content]" : "[interaction:commit|reload:content]",
            data: { a: "fcat", v: c.category_id }
        };
    }

    // Filmes: faixa de categorias em cima, capas com o nome embaixo.
    function paginaFilmes(cb) {
        categoriasFilmes(function (err, cats) {
            if (err) {
                cb(paginaMensagem("Filmes", "Não foi possível carregar as categorias. Verifique a internet e tente de novo.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            if (!cats.length) { cb(paginaMensagem("Filmes", "Nenhuma categoria encontrada.")); return; }
            var idx = -1, i;
            for (i = 0; i < cats.length; i++) { if (String(cats[i].category_id) === String(S.fCat)) { idx = i; } }
            if (idx < 0 || (ADULTO.test(cats[idx].category_name || "") && !S.desbloqueado)) {
                idx = 0;
                for (i = 0; i < cats.length; i++) { if (!ADULTO.test(cats[i].category_name || "")) { idx = i; break; } }
                S.fCat = cats[idx].category_id;
            }
            var ini = Math.max(0, Math.min(idx - 1, cats.length - 3)), faixa = [];
            for (i = ini; i < cats.length && faixa.length < 3; i++) {
                var bt = acaoCategoriaFilme(cats[i], false);
                bt.type = "button";
                bt.layout = (faixa.length * 3) + ",0,3,1";
                bt.label = (ADULTO.test(cats[i].category_name || "") ? "{ico:lock} " : "") + corta(cats[i].category_name, 20);
                if (i === idx) { bt.color = COR.destaque; }
                faixa.push(bt);
            }
            faixa.push({ type: "button", layout: "9,0,3,1", label: "{ico:list} Todas (" + cats.length + ")", action: "content:request:interaction:fcats" });

            apiConta({ action: "get_vod_streams", category_id: S.fCat }, function (err2, j) {
                var filmes = (!err2 && j && j.length !== undefined) ? j : null;
                var paginas = [], pag = null;
                function novaPagina() {
                    pag = { items: [] };
                    for (var q = 0; q < faixa.length; q++) {
                        var copia = {};
                        for (var kk in faixa[q]) { if (faixa[q].hasOwnProperty(kk)) { copia[kk] = faixa[q][kk]; } }
                        pag.items.push(copia);
                    }
                    paginas.push(pag);
                }
                if (!filmes || !filmes.length) {
                    novaPagina();
                    pag.items.push({ type: "default", layout: "0,1,12,5", color: "msx-glass", icon: "info", headline: corta(cats[idx].category_name, 40), text: filmes ? "Nenhum filme nesta categoria." : "Não foi possível carregar os filmes." });
                }
                for (var k = 0; filmes && k < filmes.length && k < 1200; k++) {
                    if (k % 6 === 0) { novaPagina(); }
                    var x = (k % 6) * 2, f = filmes[k];
                    var capa = cartaoFilme(f);
                    delete capa.titleFooter;
                    capa.type = "default";
                    capa.color = "msx-glass";
                    capa.imageFiller = "cover";
                    capa.layout = x + ",1,2,4";
                    pag.items.push(capa);
                    pag.items.push({ type: "space", layout: x + ",5,2,1", alignment: "center", text: corta(f.name, 28) });
                }
                cb({
                    cache: false,
                    type: "pages",
                    headline: "Filmes · " + corta(cats[idx].category_name, 30),
                    extension: filmes ? filmes.length + " filmes" : "",
                    background: BASE + "img/fundo.jpg",
                    pages: paginas
                });
            });
        });
    }

    function paginaTodasCategoriasFilmes(cb) {
        categoriasFilmes(function (err, cats) {
            if (err) { cb(paginaMensagem("Filmes", "Não foi possível carregar as categorias.")); return; }
            var itens = [];
            for (var i = 0; i < cats.length; i++) {
                var bt = acaoCategoriaFilme(cats[i], true);
                bt.label = (ADULTO.test(cats[i].category_name || "") ? "{ico:lock} " : "{ico:movie} ") + corta(cats[i].category_name, 34);
                if (String(cats[i].category_id) === String(S.fCat)) { bt.color = COR.destaque; }
                itens.push(bt);
            }
            cb(listaBotoes("Categorias de filmes", itens));
        });
    }

    function paginaSeriesCat(catId, cb) {
        apiConta({ action: "get_series", category_id: catId }, function (err, j) {
            if (err || !j || j.length === undefined) {
                cb(paginaMensagem("Séries", "Não foi possível carregar as séries.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            var itens = [];
            for (var i = 0; i < j.length && i < 2000; i++) { itens.push(cartaoSerie(j[i])); }
            cb(grade("Séries", itens, "Nenhuma série nesta categoria."));
        });
    }

    /* ------------------------------------------------------------------ */
    /* Detalhes                                                            */
    /* ------------------------------------------------------------------ */
    function linhaInfo(partes) {
        var r = [];
        for (var i = 0; i < partes.length; i++) { if (partes[i]) { r.push(esc(partes[i])); } }
        return r.join(" · ");
    }

    function paginaFilme(id, cb) {
        apiConta({ action: "get_vod_info", vod_id: id }, function (err, j) {
            if (err || !j || !j.movie_data) {
                cb(paginaMensagem("Filme", "Não foi possível carregar este filme.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            var inf = j.info || {}, md = j.movie_data;
            var nome = md.name || inf.name || "Filme";
            var capa = inf.movie_image || inf.cover_big || md.stream_icon;
            var ano = inf.releasedate ? String(inf.releasedate).substring(0, 4) : (inf.year || "");
            var nota = inf.rating ? "Nota " + inf.rating : "";
            var r = { t: "f", id: md.stream_id || id, nome: nome, img: capa, ext: md.container_extension || "mp4" };
            var fav = ehFavorito({ t: "f", id: r.id });
            var visto = acharRecente("f", r.id);
            var itens = [
                { type: "default", layout: "0,0,3,6", color: "msx-glass", image: img(capa), imageFiller: "cover" },
                {
                    type: "default", layout: "3,0,9,5", color: "msx-glass",
                    headline: esc(nome),
                    text: [
                        "{txt:msx-white-soft:" + linhaInfo([ano, nota, inf.duration, inf.genre]) + "}",
                        "",
                        corta(inf.plot || inf.description || "Sem sinopse.", 700)
                    ]
                },
                comVideo({ type: "button", layout: "3,5,4,1", color: COR.destaque, label: visto ? "{ico:play-arrow} Continuar de onde parou" : "{ico:play-arrow} Assistir" }, r),
                { type: "button", layout: "7,5,5,1", label: fav ? "{ico:star} Nos favoritos (remover)" : "{ico:star-border} Adicionar aos favoritos", action: "interaction:commit", data: { a: "fav", r: { t: "f", id: r.id, nome: nome, img: capa } } }
            ];
            cb({ cache: false, type: "pages", headline: esc(nome), background: BASE + "img/fundo.jpg", pages: [{ items: itens }] });
        });
    }

    function infoSerie(id, cb) {
        if (S.serie[id]) { cb(null, S.serie[id]); return; }
        apiConta({ action: "get_series_info", series_id: id }, function (err, j) {
            if (err || !j || !j.episodes) { cb(err || "vazio"); return; }
            S.serie[id] = j;
            cb(null, j);
        });
    }

    function temporadas(j) {
        var t = [];
        for (var k in j.episodes) { if (j.episodes.hasOwnProperty(k)) { t.push(k); } }
        t.sort(function (a, b) { return num(a, 0) - num(b, 0); });
        return t;
    }

    function paginaSerie(id, cb) {
        infoSerie(id, function (err, j) {
            if (err) {
                cb(paginaMensagem("Série", "Não foi possível carregar esta série.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            var inf = j.info || {};
            var nome = inf.name || "Série", capa = inf.cover || (inf.backdrop_path && inf.backdrop_path[0]);
            var temps = temporadas(j);
            var fav = ehFavorito({ t: "s", id: id });
            var ultimo = acharRecenteSerie(id);
            S.temp = S.temp || {};
            var atual = S.temp[id];
            if (!atual || !j.episodes[atual]) { atual = ultimo && j.episodes[ultimo.temp] ? ultimo.temp : temps[0]; S.temp[id] = atual; }
            var itens = [
                { type: "default", layout: "0,0,3,4", color: "msx-glass", image: img(capa), imageFiller: "cover" },
                {
                    type: "default", layout: "3,0,9,2", color: "msx-glass",
                    headline: esc(nome),
                    text: [
                        "{txt:msx-white-soft:" + linhaInfo([inf.releaseDate ? String(inf.releaseDate).substring(0, 4) : "", inf.rating ? "Nota " + inf.rating : "", temps.length + (temps.length === 1 ? " temporada" : " temporadas"), inf.genre]) + "}",
                        corta(inf.plot || "Sem sinopse.", 260)
                    ]
                }
            ];
            var xf = 3;
            if (ultimo) {
                itens.push(comVideo({ type: "button", layout: "3,2,5,1", color: COR.destaque, label: "{ico:play-arrow} Continuar T" + ultimo.temp + " E" + ultimo.ep }, ultimo));
                xf = 8;
            }
            itens.push({ type: "button", layout: xf + ",2," + (xf === 3 ? 5 : 4) + ",1", label: fav ? "{ico:star} Nos favoritos" : "{ico:star-border} Favoritar", action: "interaction:commit", data: { a: "fav", r: { t: "s", id: id, nome: nome, img: capa } } });

            // temporadas: até 4 botões (ou 3 + "Todas")
            var maxBt = temps.length > 4 ? 3 : 4, pos = 0, t;
            for (t = 0; t < temps.length; t++) { if (temps[t] === atual) { pos = t; } }
            var ini = Math.max(0, Math.min(pos - 1, temps.length - maxBt));
            for (t = ini; t < temps.length && t < ini + maxBt; t++) {
                itens.push({
                    type: "button", layout: (3 + (t - ini) * 2) + ",3,2,1",
                    color: temps[t] === atual ? COR.destaque : undefined,
                    label: "T" + esc(temps[t]),
                    action: "[interaction:commit|reload:content]",
                    data: { a: "temp", sid: id, v: temps[t] }
                });
            }
            if (temps.length > 4) {
                itens.push({ type: "button", layout: "9,3,3,1", label: "{ico:list} Todas (" + temps.length + ")", action: "content:request:interaction:temps_" + id });
            }

            var eps = j.episodes[atual] || [], paginas = [{ items: itens }], pag = null;
            if (!eps.length) {
                itens.push({ type: "space", layout: "0,4,12,1", text: "{txt:msx-white-soft:Nenhum episódio nesta temporada.}" });
            }
            for (var e = 0; e < eps.length; e++) {
                var it = itemEpisodio(inf, id, atual, eps[e], e);
                if (e < 4) {
                    it.layout = ((e % 2) * 6) + "," + (4 + Math.floor(e / 2)) + ",6,1";
                    itens.push(it);
                } else {
                    var n = e - 4;
                    if (n % 12 === 0) { pag = { headline: esc(nome) + " · Temporada " + esc(atual), items: [] }; paginas.push(pag); }
                    it.layout = ((n % 2) * 6) + "," + Math.floor((n % 12) / 2) + ",6,1";
                    pag.items.push(it);
                }
            }
            for (var q = 0; q < itens.length; q++) { if (itens[q].color === undefined) { delete itens[q].color; } }
            cb({
                cache: false, type: "pages", headline: esc(nome),
                extension: "Temporada " + esc(atual) + " · " + eps.length + (eps.length === 1 ? " episódio" : " episódios"),
                background: BASE + "img/fundo.jpg", pages: paginas
            });
        });
    }

    function itemEpisodio(inf, sid, temp, e, i) {
        var ei = e.info || {};
        var r = {
            t: "e", id: e.id, nome: e.title || ("Episódio " + e.episode_num), img: ei.movie_image || inf.cover,
            ext: e.container_extension || "mp4", sid: sid, sn: inf.name || "", temp: temp, ep: e.episode_num
        };
        return comVideo({
            type: "default",
            color: "msx-glass",
            headline: "E" + pad(num(e.episode_num, i + 1)) + " · " + corta(e.title || "", 50),
            text: "{txt:msx-white-soft:" + esc(ei.duration || "") + "}"
        }, r);
    }

    function paginaTodasTemporadas(sid, cb) {
        infoSerie(sid, function (err, j) {
            if (err) { cb(paginaMensagem("Série", "Não foi possível carregar as temporadas.")); return; }
            var temps = temporadas(j), itens = [];
            for (var t = 0; t < temps.length; t++) {
                itens.push({
                    label: "Temporada " + esc(temps[t]) + " · " + (j.episodes[temps[t]] || []).length + " episódios",
                    color: S.temp && S.temp[sid] === temps[t] ? COR.destaque : undefined,
                    action: "[interaction:commit|back|reload:content]",
                    data: { a: "temp", sid: sid, v: temps[t] }
                });
                if (itens[t].color === undefined) { delete itens[t].color; }
            }
            cb(listaBotoes(esc((j.info && j.info.name) || "Série") + " · Temporadas", itens));
        });
    }

    function paginaTemporada(sid, temp, cb) {
        infoSerie(sid, function (err, j) {
            if (err) {
                cb(paginaMensagem("Série", "Não foi possível carregar os episódios.", [{ label: "Tentar de novo", action: "reload:content" }]));
                return;
            }
            var inf = j.info || {}, eps = j.episodes[temp] || [], itens = [];
            for (var i = 0; i < eps.length; i++) {
                var e = eps[i], ei = e.info || {};
                var r = {
                    t: "e", id: e.id, nome: e.title || ("Episódio " + e.episode_num), img: ei.movie_image || inf.cover,
                    ext: e.container_extension || "mp4", sid: sid, sn: inf.name || "", temp: temp, ep: e.episode_num
                };
                itens.push(comVideo({
                    headline: "E" + pad(num(e.episode_num, i + 1)) + " · " + corta(e.title || "", 60),
                    text: "{txt:msx-white-soft:" + esc(ei.duration || "") + "}"
                }, r));
            }
            if (!itens.length) { cb(paginaMensagem("Temporada " + temp, "Nenhum episódio encontrado.")); return; }
            cb({
                cache: false,
                type: "list",
                headline: esc((inf.name || "") + " · Temporada " + temp),
                background: BASE + "img/fundo.jpg",
                template: { type: "default", layout: "0,0,6,1", color: "msx-glass", enumerate: false },
                items: itens
            });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Favoritos e Continuar assistindo                                    */
    /* ------------------------------------------------------------------ */
    function ehFavorito(r) {
        var f = store.get("fav", []);
        for (var i = 0; i < f.length; i++) { if (f[i].t === r.t && String(f[i].id) === String(r.id)) { return true; } }
        return false;
    }

    function alternarFavorito(r) {
        var f = store.get("fav", []), novo = [], tinha = false;
        for (var i = 0; i < f.length; i++) {
            if (f[i].t === r.t && String(f[i].id) === String(r.id)) { tinha = true; } else { novo.push(f[i]); }
        }
        if (!tinha) { novo.unshift({ t: r.t, id: r.id, nome: r.nome, img: r.img }); }
        store.set("fav", novo.slice(0, 200));
        return !tinha;
    }

    function acharRecente(t, id) {
        var rec = store.get("rec", []);
        for (var i = 0; i < rec.length; i++) { if (rec[i].t === t && String(rec[i].id) === String(id)) { return rec[i]; } }
        return null;
    }

    function acharRecenteSerie(sid) {
        var rec = store.get("rec", []);
        for (var i = 0; i < rec.length; i++) { if (rec[i].t === "e" && String(rec[i].sid) === String(sid)) { return rec[i]; } }
        return null;
    }

    function registrarAssistido(r) {
        if (!r || r.t === "c") { return; }
        var rec = store.get("rec", []), novo = [r];
        for (var i = 0; i < rec.length; i++) {
            var x = rec[i];
            var mesmo = (x.t === r.t && String(x.id) === String(r.id)) || (r.t === "e" && x.t === "e" && String(x.sid) === String(r.sid));
            if (!mesmo) { novo.push(x); }
        }
        store.set("rec", novo.slice(0, 20));
    }

    function paginaFavoritos(cb) {
        var f = store.get("fav", []), itens = [];
        for (var i = 0; i < f.length; i++) { itens.push(cartaoRegistro(f[i])); }
        cb(grade("Favoritos", itens, "Você ainda não tem favoritos. Abra um filme ou série e escolha \"Adicionar aos favoritos\". Nos canais, use o botão de opções do controle."));
    }

    /* ------------------------------------------------------------------ */
    /* Pesquisar                                                           */
    /* ------------------------------------------------------------------ */
    function semAcento(s) {
        s = String(s || "").toLowerCase();
        var de = "áàâãäéèêëíìîïóòôõöúùûüç", para = "aaaaaeeeeiiiiooooouuuuc";
        var r = "";
        for (var i = 0; i < s.length; i++) {
            var k = de.indexOf(s.charAt(i));
            r += k >= 0 ? para.charAt(k) : s.charAt(i);
        }
        return r;
    }

    function buscar(L, q) {
        var termos = semAcento(q).split(/\s+/), res = [];
        function bate(nome) {
            var n = semAcento(nome);
            for (var t = 0; t < termos.length; t++) { if (termos[t] && n.indexOf(termos[t]) < 0) { return false; } }
            return true;
        }
        var i;
        for (i = 0; i < L.live.length && res.length < 120; i++) {
            if (permitido(L.adulto.live, L.live[i]) && bate(L.live[i].name)) { res.push({ k: "c", v: L.live[i] }); }
        }
        for (i = 0; i < L.vod.length && res.length < 240; i++) {
            if (permitido(L.adulto.vod, L.vod[i]) && bate(L.vod[i].name)) { res.push({ k: "f", v: L.vod[i] }); }
        }
        for (i = 0; i < L.series.length && res.length < 360; i++) {
            if (permitido(L.adulto.series, L.series[i]) && bate(L.series[i].name)) { res.push({ k: "s", v: L.series[i] }); }
        }
        return res;
    }

    function paginaPesquisar(cb) {
        var B = S.busca;
        var topo = [{
            type: "default", layout: "0,0,12,1", color: COR.destaque,
            headline: "{ico:search} " + (campoVisivel(B.q, true, false) || "{txt:msx-white-soft:Digite o nome do canal, filme ou série}")
        }].concat(teclado("busca", 1, B.maius));
        var raiz = { cache: false, important: true, type: "pages", headline: "Pesquisar", background: BASE + "img/fundo.jpg", pages: [{ items: topo }] };
        if (B.q.replace(/\s/g, "").length < 2) {
            topo.push({ type: "space", layout: "0,5,12,1", text: "{txt:msx-white-soft:Digite pelo menos 2 letras. Os resultados aparecem nas próximas páginas (seta para a direita).}" });
            cb(raiz);
            return;
        }
        carregarListas(function (L) {
            if (!L) {
                raiz.extension = "Não foi possível carregar a lista para pesquisar";
                cb(raiz);
                return;
            }
            var res = buscar(L, B.q);
            raiz.extension = res.length ? res.length + (res.length >= 360 ? "+" : "") + " resultados" : "Nenhum resultado";
            topo.push({ type: "space", layout: "0,5,12,1", text: "{txt:msx-white-soft:" + (res.length ? "Resultados nas próximas páginas (seta para a direita)." : "Nada encontrado com esse nome.") + "}" });
            var pag = null;
            for (var i = 0; i < res.length; i++) {
                if (i % 12 === 0) { pag = { headline: "Resultados", items: [] }; raiz.pages.push(pag); }
                var x = res[i], it;
                if (x.k === "c") { it = cartaoCanal(x.v); it.tag = "Canal"; }
                else if (x.k === "f") { it = cartaoFilme(x.v); it.tag = "Filme"; it.imageFiller = "cover"; }
                else { it = cartaoSerie(x.v); it.tag = "Série"; it.imageFiller = "cover"; }
                it.type = "default";
                it.color = "msx-glass";
                it.layout = (((i % 12) % 6) * 2) + "," + (Math.floor((i % 12) / 6) * 3) + ",2,3";
                pag.items.push(it);
            }
            cb(raiz);
        });
    }

    /* ------------------------------------------------------------------ */
    /* PIN (controle parental)                                             */
    /* ------------------------------------------------------------------ */
    function pinAtual() { return store.get("pin", C.pinPadrao || "0000"); }

    function paginaPin() {
        var P = S.pin, itens = [];
        var titulo = P.modo === "trocar" ?
            ({ atual: "Digite o PIN atual", nova: "Digite o novo PIN (4 números)", confirmar: "Confirme o novo PIN" })[P.etapa] :
            "Conteúdo adulto: digite o PIN";
        itens.push({
            type: "default", layout: "3,0,6,1", color: COR.destaque, alignment: "center",
            headline: "{ico:lock} " + (P.v ? new Array(P.v.length + 1).join("• ") : "{txt:msx-white-soft:_ _ _ _}")
        });
        var teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
        for (var i = 0; i < 9; i++) {
            itens.push({ type: "button", layout: (3 + (i % 3) * 2) + "," + (1 + Math.floor(i / 3)) + ",2,1", label: teclas[i], key: teclas[i], action: "interaction:commit", data: { a: "pinTecla", v: teclas[i] } });
        }
        itens.push({ type: "button", layout: "3,4,2,1", label: "{ico:backspace}", key: "delete", action: "interaction:commit", data: { a: "pinApagar" } });
        itens.push({ type: "button", layout: "5,4,2,1", label: "0", key: "0", action: "interaction:commit", data: { a: "pinTecla", v: "0" } });
        itens.push({ type: "button", layout: "7,4,2,1", color: COR.destaque, label: "OK", action: "interaction:commit", data: { a: "pinOk" } });
        itens.push({ type: "space", layout: "0,5,12,1", text: "{txt:msx-white-soft:" + (P.modo === "trocar" ? "O PIN padrão é 0000." : "O PIN padrão é 0000. Você pode trocar em Minha conta.") + "}" });
        return { cache: false, important: true, type: "pages", headline: titulo, extension: esc(P.msg || ""), background: BASE + "img/fundo.jpg", pages: [{ items: itens }] };
    }

    function pinOk() {
        var P = S.pin;
        if (P.modo === "desbloquear") {
            if (P.v === pinAtual()) {
                S.desbloqueado = true;
                S.listas = null;
                acao("[back|content:request:interaction:" + P.destino + "]");
            } else {
                P.v = "";
                P.msg = "PIN errado";
                recarregarConteudo();
            }
            return;
        }
        if (P.etapa === "atual") {
            if (P.v === pinAtual()) { P.etapa = "nova"; P.msg = ""; } else { P.msg = "PIN errado"; }
            P.v = "";
        } else if (P.etapa === "nova") {
            if (P.v.length === 4) { P.nova = P.v; P.etapa = "confirmar"; P.msg = ""; } else { P.msg = "Use 4 números"; }
            P.v = "";
        } else {
            if (P.v === P.nova) {
                store.set("pin", P.nova);
                sucesso("PIN trocado");
                acao("back");
                return;
            }
            P.etapa = "nova";
            P.v = "";
            P.msg = "Os PINs não batem. Digite de novo";
        }
        recarregarConteudo();
    }

    /* ------------------------------------------------------------------ */
    /* Minha conta e Ativação                                              */
    /* ------------------------------------------------------------------ */
    function situacaoTexto() {
        if (S.sess.modo === "teste") {
            var et = estadoTeste() || { situacao: "teste", dias: C.diasTeste || 3 };
            if (et.situacao === "teste") { return "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias"); }
            if (et.situacao === "ativo") { return et.ate ? "Ativo até " + data(et.ate) : "Ativo"; }
            if (et.situacao === "bloqueado") { return "Bloqueado"; }
            return "Teste acabou";
        }
        if (!S.info) { return "Ativo"; }
        if (!S.info.exp_date) { return "Ativo (sem data de vencimento)"; }
        return "Ativo até " + data(num(S.info.exp_date, 0) * 1000);
    }

    function paginaConta() {
        var s = S.sess;
        var linhas = [
            "Usuário: " + esc(s.u),
            "Servidor: " + esc(s.modo === "cliente" ? s.nome : s.url),
            "Situação: " + situacaoTexto(),
            S.info && S.info.max_connections ? "Telas simultâneas: " + esc(S.info.max_connections) : "",
            "Código da TV: " + esc(S.codigo || ""),
            "Aparelho: " + aparelho(),
            "{txt:msx-white-soft:CatPlay Lite MSX " + VERSAO + "}"
        ];
        var limpo = [];
        for (var i = 0; i < linhas.length; i++) { if (linhas[i]) { limpo.push(linhas[i]); } }
        var itens = [
            { type: "default", layout: "0,0,8,6", color: "msx-glass", icon: "account-circle", headline: "Minha conta", text: limpo },
            { type: "button", layout: "8,0,4,1", label: "{ico:refresh} Atualizar dados", action: "interaction:commit", data: { a: "atualizar" } },
            { type: "button", layout: "8,1,4,1", label: "{ico:lock} Trocar PIN", action: "interaction:commit", data: { a: "trocarPin" } }
        ];
        var y = 2;
        if (S.desbloqueado) {
            itens.push({ type: "button", layout: "8," + y + ",4,1", label: "{ico:lock-outline} Bloquear adultos", action: "interaction:commit", data: { a: "bloquear" } });
            y++;
        }
        itens.push({ type: "button", layout: "8," + y + ",4,1", label: "{ico:live-tv} Canais: " + nomeFormato(), action: "interaction:commit", data: { a: "formato" } });
        y++;
        if (s.modo === "teste") {
            itens.push({ type: "button", layout: "8," + y + ",4,1", label: "{ico:vpn-key} Ativação", action: "content:request:interaction:ativacao" });
            y++;
        }
        itens.push({ type: "button", layout: "8,5,4,1", label: "{ico:logout} Sair desta conta", action: "interaction:commit", data: { a: "sair" } });
        return { cache: false, type: "pages", headline: "Minha conta", extension: textoAviso(), background: BASE + "img/fundo.jpg", pages: [{ items: itens }] };
    }

    function paginaAtivacao() {
        var et = estadoTeste() || { situacao: "teste", dias: C.diasTeste || 3 };
        var emTeste = et.situacao === "teste";
        var status;
        if (emTeste) { status = "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias"); }
        else if (et.situacao === "ativo") { status = "Acesso ativo" + (et.ate ? " até " + data(et.ate) : ""); }
        else if (et.situacao === "bloqueado") { status = "Este aparelho foi bloqueado. Fale com quem te passou o app."; }
        else { status = "Seu teste acabou. Peça a ativação informando o código acima."; }
        var itens = [
            { type: "space", layout: "0,0,12,1", alignment: "center", headline: "Ative o seu acesso" },
            { type: "default", layout: "2,1,8,2", color: COR.destaque, alignment: "center", title: "{txt:msx-white:" + esc(S.codigo || "------") + "}", headline: "Código da TV" },
            { type: "space", layout: "0,3,12,1", alignment: "center", text: "Informe o código abaixo para quem te passou o app · Usuário: " + esc(S.sess.u) },
            { type: "space", layout: "0,4,12,1", alignment: "center", text: (emTeste ? "{txt:msx-white:" : "{txt:msx-yellow:") + esc(status) + "}" }
        ];
        if (emTeste) {
            itens.push({ type: "button", layout: "1,5,5,1", label: "{ico:play-arrow} Continuar no teste", action: "interaction:commit", data: { a: "continuarTeste" } });
            itens.push({ type: "button", layout: "6,5,5,1", color: COR.destaque, label: "{ico:check} Já ativei, verificar", action: "interaction:commit", data: { a: "verificar" } });
        } else if (et.situacao === "ativo") {
            itens.push({ type: "button", layout: "3,5,6,1", color: COR.destaque, label: "{ico:home} Ir para o início", action: "interaction:commit", data: { a: "continuarTeste" } });
        } else {
            itens.push({ type: "button", layout: "3,5,6,1", color: COR.destaque, label: "{ico:check} Já ativei, verificar", action: "interaction:commit", data: { a: "verificar" } });
        }
        return { cache: false, type: "pages", headline: "Ativação", background: BASE + "img/fundo.jpg", pages: [{ items: itens }] };
    }

    /* ------------------------------------------------------------------ */
    /* Ações vindas da TV (interaction:commit)                             */
    /* ------------------------------------------------------------------ */
    function recarregarConteudo() {
        S.recarregar = true;
        acao("reload:content");
    }

    function campoLogin() {
        var L = S.login;
        return L.etapa === "dns" ? "d" : L.campo;
    }

    function fazerLogin() {
        var L = S.login;
        var u = L.u.replace(/^\s+|\s+$/g, ""), p = L.p;
        if (!u || !p) {
            L.msg = !u ? "Digite o usuário" : "Digite a senha";
            L.campo = !u ? "u" : "p";
            recarregarConteudo();
            return;
        }
        if (!servidores().length) {
            aviso("Não foi possível ler a lista de servidores. Verifique a internet.");
            return;
        }
        carregando(true);
        loginAuto(u, p, function (err, srv, j) {
            carregando(false);
            if (!err) {
                salvarSessao({ u: u, p: p, modo: "cliente", sid: srv.id, nome: srv.nome, url: srv.url }, j);
                L.msg = "";
                sucesso("Conectado ao servidor " + srv.nome);
                acao("reload");
                return;
            }
            if (String(err).indexOf("status:") === 0) {
                L.msg = "Seu acesso está vencido ou bloqueado.";
                aviso("Login encontrado, mas o acesso está vencido ou bloqueado.");
                recarregarConteudo();
                return;
            }
            if (err === "conexao") {
                L.msg = "Sem conexão com os servidores";
                aviso("Não foi possível falar com os servidores. Verifique a internet e tente de novo.");
                recarregarConteudo();
                return;
            }
            L.etapa = "dns";
            L.msg = "Login não encontrado nos servidores CatPlay";
            recarregarConteudo();
        });
    }

    function fazerConexaoDns() {
        var L = S.login, base = normalizarDns(L.d);
        if (!base || base.length < 10) {
            L.msg = "Digite o DNS completo";
            recarregarConteudo();
            return;
        }
        carregando(true);
        tentarLogin(base, L.u.replace(/^\s+|\s+$/g, ""), L.p, function (err, j) {
            carregando(false);
            if (err) {
                L.msg = err === "negado" ? "Usuário ou senha não aceitos neste DNS" :
                    (String(err).indexOf("status:") === 0 ? "Login vencido ou bloqueado neste servidor" : "Não foi possível conectar a este DNS");
                recarregarConteudo();
                return;
            }
            salvarSessao({ u: L.u.replace(/^\s+|\s+$/g, ""), p: L.p, modo: "teste", url: base, nome: base }, j);
            iniciarTeste();
            S.viuAtivacao = false;
            store.set("viuAtivacao", false);
            L.etapa = "login";
            L.msg = "";
            registrarTeste(function () {
                acao("reload");
            });
        });
    }

    function tratarComando(d) {
        var a = d.a, L = S.login, B = S.busca, f;
        if (a === "tecla") {
            if (d.ctx === "busca") { if (B.q.length < 40) { B.q += d.v; } }
            else { f = campoLogin(); if (L[f].length < 120) { L[f] += d.v; } L.msg = ""; }
            recarregarConteudo();
        } else if (a === "apagar") {
            if (d.ctx === "busca") { B.q = B.q.substring(0, B.q.length - 1); }
            else { f = campoLogin(); L[f] = L[f].substring(0, L[f].length - 1); }
            recarregarConteudo();
        } else if (a === "limpar") {
            if (d.ctx === "busca") { B.q = ""; } else { L[campoLogin()] = ""; }
            recarregarConteudo();
        } else if (a === "maius") {
            if (d.ctx === "busca") { B.maius = !B.maius; } else { L.maius = !L.maius; }
            recarregarConteudo();
        } else if (a === "campo") {
            L.campo = d.v;
            recarregarConteudo();
        } else if (a === "verSenha") {
            L.verSenha = !L.verSenha;
            recarregarConteudo();
        } else if (a === "voltarLogin") {
            L.etapa = "login";
            L.msg = "";
            recarregarConteudo();
        } else if (a === "entrar") {
            fazerLogin();
        } else if (a === "conectar") {
            fazerConexaoDns();
        } else if (a === "fcat") {
            S.fCat = d.v;
        } else if (a === "temp") {
            S.temp = S.temp || {};
            S.temp[d.sid] = d.v;
        } else if (a === "tvcat") {
            S.tvCat = d.v;
        } else if (a === "formato") {
            var atual = formatoCanal(), pos = 0;
            for (var fi = 0; fi < FORMATOS.length; fi++) { if (FORMATOS[fi] === atual) { pos = fi; } }
            var prox = FORMATOS[(pos + 1) % FORMATOS.length];
            store.set("fmtCanal", prox);
            info("Formato dos canais: " + NOME_FORMATO[prox]);
            recarregarConteudo();
        } else if (a === "assistido") {
            registrarAssistido(d.r);
        } else if (a === "fav") {
            var add = alternarFavorito(d.r);
            sucesso(add ? "Adicionado aos favoritos" : "Removido dos favoritos");
            if (d.r.t !== "c") { recarregarConteudo(); }
        } else if (a === "pinTecla") {
            if (S.pin && S.pin.v.length < 4) { S.pin.v += d.v; S.pin.msg = ""; }
            if (S.pin && S.pin.v.length === 4 && S.pin.modo === "desbloquear") { pinOk(); return; }
            recarregarConteudo();
        } else if (a === "pinApagar") {
            if (S.pin) { S.pin.v = S.pin.v.substring(0, S.pin.v.length - 1); }
            recarregarConteudo();
        } else if (a === "pinOk") {
            if (S.pin) { pinOk(); }
        } else if (a === "trocarPin") {
            S.pin = { modo: "trocar", etapa: "atual", v: "", msg: "" };
            S.pinManter = true;
            acao("content:request:interaction:pin_trocar");
        } else if (a === "bloquear") {
            S.desbloqueado = false;
            S.listas = null;
            sucesso("Conteúdo adulto bloqueado");
            recarregarConteudo();
        } else if (a === "atualizar") {
            carregando(true);
            S.cache = {};
            S.listas = null;
            store.del("resumo");
            atualizarConta(function () {
                carregando(false);
                acao("reload");
            });
        } else if (a === "sair") {
            sair();
            acao("reload");
        } else if (a === "continuarTeste") {
            S.viuAtivacao = true;
            store.set("viuAtivacao", true);
            acao("reload");
        } else if (a === "verificar") {
            if (!C.ativacao) {
                info("Verificação ainda indisponível. Fale com quem te passou o app.");
                return;
            }
            carregando(true);
            checarAtivacao(function (err) {
                carregando(false);
                var et = estadoTeste();
                if (err) { aviso("Não foi possível verificar agora. Tente de novo."); return; }
                if (et && et.situacao === "ativo") {
                    sucesso("Acesso ativado!");
                    S.viuAtivacao = true;
                    store.set("viuAtivacao", true);
                    acao("reload");
                } else {
                    info("Ainda não ativado. Informe o código " + S.codigo + " para quem te passou o app.");
                    recarregarConteudo();
                }
            });
        }
    }

    /* ------------------------------------------------------------------ */
    /* Pedidos de página (request:interaction:...)                         */
    /* ------------------------------------------------------------------ */
    function bloqueadoPorTeste() {
        if (!S.sess || S.sess.modo !== "teste") { return false; }
        var et = estadoTeste();
        return !!(et && (et.situacao === "expirado" || et.situacao === "bloqueado"));
    }

    function pedido(id, cb) {
        if (id === "init") { iniciar(cb); return; }
        if (id === "login") { cb(paginaLogin()); return; }
        if (!S.sess) { cb(paginaLogin()); return; }
        if (id === "ativacao") { cb(paginaAtivacao()); return; }
        if (id === "conta") { cb(paginaConta()); return; }
        if (id.indexOf("pin_") === 0) {
            var destino = id.substring(4);
            var reaproveita = S.recarregar || S.pinManter;
            S.pinManter = false;
            if (destino === "trocar") {
                if (!S.pin || S.pin.modo !== "trocar" || !reaproveita) { S.pin = { modo: "trocar", etapa: "atual", v: "", msg: "" }; }
            } else if (!S.pin || S.pin.destino !== destino || !reaproveita) {
                S.pin = { modo: "desbloquear", destino: destino, v: "", msg: "" };
            }
            cb(paginaPin());
            return;
        }
        if (bloqueadoPorTeste()) { cb(paginaAtivacao()); return; }
        if (id === "inicio") { paginaInicio(cb); return; }
        if (id === "novos") { paginaNovos(cb); return; }
        if (id === "tv") { paginaTv(cb); return; }
        if (id === "tvcats") { paginaTodasCategoriasTv(cb); return; }
        if (id === "filmes") { paginaFilmes(cb); return; }
        if (id === "fcats") { paginaTodasCategoriasFilmes(cb); return; }
        if (id === "series") { paginaCategorias(id, cb); return; }
        if (id === "favoritos") { paginaFavoritos(cb); return; }
        if (id === "pesquisar") { paginaPesquisar(cb); return; }
        var m;
        if ((m = /^tvsel_(.+)$/.exec(id))) { S.tvCat = decodeURIComponent(m[1]); paginaTv(cb); return; }
        if ((m = /^fsel_(.+)$/.exec(id))) { S.fCat = decodeURIComponent(m[1]); paginaFilmes(cb); return; }
        if ((m = /^temps_(.+)$/.exec(id))) { paginaTodasTemporadas(m[1], cb); return; }
        if ((m = /^scat_(.+)$/.exec(id))) { paginaSeriesCat(decodeURIComponent(m[1]), cb); return; }
        if ((m = /^f_(.+)$/.exec(id))) { paginaFilme(m[1], cb); return; }
        if ((m = /^s_(.+)$/.exec(id))) { paginaSerie(m[1], cb); return; }
        if ((m = /^temp_([^_]+)_(.+)$/.exec(id))) { S.temp = S.temp || {}; S.temp[m[1]] = decodeURIComponent(m[2]); paginaSerie(m[1], cb); return; }
        cb(paginaMensagem("CatPlay Lite", "Página não encontrada."));
    }

    /* ------------------------------------------------------------------ */
    /* Handler do MSX                                                      */
    /* ------------------------------------------------------------------ */
    function Handler() {
        this.init = function () { };
        this.ready = function () { };
        this.handleEvent = function (d) {
            try {
                if (d && d.event === "app:result" && String(d.code) === "-2") {
                    aviso("Nenhum player de vídeo abriu. Instale o VLC ou troque o formato em Minha conta › Canais.");
                }
            } catch (e) { }
        };
        this.handleData = function (d) {
            try {
                if (d && d.data && d.data.a) { tratarComando(d.data); }
            } catch (e) {
                aviso("Erro: " + (e && e.message ? e.message : e));
            }
        };
        this.handleRequest = function (dataId, d, callback) {
            var respondeu = false;
            function responde(r) {
                if (respondeu) { return; }
                respondeu = true;
                S.recarregar = false;
                callback(r);
            }
            try {
                pedido(String(dataId || ""), responde);
            } catch (e) {
                responde(paginaMensagem("Ops", "Algo deu errado: " + (e && e.message ? e.message : e), [{ label: "Tentar de novo", action: "reload:content" }]));
            }
        };
    }

    if (global.TVXPluginTools && global.TVXInteractionPlugin) {
        global.TVXPluginTools.onReady(function () {
            global.TVXInteractionPlugin.setupHandler(new Handler());
            global.TVXInteractionPlugin.init();
        });
    }

    // Para os testes automáticos (Node)
    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            Handler: Handler, S: S, gerarCodigo: gerarCodigo, normalizarDns: normalizarDns,
            estadoTeste: estadoTeste, textoAviso: textoAviso, agoraESeguir: agoraESeguir,
            calcularResumo: calcularResumo, buscar: buscar, b64: b64, via: via
        };
    }
})(typeof window !== "undefined" ? window : this);
