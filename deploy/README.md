# Deployment runbook

This host already runs nginx on ports 80/443 for several sites. Do **not** start Caddy;
the public entrypoint is the host nginx, and the MCP container is bound to loopback only.

## What runs where

| Piece | Location | Port |
|---|---|---|
| Static site | `/home/Winter-MotionSites/public` | nginx 80/443 |
| MCP tutorial | `/home/Winter-MotionSites/public/mcp/` | nginx 80/443 |
| MCP container | `motionsites-mcp` | `127.0.0.1:13000` → container 3000 |

## Build the static site

```bash
cd /home/Winter-MotionSites
node scripts/build.js
node scripts/stage-public.js
```

`stage-public.js` writes `public/` from an allow-list. Never point nginx at the repository
root: it contains `.git`, `mcp/PRD.md`, tests and deployment scripts.

## Run the MCP container

```bash
cd /home/Winter-MotionSites
docker compose up -d --build
curl -fsS http://127.0.0.1:13000/healthz
```

`CATALOG_VERSION` is optional. Set it to the git SHA for traceable responses:

```bash
CATALOG_VERSION=$(git rev-parse --short HEAD) docker compose up -d
```

## Install nginx

The template is `deploy/nginx-wintertool.conf`. It expects a certificate at:

```text
/etc/nginx/ssl/wintertool.bond.pem
/etc/nginx/ssl/wintertool.bond.key
```

Cloudflare is already proxying `wintertool.bond` and `mcp.wintertool.bond`. Use a
Cloudflare Origin Certificate covering `wintertool.bond` and `*.wintertool.bond`, with
Cloudflare SSL/TLS mode **Full (strict)**. If the origin has no cert for these hostnames,
Cloudflare returns **525**.

```bash
sudo mkdir -p /etc/nginx/ssl
# Save the Origin Certificate and private key at the two paths above.
# Never paste a private key into chat, a commit, or a ticket.
sudo chmod 600 /etc/nginx/ssl/wintertool.bond.key
sudo cp deploy/nginx-wintertool.conf /etc/nginx/sites-available/wintertool.conf
sudo ln -sfn /etc/nginx/sites-available/wintertool.conf /etc/nginx/sites-enabled/wintertool.conf
sudo nginx -t
sudo systemctl reload nginx
```

The config serve `/home/Winter-MotionSites/public`. It also adds:

- `/assets/*`: one-year immutable cache
- `/data/*`, `/mcp/`, HTML: no-cache
- `www` → apex redirect
- `mcp.wintertool.bond` → `127.0.0.1:13000` with proxy buffering off and long timeouts

## Verify

```bash
curl -fsSI https://wintertool.bond/
curl -fsSI https://wintertool.bond/mcp/
curl -fsS  https://mcp.wintertool.bond/healthz
```

Test the MCP handshake from a real client, or with the SDK smoke test:

```bash
cd mcp
npm test
```

## Update

```bash
cd /home/Winter-MotionSites
git pull --ff-only
node scripts/build.js
node scripts/stage-public.js
docker compose up -d --build
sudo nginx -t && sudo systemctl reload nginx
```

Rollback the MCP image by setting `MCP_IMAGE` in `.env` to the previous SHA tag and
running `docker compose up -d`.

## Notes

- Cloudflare caches `/assets/*` if a Cache Rule is added; cache misses still use the VPS.
- The MCP container is read-only, non-root and limited to 512 MB RAM / 1 CPU.
- Do not map host port 3000: another container (`flec_blog`) already owns it.
