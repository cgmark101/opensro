// Cloudflare Worker: serves the built client and proxies same-origin game
// routes to the official OpenSRO service so the PWA needs no CORS exceptions.
const UPSTREAM = "https://opensro.online";
const PROXY = ["/api/", "/assets/", "/hd/", "/catalogue/"];
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (PROXY.some((p) => url.pathname.startsWith(p))) {
      const target = new URL(url.pathname + url.search, UPSTREAM);
      return fetch(new Request(target, request));
    }
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    if (url.pathname.startsWith("/app-assets/")) headers.set("cache-control", "public, max-age=31536000, immutable");
    else if (["/", "/index.html", "/manifest.webmanifest", "/sw.js"].includes(url.pathname)) headers.set("cache-control", "no-cache");
    return new Response(res.body, { status: res.status, headers });
  },
};
