# AGENTS.md

Static, offline-first catalogue of 968 motion-UI prompt cards. No runtime framework, no bundler,
no CDN. The build/audit/verify pipeline is plain Node 18+; there is **no `package.json`, no
dependency install, and no lint/typecheck step** — do not run `npm install` or invent npm scripts.

## Commands (run from repo root)

```bash
node scripts/build.js
node scripts/audit-catalog.js
node scripts/verify-assets.js
node --test scripts/tests/*.test.js
```

- Order matters: `build.js` must run before `verify-assets.js` (it reads generated
  `data/catalog-meta.json`) and before the test suite (`superdesign-cards.test.js` reads the same
  generated file).
- Tests need no network or cached downloads; importer tests use `scripts/tests/fixtures/`.
  Run one suite with `node --test scripts/tests/catalog-audit.test.js`.
- Preview locally with `python3 -m http.server 8000`. `file://` breaks the catalogue because
  `fetch()` is blocked.
- Optional Python helpers are not part of the core workflow: `convert_preview.py` and
  `repair_blank_previews.py` need Pillow; `render_previews.py`, `verify_previews.py` and
  `verify_live_sample.py` need Playwright.

## Data: edit sources, never generated files

- Source records: `data/ms_prompts_merged.json` (metadata), `data/ms_prompts_with_text.json`
  (prompt bodies), and `data/catalog_sources.json` (allowed community `source_id` values). A card is
  two records sharing the same `id`, plus a preview in `assets/previews/` or `assets/community/`.
- Generated and committed — **never hand-edit**: `index.html`, `data/catalog-lite.json`,
  `data/catalog-meta.json`, `data/catalog-text-index.json`, `data/*.json.gz`,
  `data/catalog-text/*.txt`.
- `ms_template.html` is the HTML/CSS shell; `ms_script.js` is hand-written client JS. After changing
  either or any source record, run `build.js` and commit the regenerated `index.html`/data files.
- `BUILD_STAMP` is duplicated in three places: `scripts/build.js` and two literals in
  `ms_script.js` (`fetchJSON` and `loadPromptText`). Bump all three together when changing
  `ms_script.js` or forcing a data refresh, or browsers serve stale JS/data. Font URLs have their own
  `?v=2` in `ms_template.html`.
- `data/catalog-details.json` is not produced by `build.js`; it is maintained by
  `scripts/cleanup-cards.js` and read lazily by the client.

## Build invariants and traps

- Every published card needs an existing local preview **and** a non-empty body. Prompt minimum
  length is 200 chars, or 100 for `source_kind: "community"`.
- `build.js` **drops** metadata records with no preview or body after a warning and still exits 0;
  a body with no metadata record is silently ignored. `audit-catalog.js` does not fail when a
  metadata record has no matching prompt record (it only prints `missingBodies=N`). After adding a
  card, confirm `Records=` increased and audit prints `missingBodies=0`.
- Community records with a `source_id` must reference an entry in `data/catalog_sources.json`, or
  audit fails with `missing-source`.
- Preview files must exist, be at least 2 KB, match their extension's magic bytes, and stay under
  24 MiB; ids are unique; no orphan files may remain in `assets/previews/` or `assets/community/`.
- The build is deterministic: an unchanged tree reruns byte-identically. `.gitattributes` forces
  LF; do not reformat generated JSON.
- `build.js` orders cards by `sort_order` only (stable tie-break by source order). Despite comments
  in `build.js`/`audit-catalog.js`, `data/recipe_pack.json` no longer exists; the recipe pack was
  removed in 1.8.0.
- `scripts/tests/build-sort.test.js` tests `catalog-utils.sortCatalog` (video-first), which
  `build.js` does **not** use. Passing it does not validate published order.

## Architecture

- `index.html` loads `ms_script.js`, which fetches `data/catalog-lite.json` (counters) and
  `data/catalog-meta.json` (cards). Prompt bodies are lazy-loaded through
  `data/catalog-text-index.json` → `data/catalog-text/<sanitized-id>.txt`; previews come from
  `assets/previews/` and `assets/community/`. `data/catalog-details.json` is fetched on demand.
- `scripts/lib/catalog-utils.js` holds prompt extraction, hashing, asset detection, audit rules, and
  import helpers. `scripts/import-community.js` is exercised only by tests/fixtures.
- `archive/` and `sources/` are gitignored research/scratch directories, not build inputs.

## Deploy

- GitHub Pages auto-deploys only on a push to `main` (`.github/workflows/pages.yml`); other branches
  deploy nothing. The workflow uploads the repo root as-is — it does **not** build or test — so
  generated files must be committed before pushing.
- Cloudflare Pages (`wrangler.toml`, `deploy/*.ps1`) is deployed from PowerShell. Production uses
  `-Branch master`; any other branch name yields only a preview URL. The helpers are
  Windows-oriented, so don't expect them to run in this Linux environment.
- Deployed output is the repo root: `wrangler.toml` sets `pages_build_output_dir = "."`.
