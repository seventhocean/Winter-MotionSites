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
const CJK_STOP_RE = /[的了和与及或在是有个款种带让把从到对也就都很超又而并等为以于之被将着过吗呢吧啊系风式版型]/;

// Query analysis
//
// Users do not speak the catalogue's vocabulary: they ask for 暗黑, 页脚 or
// fitness while the cards say 深色, footer or 健身. A query is split into
// concepts; each concept is a set of synonyms (OR) and every required concept
// must match (AND). Groups are bidirectional, so English queries also reach
// Chinese descriptions and vice versa. Unknown Chinese words fall back to
// character-bigram coverage, which keeps partial phrases working.
const QUERY_SYNONYM_GROUPS = Object.freeze([
  Object.freeze(['深色', '暗色', '暗黑', '黑色', 'dark', 'black', 'midnight', 'night', '黑']),
  Object.freeze(['浅色', '白色', '亮色', '明亮', 'light', 'white']),
  Object.freeze(['极简', '简约', '简洁', 'minimal', 'minimalist']),
  Object.freeze(['科技', '科技感', '未来', 'futuristic', 'tech', 'digital']),
  Object.freeze(['玻璃', '毛玻璃', '玻璃拟态', 'glassmorphism', 'glassmorphic', 'glass']),
  Object.freeze(['赛博', '赛博朋克', '霓虹', 'cyberpunk', 'neon', 'cyber']),
  Object.freeze(['太空', '宇宙', '星球', '星际', '科幻', '探索', 'exploration', 'explore', 'space', 'cosmic', 'galaxy', 'orbit']),
  Object.freeze(['音乐', '音乐播放器', '播放器', 'music', 'player', 'audio']),
  Object.freeze(['咖啡', 'coffee', 'cafe']),
  Object.freeze(['健身', '运动', 'fitness', 'workout', 'gym']),
  Object.freeze(['金融', '金融科技', '银行', 'fintech', 'bank', 'banking', 'finance']),
  Object.freeze(['电商', '电子商务', '购物', '商城', 'ecommerce', 'e-commerce', 'shop', 'shopping']),
  Object.freeze(['作品集', 'portfolio']),
  Object.freeze(['定价', '价格', '套餐', 'pricing', 'price', 'plans']),
  Object.freeze(['登录', '注册', 'login', 'signin', 'sign in', 'auth', 'authentication']),
  Object.freeze(['页脚', 'footer']),
  Object.freeze(['首屏', 'hero', 'banner', '主视觉']),
  Object.freeze(['导航', '菜单', 'nav', 'navigation', 'menu']),
  Object.freeze(['仪表盘', '后台', '面板', 'dashboard', 'admin']),
  Object.freeze(['博客', '文章', '编辑', 'blog', 'editorial', 'article']),
  Object.freeze(['医疗', '健康', 'healthcare', 'health', 'clinic', 'medical']),
  Object.freeze(['教育', '学习', '课程', 'education', 'learning', 'course']),
  Object.freeze(['旅行', '旅游', '出行', 'travel', 'booking', 'tour']),
  Object.freeze(['预订', '预定', 'booking', 'reserve', 'reservation']),
  Object.freeze(['房地产', '房产', '地产', 'real estate', 'property', 'housing']),
  Object.freeze(['汽车', 'automotive', 'car', 'vehicle']),
  Object.freeze(['游戏', '电竞', 'game', 'gaming']),
  Object.freeze(['渐变', '渐变色', 'gradient']),
  Object.freeze(['动画', '动效', '动态', 'animation', 'animated', 'motion']),
  Object.freeze(['卡片', 'card', 'cards']),
  Object.freeze(['表单', 'form']),
  Object.freeze(['弹窗', '模态', 'modal', 'popup', 'dialog']),
  Object.freeze(['评价', '口碑', 'testimonial', 'review']),
  Object.freeze(['常见问题', 'faq', 'help']),
  Object.freeze(['等待列表', 'waitlist', 'coming soon']),
  Object.freeze(['复古', '怀旧', 'retro', 'vintage']),
  Object.freeze(['插画', '手绘', 'drawing', 'hand-drawn', 'illustration', 'illustrated']),
  Object.freeze(['引导', '引导页', 'onboarding', 'setup', 'walkthrough']),
  Object.freeze(['粗野', '粗野主义', 'brutalist']),
  Object.freeze(['单色', 'monochrome']),
  Object.freeze(['移动端', '移动应用', '手机', '应用', 'mobile', 'app']),
  Object.freeze(['组件', 'component', 'components']),
  Object.freeze(['布局', 'layout', 'section', '区块']),
  Object.freeze(['排版', 'typography']),
  Object.freeze(['落地页', '着陆页', 'landing page', 'landing', 'landing-page']),
  Object.freeze(['3d', '三维']),
]);

