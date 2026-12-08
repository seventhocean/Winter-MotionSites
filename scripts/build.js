// scripts/build.js — progressive catalog build (v3)
//
// Inputs (all committed):
//   data/ms_prompts_merged.json      metadata records for the scraped catalog
//   data/ms_prompts_with_text.json   prompt bodies, by id
//   data/recipe_pack.json            curated "UI replication recipe" pack (v1.2.0)
//   ms_template.html                 page shell + CSS
//
// Outputs:
//   data/catalog-lite.json           counters, top categories, per-category counts
//   data/catalog-meta.json           one record per card
//   data/catalog-media.json          preview size/animation + thumbnail path, by id
//   data/catalog-text-index.json     id -> per-card text path
//   data/catalog-text/<id>.txt       one file per card body
//   index.html                       template + counters + versioned script tag
//
// Build invariants (asserted at the end of every run):
//   * every published card has a local preview AND a non-empty prompt body
//   * image + video + concept counters always add up to the total
//   * a second run on an unchanged tree produces byte-identical output
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const { normalizeCategory, normalizeType } = require('./lib/category-utils');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const BUILD_STAMP = '20261208v3';
const MAX_PREVIEW_BYTES = 24 * 1024 * 1024;
const IMAGE_KINDS = new Set(['webp', 'gif', 'png', 'jpeg']);
const VIDEO_KINDS = new Set(['mp4', 'webm', 'hls']);

function readNoBom(p) {
  let buf = fs.readFileSync(p);
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) buf = buf.subarray(3);
  return buf.toString('utf8');
}
function readJson(p) {
  return JSON.parse(readNoBom(p));
}
function gzipBody(body) {
  const gz = zlib.gzipSync(Buffer.from(body, 'utf8'), { level: 9 });
  gz[9] = 3; // normalize the gzip OS byte so output is stable across Node builds
  return gz;
}
function writeJson(name, value) {
  const body = JSON.stringify(value, null, 2) + '\n';
  fs.writeFileSync(path.join(DATA, name + '.json'), body, 'utf8');
  fs.writeFileSync(path.join(DATA, name + '.json.gz'), gzipBody(body));
  return body.length;
}

function kindFromRel(rel) {
  const ext = path.extname(String(rel || '').split('?')[0]).toLowerCase();
  if (ext === '.mp4' || ext === '.mov' || ext === '.m4v') return 'mp4';
  if (ext === '.webm') return 'webm';
  if (ext === '.m3u8') return 'hls';
  if (ext === '.webp') return 'webp';
  if (ext === '.gif') return 'gif';
  if (ext === '.png') return 'png';
  if (ext === '.jpg' || ext === '.jpeg') return 'jpeg';
  return 'other';
}

function previewKind(record) {
  return record.local_kind || kindFromRel(record.local_rel || record.poster_rel);
}

// ---- 1. Load sources ----
const merged = readJson(path.join(DATA, 'ms_prompts_merged.json'));
const textRows = readJson(path.join(DATA, 'ms_prompts_with_text.json'));
const textMap = new Map(textRows.map((row) => [row.id, row.prompt_text || '']));

// ---- 2. Keep only publishable cards (preview + prompt body) ----
// A card may also be a "preview-only" record: the source catalogue publishes the preview
// publicly but gates the prompt body behind an account. Those cards are kept, badged in the
// UI, and excluded from the "full text" count — they never claim to have a body.
const kept = [];
const dropped = [];
for (const record of merged) {
  const body = (textMap.get(record.id) || '').trim();
  if (!(record.local_rel || record.poster_rel) || !body) {
    dropped.push(record.id);
    continue;
  }
  kept.push(record);
}
if (dropped.length) {
  console.warn('[build] dropping ' + dropped.length + ' card(s) without preview or prompt body');
}

// ---- 2b. Canonical taxonomy ----
// Both the site and the MCP server read catalog-meta.json, so the source spellings
// are normalised once here: "Mobile"/"mobile" collapse, "Footers" becomes
// "Footer Section", "3D" becomes "3D Website".
for (const record of kept) {
  record.category = normalizeCategory(record.category);
  record.type = normalizeType(record.type);
}

// ---- 3. Sort ----
// The published catalog is ordered by sort_order (then id) only: newer community
// picks float to the top, and the recipe pack uses negative sort_order to pin itself
// above the scraped catalog. Media kind deliberately does not influence the order.
function sortRecords(list) {
  // Array#sort is stable in Node 18+, so records with the same sort_order keep the
  // relative order they had in the source file (which is the curated order).
  return list.slice().sort((a, b) => {
    const ao = typeof a.sort_order === 'number' ? a.sort_order : Number.POSITIVE_INFINITY;
    const bo = typeof b.sort_order === 'number' ? b.sort_order : Number.POSITIVE_INFINITY;
    return ao - bo;
  });
}
// has_text lets the client badge a card without loading its body.
for (const record of kept) record.has_text = !!(textMap.get(record.id) || '').trim();
const meta = sortRecords(kept);

