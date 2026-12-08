import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const IMAGE_EXTENSIONS = new Set(['webp', 'png', 'jpg', 'jpeg', 'gif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'hls', 'm3u8']);

function readJson(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(text);
}

// Older checkouts (and the static site) do not have the media index yet, so a
// missing file must not stop the MCP server from loading the catalogue.
function readJsonIfExists(file) {
  return fs.existsSync(file) ? readJson(file) : null;
}

function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Bounded Levenshtein: rows that already exceed the cutoff cannot recover, so the
// scan stops early. Only used for "did you mean" hints on unknown card IDs.
function editDistance(a, b, cutoff) {
  if (Math.abs(a.length - b.length) > cutoff) return cutoff + 1;
  let prev = new Array(b.length + 1);
  let curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > cutoff) return cutoff + 1;
    const swap = prev;
    prev = curr;
    curr = swap;
  }
  return prev[b.length];
}

function commonPrefixLength(a, b) {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a[i] === b[i]) i += 1;
  return i;
}

const CJK_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const CJK_STOP_RE = /[的了和与及或在是有个款种带让把从到对也就都很超又而并等为以于之被将着过吗呢吧啊]/;

// Chinese has no spaces, so treating a whole phrase as one token only matches
// cards that contain that exact phrase. Segment CJK runs into overlapping
// character bigrams instead: "深色背景的落地页" also finds cards that contain
// 深色 and 落地页. A card must cover at least half of the bigrams to be
// considered relevant; short queries still behave like exact terms.
function analyzeQuery(normalizedQuery) {
  const ascii = [];
  const terms = [];
  for (const part of normalizedQuery.split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    const runs = part.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+|[^\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+/g) || [part];
    for (const run of runs) {
      if (!CJK_CHAR.test(run)) {
        ascii.push(run);
        continue;
      }
      for (const segment of run.split(CJK_STOP_RE)) {
        if (!segment) continue;
        if (segment.length === 1) {
          terms.push(segment);
          continue;
        }
        for (let i = 0; i < segment.length - 1; i += 1) terms.push(segment.slice(i, i + 2));
      }
    }
  }
  // A query made only of function words would otherwise match everything.
  if (!terms.length && !ascii.length && CJK_CHAR.test(normalizedQuery)) terms.push(normalizedQuery);
  const need = terms.length <= 2 ? terms.length : Math.max(2, Math.ceil(terms.length * 0.5));
  return { ascii, terms, need };
}

function cjkCoverage(entry, terms) {
  let matched = 0;
  for (const term of terms) {
    if (entry.allText.includes(term)) matched += 1;
  }
  return matched;
}

function asArray(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [];
}

function mediaKind(record) {
  const declared = String(record.local_kind || '').split('?')[0].toLowerCase();
  if (declared === 'mp4' || declared === 'webm' || declared === 'hls' || declared === 'mov' || declared === 'm4v') {
    return 'video';
  }
  if (IMAGE_EXTENSIONS.has(declared)) return 'image';

  const rel = String(record.local_rel || record.poster_rel || '').split('?')[0];
  const ext = path.extname(rel).slice(1).toLowerCase();
  if (VIDEO_EXTENSIONS.has(ext)) return 'video';
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  return 'other';
}

function joinUrl(baseUrl, rel) {
  if (!rel) return null;
  const base = String(baseUrl || '').replace(/\/+$/, '');
  return base + '/' + String(rel).replace(/^\/+/, '');
}

function sourceAttribution(record, details, sources) {
  const sourceId = record.source_id || (details && details.source_id) || null;
  const source = sourceId ? sources.get(sourceId) : null;
  // data/catalog_sources.json is the curated, per-source licence; per-record
  // values are a fallback only, because some of them say "NOASSERTION" or
  // "byScrapedFromMotionsites" instead of naming a licence.
  const recordLicense = details && details.source_license;
  const cleanRecordLicense =
    recordLicense && !['NOASSERTION', 'byScrapedFromMotionsites'].includes(recordLicense) ? recordLicense : null;
  const license = (source && source.license) || cleanRecordLicense || recordLicense || null;
  const usage = (source && source.usage) || null;
  const url = (details && details.source_url) || null;
  if (!sourceId && !license && !url) return null;
  return {
    source_id: sourceId,
    license,
    usage,
    url,
  };
}