// Generic modifiers that should rank but not filter: "咖啡品牌" must still find
// the coffee card whose description never says 品牌.
const OPTIONAL_TERMS = new Set([
  '页面', '官网', '网站', '主页', '首页', '设计', '风格', '界面', '品牌', '主题',
  '感觉', '氛围', '一个', '一款', '用户', '企业', '公司', '产品', '平台', '服务',
  '内容', '功能', '排版', '布局', '方案', '交互',
  'page', 'website', 'site', 'web', 'design', 'style', 'ui', 'interface', 'homepage',
  'shop', 'shopping', 'store', 'booking', 'reservation', 'exploration', 'interaction', 'interactive',
]);

const GROUP_BY_TERM = new Map();
const KNOWN_CJK_TERMS = [];
for (const group of QUERY_SYNONYM_GROUPS) {
  for (const term of group) {
    if (!GROUP_BY_TERM.has(term)) GROUP_BY_TERM.set(term, group);
    if (CJK_CHAR.test(term)) KNOWN_CJK_TERMS.push(term);
  }
}
for (const term of OPTIONAL_TERMS) {
  if (CJK_CHAR.test(term)) KNOWN_CJK_TERMS.push(term);
}
KNOWN_CJK_TERMS.sort((a, b) => b.length - a.length);
const KNOWN_CJK_SET = new Set(KNOWN_CJK_TERMS);