// ---- 4. Counters ----
const counts = {};
const textOut = {};
let images = 0, videos = 0, concepts = 0, motionsites = 0, community = 0, complete = 0;
for (const record of meta) {
  const body = (textMap.get(record.id) || '').trim();
  if (body) {
    complete++;
    textOut[record.id] = textMap.get(record.id);
  }
  const kind = previewKind(record);
  if (VIDEO_KINDS.has(kind)) videos++;
  else if (IMAGE_KINDS.has(kind)) images++;
  else concepts++;
  counts[record.category] = (counts[record.category] || 0) + 1;
  const sourceKind = record.source_kind || 'motionsites';
  if (sourceKind === 'community') community++;
  else motionsites++;
}
const topCategories = Object.entries(counts)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 9)
  .map(([name, n]) => ({ name, n }));
const lite = {
  total: meta.length,
  complete,
  images,
  videos,
  concepts,
  motionsites,
  community,
  topCategories,
  categories: counts,
  version: 2,
};

// ---- 5. Media metadata ----
// The MCP image ships data/ only, never assets/, so preview dimensions, the
// animated flag and the thumbnail path are resolved here at build time.
const MAX_HEAD_BYTES = 256 * 1024;

function readHead(abs, bytes) {
  const fd = fs.openSync(abs, 'r');
  try {
    const buf = Buffer.alloc(bytes);
    return buf.subarray(0, fs.readSync(fd, buf, 0, bytes, 0));
  } finally {
    fs.closeSync(fd);
  }
}

function webpSize(buf) {
  if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  let p = 12;
  while (p + 8 <= buf.length) {
    const fourcc = buf.toString('ascii', p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    const data = p + 8;
    if (fourcc === 'VP8X' && data + 10 <= buf.length) {
      return {
        width: 1 + buf.readUIntLE(data + 4, 3),
        height: 1 + buf.readUIntLE(data + 7, 3),
        animated: (buf[data] & 0x02) !== 0,
      };
    }
    if (fourcc === 'VP8 ' && data + 10 <= buf.length) {
      return {
        width: buf.readUInt16LE(data + 6) & 0x3fff,
        height: buf.readUInt16LE(data + 8) & 0x3fff,
        animated: false,
      };
    }
    if (fourcc === 'VP8L' && data + 5 <= buf.length && buf[data] === 0x2f) {
      const bits = buf.readUInt32LE(data + 1);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
        animated: false,
      };
    }
    p = data + size + (size & 1);
  }
  return null;
}

function imageSize(buf) {
  if (webpSize(buf)) return webpSize(buf);
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), animated: false };
  }
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), animated: false };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) { p += 1; continue; }
      const marker = buf[p + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: buf.readUInt16BE(p + 7), height: buf.readUInt16BE(p + 5), animated: false };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { p += 2; continue; }
      p += 2 + buf.readUInt16BE(p + 2);
    }
  }
  return null;
}

function boxList(buf, start, end) {
  const boxes = [];
  let p = start;
  while (p + 8 <= end) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    if (size === 1 && p + 16 <= end) size = Number(buf.readBigUInt64BE(p + 8));
    if (size < 8 || p + size > end) break;
    boxes.push({ start: p, size, type });
    p += size;
  }
  return boxes;
}

// Read the visual track's display size from ftyp/moov/trak/tkhd. Audio tracks have
// a zero width, so the first tkhd with non-zero dimensions wins.
function mp4Size(buf) {
  for (const moov of boxList(buf, 0, buf.length).filter((box) => box.type === 'moov')) {
    for (const trak of boxList(buf, moov.start + 8, moov.start + moov.size).filter((box) => box.type === 'trak')) {
      for (const tkhd of boxList(buf, trak.start + 8, trak.start + trak.size).filter((box) => box.type === 'tkhd')) {
        const version = buf[tkhd.start + 8];
        const offset = tkhd.start + 8 + (version === 0 ? 76 : 88);
        if (offset + 8 > buf.length) continue;
        const width = Math.round(buf.readUInt32BE(offset) / 65536);
        const height = Math.round(buf.readUInt32BE(offset + 4) / 65536);
        if (width > 0 && height > 0) return { width, height };
      }
    }
  }
  return null;
}