function scoreRecord(entry, normalizedQuery, tokens) {
  if (!normalizedQuery) return 0;

  const title = entry.search.title;
  const tags = entry.search.tags;
  const type = entry.search.type;
  const category = entry.search.category;
  const description = entry.search.description;
  const prompt = entry.search.prompt;

  let score = 0;
  if (title === normalizedQuery) score += 200;
  else if (title.startsWith(normalizedQuery)) score += 120;
  else if (title.includes(normalizedQuery)) score += 80;

  for (const token of tokens) {
    if (title.includes(token)) score += 30;
    if (tags.includes(token)) score += 20;
    if (type.includes(token) || category.includes(token)) score += 15;
    if (description.includes(token)) score += 10;
    if (prompt.includes(token)) score += 5;
  }

  if (tokens.every((token) => entry.allText.includes(token))) score += 20;
  return score;
}

function snippetFor(entry, tokens) {
  const prompt = entry.prompt || '';
  if (!prompt || !tokens.length) return null;

  // Use the original prompt for offsets so the snippet is not shifted by
  // NFKC/whitespace normalisation performed for matching.
  const haystack = prompt.toLowerCase();
  let index = -1;
  for (const token of tokens) {
    const found = haystack.indexOf(token);
    if (found !== -1 && (index === -1 || found < index)) index = found;
  }
  if (index === -1) return null;

  const start = Math.max(0, index - 60);
  const end = Math.min(prompt.length, index + 100);
  let snippet = prompt.slice(start, end).replace(/\s+/g, ' ').trim();
  if (start > 0) snippet = '…' + snippet;
  if (end < prompt.length) snippet += '…';
  return snippet;
}

function publicRecord(entry, { baseUrl, includePrompt = false } = {}) {
  const record = entry.record;
  const media = entry.media || {};
  const details = entry.details || {};
  const tags = [...new Set([...asArray(record.tags), ...asArray(details.tags)])];
  const card = {
    id: record.id,
    title: record.title || record.id,
    description: record.description || details.description || '',
    category: record.category || '',
    type: record.type || '',
    source_kind: record.source_kind || 'motionsites',
    source_id: record.source_id || details.source_id || null,
    is_free: record.is_free === true,
    media_kind: entry.mediaKind,
    preview_url: joinUrl(baseUrl, record.local_rel),
    poster_url: joinUrl(baseUrl, record.poster_rel),
    thumb_url: media.thumb ? joinUrl(baseUrl, media.thumb) : null,
    width: Number.isFinite(media.width) ? media.width : null,
    height: Number.isFinite(media.height) ? media.height : null,
    animated: typeof media.animated === 'boolean' ? media.animated : null,
    created_at: details.created_at || null,
    has_text: entry.prompt.trim().length > 0,
    tags,
    author: record.author || details.author || null,
    industry: record.industry || details.industry || null,
    tech_stack: asArray(record.tech_stack).length ? asArray(record.tech_stack) : null,
    recommended_ai: asArray(record.recommended_ai).length ? asArray(record.recommended_ai) : null,
  };

  if (includePrompt) {
    card.prompt_text = entry.prompt;
    card.prompt_chars = entry.prompt.length;
    card.attribution = sourceAttribution(record, details, entry.sources);
  }

  return card;
}

