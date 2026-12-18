// Cloudflare Worker: serves the built client and proxies same-origin game
// routes to the official OpenSRO service so the PWA needs no CORS exceptions.
// The Agent only allows its own origin (SRO_AGENT_ALLOWED_ORIGINS), so the
// proxy presents the official Origin/Referer upstream and rewrites any
// Set-Cookie domain back to this origin, otherwise login hangs at
// "Requesting user confirmation..." with a 403 origin refusal.
const UPSTREAM = "https://opensro.online";
const PROXY = ["/api/", "/assets/", "/hd/", "/catalogue/"];
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (PROXY.some((p) => url.pathname.startsWith(p))) {
      const target = new URL(url.pathname + url.search, UPSTREAM);
      const headers = new Headers(request.headers);
      headers.set("origin", UPSTREAM);
      headers.set("referer", UPSTREAM + "/play");
      headers.delete("host");
      const upstream = await fetch(new Request(target, {
        method: request.method,
        headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
        redirect: "manual",
      }));
      const out = new Headers(upstream.headers);
      const cookies = typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie() : [];
      if (cookies.length) {
        out.delete("set-cookie");
        for (const c of cookies) {
          out.append("set-cookie", c.replace(/;\s*domain=[^;]*/gi, ""));
        }
      }
      return new Response(upstream.body, { status: upstream.status, headers: out });
    }
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    if (url.pathname.startsWith("/app-assets/")) headers.set("cache-control", "public, max-age=31536000, immutable");
    else if (["/", "/index.html", "/manifest.webmanifest", "/sw.js"].includes(url.pathname)) headers.set("cache-control", "no-cache");
    return new Response(res.body, { status: res.status, headers });
  },
};