const ASCII_ALTERNATIVE = /^[\x00-\x7F]+$/;
const ASCII_PATTERN_CACHE = new Map();
const BIGRAM_CACHE = new Map();

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function asciiPattern(term) {
  let pattern = ASCII_PATTERN_CACHE.get(term);
  if (!pattern) {
    pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}(?=$|[^a-z0-9])`);
    ASCII_PATTERN_CACHE.set(term, pattern);
  }
  return pattern;
}

function bigramsFor(value) {
  let bigrams = BIGRAM_CACHE.get(value);
  if (!bigrams) {
    bigrams = [];
    for (let i = 0; i < value.length - 1; i += 1) bigrams.push(value.slice(i, i + 2));
    BIGRAM_CACHE.set(value, bigrams);
  }
  return bigrams;
}

function knownCjkTermAt(text, index) {
  for (const term of KNOWN_CJK_TERMS) {
    if (text.startsWith(term, index)) return term;
  }
  return null;
}

function analyzeQuery(normalizedQuery) {
  const concepts = [];
  const push = (alternatives, required, group) => {
    const previous = concepts[concepts.length - 1];
    if (previous && group && previous.group === group) {
      previous.required = previous.required || required;
      return;
    }
    concepts.push({ alternatives, required, group: group || null });
  };

  for (const part of normalizedQuery.split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    const runs = part.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+|[^\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+/g) || [part];
    for (const run of runs) {
      if (!CJK_CHAR.test(run)) {
        const group = GROUP_BY_TERM.get(run);
        if (group) push(group, !OPTIONAL_TERMS.has(run), group);
        else push([run], !OPTIONAL_TERMS.has(run), null);
        continue;
      }

      let index = 0;
      let unknown = '';
      const flushUnknown = () => {
        if (!unknown) return;
        push([unknown], !(KNOWN_CJK_SET.has(unknown) && OPTIONAL_TERMS.has(unknown)), null);
        unknown = '';
      };
      while (index < run.length) {
        const term = knownCjkTermAt(run, index);
        if (term) {
          flushUnknown();
          const group = GROUP_BY_TERM.get(term);
          if (group) push(group, !OPTIONAL_TERMS.has(term), group);
          else push([term], !OPTIONAL_TERMS.has(term), null);
          index += term.length;
          continue;
        }
        if (CJK_STOP_RE.test(run[index])) {
          flushUnknown();
          index += 1;
          continue;
        }
        unknown += run[index];
        index += 1;
      }
      flushUnknown();
    }
  }

  // A query made only of function words would otherwise match everything.
  if (!concepts.length && CJK_CHAR.test(normalizedQuery)) {
    concepts.push({ alternatives: [normalizedQuery], required: true, group: null });
  }
  return concepts;
}

function fieldHas(text, alternative) {
  return CJK_CHAR.test(alternative) ? text.includes(alternative) : asciiPattern(alternative).test(text);
}

function matchAlternative(entry, alternative) {
  if (!alternative) return null;
  if (!CJK_CHAR.test(alternative)) return asciiPattern(alternative).test(entry.allText) ? alternative : null;
  if (alternative.length <= 2) return entry.allText.includes(alternative) ? alternative : null;
  const bigrams = bigramsFor(alternative);
  const need = Math.max(1, Math.ceil(bigrams.length / 2));
  let hits = 0;
  for (const bigram of bigrams) if (entry.allText.includes(bigram)) hits += 1;
  return hits >= need ? alternative : null;
}

function alternativeWeight(entry, alternative) {
  let weight = 0;
  for (const [field, fieldWeight] of CONCEPT_FIELDS) {
    if (fieldHas(entry.search[field], alternative)) weight = Math.max(weight, fieldWeight);
  }
  return weight;
}

function matchConcepts(entry, concepts) {
  const matched = [];
  for (const concept of concepts) {
    let best = null;
    let bestWeight = -1;
    for (const alternative of concept.alternatives) {
      if (!matchAlternative(entry, alternative)) continue;
      const weight = alternativeWeight(entry, alternative);
      if (weight > bestWeight) {
        bestWeight = weight;
        best = alternative;
      }
    }
    if (best) {
      matched.push({ alternative: best, weight: bestWeight });
      continue;
    }
    if (concept.required) return null;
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

const CONCEPT_FIELDS = [
  ['title', 30],
  ['tags', 20],
  ['type', 15],
  ['category', 15],
  ['description', 10],
  ['author', 8],
  ['industry', 8],
  ['prompt', 5],
];

function scoreMatched(entry, matched, normalizedQuery) {
  let score = 0;
  for (const { weight } of matched) score += weight;

  const title = entry.search.title;
  if (title === normalizedQuery) score += 200;
  else if (title.startsWith(normalizedQuery)) score += 120;
  else if (title.includes(normalizedQuery)) score += 80;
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
      return true;
    });

    let scored;
    if (!normalizedQuery) {
      scored = filtered.map((entry) => ({ entry, score: 0, tokens: [] }));
    } else {
      const concepts = analyzeQuery(normalizedQuery);
      scored = [];
      for (const entry of filtered) {
        const matches = matchConcepts(entry, concepts);
        if (!matches) continue;
        const tokens = matches.map((match) => match.alternative);
        scored.push({ entry, score: scoreMatched(entry, matches, normalizedQuery), tokens });
      }
    }

    scored.sort((a, b) => {
      if (normalizedQuery && sort === 'relevance' && a.score !== b.score) return b.score - a.score;
      const ao = typeof a.entry.record.sort_order === 'number' ? a.entry.record.sort_order : Number.POSITIVE_INFINITY;
      const bo = typeof b.entry.record.sort_order === 'number' ? b.entry.record.sort_order : Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return a.entry.order - b.entry.order;
    });

    const items = scored.slice(offset, offset + limit).map(({ entry, tokens }) => {
      const card = publicRecord(entry, { baseUrl });
      if (normalizedQuery) {
        const snippet = snippetFor(entry, tokens);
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

export { mediaKind, normalize, analyzeQuery };
