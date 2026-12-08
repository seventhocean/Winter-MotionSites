#!/usr/bin/env node
// scripts/build-cjk-subset.js — regenerate the Noto Serif SC subset used by the
// Chinese display headlines (h1 in ms_template.html, h1 in site/mcp).
//
// The subset only carries the CJK glyphs that appear in the zh-CN dictionary, so
// changing that copy means regenerating the font or the new characters fall back to
// a system sans. Google Fonts serves a single-file subset when `text=` is set.
//
// Usage: node scripts/build-cjk-subset.js
// Needs network. Writes assets/fonts/noto-serif-sc-{400,600}-subset.woff2.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'ms_script.js');
const OUT = path.join(ROOT, 'assets', 'fonts');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

// The zh-CN block of the I18N dictionary in ms_script.js.
const source = fs.readFileSync(SCRIPT, 'utf8');
const block = /'zh-CN':\s*\{([\s\S]*?)\n  \},\n  'en'/.exec(source);
if (!block) {
  console.error('[cjk] could not find the zh-CN dictionary in ms_script.js');
  process.exit(1);
}

const chars = new Set();
for (const ch of block[1]) {
  if (/[\u3400-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/.test(ch)) chars.add(ch);
}
const text = [...chars].sort().join('');
if (!text) {
  console.error('[cjk] no CJK characters found');
  process.exit(1);
}
console.log('[cjk] ' + [...chars].length + ' unique characters, ' + encodeURIComponent(text).length + ' bytes encoded');

async function fetchWeight(weight) {
  const url = 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@' + weight +
    '&text=' + encodeURIComponent(text);
  const cssRes = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!cssRes.ok) throw new Error('css ' + weight + ' ' + cssRes.status);
  const css = await cssRes.text();
  const m = /https:\/\/[^)'"]+\.woff2[^)'"]*/.exec(css) || /https:\/\/[^)'"]+/.exec(css);
  if (!m) throw new Error('no font url for weight ' + weight);
  const fontRes = await fetch(m[0], { headers: { 'User-Agent': UA } });
  if (!fontRes.ok) throw new Error('font ' + weight + ' ' + fontRes.status);
  const buf = Buffer.from(await fontRes.arrayBuffer());
  if (buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error('not a woff2 for weight ' + weight);
  const file = path.join(OUT, 'noto-serif-sc-' + weight + '-subset.woff2');
  fs.writeFileSync(file, buf);
  console.log('[cjk] ' + weight + ' -> ' + path.relative(ROOT, file) + ' (' + (buf.length / 1024).toFixed(1) + ' KB)');
}

(async function main() {
  for (const weight of [400, 600]) await fetchWeight(weight);
  console.log('[cjk] done — bump the fonts.css ?v= query in ms_template.html and site/mcp/index.html');
})().catch(function (err) {
  console.error('[cjk] FAIL ' + err.message);
  process.exit(1);
});
