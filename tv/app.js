/******************************************************************************
 * CatPlay – app próprio (HTML), aberto pelo Media Station X.
 * ES5 puro (TVs antigas). Tema 18 "Ardósia" + ícones de gatinho.
 ******************************************************************************/
(function (global) {
    "use strict";

    var C = global.CATPLAY_CONFIG || {};
    var VERSAO = "2.2.0";
    var DIA = 86400000;
    var doc = global.document;

    /* Ícones desenhados (a fonte das TVs não tem os símbolos) */
    function svg(corpo, cheio) {
        return '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" fill="' + (cheio ? "currentColor" : "none") +
            '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + corpo + "</svg>";
    }
    var ESTRELA = '<polygon points="12,3 14.8,9 21,9.4 16.2,13.6 17.8,20.5 12,16.8 6.2,20.5 7.8,13.6 3,9.4 9.2,9"/>';
    var IC = {
        busca: svg('<circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/>'),
        cadeado: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
        recarregar: svg('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><polyline points="20,4 20,9 15,9"/>'),
        estrela: svg(ESTRELA, true),
        estrelaVazia: svg(ESTRELA),
        play: svg('<polygon points="7,4 20,12 7,20"/>', true),
        lista: svg('<line x1="5" y1="7" x2="19" y2="7"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="17" x2="19" y2="17"/>'),
        voltar: svg('<polyline points="15,5 8,12 15,19"/>')
    };

    var S = {
        cfg: null, sess: null, info: null, codigo: null,
        pilha: [], tela: null, args: null,
        zonas: {}, zona: null, idx: {}, focado: null, acoes: {}, nAcao: 0,
        modal: null, cheio: false,
        desbloqueado: false,
        cache: {},
        tv: { cat: "todos", lista: [], canal: null, busca: "" },
        vod: { tipo: "filmes", cat: null, lista: [], mostrados: 0, busca: "" },
        serie: null, temp: null,
        player: null
    };

    /* ------------------------------------------------------------------ */
    /* Utilidades                                                          */
    /* ------------------------------------------------------------------ */
    var store = {
        get: function (k, def) {
            try { var v = global.localStorage.getItem("cp." + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; }
        },
        set: function (k, v) { try { global.localStorage.setItem("cp." + k, JSON.stringify(v)); } catch (e) { } },
        del: function (k) { try { global.localStorage.removeItem("cp." + k); } catch (e) { } }
    };

    function agora() { return new Date().getTime(); }
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    function hora(ts) { var d = new Date(ts); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
    function data(ts) { var d = new Date(ts); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
    function num(v, def) { var n = parseFloat(v); return isNaN(n) ? def : n; }
    function h(s) {
        return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function qs(o) {
        var r = [];
        for (var k in o) { if (o.hasOwnProperty(k) && o[k] !== undefined && o[k] !== null) { r.push(encodeURIComponent(k) + "=" + encodeURIComponent(o[k])); } }
        return r.join("&");
    }
    function b64(s) {
        if (!s) { return ""; }
        try { var bin = global.atob(s); try { return decodeURIComponent(escape(bin)); } catch (e1) { return bin; } } catch (e) { return s; }
    }
    function semAcento(s) {
        s = String(s || "").toLowerCase();
        var de = "áàâãäéèêëíìîïóòôõöúùûüç", para = "aaaaaeeeeiiiiooooouuuuc", r = "";
        for (var i = 0; i < s.length; i++) { var k = de.indexOf(s.charAt(i)); r += k >= 0 ? para.charAt(k) : s.charAt(i); }
        return r;
    }
    function normalizarDns(d) {
        d = String(d || "").replace(/\s+/g, "");
        if (!d) { return ""; }
        if (!/^https?:\/\//i.test(d)) { d = "http://" + d; }
        return d.replace(/\/(player_api\.php|get\.php|xmltv\.php).*$/i, "").replace(/\/+$/, "");
    }
    var ADULTO = /(adult|adulto|xxx|\+ ?18|18 ?\+|er[oó]tic|porn|sexy|hot\b)/i;
    function ehAdulto(nome) { return ADULTO.test(nome || ""); }

    function aparelho() {
        var ua = "";
        try { ua = global.navigator.userAgent || ""; } catch (e) { }
        if (/web0s|webos/i.test(ua)) { return "TV LG (webOS)"; }
        if (/tizen/i.test(ua)) { return "TV Samsung (Tizen)"; }
        if (/AFT|fire ?tv/i.test(ua)) { return "Fire TV"; }
        if (/android/i.test(ua)) { return "Android"; }
        return "Navegador";
    }
    function gerarCodigo(semente) {
        var alf = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", h1 = 5381, h2 = 52711, i, c, out = "";
        semente = String(semente);
        for (i = 0; i < semente.length; i++) { c = semente.charCodeAt(i); h1 = ((h1 * 33) ^ c) >>> 0; h2 = ((h2 * 31) + c) >>> 0; }
        for (i = 0; i < 6; i++) {
            if (i < 3) { out += alf.charAt(h1 % 32); h1 = Math.floor(h1 / 32); } else { out += alf.charAt(h2 % 32); h2 = Math.floor(h2 / 32); }
        }
        return out;
    }
    function codigoTV() {
        var c = store.get("codigo", null);
        if (!c) { c = gerarCodigo(agora() + "-" + Math.random() + "-" + aparelho()); store.set("codigo", c); }
        S.codigo = c;
        return c;
    }
    function el(id) { return doc.getElementById(id); }
    function toast(txt) {
        var t = el("toast");
        if (!t) { t = doc.createElement("div"); t.id = "toast"; t.className = "toast"; doc.body.appendChild(t); }
        t.textContent = txt;
        t.className = "toast";
        clearTimeout(S.tToast);
        S.tToast = setTimeout(function () { t.className = "toast oculto"; }, 3500);
    }

    /* ------------------------------------------------------------------ */
    /* Rede                                                                */
    /* ------------------------------------------------------------------ */
    function http(url, tempo, cb) {
        var feito = false, x;
        try { x = new global.XMLHttpRequest(); } catch (e) { cb("rede"); return; }
        var t = setTimeout(function () { if (feito) { return; } feito = true; try { x.abort(); } catch (e) { } cb("tempo"); }, tempo || 15000);
        x.onreadystatechange = function () {
            if (x.readyState !== 4 || feito) { return; }
            feito = true; clearTimeout(t);
            if (x.status >= 200 && x.status < 300) {
                var j; try { j = JSON.parse(x.responseText); } catch (e) { cb("json"); return; }
                cb(null, j);
            } else { cb(x.status === 0 ? "rede" : "http" + x.status); }
        };
        try { x.open("GET", url, true); x.send(); } catch (e2) { if (!feito) { feito = true; clearTimeout(t); cb("rede"); } }
    }

    var via = {};
    function paginaHttps() { try { return global.location.protocol === "https:"; } catch (e) { return false; } }
    function urlProxy(url) { return String(C.proxy).replace(/\/+$/, "") + "/?u=" + encodeURIComponent(url); }

    function api(base, params, cb, tempo) {
        var url = base + "/player_api.php?" + qs(params), ordem;
        if (via[base]) { ordem = [via[base]]; if (C.proxy && via[base] === "direto") { ordem.push("proxy"); } }
        else if (C.proxy) { ordem = (paginaHttps() && /^http:/i.test(url)) ? ["proxy", "direto"] : ["direto", "proxy"]; }
        else { ordem = ["direto"]; }
        var i = 0;
        (function tenta() {
            var modo = ordem[i++];
            http(modo === "proxy" ? urlProxy(url) : url, tempo || 20000, function (err, j) {
                if (!err) { via[base] = modo; cb(null, j); return; }
                if (err === "rede" && i < ordem.length) { tenta(); return; }
                cb(err);
            });
        })();
    }
    function apiConta(params, cb, tempo) {
        var p = { username: S.sess.u, password: S.sess.p };
        for (var k in params) { if (params.hasOwnProperty(k)) { p[k] = params[k]; } }
        api(baseAtual(), p, cb, tempo);
    }

    /* ------------------------------------------------------------------ */
    /* Servidores, login e teste                                           */
    /* ------------------------------------------------------------------ */
    function carregarConfig(cb) {
        http(C.painelConfig + "?t=" + agora(), 10000, function (err, j) {
            if (!err && j && j.servidores && j.servidores.length) { S.cfg = j; store.set("config", j); }
            else { S.cfg = store.get("config", null); }
            cb();
        });
    }
    function servidores() {
        var r = [], l = (S.cfg && S.cfg.servidores) || [];
        for (var i = 0; i < l.length; i++) { if (l[i] && l[i].url) { r.push({ id: l[i].id, nome: l[i].nome || ("Servidor " + (i + 1)), url: normalizarDns(l[i].url) }); } }
        return r;
    }
    function baseAtual() {
        if (!S.sess) { return ""; }
        if (S.sess.modo === "cliente") {
            var l = servidores();
            for (var i = 0; i < l.length; i++) { if (l[i].id === S.sess.sid) { return l[i].url; } }
        }
        return S.sess.url;
    }
    function tentarLogin(base, u, p, cb) {
        api(base, { username: u, password: p }, function (err, j) {
            if (err) { cb(err); return; }
            if (j && j.user_info && String(j.user_info.auth) === "1") {
                var st = String(j.user_info.status || "Active");
                if (st !== "Active") { cb("status:" + st, j); return; }
                cb(null, j); return;
            }
            cb("negado");
        }, 12000);
    }
    function loginAuto(u, p, cb) {
        var lista = servidores(), i = 0, erros = [];
        (function proximo() {
            if (i >= lista.length) {
                var soRede = erros.length > 0;
                for (var k = 0; k < erros.length; k++) { if (erros[k] === "negado") { soRede = false; } }
                cb(soRede ? "conexao" : "negado"); return;
            }
            var s = lista[i++];
            tentarLogin(s.url, u, p, function (err, j) {
                if (!err) { cb(null, s, j); return; }
                if (String(err).indexOf("status:") === 0) { cb(err, s, j); return; }
                erros.push(err); proximo();
            });
        })();
    }
    function salvarSessao(sess, j) {
        S.sess = sess; S.info = j ? j.user_info : null; S.cache = {};
        store.set("sess", sess); store.set("info", S.info);
    }
    function sair() {
        S.sess = null; S.info = null; S.cache = {}; S.desbloqueado = false;
        store.del("sess"); store.del("info");
    }
    function atualizarConta(cb) {
        var s = S.sess;
        S.info = store.get("info", null);
        tentarLogin(baseAtual(), s.u, s.p, function (err, j) {
            if (!err) { S.info = j.user_info; store.set("info", S.info); cb(); return; }
            if (s.modo === "cliente" && (err === "negado" || String(err).indexOf("status:") === 0)) {
                loginAuto(s.u, s.p, function (e2, srv, j2) {
                    if (!e2) { salvarSessao({ u: s.u, p: s.p, modo: "cliente", sid: srv.id, nome: srv.nome, url: srv.url }, j2); }
                    else if (e2 !== "conexao") {
                        sair();
                        S.msgLogin = String(e2).indexOf("status:") === 0 ? "Seu acesso está vencido ou bloqueado." : "Seu login não foi aceito. Entre novamente.";
                    }
                    cb();
                });
                return;
            }
            cb();
        });
    }
    function formatoLive() {
        if (store.get("fmtCanal", "auto") === "ts") { return "ts"; }
        var f = (S.info && S.info.allowed_output_formats) || [];
        if (!f.length) { return "m3u8"; }
        for (var i = 0; i < f.length; i++) { if (f[i] === "m3u8") { return "m3u8"; } }
        return "ts";
    }

    function estadoTeste() {
        var t = store.get("teste", null);
        if (!t) { return null; }
        var ag = agora();
        if (t.status === "bloqueado") { return { situacao: "bloqueado" }; }
        if (t.status === "ativo") { return (!t.ate || t.ate > ag) ? { situacao: "ativo", ate: t.ate || null } : { situacao: "expirado" }; }
        var fim = t.fimTeste || (t.inicio + (C.diasTeste || 3) * DIA);
        var resta = Math.ceil((fim - ag) / DIA);
        return resta > 0 ? { situacao: "teste", dias: resta } : { situacao: "expirado" };
    }
    function iniciarTeste() { if (!store.get("teste", null)) { store.set("teste", { inicio: agora() }); } }
    function aplicarAtivacao(j) {
        if (!j || !j.status) { return; }
        var t = store.get("teste", null) || { inicio: agora() };
        t.status = j.status;
        if (j.ate) { t.ate = num(j.ate, null); }
        if (j.fim_teste) { t.fimTeste = num(j.fim_teste, null); }
        store.set("teste", t);
    }
    function urlAtivacao(rota, p) { return String(C.ativacao).replace(/\/+$/, "") + rota + "?" + qs(p); }
    function registrarTeste(cb) {
        if (!C.ativacao) { cb(); return; }
        http(urlAtivacao("/api/teste/registrar", { codigo: S.codigo, usuario: S.sess.u, servidor: S.sess.url, aparelho: aparelho(), app: C.nomeApp }), 10000,
            function (err, j) { if (!err) { aplicarAtivacao(j); } cb(); });
    }
    function checarAtivacao(cb) {
        if (!C.ativacao) { cb("indisponivel"); return; }
        http(urlAtivacao("/api/teste/status", { codigo: S.codigo, usuario: S.sess ? S.sess.u : "" }), 10000,
            function (err, j) { if (!err) { aplicarAtivacao(j); } cb(err); });
    }
    function bloqueadoPorTeste() {
        if (!S.sess || S.sess.modo !== "teste") { return false; }
        var et = estadoTeste();
        return !!(et && (et.situacao === "expirado" || et.situacao === "bloqueado"));
    }
    function situacaoTexto() {
        if (S.sess.modo === "teste") {
            var et = estadoTeste() || { situacao: "teste", dias: C.diasTeste || 3 };
            if (et.situacao === "teste") { return "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias"); }
            if (et.situacao === "ativo") { return et.ate ? "Ativo até " + data(et.ate) : "Ativo"; }
            return et.situacao === "bloqueado" ? "Bloqueado" : "Teste acabou";
        }
        if (!S.info || !S.info.exp_date) { return "Ativo"; }
        return "Ativo até " + data(num(S.info.exp_date, 0) * 1000);
    }
    function textoAviso() {
        if (!S.sess) { return ""; }
        if (S.sess.modo === "teste") {
            var et = estadoTeste();
            return et && et.situacao === "teste" ? "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias") : "";
        }
        if (!S.info || !S.info.exp_date) { return ""; }
        var d = Math.ceil((num(S.info.exp_date, 0) * 1000 - agora()) / DIA);
        if (d > (C.avisoVencimentoDias || 5)) { return ""; }
        return d <= 0 ? "Seu acesso vence hoje" : "Seu acesso vence em " + d + (d === 1 ? " dia" : " dias");
    }

    /* ------------------------------------------------------------------ */
    /* Favoritos, posições e recentes                                      */
    /* ------------------------------------------------------------------ */
    function ehFav(t, id) {
        var f = store.get("fav", []);
        for (var i = 0; i < f.length; i++) { if (f[i].t === t && String(f[i].id) === String(id)) { return true; } }
        return false;
    }
    function alternarFav(r) {
        var f = store.get("fav", []), novo = [], tinha = false;
        for (var i = 0; i < f.length; i++) { if (f[i].t === r.t && String(f[i].id) === String(r.id)) { tinha = true; } else { novo.push(f[i]); } }
        if (!tinha) { novo.unshift(r); }
        store.set("fav", novo.slice(0, 300));
        toast(tinha ? "Removido dos favoritos" : "Adicionado aos favoritos");
        return !tinha;
    }
    function posicao(t, id) { return store.get("pos_" + t + "_" + id, 0); }
    function registrarRecente(r) {
        var rec = store.get("rec", []), novo = [r];
        for (var i = 0; i < rec.length; i++) {
            var x = rec[i];
            if (!((x.t === r.t && String(x.id) === String(r.id)) || (r.t === "e" && x.t === "e" && String(x.sid) === String(r.sid)))) { novo.push(x); }
        }
        store.set("rec", novo.slice(0, 30));
    }

    /* ------------------------------------------------------------------ */
    /* Foco e navegação pelo controle                                      */
    /* ------------------------------------------------------------------ */
    function acao(fn) { var id = "a" + (S.nAcao++); S.acoes[id] = fn; return id; }
    function f(zona, fn, extra) { return ' class="f ' + (extra || "") + '" data-z="' + zona + '" data-a="' + acao(fn) + '"'; }

    function elementos(z) {
        var raiz = S.modal ? el("modal") : el("app");
        return raiz ? raiz.querySelectorAll('.f[data-z="' + z + '"]') : [];
    }
    function indiceDe(lista, e) { for (var i = 0; i < lista.length; i++) { if (lista[i] === e) { return i; } } return -1; }

    function focar(e) {
        if (!e) { return; }
        if (S.focado && S.focado !== e) {
            S.focado.className = S.focado.className.replace(/\s*foco/g, "");
            if (S.focado.tagName === "INPUT") { try { S.focado.blur(); } catch (x) { } }
        }
        if (!/\bfoco\b/.test(e.className)) { e.className += " foco"; }
        S.focado = e;
        var z = e.getAttribute("data-z");
        S.zona = z;
        S.idx[z] = indiceDe(elementos(z), e);
        rolarAte(e);
        var zc = S.zonas[z];
        if (zc && zc.aoFocar) { zc.aoFocar(e, S.idx[z]); }
    }
    function rolarAte(e) {
        var p = e.parentNode;
        while (p && p !== doc.body && !/(^|\s)(rolagem|grade|eps)(\s|$)/.test(p.className || "")) { p = p.parentNode; }
        if (!p || p === doc.body) { return; }
        var r = e.getBoundingClientRect(), c = p.getBoundingClientRect(), m = 12;
        if (r.top < c.top) { p.scrollTop -= (c.top - r.top) + m; }
        else if (r.bottom > c.bottom) { p.scrollTop += (r.bottom - c.bottom) + m; }
    }
    function entrarZona(z, idx) {
        var l = elementos(z);
        if (!l.length) { return false; }
        var i = idx !== undefined ? idx : (S.idx[z] || 0);
        focar(l[Math.max(0, Math.min(i, l.length - 1))]);
        return true;
    }
    function mover(dir) {
        var z = S.zona, zc = S.zonas[z] || {}, l = elementos(z), i = indiceDe(l, S.focado), n = l.length;
        if (i < 0) { entrarZona(z); return; }
        var t = zc.tipo || "v", c = zc.cols || 1, alvo = -1, vizinha = null;
        if (t === "v") {
            if (dir === "cima") { if (i > 0) { alvo = i - 1; } else { vizinha = zc.cima; } }
            else if (dir === "baixo") { if (i < n - 1) { alvo = i + 1; } else { vizinha = zc.baixo; } }
            else { vizinha = zc[dir]; }
        } else if (t === "h") {
            if (dir === "esq") { if (i > 0) { alvo = i - 1; } else { vizinha = zc.esq; } }
            else if (dir === "dir") { if (i < n - 1) { alvo = i + 1; } else { vizinha = zc.dir; } }
            else { vizinha = zc[dir]; }
        } else {
            if (dir === "esq") { if (i % c > 0) { alvo = i - 1; } else { vizinha = zc.esq; } }
            else if (dir === "dir") { if (i % c < c - 1 && i + 1 < n) { alvo = i + 1; } else { vizinha = zc.dir; } }
            else if (dir === "cima") { if (i - c >= 0) { alvo = i - c; } else { vizinha = zc.cima; } }
            else { if (i + c < n) { alvo = i + c; } else if (Math.floor(i / c) < Math.floor((n - 1) / c)) { alvo = n - 1; } else { vizinha = zc.baixo; } }
        }
        if (alvo >= 0) { focar(l[alvo]); return; }
        if (vizinha) { entrarZona(vizinha); }
    }
    function ativar() {
        var e = S.focado;
        if (!e) { return; }
        if (e.tagName === "INPUT") { try { e.focus(); } catch (x) { } return; }
        var fn = S.acoes[e.getAttribute("data-a")];
        if (fn) { fn(e); }
    }

    /* ------------------------------------------------------------------ */
    /* Telas: pilha e desenho                                              */
    /* ------------------------------------------------------------------ */
    var TELAS = {};
    function ir(nome, args, semPilha) {
        if (S.tela && !semPilha) { S.pilha.push({ tela: S.tela, args: S.args, idx: S.idx, zona: S.zona }); }
        abrir(nome, args);
    }
    function abrir(nome, args, restaurar) {
        if (S.tela === "tv" && nome !== "tv") { pararVideo(); }
        S.tela = nome; S.args = args || {};
        S.acoes = {}; S.zonas = {}; S.focado = null;
        S.idx = restaurar ? restaurar.idx : {};
        S.zonaTopo = null;
        TELAS[nome](S.args, function (zonaInicial) {
            ligarTopo(S.zonaTopo || zonaInicial);
            var z = restaurar && restaurar.zona && S.zonas[restaurar.zona] ? restaurar.zona : zonaInicial;
            if (z) { entrarZona(z); }
        });
    }
    // "Voltar" do topo: ▲ a partir da primeira zona leva até ele
    function ligarTopo(z) {
        if (!elementos("topo").length || !z || !S.zonas[z]) { return; }
        S.zonas.topo = { tipo: "h", baixo: z };
        if (!S.zonas[z].cima) { S.zonas[z].cima = "topo"; }
    }
    function voltar() {
        if (S.modal) { fecharModal(); return; }
        if (S.cheio) { sairCheio(); return; }
        var ant = S.pilha.pop();
        if (ant) { abrir(ant.tela, ant.args, ant); return; }
        sairDoApp();
    }
    function podeVoltar() { return !!(S.modal || S.cheio || S.pilha.length); }
    function armarHistorico() { try { global.history.pushState({ catplay: 1 }, ""); } catch (e) { } }
    function aoVoltarHistorico() {
        clearTimeout(S.tVoltar);
        if (podeVoltar()) { voltar(); armarHistorico(); return; }
        sairDoApp(true);
    }
    // Voltar do controle/botão: passa pelo histórico, para a TV não sair do app
    function pedirVoltar() {
        clearTimeout(S.tVoltar);
        S.tVoltar = setTimeout(function () { try { global.history.back(); } catch (e) { voltar(); } }, 250);
    }
    function sairDoApp(jaVoltou) {
        pararVideo();
        try { if (global.history.length > 1) { global.history.back(); return; } } catch (e) { }
        try { global.close(); } catch (e2) { }
    }
    function desenhar(html) { el("app").innerHTML = html; }

    function topo(titulo, comVoltar) {
        return '<div class="topo"><div style="display:flex;align-items:center">' +
            (comVoltar ? '<span class="voltar f" data-z="topo" data-clique="voltar" data-a="' + acao(pedirVoltar) + '">' + IC.voltar + ' Voltar</span>' : "") +
            '<span class="marca"><img src="img/logo.png" alt="">' + (titulo ? h(titulo) : "CatPlay") + "</span></div>" +
            '<div class="relogio" id="relogio"></div></div>';
    }
    function atualizarRelogio() {
        var r = el("relogio");
        if (!r) { return; }
        var d = new Date(), dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"], meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
        r.innerHTML = "<span>" + dias[d.getDay()] + " " + d.getDate() + " " + meses[d.getMonth()] + "</span><b>" + hora(d.getTime()) + "</b>";
    }

    /* Login ----------------------------------------------------------- */
    TELAS.login = function (a, pronto) {
        S.zonas = { form: { tipo: "v" } };
        desenhar(topo() + '<div class="caixa"><h2>Entrar no CatPlay</h2><p>Digite o usuário e a senha que você recebeu.</p>' +
            '<input id="usuario" class="campo f" data-z="form" placeholder="Usuário" autocomplete="off">' +
            '<input id="senha" type="password" class="campo f" data-z="form" placeholder="Senha" autocomplete="off">' +
            '<div class="msg" id="msg">' + h(S.msgLogin || "") + "</div>" +
            '<div style="display:flex"><span' + f("form", fazerLogin, "botao prim") + ">Entrar</span></div></div>");
        S.msgLogin = "";
        pronto("form");
    };
    function fazerLogin() {
        var u = el("usuario").value.replace(/^\s+|\s+$/g, ""), p = el("senha").value;
        if (!u || !p) { el("msg").textContent = !u ? "Digite o usuário" : "Digite a senha"; return; }
        if (!servidores().length) { el("msg").textContent = "Não foi possível ler a lista de servidores. Verifique a internet."; return; }
        el("msg").textContent = "Entrando...";
        loginAuto(u, p, function (err, srv, j) {
            if (!err) {
                salvarSessao({ u: u, p: p, modo: "cliente", sid: srv.id, nome: srv.nome, url: srv.url }, j);
                S.pilha = []; abrir("inicio"); toast("Conectado ao servidor " + srv.nome); return;
            }
            if (String(err).indexOf("status:") === 0) { el("msg").textContent = "Seu acesso está vencido ou bloqueado."; return; }
            if (err === "conexao") { el("msg").textContent = "Sem conexão com os servidores. Tente de novo."; return; }
            ir("dns", { u: u, p: p });
        });
    }
    TELAS.dns = function (a, pronto) {
        S.zonas = { form: { tipo: "v" } };
        desenhar(topo("", true) + '<div class="caixa"><h2>Login de outro servidor?</h2><p>Esse login não é dos servidores CatPlay. Digite o DNS do seu servidor (ex.: http://servidor.com:8080).</p>' +
            '<input id="dns" class="campo f" data-z="form" placeholder="DNS do servidor" autocomplete="off">' +
            '<div class="msg" id="msg"></div>' +
            '<div style="display:flex"><span' + f("form", function () { conectarDns(a); }, "botao prim") + ">Conectar</span><span" +
            f("form", pedirVoltar, "botao") + ">Voltar</span></div></div>");
        pronto("form");
    };
    function conectarDns(a) {
        var base = normalizarDns(el("dns").value);
        if (base.length < 10) { el("msg").textContent = "Digite o DNS completo"; return; }
        el("msg").textContent = "Conectando...";
        tentarLogin(base, a.u, a.p, function (err, j) {
            if (err) {
                el("msg").textContent = err === "negado" ? "Usuário ou senha não aceitos neste DNS" :
                    (String(err).indexOf("status:") === 0 ? "Login vencido ou bloqueado neste servidor" : "Não foi possível conectar a este DNS");
                return;
            }
            salvarSessao({ u: a.u, p: a.p, modo: "teste", url: base, nome: base }, j);
            iniciarTeste();
            registrarTeste(function () { S.pilha = []; abrir("ativacao", { primeira: true }); });
        });
    }
    TELAS.ativacao = function (a, pronto) {
        var et = estadoTeste() || { situacao: "teste", dias: C.diasTeste || 3 }, emTeste = et.situacao === "teste";
        S.zonas = { bt: { tipo: "h" } };
        var status = emTeste ? "Modo teste: " + (et.dias === 1 ? "resta 1 dia" : "restam " + et.dias + " dias") :
            (et.situacao === "ativo" ? "Acesso ativo" : (et.situacao === "bloqueado" ? "Este aparelho foi bloqueado." : "Seu teste acabou. Peça a ativação informando o código."));
        desenhar(topo() + '<div class="caixa" style="text-align:center"><h2>Ative o seu acesso</h2><p>Informe este código para quem te passou o app · Usuário: ' + h(S.sess.u) + "</p>" +
            '<div class="codigo">' + h(S.codigo) + '</div><div class="msg" id="msg">' + h(status) + '</div><div style="display:flex;justify-content:center">' +
            (emTeste || et.situacao === "ativo" ? "<span" + f("bt", function () { S.pilha = []; abrir("inicio"); }, "botao") + ">" + (emTeste ? "Continuar no teste" : "Ir para o início") + "</span>" : "") +
            "<span" + f("bt", verificarAtivacao, "botao prim") + ">Já ativei, verificar</span>" +
            "<span" + f("bt", function () { sair(); S.pilha = []; abrir("login"); }, "botao") + ">Trocar login</span></div></div>");
        pronto("bt");
    };
    function verificarAtivacao() {
        if (!C.ativacao) { toast("Verificação ainda indisponível. Fale com quem te passou o app."); return; }
        el("msg").textContent = "Verificando...";
        checarAtivacao(function (err) {
            var et = estadoTeste();
            if (err) { el("msg").textContent = "Não foi possível verificar agora."; return; }
            if (et && et.situacao === "ativo") { toast("Acesso ativado!"); S.pilha = []; abrir("inicio"); }
            else { el("msg").textContent = "Ainda não ativado. Informe o código " + S.codigo + "."; }
        });
    }

    /* Início ---------------------------------------------------------- */
    TELAS.inicio = function (a, pronto) {
        if (bloqueadoPorTeste()) { abrir("ativacao"); return; }
        S.zonas = { cards: { tipo: "h", baixo: "rec" }, rec: { tipo: "h", cima: "cards" } };
        var cards = [["tv", "TV ao vivo"], ["filmes", "Filmes"], ["series", "Séries"], ["conta", "Ajustes"]], html = "";
        for (var i = 0; i < cards.length; i++) {
            (function (c) {
                html += "<div" + f("cards", function () { ir(c[0] === "conta" ? "ajustes" : (c[0] === "tv" ? "tv" : "vod"), { tipo: c[0] }); }, "card") +
                    '><img src="img/icones/' + c[0] + '.png" alt=""><div class="nome">' + c[1] + "</div></div>";
            })(cards[i]);
        }
        var av = textoAviso();
        desenhar(topo() + (av ? '<div class="aviso-topo">' + h(av) + (S.sess.modo === "teste" ? " · Código da TV: " + h(S.codigo) : "") + "</div>" : "") +
            '<div class="cards">' + html + "</div>" +
            "<div" + f("rec", recarregar, "recarregar") + ">" + IC.recarregar + " Recarregar</div>" +
            '<div class="rodape"><span>Versão ' + VERSAO + "</span><span>Código da TV: " + h(S.codigo) + "</span></div>");
        atualizarRelogio();
        pronto("cards");
    };
    function recarregar() {
        S.cache = {};
        toast("Atualizando...");
        carregarConfig(function () { atualizarConta(function () { abrir(S.sess ? "inicio" : "login"); }); });
    }

    /* PIN ------------------------------------------------------------- */
    function pedirPin(titulo, ok, novo) {
        var v = "";
        S.modalVolta = { zona: S.zona, focado: S.focado };
        S.modal = true;
        var m = doc.createElement("div");
        m.id = "modal";
        m.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.7);z-index:80";
        var teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"], html = "";
        S.zonasAntes = S.zonas;
        S.zonas = { pin: { tipo: "g", cols: 3 } };
        for (var i = 0; i < teclas.length; i++) {
            (function (t) {
                html += "<div" + f("pin", function () {
                    if (t === "⌫") { v = v.substring(0, v.length - 1); }
                    else if (t === "OK" || v.length < 4) { if (t !== "OK") { v += t; } }
                    el("pinv").textContent = v ? new Array(v.length + 1).join("● ") : "_ _ _ _";
                    if ((t === "OK" || v.length === 4) && v.length === 4) {
                        if (novo) { var nv = v; fecharModal(); ok(nv); }
                        else if (v === store.get("pin", C.pinPadrao || "0000")) { fecharModal(); ok(); }
                        else { v = ""; el("pinv").textContent = "_ _ _ _"; el("pinmsg").textContent = "PIN errado"; }
                    }
                }, "tecla") + ">" + t + "</div>";
            })(teclas[i]);
        }
        m.innerHTML = '<div class="caixa" style="width:30rem;margin-left:-15rem"><h2>' + h(titulo) + '</h2><div class="pin" id="pinv">_ _ _ _</div><div class="msg" id="pinmsg">' + (novo ? "Escolha 4 números." : "O PIN padrão é 0000.") + '</div><div class="teclas">' + html + "</div></div>";
        doc.body.appendChild(m);
        entrarZona("pin", 0);
    }
    function fecharModal() {
        var m = el("modal");
        if (m) { m.parentNode.removeChild(m); }
        S.modal = null;
        S.zonas = S.zonasAntes || S.zonas;
        if (S.modalVolta && S.modalVolta.focado) { S.focado = null; focar(S.modalVolta.focado); }
    }

    /* TV ao vivo ------------------------------------------------------ */
    function dadosTv(cb) {
        if (S.cache.tv) { cb(null, S.cache.tv); return; }
        var r = { cats: null, canais: null }, pend = 2, erro = null;
        function fim(e) { if (e) { erro = e; } if (--pend === 0) { if (r.cats && r.canais) { S.cache.tv = r; cb(null, r); } else { cb(erro || "vazio"); } } }
        apiConta({ action: "get_live_categories" }, function (e, j) { if (!e && j && j.length !== undefined) { r.cats = j; } fim(e); }, 30000);
        apiConta({ action: "get_live_streams" }, function (e, j) { if (!e && j && j.length !== undefined) { r.canais = j; } fim(e); }, 60000);
    }
    function catAdulta(cats, id) {
        for (var i = 0; i < cats.length; i++) { if (String(cats[i].category_id) === String(id)) { return ehAdulto(cats[i].category_name); } }
        return false;
    }
    function canaisDaCat(d, cat) {
        var r = [], i, c;
        if (cat === "fav") {
            for (i = 0; i < d.canais.length; i++) { if (ehFav("c", d.canais[i].stream_id)) { r.push(d.canais[i]); } }
            return r;
        }
        if (cat === "busca") {
            var q = semAcento(S.tv.busca);
            for (i = 0; i < d.canais.length && r.length < 300; i++) {
                c = d.canais[i];
                if ((S.desbloqueado || !catAdulta(d.cats, c.category_id)) && semAcento(c.name).indexOf(q) >= 0) { r.push(c); }
            }
            return r;
        }
        for (i = 0; i < d.canais.length; i++) {
            c = d.canais[i];
            if (cat === "todos") { if (S.desbloqueado || !catAdulta(d.cats, c.category_id)) { r.push(c); } }
            else if (String(c.category_id) === String(cat)) { r.push(c); }
        }
        return r;
    }
    TELAS.tv = function (a, pronto) {
        desenhar(topo("TV ao vivo", true) + '<div class="colunas"><div class="vazio">Carregando canais...</div></div>');
        atualizarRelogio();
        dadosTv(function (err, d) {
            if (S.tela !== "tv") { return; }
            if (err) {
                S.zonas = { bt: { tipo: "h" } };
                desenhar(topo("TV ao vivo", true) + '<div class="caixa"><h2>Não foi possível carregar</h2><p>Verifique a internet e tente de novo.</p><div style="display:flex"><span' + f("bt", function () { abrir("tv"); }, "botao prim") + ">Tentar de novo</span></div></div>");
                pronto("bt"); return;
            }
            desenharTv(d);
            S.zonaTopo = "cat";
            pronto(S.tv.canais && S.tv.canais.length ? "lista" : "cat");
        });
    };
    function desenharTv(d) {
        var contagem = {}, i, c;
        for (i = 0; i < d.canais.length; i++) { c = d.canais[i]; contagem[c.category_id] = (contagem[c.category_id] || 0) + 1; }
        var catsHtml = "", favs = 0;
        for (i = 0; i < d.canais.length; i++) { if (ehFav("c", d.canais[i].stream_id)) { favs++; } }
        function itemCat(id, rot, qtd, ico, adulta) {
            return "<div" + f("cat", function () { escolherCatTv(d, id, adulta); }, "item" + (String(S.tv.cat) === String(id) ? " ativo" : "")) +
                ' data-cat="' + h(id) + '"><span class="ico">' + (ico || "") + '</span><span class="txt">' + h(rot) + "</span>" +
                (qtd !== null ? '<span class="num">' + qtd + "</span>" : "") + "</div>";
        }
        catsHtml += itemCat("busca", "Pesquisar", null, IC.busca);
        catsHtml += itemCat("fav", "Favoritos", favs, IC.estrela);
        catsHtml += itemCat("todos", "Todos", d.canais.length, IC.lista);
        for (i = 0; i < d.cats.length; i++) {
            var ad = ehAdulto(d.cats[i].category_name);
            catsHtml += itemCat(d.cats[i].category_id, d.cats[i].category_name, contagem[d.cats[i].category_id] || 0, ad ? IC.cadeado : "", ad);
        }
        if (catAdulta(d.cats, S.tv.cat) && !S.desbloqueado) { S.tv.cat = "todos"; }
        S.tv.canais = canaisDaCat(d, S.tv.cat);
        S.zonas = {
            cat: { tipo: "v", dir: "lista" },
            lista: { tipo: "v", esq: "cat", aoFocar: function (e, i) { focarCanal(i); } }
        };
        desenhar(topo("TV ao vivo", true) +
            '<div class="colunas"><div class="col col-cat"><div class="rolagem">' + catsHtml + "</div></div>" +
            '<div class="col col-lista"><div class="cab" id="cabLista"></div><div class="rolagem" id="lista" style="top:2.6rem"></div></div>' +
            '<div class="col col-prev"><div class="previa" id="previa"><div class="previa-txt">Escolha um canal</div></div><div class="epg" id="epg"></div></div></div>');
        atualizarRelogio();
        desenharListaCanais(d);
    }
    function nomeCatTv(d) {
        if (S.tv.cat === "busca") { return 'Busca: "' + S.tv.busca + '"'; }
        if (S.tv.cat === "fav") { return "Favoritos"; }
        if (S.tv.cat === "todos") { return "Todos"; }
        for (var i = 0; i < d.cats.length; i++) { if (String(d.cats[i].category_id) === String(S.tv.cat)) { return d.cats[i].category_name; } }
        return "";
    }
    function desenharListaCanais(d, manterCab) {
        var l = S.tv.canais, html = "";
        if (!manterCab) { el("cabLista").innerHTML = h(nomeCatTv(d)) + '<span class="qtd">' + l.length + "</span>"; }
        for (var i = 0; i < l.length; i++) {
            (function (c) {
                html += "<div" + f("lista", function () { okCanal(c); }, "item canal") + '><span class="n">' + h(c.num || "") +
                    '</span><span class="logo">' + (c.stream_icon ? '<img src="' + h(c.stream_icon) + '" alt="">' : "") + '</span><span class="txt">' + h(c.name) +
                    '</span><span class="estrela' + (ehFav("c", c.stream_id) ? " on" : "") + '">' + (ehFav("c", c.stream_id) ? IC.estrela : IC.estrelaVazia) + "</span></div>";
            })(l[i]);
        }
        el("lista").innerHTML = html || '<div class="vazio">' + (S.tv.cat === "fav" ? "Sem favoritos. No canal, aperte o botão amarelo (ou segure OK no player) para favoritar." : "Nenhum canal aqui.") + "</div>";
        el("lista").scrollTop = 0;
        S.idx.lista = 0;
    }
    function escolherCatTv(d, id, adulta) {
        if (id === "busca") { mostrarBuscaTv(d); return; }
        function aplica() {
            S.tv.cat = id;
            var itens = elementos("cat");
            for (var i = 0; i < itens.length; i++) {
                itens[i].className = itens[i].className.replace(/\s*ativo/g, "") + (itens[i].getAttribute("data-cat") === String(id) ? " ativo" : "");
            }
            S.tv.canais = canaisDaCat(d, id);
            desenharListaCanais(d);
            if (S.tv.canais.length) { entrarZona("lista", 0); }
        }
        if (adulta && !S.desbloqueado) { pedirPin("Conteúdo adulto", function () { S.desbloqueado = true; aplica(); }); return; }
        aplica();
    }
    function mostrarBuscaTv(d) {
        S.zonas.busca = { tipo: "v", baixo: "lista", esq: "cat" };
        S.zonas.lista.cima = "busca";
        el("cabLista").innerHTML = '<input id="buscaTv" class="campo f" data-z="busca" data-a="' + acao(function (inp) {
            var q = inp.value.replace(/^\s+|\s+$/g, "");
            if (q.length < 2) { toast("Digite pelo menos 2 letras"); return; }
            S.tv.busca = q; S.tv.cat = "busca";
            var itens = elementos("cat");
            for (var i = 0; i < itens.length; i++) { itens[i].className = itens[i].className.replace(/\s*ativo/g, "") + (itens[i].getAttribute("data-cat") === "busca" ? " ativo" : ""); }
            S.tv.canais = canaisDaCat(d, "busca");
            desenharListaCanais(d, true);
            if (S.tv.canais.length) { entrarZona("lista", 0); } else { toast("Nenhum canal encontrado"); }
        }) + '" placeholder="Nome do canal e OK" autocomplete="off" style="height:2.3rem;margin:0;font-size:1.05rem" value="' + h(S.tv.busca) + '">';
        var inp = el("buscaTv");
        focar(inp);
        try { inp.focus(); } catch (e) { }
    }
    function focarCanal(i) {
        var c = S.tv.canais[i];
        if (!c) { return; }
        clearTimeout(S.tEpg);
        S.tEpg = setTimeout(function () { if (S.tela === "tv") { mostrarEpg(c); } }, 300);
    }
    // 1º OK: toca na prévia. OK de novo no mesmo canal: tela cheia.
    function okCanal(c) {
        var tocando = S.player && S.player.r.t === "c" && String(S.player.r.id) === String(c.stream_id);
        if (tocando) { tocarCanal(c, true); return; }
        tocarCanal(c, false);
        mostrarEpg(c);
    }
    function mostrarEpg(c) {
        var box = el("epg");
        if (!box) { return; }
        box.innerHTML = "<h3>" + h(c.name) + '</h3><div class="hora">Carregando guia...</div>';
        apiConta({ action: "get_short_epg", stream_id: c.stream_id, limit: 3 }, function (err, j) {
            if (!el("epg") || !S.focado || S.tv.canais[S.idx.lista] !== c) { return; }
            var l = (!err && j && j.epg_listings) || [], ag = agora() / 1000, at = null, px = null;
            l.sort(function (a, b) { return num(a.start_timestamp, 0) - num(b.start_timestamp, 0); });
            for (var i = 0; i < l.length; i++) {
                var ini = num(l[i].start_timestamp, 0), fim = num(l[i].stop_timestamp, 0);
                if (ini <= ag && ag < fim) { at = l[i]; px = l[i + 1] || null; break; }
                if (ini > ag && !px) { px = l[i]; }
            }
            if (!at && !px) { box.innerHTML = "<h3>" + h(c.name) + '</h3><div class="hora">Sem guia para este canal.</div>'; return; }
            var html = "<h3>" + h(c.name) + "</h3>";
            if (at) {
                var i0 = num(at.start_timestamp, 0) * 1000, f0 = num(at.stop_timestamp, 0) * 1000, p = Math.max(0, Math.min(1, (agora() - i0) / Math.max(1, f0 - i0)));
                html += '<div class="hora">AGORA · ' + hora(i0) + " – " + hora(f0) + '</div><div style="font-size:1.2rem;margin-top:.3rem">' + h(b64(at.title)) +
                    '</div><div class="barra"><i style="width:' + Math.round(p * 100) + '%"></i></div><div class="desc">' + h(b64(at.description)) + "</div>";
            }
            if (px) { html += '<div class="prox">A SEGUIR · ' + hora(num(px.start_timestamp, 0) * 1000) + " · " + h(b64(px.title)) + "</div>"; }
            box.innerHTML = html;
        }, 10000);
    }

    /* Player (prévia e tela cheia) ------------------------------------ */
    function videoEl() {
        var v = el("video");
        if (!v) {
            v = doc.createElement("video");
            v.id = "video";
            v.setAttribute("playsinline", "");
            v.autoplay = true;
            doc.body.appendChild(v);
            v.addEventListener("waiting", function () { mostrarCarregando(true); });
            v.addEventListener("playing", function () { mostrarCarregando(false); });
            v.addEventListener("error", function () { mostrarCarregando(false); if (S.player) { toast("Não foi possível tocar. Tente outro canal ou troque o formato em Ajustes."); } });
            v.addEventListener("timeupdate", salvarPosicao);
            v.addEventListener("ended", function () { if (S.player && S.player.r.t !== "c") { store.del("pos_" + S.player.r.t + "_" + S.player.r.id); sairCheio(); } });
        }
        return v;
    }
    function mostrarCarregando(sim) {
        var c = el("carregando");
        if (sim && !c) { c = doc.createElement("div"); c.id = "carregando"; c.className = "carregando"; doc.body.appendChild(c); }
        if (c) { c.className = sim ? "carregando" : "carregando oculto"; }
    }
    function posicionarPrevia() {
        var v = videoEl(), p = el("previa");
        if (S.cheio || !p) { return; }
        var r = p.getBoundingClientRect();
        v.style.left = r.left + "px"; v.style.top = r.top + "px"; v.style.width = r.width + "px"; v.style.height = r.height + "px";
        v.style.borderRadius = "1rem";
        var c = el("carregando");
        if (c) { c.style.left = (r.left + r.width / 2) + "px"; c.style.top = (r.top + r.height / 2) + "px"; }
    }
    function urlVideo(r) {
        var b = baseAtual(), u = encodeURIComponent(S.sess.u), p = encodeURIComponent(S.sess.p);
        if (r.t === "c") { return b + "/live/" + u + "/" + p + "/" + r.id + "." + formatoLive(); }
        if (r.t === "f") { return b + "/movie/" + u + "/" + p + "/" + r.id + "." + (r.ext || "mp4"); }
        return b + "/series/" + u + "/" + p + "/" + r.id + "." + (r.ext || "mp4");
    }
    function carregarFonte(v, url) {
        if (S.hls) { try { S.hls.destroy(); } catch (e) { } S.hls = null; }
        var ehHls = /\.m3u8(\?|$)/i.test(url);
        var nativo = !!(v.canPlayType && v.canPlayType("application/vnd.apple.mpegurl"));
        if (ehHls && !nativo && !global.Hls && !S.hlsCarregando) {
            S.hlsCarregando = true;
            var sc = doc.createElement("script");
            sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js";
            sc.onload = sc.onerror = function () { S.hlsCarregando = false; if (S.player) { carregarFonte(v, url); } };
            doc.head.appendChild(sc);
            return;
        }
        if (ehHls && !nativo && global.Hls && global.Hls.isSupported()) {
            S.hls = new global.Hls();
            S.hls.loadSource(url);
            S.hls.attachMedia(v);
        } else {
            v.src = url;
        }
        try { var p = v.play(); if (p && p["catch"]) { p["catch"](function () { }); } } catch (e2) { }
    }
    function tocarCanal(c, cheio) {
        var r = { t: "c", id: c.stream_id, nome: c.name };
        var mesmo = S.player && S.player.r.t === "c" && String(S.player.r.id) === String(c.stream_id);
        S.tv.canal = c;
        if (!mesmo) {
            S.player = { r: r, canal: c };
            var v = videoEl();
            v.className = "";
            mostrarCarregando(true);
            posicionarPrevia();
            carregarFonte(v, urlVideo(r));
        }
        if (cheio) { entrarCheio(); }
    }
    function tocarVod(r) {
        S.player = { r: r };
        registrarRecente(r);
        var v = videoEl(), pos = posicao(r.t, r.id);
        mostrarCarregando(true);
        carregarFonte(v, urlVideo(r));
        if (pos > 30 && r.inicio !== true) {
            var pular = function () { try { v.currentTime = pos; } catch (e) { } v.removeEventListener("loadedmetadata", pular); };
            v.addEventListener("loadedmetadata", pular);
        }
        entrarCheio();
    }
    function salvarPosicao() {
        var v = el("video");
        if (!S.player || S.player.r.t === "c" || !v) { return; }
        var t = Math.floor(v.currentTime || 0);
        if (t > 0 && t % 10 === 0) { store.set("pos_" + S.player.r.t + "_" + S.player.r.id, t); }
        if (S.cheio) { atualizarOsdTempo(); }
    }
    function entrarCheio() {
        var v = videoEl();
        S.cheio = true;
        v.className = "cheio";
        var c = el("carregando"); if (c) { c.style.left = "50%"; c.style.top = "50%"; }
        mostrarOsd();
    }
    function sairCheio() {
        var v = el("video");
        S.cheio = false;
        esconderOsd();
        if (S.player && S.player.r.t !== "c") {
            var t = Math.floor((v && v.currentTime) || 0);
            if (t > 30) { store.set("pos_" + S.player.r.t + "_" + S.player.r.id, t); }
            pararVideo();
            if (S.tela === "detalhe") { abrir("detalhe", S.args, { idx: S.idx, zona: S.zona }); }
            return;
        }
        if (v) { v.className = ""; }
        if (S.tela === "tv") { posicionarPrevia(); } else { pararVideo(); }
    }
    function pararVideo() {
        var v = el("video");
        if (S.hls) { try { S.hls.destroy(); } catch (e) { } S.hls = null; }
        if (v) { try { v.pause(); } catch (e) { } v.removeAttribute("src"); try { v.load(); } catch (e2) { } v.parentNode.removeChild(v); }
        mostrarCarregando(false);
        S.player = null; S.cheio = false;
        esconderOsd();
    }
    function mostrarOsd() {
        var o = el("osd");
        if (!o) { o = doc.createElement("div"); o.id = "osd"; o.className = "osd"; doc.body.appendChild(o); }
        var r = S.player ? S.player.r : null;
        if (!r) { return; }
        var sub = r.t === "c" ? "CH+ / CH− ou setas: trocar de canal · Amarelo: favoritar · Voltar: sair da tela cheia" : "OK: pausar · Setas para os lados: voltar/avançar 10 s · Voltar: sair";
        o.innerHTML = "<h2>" + h((r.t === "c" && S.tv.canal && S.tv.canal.num ? S.tv.canal.num + "  " : "") + (r.t === "e" ? r.sn + " · T" + r.temp + " E" + r.ep + " · " : "") + r.nome) + "</h2>" +
            '<div class="sub">' + sub + "</div>" + (r.t !== "c" ? '<div class="tempo"><span id="tAtual">0:00</span><div class="barra"><i id="tBarra" style="width:0"></i></div><span id="tTotal">0:00</span></div>' : "");
        o.className = "osd";
        clearTimeout(S.tOsd);
        S.tOsd = setTimeout(esconderOsd, 5000);
        atualizarOsdTempo();
    }
    function esconderOsd() { var o = el("osd"); if (o) { o.className = "osd oculto"; } }
    function mmss(s) { s = Math.max(0, Math.floor(s || 0)); var hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return (hh ? hh + ":" + pad(m) : m) + ":" + pad(ss); }
    function atualizarOsdTempo() {
        var v = el("video"), a = el("tAtual");
        if (!v || !a) { return; }
        a.textContent = mmss(v.currentTime); el("tTotal").textContent = mmss(v.duration);
        el("tBarra").style.width = (v.duration ? Math.round(v.currentTime / v.duration * 100) : 0) + "%";
    }
    function teclaPlayer(k) {
        var v = el("video");
        if (!v || !S.player) { return false; }
        var r = S.player.r;
        if (r.t === "c") {
            if (k === "cima" || k === "baixo" || k === "chmais" || k === "chmenos") {
                var l = S.tv.canais, i = indiceCanal();
                if (i < 0 || !l.length) { return true; }
                i = (k === "cima" || k === "chmais") ? (i + 1) % l.length : (i - 1 + l.length) % l.length;
                S.idx.lista = i;
                tocarCanal(l[i], true);
                var it = elementos("lista")[i]; if (it) { S.focado = null; focar(it); }
                return true;
            }
            if (k === "ok") { mostrarOsd(); return true; }
            if (k === "amarelo") { alternarFav({ t: "c", id: r.id, nome: r.nome }); return true; }
            return true;
        }
        if (k === "ok" || k === "play") { if (v.paused) { v.play(); } else { v.pause(); } mostrarOsd(); return true; }
        if (k === "esq" || k === "rew") { v.currentTime = Math.max(0, v.currentTime - 10); mostrarOsd(); return true; }
        if (k === "dir" || k === "ff") { v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 10); mostrarOsd(); return true; }
        mostrarOsd();
        return true;
    }
    function indiceCanal() {
        var l = S.tv.canais, c = S.tv.canal;
        for (var i = 0; c && i < l.length; i++) { if (String(l[i].stream_id) === String(c.stream_id)) { return i; } }
        return -1;
    }

    /* Filmes e Séries ------------------------------------------------- */
    var VOD = {
        filmes: { cats: "get_vod_categories", lista: "get_vod_streams", titulo: "Filmes", t: "f" },
        series: { cats: "get_series_categories", lista: "get_series", titulo: "Séries", t: "s" }
    };
    function catsVod(tipo, cb) {
        var k = "cats_" + tipo;
        if (S.cache[k]) { cb(null, S.cache[k]); return; }
        apiConta({ action: VOD[tipo].cats }, function (e, j) { if (!e && j && j.length !== undefined) { S.cache[k] = j; cb(null, j); } else { cb(e || "vazio"); } }, 30000);
    }
    function listaVod(tipo, cat, cb) {
        var k = "vod_" + tipo + "_" + cat;
        if (S.cache[k]) { cb(null, S.cache[k]); return; }
        var p = { action: VOD[tipo].lista };
        if (cat !== "todos") { p.category_id = cat; }
        apiConta(p, function (e, j) { if (!e && j && j.length !== undefined) { S.cache[k] = j; cb(null, j); } else { cb(e || "vazio"); } }, 90000);
    }
    TELAS.vod = function (a, pronto) {
        var tipo = a.tipo, T = VOD[tipo];
        if (S.vod.tipo !== tipo) { S.vod = { tipo: tipo, cat: null, lista: [], mostrados: 0, busca: "" }; }
        desenhar(topo(T.titulo, true) + '<div class="colunas"><div class="vazio">Carregando categorias...</div></div>');
        atualizarRelogio();
        catsVod(tipo, function (err, cats) {
            if (S.tela !== "vod") { return; }
            if (err) {
                S.zonas = { bt: { tipo: "h" } };
                desenhar(topo(T.titulo, true) + '<div class="caixa"><h2>Não foi possível carregar</h2><p>Verifique a internet e tente de novo.</p><div style="display:flex"><span' + f("bt", function () { abrir("vod", a); }, "botao prim") + ">Tentar de novo</span></div></div>");
                pronto("bt"); return;
            }
            var html = "";
            function itemCat(id, rot, ico, adulta) {
                return "<div" + f("cat", function () { escolherCatVod(tipo, cats, id, adulta); }, "item" + (String(S.vod.cat) === String(id) ? " ativo" : "")) +
                    ' data-cat="' + h(id) + '"><span class="ico">' + (ico || "") + '</span><span class="txt">' + h(rot) + "</span></div>";
            }
            html += itemCat("busca", "Pesquisar", IC.busca);
            html += itemCat("cont", "Continuar assistindo", IC.play);
            html += itemCat("fav", "Favoritos", IC.estrela);
            for (var i = 0; i < cats.length; i++) {
                var ad = ehAdulto(cats[i].category_name);
                html += itemCat(cats[i].category_id, cats[i].category_name, ad ? IC.cadeado : "", ad);
            }
            if (S.vod.cat === null) {
                for (i = 0; i < cats.length; i++) { if (!ehAdulto(cats[i].category_name)) { S.vod.cat = cats[i].category_id; break; } }
            }
            S.zonas = {
                cat: { tipo: "v", dir: "grade" },
                grade: { tipo: "g", cols: 6, esq: "cat", aoFocar: function (e, idx) { if (idx >= S.vod.mostrados - 12) { maisCapas(); } } }
            };
            desenhar(topo(T.titulo, true) + '<div class="colunas"><div class="col col-cat"><div class="rolagem">' + html + "</div></div>" +
                '<div class="col" style="flex:1"><div class="cab" id="cabGrade"></div><div class="grade" id="grade"><div class="grade-in" id="gradeIn"></div></div></div></div>');
            atualizarRelogio();
            S.zonaTopo = "cat";
            carregarGrade(tipo, cats, function () { pronto(S.vod.lista.length ? "grade" : "cat"); });
        });
    };
    function escolherCatVod(tipo, cats, id, adulta) {
        if (id === "busca") {
            S.zonas.busca = { tipo: "v", baixo: "grade", esq: "cat" };
            S.zonas.grade.cima = "busca";
            el("cabGrade").innerHTML = '<input id="buscaVod" class="campo f" data-z="busca" data-a="' + acao(function (inp) {
                var q = inp.value.replace(/^\s+|\s+$/g, "");
                if (q.length < 2) { toast("Digite pelo menos 2 letras"); return; }
                S.vod.busca = q;
                aplica();
            }) + '" placeholder="Nome e OK" autocomplete="off" style="height:2.3rem;margin:0;font-size:1.05rem;width:30rem" value="' + h(S.vod.busca) + '">';
            var inp = el("buscaVod");
            focar(inp);
            try { inp.focus(); } catch (e) { }
            return;
        }
        function aplica() {
            S.vod.cat = id;
            var itens = elementos("cat");
            for (var i = 0; i < itens.length; i++) {
                itens[i].className = itens[i].className.replace(/\s*ativo/g, "") + (itens[i].getAttribute("data-cat") === String(id) ? " ativo" : "");
            }
            carregarGrade(tipo, cats, function () { if (S.vod.lista.length) { entrarZona("grade", 0); } });
        }
        if (adulta && !S.desbloqueado) { pedirPin("Conteúdo adulto", function () { S.desbloqueado = true; aplica(); }); return; }
        aplica();
    }
    function nomeCatVod(cats) {
        var c = S.vod.cat;
        if (c === "busca") { return 'Busca: "' + S.vod.busca + '"'; }
        if (c === "cont") { return "Continuar assistindo"; }
        if (c === "fav") { return "Favoritos"; }
        for (var i = 0; i < cats.length; i++) { if (String(cats[i].category_id) === String(c)) { return cats[i].category_name; } }
        return "";
    }
    function carregarGrade(tipo, cats, cb) {
        var T = VOD[tipo], cat = S.vod.cat;
        el("cabGrade").innerHTML = h(nomeCatVod(cats)) + '<span class="qtd">...</span>';
        el("gradeIn").innerHTML = '<div class="vazio">Carregando...</div>';
        function mostra(lista) {
            S.vod.lista = lista; S.vod.mostrados = 0;
            el("cabGrade").innerHTML = h(nomeCatVod(cats)) + '<span class="qtd">' + lista.length + "</span>";
            el("gradeIn").innerHTML = lista.length ? "" : '<div class="vazio">Nada por aqui.</div>';
            el("grade").scrollTop = 0; S.idx.grade = 0;
            maisCapas();
            cb();
        }
        if (cat === "fav" || cat === "cont") {
            var l = store.get(cat === "fav" ? "fav" : "rec", []), r = [];
            for (var i = 0; i < l.length; i++) {
                var x = l[i];
                if (tipo === "filmes" && x.t === "f") { r.push({ stream_id: x.id, name: x.nome, stream_icon: x.img }); }
                if (tipo === "series" && (x.t === "s" || (x.t === "e" && cat === "cont"))) { r.push({ series_id: x.t === "e" ? x.sid : x.id, name: x.t === "e" ? x.sn : x.nome, cover: x.img }); }
            }
            mostra(r); return;
        }
        var origem = cat === "busca" ? "todos" : cat;
        listaVod(tipo, origem, function (err, lista) {
            if (S.tela !== "vod" || S.vod.cat !== cat) { return; }
            if (err) { mostra([]); el("gradeIn").innerHTML = '<div class="vazio">Não foi possível carregar.</div>'; return; }
            if (cat === "busca") {
                var q = semAcento(S.vod.busca), cats0 = {}, rr = [];
                for (var k = 0; k < cats.length; k++) { cats0[cats[k].category_id] = ehAdulto(cats[k].category_name); }
                for (k = 0; k < lista.length && rr.length < 300; k++) {
                    if ((S.desbloqueado || !cats0[lista[k].category_id]) && semAcento(lista[k].name).indexOf(q) >= 0) { rr.push(lista[k]); }
                }
                lista = rr;
            }
            mostra(lista);
        });
    }
    function maisCapas() {
        var tipo = S.vod.tipo, l = S.vod.lista, ini = S.vod.mostrados, fim = Math.min(l.length, ini + 60), html = "";
        if (ini >= fim) { return; }
        for (var i = ini; i < fim; i++) {
            (function (x) {
                var img = tipo === "filmes" ? x.stream_icon : x.cover;
                html += "<div" + f("grade", function () { ir("detalhe", { tipo: tipo, id: tipo === "filmes" ? x.stream_id : x.series_id, nome: x.name, img: img }); }, "capa") +
                    '><div class="img" style="background-image:url(\'' + h(img || "img/sem-capa.png") + '\')"></div><div class="t">' + h(x.name) + "</div></div>";
            })(l[i]);
        }
        var box = doc.createElement("div");
        box.innerHTML = html;
        var dest = el("gradeIn");
        while (box.firstChild) { dest.appendChild(box.firstChild); }
        S.vod.mostrados = fim;
    }

    /* Detalhe de filme ou série --------------------------------------- */
    TELAS.detalhe = function (a, pronto) {
        desenhar(topo(a.tipo === "filmes" ? "Filmes" : "Séries", true) + '<div class="detalhe"><div class="poster" style="background-image:url(\'' + h(a.img || "img/sem-capa.png") +
            '\')"></div><div class="info"><h1>' + h(a.nome) + '</h1><div class="meta">Carregando...</div></div></div>');
        atualizarRelogio();
        if (a.tipo === "filmes") {
            apiConta({ action: "get_vod_info", vod_id: a.id }, function (err, j) {
                if (S.tela !== "detalhe") { return; }
                var inf = (j && j.info) || {}, md = (j && j.movie_data) || {};
                var r = { t: "f", id: md.stream_id || a.id, nome: md.name || a.nome, img: inf.movie_image || a.img, ext: md.container_extension || "mp4" };
                var pos = posicao("f", r.id), fav = ehFav("f", r.id);
                S.zonas = { bt: { tipo: "h" } };
                var meta = [];
                if (inf.releasedate) { meta.push(String(inf.releasedate).substring(0, 4)); }
                if (inf.rating) { meta.push("Nota " + inf.rating); }
                if (inf.duration) { meta.push(inf.duration); }
                if (inf.genre) { meta.push(inf.genre); }
                var bts = "";
                if (pos > 30) {
                    bts += "<span" + f("bt", function () { tocarVod(r); }, "botao prim") + ">" + IC.play + " Continuar (" + mmss(pos) + ")</span>";
                    bts += "<span" + f("bt", function () { var r2 = {}; for (var k in r) { r2[k] = r[k]; } r2.inicio = true; tocarVod(r2); }, "botao") + ">Assistir do início</span>";
                } else {
                    bts += "<span" + f("bt", function () { tocarVod(r); }, "botao prim") + ">" + IC.play + " Assistir</span>";
                }
                bts += "<span" + f("bt", function (e) { var on = alternarFav({ t: "f", id: r.id, nome: r.nome, img: r.img }); e.innerHTML = on ? IC.estrela + " Nos favoritos" : IC.estrelaVazia + " Favoritar"; }, "botao") + ">" + (fav ? IC.estrela + " Nos favoritos" : IC.estrelaVazia + " Favoritar") + "</span>";
                el("app").querySelector(".info").innerHTML = "<h1>" + h(r.nome) + '</h1><div class="meta">' + h(meta.join(" · ")) + '</div><div class="sinopse">' +
                    h(inf.plot || inf.description || (err ? "Não foi possível carregar os detalhes." : "Sem sinopse.")) + '</div><div class="botoes">' + bts + "</div>";
                pronto("bt");
            }, 20000);
            return;
        }
        apiConta({ action: "get_series_info", series_id: a.id }, function (err, j) {
            if (S.tela !== "detalhe") { return; }
            S.serie = (j && j.episodes) ? j : { info: {}, episodes: {} };
            var inf = S.serie.info || {}, temps = [];
            for (var k in S.serie.episodes) { if (S.serie.episodes.hasOwnProperty(k)) { temps.push(k); } }
            temps.sort(function (x, y) { return num(x, 0) - num(y, 0); });
            var rec = store.get("rec", []), ultimo = null;
            for (var i = 0; i < rec.length; i++) { if (rec[i].t === "e" && String(rec[i].sid) === String(a.id)) { ultimo = rec[i]; break; } }
            if (!S.temp || S.temp.sid !== a.id) { S.temp = { sid: a.id, n: ultimo ? ultimo.temp : temps[0] }; }
            S.zonas = { bt: { tipo: "h", baixo: "temp" }, temp: { tipo: "h", cima: "bt", baixo: "eps" }, eps: { tipo: "v", cima: "temp" } };
            var bts = "", fav = ehFav("s", a.id);
            if (ultimo) { bts += "<span" + f("bt", function () { tocarVod(ultimo); }, "botao prim") + ">" + IC.play + " Continuar T" + h(ultimo.temp) + " E" + h(ultimo.ep) + "</span>"; }
            bts += "<span" + f("bt", function (e) { var on = alternarFav({ t: "s", id: a.id, nome: inf.name || a.nome, img: inf.cover || a.img }); e.innerHTML = on ? IC.estrela + " Nos favoritos" : IC.estrelaVazia + " Favoritar"; }, "botao") + ">" + (fav ? IC.estrela + " Nos favoritos" : IC.estrelaVazia + " Favoritar") + "</span>";
            var th = "";
            for (i = 0; i < temps.length; i++) {
                (function (t) { th += "<span" + f("temp", function () { S.temp.n = t; desenharEps(a, inf); entrarZona("eps", 0); }, "botao" + (t === S.temp.n ? " prim" : "")) + ' data-t="' + h(t) + '">T' + h(t) + "</span>"; })(temps[i]);
            }
            el("app").querySelector(".info").innerHTML = "<h1>" + h(inf.name || a.nome) + '</h1><div class="meta">' + h([inf.releaseDate ? String(inf.releaseDate).substring(0, 4) : "", inf.rating ? "Nota " + inf.rating : "", temps.length + (temps.length === 1 ? " temporada" : " temporadas"), inf.genre || ""].filter(function (x) { return x; }).join(" · ")) +
                '</div><div class="sinopse" style="max-height:4.8rem">' + h(inf.plot || (err ? "Não foi possível carregar os detalhes." : "Sem sinopse.")) + '</div><div class="botoes">' + bts + '</div><div class="temporadas">' + th + '</div><div class="eps" id="eps"></div>';
            desenharEps(a, inf);
            pronto("bt");
        }, 20000);
    };
    function desenharEps(a, inf) {
        var eps = S.serie.episodes[S.temp.n] || [], html = "";
        var bt = elementos("temp");
        for (var i = 0; i < bt.length; i++) { bt[i].className = bt[i].className.replace(/\s*prim/g, "") + (bt[i].getAttribute("data-t") === String(S.temp.n) ? " prim" : ""); }
        for (i = 0; i < eps.length; i++) {
            (function (e, n) {
                var ei = e.info || {};
                var r = { t: "e", id: e.id, nome: e.title || ("Episódio " + e.episode_num), img: ei.movie_image || inf.cover || a.img, ext: e.container_extension || "mp4", sid: a.id, sn: inf.name || a.nome, temp: S.temp.n, ep: e.episode_num };
                var pos = posicao("e", e.id);
                html += "<div" + f("eps", function () { tocarVod(r); }, "item") + '><span class="txt">E' + pad(num(e.episode_num, n + 1)) + " · " + h(e.title || "") + "</span>" +
                    '<span class="num">' + (pos > 30 ? "continuar " + mmss(pos) : h(ei.duration || "")) + "</span></div>";
            })(eps[i], i);
        }
        el("eps").innerHTML = html || '<div class="vazio">Nenhum episódio nesta temporada.</div>';
        el("eps").scrollTop = 0;
        S.idx.eps = 0;
    }

    /* Ajustes --------------------------------------------------------- */
    TELAS.ajustes = function (a, pronto) {
        S.zonas = { opc: { tipo: "v" } };
        var ops = [
            ["Atualizar dados", recarregar],
            ["Formato dos canais: " + (store.get("fmtCanal", "auto") === "ts" ? "TS" : "Automático (HLS)"), function (e) {
                var novo = store.get("fmtCanal", "auto") === "ts" ? "auto" : "ts";
                store.set("fmtCanal", novo); e.querySelector(".txt").textContent = "Formato dos canais: " + (novo === "ts" ? "TS" : "Automático (HLS)");
            }],
            ["Trocar PIN", trocarPin]
        ];
        if (S.desbloqueado) { ops.push(["Bloquear conteúdo adulto", function () { S.desbloqueado = false; S.cache = {}; toast("Conteúdo adulto bloqueado"); abrir("ajustes"); }]); }
        if (S.sess.modo === "teste") { ops.push(["Ativação", function () { ir("ativacao"); }]); }
        ops.push(["Sair desta conta", function () { sair(); S.pilha = []; abrir("login"); }]);
        var html = "";
        for (var i = 0; i < ops.length; i++) { html += "<div" + f("opc", ops[i][1], "item") + '><span class="txt">' + h(ops[i][0]) + "</span></div>"; }
        var sit = situacaoTexto(), ativo = /^Ativo/.test(sit);
        desenhar(topo("Ajustes", true) + '<div class="colunas"><div class="col col-opc"><div class="rolagem">' + html + "</div></div>" +
            '<div class="col tabela" style="flex:1"><h3>Informações da conta</h3>' +
            linha("Situação", '<b class="' + (ativo ? "verde" : "") + '">' + h(sit) + "</b>") +
            linha("Usuário", "<b>" + h(S.sess.u) + "</b>") +
            linha("Servidor", "<b>" + h(S.sess.modo === "cliente" ? S.sess.nome : S.sess.url) + "</b>") +
            (S.info && S.info.max_connections ? linha("Telas simultâneas", "<b>" + h(S.info.max_connections) + "</b>") : "") +
            "<h3>Informações do aparelho</h3>" +
            linha("Código da TV", "<b>" + h(S.codigo) + "</b>") +
            linha("Aparelho", "<b>" + h(aparelho()) + "</b>") +
            linha("Versão do app", "<b>" + VERSAO + "</b>") + "</div></div>");
        atualizarRelogio();
        pronto("opc");
    };
    function linha(a, b) { return '<div class="linha"><span>' + h(a) + "</span>" + b + "</div>"; }
    function trocarPin() {
        pedirPin("Digite o PIN atual", function () {
            setTimeout(function () {
                pedirPin("Digite o novo PIN", function (novo) { store.set("pin", novo); toast("PIN trocado"); }, true);
            }, 50);
        });
    }

    /* ------------------------------------------------------------------ */
    /* Teclas                                                              */
    /* ------------------------------------------------------------------ */
    var TECLAS = {
        37: "esq", 38: "cima", 39: "dir", 40: "baixo", 13: "ok",
        8: "voltar", 27: "voltar", 461: "voltar", 10009: "voltar", 4: "voltar",
        33: "chmais", 34: "chmenos", 427: "chmais", 428: "chmenos",
        415: "play", 19: "play", 179: "play", 412: "rew", 417: "ff", 405: "amarelo", 404: "verde"
    };
    function aoTeclar(ev) {
        var k = TECLAS[ev.keyCode];
        if (!k) { return; }
        var alvo = ev.target;
        if (alvo && alvo.tagName === "INPUT" && doc.activeElement === alvo) {
            if (k === "ok") {
                ev.preventDefault();
                alvo.blur();
                var fnc = S.acoes[alvo.getAttribute("data-a")];
                if (fnc) { fnc(alvo); return; }
                var prox = elementos(S.zona), i = indiceDe(prox, alvo);
                if (prox[i + 1]) { focar(prox[i + 1]); }
                return;
            }
            if (k === "voltar" && ev.keyCode === 8) { return; }
            if (k === "esq" || k === "dir") { return; }
            alvo.blur();
        }
        ev.preventDefault();
        if (k === "voltar") { pedirVoltar(); return; }
        if (S.cheio && teclaPlayer(k)) { return; }
        if (k === "amarelo" && S.tela === "tv" && S.zona === "lista") {
            var c = S.tv.canais[S.idx.lista];
            if (c) { var on = alternarFav({ t: "c", id: c.stream_id, nome: c.name, img: c.stream_icon }); var est = S.focado.querySelector(".estrela"); if (est) { est.className = "estrela" + (on ? " on" : ""); est.innerHTML = on ? IC.estrela : IC.estrelaVazia; } }
            return;
        }
        if (k === "esq" || k === "dir" || k === "cima" || k === "baixo") { mover(k); return; }
        if (k === "ok") { ativar(); }
    }

    /* Mouse / Magic Remote */
    function aoClicar(ev) {
        var e = ev.target;
        while (e && e !== doc.body) {
            if (e.getAttribute && e.getAttribute("data-clique") === "voltar") { pedirVoltar(); return; }
            if (/\bf\b/.test(e.className || "")) { focar(e); ativar(); return; }
            e = e.parentNode;
        }
        if (S.cheio) { mostrarOsd(); }
    }
    function aoPassar(ev) {
        var e = ev.target;
        while (e && e !== doc.body) {
            if (/\bf\b/.test(e.className || "")) { if (e !== S.focado) { focar(e); } return; }
            e = e.parentNode;
        }
    }

    /* ------------------------------------------------------------------ */
    /* Início do app                                                       */
    /* ------------------------------------------------------------------ */
    function iniciar() {
        codigoTV();
        doc.addEventListener("keydown", aoTeclar, false);
        doc.addEventListener("click", aoClicar, false);
        doc.addEventListener("mouseover", aoPassar, false);
        global.addEventListener("resize", posicionarPrevia, false);
        global.addEventListener("popstate", aoVoltarHistorico, false);
        armarHistorico();
        setInterval(atualizarRelogio, 20000);
        desenhar(topo() + '<div class="caixa" style="text-align:center"><h2>CatPlay</h2><p>Carregando...</p></div>');
        carregarConfig(function () {
            S.sess = store.get("sess", null);
            if (!S.sess) { abrir("login"); return; }
            atualizarConta(function () {
                if (!S.sess) { abrir("login"); return; }
                abrir(bloqueadoPorTeste() ? "ativacao" : "inicio");
            });
        });
    }

    if (typeof module !== "undefined" && module.exports) {
        module.exports = { S: S, iniciar: iniciar, aoTeclar: aoTeclar, TECLAS: TECLAS, normalizarDns: normalizarDns, gerarCodigo: gerarCodigo };
    }
    if (doc && doc.addEventListener && !global.CATPLAY_TESTE) {
        if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", iniciar, false); } else { iniciar(); }
    }
})(typeof window !== "undefined" ? window : this);
