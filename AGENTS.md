# AGENTS.md

Static, offline-first catalogue of 968 motion-UI prompt cards. No runtime framework, no bundler,
no CDN. Tooling is plain Node 18+; there is **no `package.json` and no dependencies** — do not run
`npm install`. Python scripts use the standard library only.

## Commands (run from repo root)

```bash
node scripts/build.js
node scripts/audit-catalog.js
node scripts/verify-assets.js
node --test scripts/tests/*.test.js
```

- Order matters: `build.js` must run before `verify-assets.js` (it reads the generated
  `data/catalog-meta.json`).
- Tests are hermetic and use `scripts/tests/fixtures/`; no network or cached downloads needed.
- Run one suite with `node --test scripts/tests/build-sort.test.js`.
- Preview locally with `python -m http.server 8000`. `file://` breaks the catalogue because
  `fetch()` is blocked.
- If `node` is unavailable, install Node 18+; there is no other toolchain to set up.

## Data: edit sources, never generated files

- Source records: `data/ms_prompts_merged.json` (metadata) and `data/ms_prompts_with_text.json`
  (prompt bodies). A card is two records sharing the same `id`, plus a preview in
  `assets/previews/` or `assets/community/`.
- Generated and committed — **never hand-edit**: `index.html`, `data/catalog-lite.json`,
  `data/catalog-meta.json`, `data/catalog-text-index.json`, `data/*.json.gz`,
  `data/catalog-text/*.txt`.
- `ms_template.html` is the HTML/CSS shell; `ms_script.js` is hand-written client JS. After changing
  either, run `build.js` and commit the regenerated `index.html`.
- `BUILD_STAMP` is duplicated: `scripts/build.js` and two hardcoded cache-busting query strings in
  `ms_script.js` (`?v=…`). Bump all three together when client assets change, or browsers serve stale JS.
- `data/catalog-details.json` is not produced by `build.js`; it is maintained by
  `scripts/cleanup-cards.js` and read lazily by the client.

## Build invariants (enforced by build/audit)

- Every published card needs an existing local preview **and** a non-empty body. Prompt minimum
  length is 200 chars, or 100 for `source_kind: "community"`.
- Preview files must exist and stay under 24 MiB; ids are unique; no orphan files may remain in
  `assets/previews/` or `assets/community/`.
- The build is deterministic: an unchanged tree reruns byte-identically. `.gitattributes` forces
  LF; do not reformat generated JSON.
- `build.js` orders cards by `sort_order` only (stable tie-break by source order). Despite comments
  in `build.js`/`audit-catalog.js`, `data/recipe_pack.json` no longer exists; the recipe pack was
  removed in 1.8.0.

## Architecture

- `index.html` loads `ms_script.js`, which fetches `data/catalog-lite.json` (counters) and
  `data/catalog-meta.json` (cards). Prompt bodies are lazy-loaded through
  `data/catalog-text-index.json` → `data/catalog-text/<sanitized-id>.txt`; previews come from
  `assets/previews/`.
- `scripts/lib/catalog-utils.js` holds prompt extraction, hashing, asset detection, audit rules, and
  import helpers. `scripts/import-community.js` is exercised only by tests/fixtures.
- `archive/` is gitignored and not part of the build.

## Deploy

- GitHub Pages auto-deploys only on a push to `main` (`.github/workflows/pages.yml`); other branches
  deploy nothing.
- Cloudflare Pages (`wrangler.toml`, `deploy/*.ps1`) is deployed from PowerShell. Production uses
  `-Branch master`; any other branch name yields only a preview URL.
- Deployed output is the repo root: `wrangler.toml` sets `pages_build_output_dir = "."`.