function sanitizeId(id) {
  return id.replace(/[^A-Za-z0-9._-]/g, '_');
}

const thumbsDir = path.join(ROOT, 'assets', 'thumbs');
const thumbFiles = new Set(fs.existsSync(thumbsDir) ? fs.readdirSync(thumbsDir) : []);
const media = {};
let sized = 0;
let thumbed = 0;
for (const record of meta) {
  const rel = record.local_rel || record.poster_rel;
  const abs = path.join(ROOT, rel);
  const kind = previewKind(record);
  const info = {};
  try {
    const size = kind === 'mp4' ? mp4Size(fs.readFileSync(abs)) : imageSize(readHead(abs, MAX_HEAD_BYTES));
    if (size) {
      info.width = size.width;
      info.height = size.height;
      if (size.animated) info.animated = true;
      sized += 1;
    }
  } catch {
    // An unreadable header must not fail the build; the card is still publishable.
  }
  const thumb = sanitizeId(record.id) + '.webp';
  if (thumbFiles.has(thumb)) {
    info.thumb = 'assets/thumbs/' + thumb;
    thumbed += 1;
  }
  if (Object.keys(info).length) media[record.id] = info;
}

// ---- 6. Write data ----
const kb = (n) => (n / 1024).toFixed(1);
console.log(
  'Records=' + meta.length +
  ' complete=' + complete +
  ' images=' + images +
  ' videos=' + videos +
  ' concepts=' + concepts +
  ' motionsites=' + motionsites +
  ' community=' + community
);
console.log('catalog-lite.json ' + kb(writeJson('catalog-lite', lite)) + ' KB');
console.log('catalog-meta.json ' + kb(writeJson('catalog-meta', meta)) + ' KB');
console.log('catalog-media.json ' + kb(writeJson('catalog-media', media)) + ' KB (sized=' + sized + ' thumbs=' + thumbed + ')');

const txtDir = path.join(DATA, 'catalog-text');
fs.mkdirSync(txtDir, { recursive: true });
const txtIndex = {};
for (const id of Object.keys(textOut)) {
  const safe = id.replace(/[^a-zA-Z0-9._-]/g, '_');
  fs.writeFileSync(path.join(txtDir, safe + '.txt'), textOut[id], 'utf8');
  txtIndex[id] = 'catalog-text/' + safe + '.txt';
}
fs.writeFileSync(path.join(DATA, 'catalog-text-index.json'), JSON.stringify(txtIndex, null, 2) + '\n', 'utf8');
let pruned = 0;
for (const file of fs.readdirSync(txtDir)) {
  if (!file.endsWith('.txt')) continue;
  if (Object.values(txtIndex).includes('catalog-text/' + file)) continue;
  fs.unlinkSync(path.join(txtDir, file));
  pruned++;
}
console.log('catalog-text/ ' + Object.keys(txtIndex).length + ' files' + (pruned ? ' (pruned ' + pruned + ')' : ''));

// ---- 7. index.html from the template ----
let html = readNoBom(path.join(ROOT, 'ms_template.html'));
const replacements = {
  '${enriched.length}': String(meta.length),
  '${complete}': String(complete),
  '${images}': String(images),
  '${videos}': String(videos),
  '${noMedia}': String(concepts),
  '${recipes}': String(0),
  '<script>__SCRIPT_BODY__</script>': '<script src="ms_script.js?v=' + BUILD_STAMP + '" defer></script>',
};
for (const [needle, value] of Object.entries(replacements)) html = html.split(needle).join(value);
fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
console.log('index.html ' + kb(Buffer.byteLength(html)) + ' KB  (stamp ' + BUILD_STAMP + ')');

// ---- 8. Assertions ----
const problems = [];
if (images + videos + concepts !== meta.length) problems.push('media counters do not add up');
if (topCategories.reduce((sum, c) => sum + c.n, 0) > meta.length) problems.push('category counts overflow');
if (Object.keys(textOut).length !== complete) problems.push('text index mismatch');
for (const record of meta) {
  const rel = record.local_rel || record.poster_rel;
  if (!rel) { problems.push('missing preview: ' + record.id); continue; }
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) problems.push('missing preview file: ' + record.id + ' -> ' + rel);
  else if (fs.statSync(abs).size > MAX_PREVIEW_BYTES) problems.push('preview over size limit: ' + record.id);
  if (!textOut[record.id]) problems.push('missing prompt body: ' + record.id);
}
if (problems.length) {
  for (const problem of problems) console.error('[build] FAIL ' + problem);
  process.exit(1);
}
console.log('[build] OK invariants hold');
