/* Intermediário do CatPlay Lite (Cloudflare Worker, plano gratuito).
   Motivo: a página do CatPlay é HTTPS (GitHub Pages) e os servidores são HTTP.
   A TV bloqueia essa mistura; o Worker faz a ponte e libera o acesso (CORS).
   Só repassa chamadas para /player_api.php (nada de vídeo, nada de outros sites). */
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
        const alvo = new URL(request.url).searchParams.get("u");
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
            resp = await fetch(url.toString(), { headers: { "User-Agent": "CatPlayLite-MSX" } });
        } catch (e) {
            return new Response("servidor fora do ar", { status: 502, headers: cors });
        }
        const h = new Headers(cors);
        h.set("Content-Type", resp.headers.get("Content-Type") || "application/json");
        h.set("Cache-Control", "no-store");
        return new Response(resp.body, { status: resp.status, headers: h });
    }
};
