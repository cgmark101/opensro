# OpenSRO PWA on Cloudflare

Serves the patched `apps/client-next` build as an installable, fullscreen
mobile PWA and proxies `/api`, `/assets`, `/hd`, `/catalogue` to the official
OpenSRO service. Downloaded game assets are cached on the phone by the
client's verified-pack cache plus `public/sw.js`; they are not re-downloaded.

Workers Builds (from the fork): root directory `deploy/cloudflare-pwa`,
build command `cd ../.. && corepack enable && pnpm install --frozen-lockfile && pnpm --filter @opensro/client-next build`
(check the client package name in apps/client-next/package.json),
deploy command `npx wrangler deploy`.
