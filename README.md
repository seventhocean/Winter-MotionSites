# MotionSites Prompts

**995 motion-driven UI prompt cards — each with a local preview and the complete prompt.**

[Live catalogue](https://wintertool.bond/) · [MCP setup](https://wintertool.bond/mcp/) · [Handover](HANDOVER.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

MotionSites Prompts is a curated, self-contained catalogue of landing pages, hero sections,
dashboards, pricing pages, portfolios and 3D showcases. Browse the visual reference, open a card,
copy the prompt, or export it as Markdown. No account, no tracking, and no external CDN at runtime.

## 中文简介

MotionSites Prompts 是一个离线优先的动效 UI 提示词资料库，收录 **995** 个落地页、Hero、仪表盘、
定价页、作品集与 3D 展示案例。每张卡片都包含**本地预览**和**完整提示词**，支持按分类、类型、来源
和媒体格式筛选（`⌘K` 命令面板），提供放映 / 印相 / 索引三种视图、复制提示词、导出 Markdown、
明暗两套主题、中英双语界面和全键盘操作。

整个站点是纯静态页面：无后端、无登录、无第三方追踪，运行时不依赖外部 CDN。

---

## Catalog at a glance

| | |
|---|---|
| Cards | **995** |
| Complete prompts | **995** — every card has a readable body |
| Image previews | **871** (webp / png / jpg) |
| Video previews | **124** (mp4 loops) |
| Categories | **60** |
| Card types | **31** |
| Source tracks | **515** MotionSites · **480** Community |
| Local media | **~153 MB**, served from this repository |
| Runtime dependencies | **0** |

## Highlights

- **Complete by default** — every card ships with a local preview and a full, paste-ready prompt.
  There are no preview-only or login-gated cards in the published catalogue.
- **Local-first media** — previews and fonts are stored in `assets/`, so the catalogue never depends
  on an external image host, font CDN or API at runtime.
- **Fast browsing** — metadata loads once; prompt bodies are lazy-loaded per card; preview media is
  loaded only when needed.
- **Search and filters** — press `/` or `⌘K` for the command palette: search titles, descriptions,
  prompts and tags, and filter by category, type, source (MotionSites / Community) and media format.
- **Three views** — *Reel* (one scene at a time), *Sheet* (contact sheet of every preview) and
  *Index* (a sortable table with no imagery, for finding a specific card among 995).
- **Prompt workflow** — open a scene to read the complete prompt with line numbers and section
  anchors, copy it to the clipboard, or export it as a Markdown file. Every scene has its own
  shareable URL (`#p/<id>`).
- **Keyboard friendly** — `/` or `⌘K` search, `1` `2` `3` switch views, `←` `→` flip through scenes,
  `C` copies the prompt, `P` toggles the prompt sheet, `T` switches theme, `Esc` closes.
- **Two themes** — a dark "darkroom" default and a light "paper" mode, remembered per browser.
- **Bilingual UI** — 中文 / English, switchable at runtime.
- **Static by design** — plain HTML, CSS and JavaScript. No framework, no bundler, no database.

---

## Quick start

Requirements: a static file server. Python 3 is enough; nothing needs to be installed.

```bash
git clone git@github.com:seventhocean/Winter-MotionSites.git
cd Winter-MotionSites
python3 -m http.server 8000
```

Open <http://localhost:8000>.

> Opening `index.html` directly through `file://` renders the shell, but the browser blocks `fetch()`,
> so the catalogue will not load. Use a local server.

---

## How it works

```text
index.html
└── ms_script.js
    ├── data/catalog-lite.json          counters and category totals
    ├── data/catalog-meta.json          one record per card (metadata)
    ├── data/catalog-text-index.json    id → prompt text path
    ├── data/catalog-text/<id>.txt      prompt body, loaded when a card opens
    └── assets/previews/<id>.*          local preview, loaded lazily
```

There is no backend. The page fetches static JSON, renders the catalogue, and requests a single prompt
body when a scene is opened.

### Data model

A published card is made of three things:

1. a metadata record in `data/ms_prompts_merged.json`;
2. a prompt body in `data/ms_prompts_with_text.json` with the **same `id`**;
3. a preview in `assets/previews/` or `assets/community/`.

The build joins the two records, writes the per-card text files and JSON indexes, and refuses to
publish a card that is missing a preview or a prompt body.

### Generated files

Do not edit these by hand:

- `index.html`
- `data/catalog-lite.json`, `data/catalog-meta.json`, `data/catalog-text-index.json`
- `data/catalog-text/*.txt`
- `data/*.json.gz`

Edit the source records, `ms_template.html` or `ms_script.js`, then rebuild.

---

## Repository layout

```text
.
├── index.html                 Generated page — do not edit
├── ms_template.html           HTML shell and CSS
├── ms_script.js               Client-side catalogue, views, routing and command palette
├── data/
│   ├── ms_prompts_merged.json    Source metadata
│   ├── ms_prompts_with_text.json Source prompt bodies
│   ├── catalog-*.json            Generated indexes
│   └── catalog-text/             One .txt per card
├── assets/
│   ├── previews/              Local preview media
│   ├── community/             Community preview media
│   └── fonts/                 Self-hosted woff2 subsets
├── scripts/                   Build, audit, verification and tests
├── deploy/                    GitHub Pages + MCP/VPS deployment docs
├── _headers                   Cache and security headers (host deployments)
├── _redirects                 Host-level redirects
└── wrangler.toml              Cloudflare Pages configuration
```

---

## Build and verify

Node 18+ is required for the build. There is **no `package.json` and no dependency install step**.

```bash
node scripts/build.js           # data/*.json + index.html
node scripts/audit-catalog.js   # counts, bodies, assets, orphans
node scripts/verify-assets.js   # exists, size and magic bytes for every preview
node --test scripts/tests/*.test.js
```

Run `build.js` before `verify-assets.js`; the latter reads the generated `data/catalog-meta.json`.

The build is deterministic: an unchanged tree produces byte-identical output. `build.js` also
enforces the core invariants — unique ids, an existing local preview, a non-empty prompt body,
matching counters and no orphaned preview files.

## Add a card

1. Add a 1280×800 cover at `assets/previews/<id>.webp` (community cards may live under
   `assets/community/`).
2. Append the metadata record to `data/ms_prompts_merged.json`.
3. Append the prompt body to `data/ms_prompts_with_text.json` with the same `id`.
4. Rebuild, audit and verify:

   ```bash
   node scripts/build.js
   node scripts/audit-catalog.js
   node scripts/verify-assets.js
   node --test scripts/tests/*.test.js
   ```

5. Commit the source records, the preview and the regenerated `index.html` / data files.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full card schema and quality bar.

---

## MCP server

`mcp/` contains a read-only MCP server for AI clients. It is a separate Node 20+ package
with its own `package.json`; the root static build remains dependency-free.

```bash
cd mcp
npm ci
npm test
npm run eval                 # retrieval quality gate (recall@10 / nDCG@10)
npm run annotate -- --dry-run  # Reference annotation plan (needs VISION_* to run)
PORT=3100 npm start   # port 3000 is occupied by another local container
```

The remote endpoint is `https://mcp.wintertool.bond/mcp`. Deploy with
`./scripts/release-mcp.sh`. The main site serves the setup guide at `/mcp/`. See
[`mcp/PRD.md`](mcp/PRD.md) for the product contract and
[`deploy/github-pages.md`](deploy/github-pages.md) for the GitHub + Cloudflare cutover.

## Deploy

Current production:

| Component | URL | Host |
|---|---|---|
| Catalogue | `https://wintertool.bond/` | GitHub Pages |
| MCP tutorial | `https://wintertool.bond/mcp/` | GitHub Pages |
| MCP API | `https://mcp.wintertool.bond/mcp` | Current VPS |

### GitHub Pages

The workflow builds `public/` and uploads only that artifact, so MCP source, tests and deploy
files are not published. Pushes to `main` deploy automatically through
[`.github/workflows/pages.yml`](.github/workflows/pages.yml).

The custom domain is `wintertool.bond`; `CNAME` is committed and `Enforce HTTPS` is enabled.
The legacy `seventhocean.github.io/Winter-MotionSites/` URL redirects to the custom domain.

### MCP VPS

Only the MCP container runs on the VPS. It binds to `127.0.0.1:13000`; the host nginx exposes
`mcp.wintertool.bond`. See [`deploy/README.md`](deploy/README.md) for the runbook and
[`deploy/github-pages.md`](deploy/github-pages.md) for the DNS/cutover steps.

GitHub Pages manages caching for the Pages deployment. `_headers` only applies to host-based
deployments (for example a self-hosted nginx mirror). The Wrangler/Cloudflare Pages helpers under
`deploy/` are legacy and are not used in production.

---

## Live verification

Optional smoke test against a deployed site (requires Playwright):

```bash
python3 -m pip install playwright
python3 -m playwright install chromium
python3 scripts/verify_live_sample.py --base https://wintertool.bond/ --n 40
```

It samples previews across the catalogue, decodes each one in a fresh browser context and reports
broken assets separately from slow network responses.

---

## License

[MIT](LICENSE) for the code and the catalogue structure. Every listed resource keeps its own author's
rights; prompts and previews remain the property of their respective creators.
