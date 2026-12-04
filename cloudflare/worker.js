/* CatPlay Lite – Cloudflare Worker (plano gratuito).
   1) /tv/...  : entrega o app (copiado do GitHub Pages) em HTTP e HTTPS. Em HTTP a TV pode
                 tocar vídeo e falar com servidores HTTP sem bloqueio.
   2) /?u=...  : intermediário só para chamadas /player_api.php (login e listas). Vídeo não passa aqui. */
const ORIGEM = "https://sticknowtv.github.io";

export default {
    async fetch(request) {
        const cors = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "*"
        };
        if (request.method === "OPTIONS") {
            return new Response(null, { headers: cors });
        }
        const pedido = new URL(request.url);

        // 1) App
        if (pedido.pathname === "/tv") {
            return Response.redirect(pedido.origin + "/tv/", 302);
        }
        if (pedido.pathname.startsWith("/tv/")) {
            let caminho = pedido.pathname;
            if (caminho.endsWith("/")) { caminho += "index.html"; }
            const resp = await fetch(ORIGEM + caminho, { cf: { cacheTtl: 60 } });
            const h = new Headers(cors);
            h.set("Content-Type", resp.headers.get("Content-Type") || "text/html; charset=utf-8");
            h.set("Cache-Control", caminho.endsWith(".png") ? "public, max-age=3600" : "no-cache");
            return new Response(resp.body, { status: resp.status, headers: h });
        }

        // 2) Intermediário da API
        const alvo = pedido.searchParams.get("u");
        let url;
        try {
            url = new URL(alvo);
        } catch (e) {
            return new Response("url invalida", { status: 400, headers: cors });
        }
        if (!/^https?:$/.test(url.protocol) || !/\/player_api\.php$/i.test(url.pathname)) {
            return new Response("bloqueado", { status: 403, headers: cors });
        }
        let resp;
        try {
            resp = await fetch(url.toString(), { headers: { "User-Agent": "CatPlayLite" } });
        } catch (e) {
            return new Response("servidor fora do ar", { status: 502, headers: cors });
        }
        const h = new Headers(cors);
        h.set("Content-Type", resp.headers.get("Content-Type") || "application/json");
        h.set("Cache-Control", "no-store");
        return new Response(resp.body, { status: resp.status, headers: h });
    }
};
