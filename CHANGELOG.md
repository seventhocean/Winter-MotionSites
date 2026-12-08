# Changelog

All notable changes to this project.

## [2.4.0] — 2026-12-08

From an external review of the homepage:

- **Hero copy** names the product in the first line again: “995 个动效页面，附完整复刻提示词。” /
  “995 motion pages, prompts included.” The previous line said “做法”, which left both *motion* and
  *prompt* out of the headline. The lede now mentions MCP, and the trust line is “免费开放 · 无需登录 ·
  支持 MCP 直连” — the old “全部离线可用” was wrong: there is no service worker, the catalogue is
  fetched as JSON on load.
- **MCP strip title** takes the card count from the data instead of a hardcoded number.
- **Screening room**: the top bar is now an opaque bar with a hairline instead of a gradient over the
  preview; the metadata shows the card `ID` and the footer has a “复制 MCP 引用” button that copies
  `get_card("<id>")`; section-anchor labels are stripped of Markdown punctuation.
- **View switching** from the hero scrolls to the catalogue, so the switch is visible.
- **Catalogue bar**: a “仅看视频” toggle, and the chapter chips fade at the right edge when they
  scroll sideways.
- **Titles** stored all lowercase are displayed in Title Case; titles that already carry intentional
  casing are left alone.
- Stronger vignette behind the hero copy. Fonts move to `?v=5`.

## [2.3.0] — 2026-12-08

- Catalogue grows to **995 cards** (515 MotionSites · 480 Community) by adding 27 complete
  MotionSites prompts that were missing from the scrape, recovered from the July
  `motionsites-prompts-html` snapshot. Includes Yacht Club, Shamoni, Nike Premium Landing,
  Investor Deck, Loader Animation, Social Media Posts and the ClearInvoice/Datacore/Synapse heroes.
- Previews for the 27 cards were re-captured from the live catalogue and converted to animated
  WebP (640px, quality 55), adding ~22 MB instead of the ~167 MB of source GIFs. Thumbnails were
  regenerated for the hero wall.
- Counts updated across the site, MCP server/tests and docs: 995 total, 871 images, 124 videos,
  515 MotionSites. `BUILD_STAMP` is now `20261208v2`.

## [2.2.0] — 2026-12-08

- **Hero copy** now states the product, not the mechanism: “968 个页面，和它们的做法。” /
  “968 pages, each with its prompt.” The old line led with the internal numbering scheme and the
  old lede read like a README (“no login, no tracking”). The trust facts moved to a quiet line
  under the CTA.
- Adds `scripts/build-cjk-subset.js` so the Chinese serif subset can be regenerated when the zh-CN
  copy gains new characters (184 glyphs, 34 KB per weight). `fonts.css` is now `?v=4`.

## [2.1.0] — 2026-12-08

- **Hero backdrop** is now a wall of real catalogue tiles drifting in alternating directions, with
  the current scene's preview in a sharp frame beside the headline. Previews are 640–1280px wide
  (videos are ~480p), so nothing is shown full-bleed any more. Adds `assets/thumbs/` (868 tiles,
  240×150, 2.4 MB) and `scripts/build_thumbs.py`.
- **Sheet captions** are always visible: number + category on one line, title below. Titles used to
  be hidden until hover, which made the contact sheet hard to scan.
- **Chapter chips** — the eight biggest categories sit above the grid for one-click filtering.
- **MCP** is a bordered button in the top bar plus a full-width strip between the contents and the
  catalogue.

## [2.0.0] — 2026-12-07

Frontend rebuilt as a gallery instead of a filter panel:

- **Hero reel** — a live preview behind an editorial headline, with a numbered table of contents
  (`01 Hero Section … 08 Portfolio`, plus the remaining 54 categories).
- **Three views** — *Reel* (one scene at a time), *Sheet* (contact sheet, no card chrome) and
  *Index* (sortable table, no imagery).
- **Command palette** — `/` or `⌘K` holds search and every filter; 62 categories and 33 types
  collapse to their head with an expander.
- **Screening room** — the modal is gone. A scene is a full-screen view with a blurred backdrop, a
  prompt sheet with line numbers, section anchors and a character/token count, keyboard flipping
  (`←` `→`), and its own URL (`#p/<id>`); `#c/<category>` filters by category.
- **Two themes** — dark "darkroom" default and light "paper" mode (`T`), persisted in `localStorage`.
- **Type and identity** — every card carries a stable `001`–`968` number; raw `type` slugs are
  normalised and labelled (`Mobile`/`mobile`, `component`/`components` now group together).
- **Fixed** — the media filter relied on `local_kind`, which is missing on 54 records (50 of them
  videos), so "video" under-counted by 50. Kind is now derived from the preview extension.
- **Fonts** — added a 159-glyph Noto Serif SC subset (400/600, ~30 KB each) so Chinese display
  headlines are serif on Windows and Linux too; `fonts.css` is now `?v=3`.
- `site/mcp/index.html` was re-skinned to the same tokens and follows `ms.theme`.

## [1.8.0] — 2026-11-25

- Catalogue at **968 resources**, every card with a preview and a complete prompt.
- Free-tier resources completed: 344 of 354 public rows carry both a preview and a body; the remaining 10
  publish no preview at all.
- Removed the recipe pack, the track band and every preview-only card, so no card can be opened without a
  readable prompt.
- Source pointers stripped from the shipped data and the UI: the catalogue presents the resources, not where
  they were collected from.

## [1.7.0]

- 190 resources added.
- Category filter collapsed back to 62 labels (type + industry tags).

## [1.6.x]

- Resource import and taxonomy fixes; preview repairs; poster frames captured mid-loop instead of frame 0.
- Library rebuilt as a plain resource gallery.

## [1.5.0]

- Catalogue widened, then trimmed back to preview + prompt cards only.

## [1.0.0]

- First stable release: a static, offline-first catalogue with local previews, filters and prompt export.