export function createCatalog(options = {}) {
  const root = path.resolve(options.root || process.env.CATALOG_ROOT || REPO_ROOT);
  const dataDir = path.join(root, 'data');
  const baseUrl = options.baseUrl || process.env.PUBLIC_CATALOG_BASE_URL || 'https://wintertool.bond';

  const metaRaw = readJson(path.join(dataDir, 'catalog-meta.json'));
  const meta = Array.isArray(metaRaw) ? metaRaw : metaRaw.cards;
  if (!Array.isArray(meta) || meta.length === 0) {
    throw new Error('catalog-meta.json must contain a non-empty card array');
  }

  const lite = readJson(path.join(dataDir, 'catalog-lite.json'));
  const textIndex = readJson(path.join(dataDir, 'catalog-text-index.json'));
  const mediaIndex = readJsonIfExists(path.join(dataDir, 'catalog-media.json')) || {};
  const detailsIndex = readJsonIfExists(path.join(dataDir, 'catalog-details.json')) || {};
  const sourcesRaw = readJson(path.join(dataDir, 'catalog_sources.json'));
  const sources = new Map(
    (Array.isArray(sourcesRaw) ? sourcesRaw : [])
      .filter((source) => source && source.id)
      .map((source) => [source.id, source]),
  );

  if (Number(lite.total) !== meta.length) {
    throw new Error(`catalog count mismatch: lite=${lite.total} meta=${meta.length}`);
  }

  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify(meta));
  hash.update(JSON.stringify(textIndex));
  hash.update(JSON.stringify(mediaIndex));
  hash.update(JSON.stringify(detailsIndex));

  const entries = [];
  const byId = new Map();
  for (let order = 0; order < meta.length; order += 1) {
    const record = meta[order];
    if (!record || !record.id) throw new Error(`invalid card record at index ${order}`);
    if (byId.has(record.id)) throw new Error(`duplicate card id: ${record.id}`);

    const rel = textIndex[record.id];
    if (!rel) throw new Error(`missing text index entry for ${record.id}`);
    const textPath = path.join(dataDir, rel);
    if (!fs.existsSync(textPath)) throw new Error(`missing prompt text for ${record.id}: ${rel}`);
    const prompt = fs.readFileSync(textPath, 'utf8');
    if (!prompt.trim()) throw new Error(`empty prompt text for ${record.id}`);

    hash.update(prompt);

    const details = detailsIndex[record.id] || null;
    const tags = [...new Set([...asArray(record.tags), ...asArray(details && details.tags)])];
    const search = {
      title: normalize(record.title),
      description: normalize(record.description || (details && details.description)),
      tags: normalize(tags.join(' ')),
      category: normalize(record.category),
      type: normalize(record.type),
      author: normalize(record.author || (details && details.author)),
      industry: normalize(record.industry || (details && details.industry)),
      tech: normalize(asArray(record.tech_stack).join(' ')),
      prompt: normalize(prompt),
    };

    const entry = {
      record,
      prompt,
      order,
      mediaKind: mediaKind(record),
      media: mediaIndex[record.id] || null,
      details,
      sources,
      search,
      allText: [
        search.title,
        search.description,
        search.tags,
        search.category,
        search.type,
        search.author,
        search.industry,
        search.tech,
        search.prompt,
      ].join(' '),
    };

    entries.push(entry);
    byId.set(record.id, entry);
  }

  const computedVersion = 'dev-' + hash.digest('hex').slice(0, 12);
  const catalogVersion = options.version || process.env.CATALOG_VERSION || computedVersion;

  function searchCards(input = {}) {
    const query = String(input.query ?? '').trim();
    if (query.length > 200) throw new Error('query must be 200 characters or fewer');

    const normalizedQuery = normalize(query);
    const { ascii: asciiTokens, terms: cjkTerms, need: cjkNeed } = analyzeQuery(normalizedQuery);
    const matchTokens = asciiTokens.concat(cjkTerms);
    const limit = Math.min(Math.max(Number(input.limit) || 10, 1), 50);
    const offset = Math.max(Number(input.offset) || 0, 0);
    const category = normalize(input.category);
    const type = normalize(input.type);
    const sourceKind = normalize(input.source_kind);
    const requestedMedia = normalize(input.media_kind);
    const sort = input.sort === 'curated' ? 'curated' : 'relevance';

    const filtered = entries.filter((entry) => {
      if (category && entry.search.category !== category) return false;
      if (type && entry.search.type !== type) return false;
      if (sourceKind && normalize(entry.record.source_kind || 'motionsites') !== sourceKind) return false;
      if (requestedMedia && entry.mediaKind !== requestedMedia) return false;
      if (input.is_free === true && entry.record.is_free !== true) return false;
      if (input.is_free === false && entry.record.is_free === true) return false;
      if (!normalizedQuery) return true;
      if (!asciiTokens.every((token) => entry.allText.includes(token))) return false;
      if (!cjkTerms.length) return true;
      return cjkCoverage(entry, cjkTerms) >= cjkNeed;
    });

    const scored = filtered.map((entry) => {
      if (!normalizedQuery) return { entry, score: 0 };
      let score = scoreRecord(entry, normalizedQuery, matchTokens);
      if (cjkTerms.length) {
        const matched = cjkCoverage(entry, cjkTerms);
        score += Math.round(60 * (matched / cjkTerms.length)) + matched * 4;
      }
      return { entry, score };
    });

    scored.sort((a, b) => {
      if (normalizedQuery && sort === 'relevance' && a.score !== b.score) return b.score - a.score;
      const ao = typeof a.entry.record.sort_order === 'number' ? a.entry.record.sort_order : Number.POSITIVE_INFINITY;
      const bo = typeof b.entry.record.sort_order === 'number' ? b.entry.record.sort_order : Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return a.entry.order - b.entry.order;
    });

    const items = scored.slice(offset, offset + limit).map(({ entry }) => {
      const card = publicRecord(entry, { baseUrl });
      if (normalizedQuery) {
        const snippet = snippetFor(entry, matchTokens);
        if (snippet) card.match_snippet = snippet;
      }
      return card;
    });

    const total = scored.length;
    return {
      catalog_version: catalogVersion,
      total,
      limit,
      offset,
      next_offset: offset + items.length < total ? offset + items.length : null,
      items,
    };
  }

  function getCard(id) {
    const entry = byId.get(String(id || ''));
    if (!entry) return null;
    return {
      catalog_version: catalogVersion,
      card: publicRecord(entry, { baseUrl, includePrompt: true }),
    };
  }

  // Cheap "did you mean" for CARD_NOT_FOUND: near-miss IDs first, then IDs that
  // share a long prefix. 995 entries make a linear scan the cheapest option.
  function suggestCardIds(id, limit = 3) {
    const target = normalize(id);
    if (!target) return [];
    const threshold = Math.max(2, Math.ceil(target.length * 0.4));
    const scored = [];
    for (const [cardId, entry] of byId) {
      const candidate = normalize(cardId);
      let score = editDistance(target, candidate, threshold + 2);
      if (score > threshold) {
        if (commonPrefixLength(target, candidate) < 6) continue;
        score = threshold;
      }
      scored.push({ cardId, score, order: entry.order });
    }
    return scored
      .sort((a, b) => a.score - b.score || a.order - b.order)
      .slice(0, limit)
      .map((item) => item.cardId);
  }

  function getStats() {
    const categories = {};
    const types = {};
    let complete = 0;
    let images = 0;
    let videos = 0;
    let concepts = 0;
    let motionsites = 0;
    let community = 0;

    for (const entry of entries) {
      const record = entry.record;
      categories[record.category] = (categories[record.category] || 0) + 1;
      types[record.type] = (types[record.type] || 0) + 1;
      if (entry.prompt.trim()) complete += 1;
      if (entry.mediaKind === 'image') images += 1;
      else if (entry.mediaKind === 'video') videos += 1;
      else concepts += 1;
      if ((record.source_kind || 'motionsites') === 'community') community += 1;
      else motionsites += 1;
    }

    return {
      catalog_version: catalogVersion,
      total: entries.length,
      complete,
      images,
      videos,
      concepts,
      motionsites,
      community,
      categories,
      types,
    };
  }

  return {
    root,
    baseUrl,
    catalogVersion,
    size: entries.length,
    searchCards,
    getCard,
    getStats,
    suggestCardIds,
  };
}

export { mediaKind, normalize };
