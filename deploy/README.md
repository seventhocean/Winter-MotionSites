# Deployment runbook

Architecture:

```text
https://wintertool.bond/          → GitHub Pages
https://wintertool.bond/mcp/      → GitHub Pages (static tutorial)
https://mcp.wintertool.bond/mcp   → current VPS (MCP container)
```

`deploy/github-pages.md` is the step-by-step GitHub + Cloudflare cutover guide.

## Static site: GitHub Pages

The Pages workflow builds the public artifact, not the repository root:

```text
.github/workflows/pages.yml
  node scripts/build.js
  node scripts/stage-public.js
  upload public/ → GitHub Pages
```

This keeps `mcp/` source, tests and deployment files out of the public site.

For a local preview:

```bash
node scripts/build.js
node scripts/stage-public.js
python3 -m http.server 8000 --directory public
```

`public/` is ignored by git.

## MCP: current VPS

Only the MCP container runs here:

```bash
cd /home/Winter-MotionSites
docker compose up -d --build
curl -fsS http://127.0.0.1:13000/healthz
```

Set a traceable data version when deploying:

```bash
CATALOG_VERSION=$(git rev-parse --short HEAD) docker compose up -d
```

`docker-compose.yml` binds MCP to `127.0.0.1:13000`; port 3000 is already used by
another local container.

## MCP nginx

After the Cloudflare DNS cutover, install the MCP-only site:

```bash
sudo cp deploy/nginx-mcp.conf /etc/nginx/sites-available/wintertool-mcp.conf
sudo ln -sfn /etc/nginx/sites-available/wintertool-mcp.conf /etc/nginx/sites-enabled/wintertool-mcp.conf
sudo rm -f /etc/nginx/sites-enabled/wintertool.conf
sudo nginx -t
sudo systemctl reload nginx
```

The config expects the Cloudflare Origin Certificate at:

```text
/etc/nginx/ssl/wintertool.bond.pem
/etc/nginx/ssl/wintertool.bond.key
```

Keep the private key at mode `600`; never commit it or paste it into chat.

Cloudflare SSL/TLS must be **Full (strict)**. If it is not, Cloudflare returns 525.

## Verify

```bash
curl -fsSI https://wintertool.bond/
curl -fsSI https://wintertool.bond/mcp/
curl -fsS  https://mcp.wintertool.bond/healthz
```

## Rollback

If GitHub Pages is unavailable:

1. Point Cloudflare `@` and `www` back to the VPS.
2. Re-enable the old static nginx site.
3. Reload nginx.

MCP is independent and does not need to change.
