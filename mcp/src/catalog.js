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

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function classifyColorFamily(hex) {
  const m = /^#([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})$/.exec(String(hex || ''));
  if (!m) return 'neutral';
  const r = Number.parseInt(m[1], 16);
  const g = Number.parseInt(m[2], 16);
  const b = Number.parseInt(m[3], 16);
  const { h, s, l } = rgbToHsl(r, g, b);
  if (s < 0.12 || l < 0.08 || l > 0.94) return 'neutral';
  if (h < 15 || h >= 345) return 'red';
  if (h < 42) return 'orange';
  if (h < 68) return 'yellow';
  if (h < 168) return 'green';
  if (h < 200) return 'cyan';
  if (h < 255) return 'blue';
  if (h < 305) return 'purple';
  return 'pink';
}

function colorFamiliesFor(ref) {
  if (!ref || !ref.palette || !Array.isArray(ref.palette.colors)) return [];
  const out = [];
  const seen = new Set();
  for (const item of ref.palette.colors) {
    const fam = classifyColorFamily(item && item.hex);
    if (!seen.has(fam)) {
      seen.add(fam);
      out.push(fam);
    }
  }
  return out;
}

const ATTR_SYNONYMS = new Map([
  ['minimalist', 'minimal'],
  ['极简', 'minimal'],
  ['简约', 'minimal'],
  ['克制', 'restrained'],
  ['温暖', 'warm'],
  ['冷静', 'calm'],
  ['电影感', 'cinematic'],
  ['编辑感', 'editorial'],
  ['奢华', 'luxurious'],
  ['暗黑奢华', 'dark-luxury'],
  ['科技感', 'technical'],
  ['未来感', 'futuristic'],
  ['粗野主义', 'brutalist'],
  ['活泼', 'playful'],
  ['玻璃拟态', 'glassmorphism'],
  ['毛玻璃', 'glassmorphism'],
  ['单色', 'monochrome'],
  ['黑白', 'monochrome'],
  ['暗色', 'dark'],
  ['深色', 'dark'],
  ['浅色', 'light'],
  ['衬线', 'serif'],
  ['无衬线', 'sans'],
  ['等宽', 'mono'],
  ['展示体', 'display'],
  ['金融科技', 'fintech'],
  ['电商', 'ecommerce'],
  ['作品集', 'portfolio'],
  ['设计机构', 'design-agency'],
  ['航天', 'aerospace'],
  ['餐饮', 'food-beverage'],
  ['咖啡', 'food-beverage'],
]);

function normalizeAttrList(value) {
  const list = Array.isArray(value) ? value : (typeof value === 'string' ? value.split(',') : []);
  const out = [];
  const seen = new Set();
  for (const item of list) {
    const raw = normalize(item).replace(/\s+/g, '-');
    if (!raw) continue;
    const mapped = ATTR_SYNONYMS.get(raw) || raw;
    if (!seen.has(mapped)) {
      seen.add(mapped);
      out.push(mapped);
    }
  }
  return out;
}

function compactReference(ref, colorFamilies) {
  if (!ref) return null;
  return {
    kind: ref.kind,
    surface: ref.surface,
    summary: ref.summary,
    summary_zh: ref.summary_zh || null,
    mood: asArray(ref.mood),
    style: asArray(ref.style),
    palette_mode: ref.palette?.mode || null,
    color_families: colorFamilies,
    heading_style: ref.typography?.heading_style || null,
    body_style: ref.typography?.body_style || null,
    industry: ref.content?.industry || null,
    page_type: ref.content?.page_type || null,
    quality: Number.isInteger(ref.craft?.quality) ? ref.craft.quality : null,
  };
}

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

function publicRecord(entry, { baseUrl, includePrompt = false, includeFullReference = false } = {}) {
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
    industry: record.industry || details.industry || entry.reference?.content?.industry || null,
    tech_stack: asArray(record.tech_stack).length ? asArray(record.tech_stack) : null,
    recommended_ai: asArray(record.recommended_ai).length ? asArray(record.recommended_ai) : null,
    reference: includeFullReference
      ? (entry.reference ? { ...entry.reference, color_families: entry.colorFamilies } : null)
      : compactReference(entry.reference, entry.colorFamilies),
  };

  if (includeFullReference || includePrompt) {
    card.prompt_chars = entry.prompt.length;
    card.attribution = sourceAttribution(record, details, entry.sources);
  }
  if (includePrompt) {
    card.prompt_text = entry.prompt;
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
  const referenceFile = readJsonIfExists(path.join(dataDir, 'catalog-reference.json'));
  const referenceIndex = (referenceFile && referenceFile.cards) || {};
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
  hash.update(JSON.stringify(referenceIndex));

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
    const reference = referenceIndex[record.id] || null;
    const colorFamilies = colorFamiliesFor(reference);
    const tags = [...new Set([...asArray(record.tags), ...asArray(details && details.tags)])];
    const baseDescription = record.description || (details && details.description) || '';
    const search = {
      title: normalize(record.title),
      description: normalize(baseDescription || reference?.summary_zh || reference?.summary || ''),
      tags: normalize(tags.join(' ')),
      category: normalize(record.category),
      type: normalize(record.type),
      author: normalize(record.author || (details && details.author)),
      industry: normalize(record.industry || (details && details.industry) || reference?.content?.industry),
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
      reference,
      colorFamilies,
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

  function evaluateSoftAttributes(entry, soft) {
    const ref = entry.reference;
    const reasons = [];
    let boost = 0;

    if (!ref) {
      // Industry can still match unannotated cards via metadata/details.
      if (soft.industry && entry.search.industry && entry.search.industry.includes(soft.industry)) {
        boost += 20;
        reasons.push(`industry:${soft.industry}`);
      }
      return { boost, reasons };
    }

    if (soft.moods.length) {
      const cardMoods = new Set(asArray(ref.mood).map((m) => normalize(m).replace(/\s+/g, '-')));
      for (const m of soft.moods) {
        if (cardMoods.has(m)) {
          boost += 35;
          reasons.push(`mood:${m}`);
        }
      }
    }
    if (soft.styles.length) {
      const cardStyles = new Set(asArray(ref.style).map((s) => normalize(s).replace(/\s+/g, '-')));
      for (const s of soft.styles) {
        if (cardStyles.has(s)) {
          boost += 35;
          reasons.push(`style:${s}`);
        }
      }
    }
    if (soft.industry) {
      const refInd = normalize(ref.content?.industry).replace(/\s+/g, '-');
      if (refInd === soft.industry || (entry.search.industry && entry.search.industry.includes(soft.industry))) {
        boost += 40;
        reasons.push(`industry:${soft.industry}`);
      }
    }
    if (soft.typography) {
      const head = normalize(ref.typography?.heading_style);
      const body = normalize(ref.typography?.body_style);
      if (head === soft.typography || body === soft.typography) {
        boost += 30;
        reasons.push(`typography:${soft.typography}`);
      }
    }
    if (soft.layout) {
      const grid = normalize(ref.layout?.grid);
      const structs = asArray(ref.layout?.structure).map((v) => normalize(v));
      if (grid === soft.layout || structs.includes(soft.layout)) {
        boost += 30;
        reasons.push(`layout:${soft.layout}`);
      }
    }
    if (soft.motion) {
      const presence = normalize(ref.motion?.presence);
      const types = asArray(ref.motion?.types).map((v) => normalize(v));
      if (presence === soft.motion || types.includes(soft.motion)) {
        boost += 25;
        reasons.push(`motion:${soft.motion}`);
      }
    }
    if (soft.colorFamily) {
      if (entry.colorFamilies.includes(soft.colorFamily)) {
        boost += 30;
        reasons.push(`color_family:${soft.colorFamily}`);
      }
    }
    if (boost > 0 && Number.isInteger(ref.craft?.quality)) {
      // Gentle tie-break favoring higher craft quality among matching references.
      boost += ref.craft.quality;
    }

    return { boost, reasons };
  }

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

    // Reference hard filters (strong structural intent)
    const surface = normalize(input.surface);
    const kind = normalize(input.kind);
    const paletteMode = normalize(ATTR_SYNONYMS.get(normalize(input.palette_mode)) || input.palette_mode);
    const slideType = normalize(input.slide_type);
    const minQuality = Number.isFinite(Number(input.min_quality)) && Number(input.min_quality) > 0
      ? Number(input.min_quality)
      : 0;

    // Reference soft-boost filters (scored and explained to avoid zero-result cliffs)
    const soft = {
      moods: normalizeAttrList(input.mood),
      styles: normalizeAttrList(input.style),
      industry: normalizeAttrList(input.industry)[0] || '',
      typography: normalizeAttrList(input.typography)[0] || '',
      layout: normalize(input.layout).replace(/\s+/g, '-'),
      motion: normalize(input.motion).replace(/\s+/g, '-'),
      colorFamily: normalize(input.color_family),
    };
    const requestedSoftKeys = [
      soft.moods.length && 'mood',
      soft.styles.length && 'style',
      soft.industry && 'industry',
      soft.typography && 'typography',
      soft.layout && 'layout',
      soft.motion && 'motion',
      soft.colorFamily && 'color_family',
    ].filter(Boolean);
    const hasSoft = requestedSoftKeys.length > 0;

    const hardReasons = [
      surface && `surface:${surface}`,
      kind && `kind:${kind}`,
      paletteMode && `palette_mode:${paletteMode}`,
      slideType && `slide_type:${slideType}`,
      minQuality && `quality>=${minQuality}`,
    ].filter(Boolean);

    const filtered = entries.filter((entry) => {
      if (category && entry.search.category !== category) return false;
      if (type && entry.search.type !== type) return false;
      if (sourceKind && normalize(entry.record.source_kind || 'motionsites') !== sourceKind) return false;
      if (requestedMedia && entry.mediaKind !== requestedMedia) return false;
      if (input.is_free === true && entry.record.is_free !== true) return false;
      if (input.is_free === false && entry.record.is_free === true) return false;
      if (surface && normalize(entry.reference?.surface) !== surface) return false;
      if (kind && normalize(entry.reference?.kind) !== kind) return false;
      if (paletteMode && normalize(entry.reference?.palette?.mode) !== paletteMode) return false;
      if (slideType && normalize(entry.reference?.deck?.slide_type) !== slideType) return false;
      if (minQuality && (entry.reference?.craft?.quality || 0) < minQuality) return false;
      return true;
    });

    let scored;
    if (!normalizedQuery) {
      scored = filtered.map((entry) => {
        const { boost, reasons } = hasSoft ? evaluateSoftAttributes(entry, soft) : { boost: 0, reasons: [] };
        return { entry, score: boost, softBoost: boost, tokens: [], reasons: [...hardReasons, ...reasons] };
      });
    } else {
      const concepts = analyzeQuery(normalizedQuery);
      scored = [];
      for (const entry of filtered) {
        const matches = matchConcepts(entry, concepts);
        if (!matches) continue;
        const tokens = matches.map((match) => match.alternative);
        const textScore = scoreMatched(entry, matches, normalizedQuery);
        const { boost, reasons } = hasSoft ? evaluateSoftAttributes(entry, soft) : { boost: 0, reasons: [] };
        scored.push({
          entry,
          score: textScore + boost,
          softBoost: boost,
          tokens,
          reasons: [...hardReasons, ...reasons],
        });
      }
    }

    // When soft filters are requested without a text query, prefer candidates that
    // hit at least one soft attribute; fall back gracefully (with relaxed_filters)
    // only if none matched, preventing zero-result dead ends.
    let relaxedFilters = [];
    if (hasSoft && !normalizedQuery) {
      const matchedSoft = scored.filter((item) => item.softBoost > 0);
      if (matchedSoft.length > 0) {
        scored = matchedSoft;
      } else if (scored.length > 0) {
        relaxedFilters = requestedSoftKeys;
      }
    } else if (hasSoft && scored.length > 0 && scored.every((item) => item.softBoost === 0)) {
      relaxedFilters = requestedSoftKeys;
    }

    const useScoreSort = (normalizedQuery || hasSoft) && sort === 'relevance';
    scored.sort((a, b) => {
      if (useScoreSort && a.score !== b.score) return b.score - a.score;
      const ao = typeof a.entry.record.sort_order === 'number' ? a.entry.record.sort_order : Number.POSITIVE_INFINITY;
      const bo = typeof b.entry.record.sort_order === 'number' ? b.entry.record.sort_order : Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return a.entry.order - b.entry.order;
    });

    const items = scored.slice(offset, offset + limit).map(({ entry, tokens, reasons }) => {
      const card = publicRecord(entry, { baseUrl });
      if (normalizedQuery) {
        const snippet = snippetFor(entry, tokens);
        if (snippet) card.match_snippet = snippet;
      }
      if (reasons.length) card.match_reasons = reasons;
      return card;
    });

    const total = scored.length;
    const result = {
      catalog_version: catalogVersion,
      total,
      limit,
      offset,
      next_offset: offset + items.length < total ? offset + items.length : null,
      items,
    };
    if (relaxedFilters.length) result.relaxed_filters = relaxedFilters;
    return result;
  }

  function getCard(id, { mode = 'full' } = {}) {
    const entry = byId.get(String(id || ''));
    if (!entry) return null;
    const isBrief = mode === 'brief';
    return {
      catalog_version: catalogVersion,
      mode: isBrief ? 'brief' : 'full',
      card: publicRecord(entry, {
        baseUrl,
        includePrompt: !isBrief,
        includeFullReference: true,
      }),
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
    const surfaces = {};
    const kinds = {};
    const palette_modes = {};
    const moods = {};
    const styles = {};
    const industries = {};
    let complete = 0;
    let annotated = 0;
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
      const ref = entry.reference;
      if (ref) {
        annotated += 1;
        if (ref.surface) surfaces[ref.surface] = (surfaces[ref.surface] || 0) + 1;
        if (ref.kind) kinds[ref.kind] = (kinds[ref.kind] || 0) + 1;
        if (ref.palette?.mode) palette_modes[ref.palette.mode] = (palette_modes[ref.palette.mode] || 0) + 1;
        for (const m of asArray(ref.mood)) moods[m] = (moods[m] || 0) + 1;
        for (const s of asArray(ref.style)) styles[s] = (styles[s] || 0) + 1;
        if (ref.content?.industry) industries[ref.content.industry] = (industries[ref.content.industry] || 0) + 1;
      }
    }

    return {
      catalog_version: catalogVersion,
      total: entries.length,
      complete,
      annotated,
      images,
      videos,
      concepts,
      motionsites,
      community,
      categories,
      types,
      surfaces,
      kinds,
      palette_modes,
      moods,
      styles,
      industries,
    };
  }

  function jaccardDistance(aList, bList) {
    const a = new Set(aList);
    const b = new Set(bList);
    if (a.size === 0 && b.size === 0) return 0;
    let inter = 0;
    for (const v of a) if (b.has(v)) inter += 1;
    const union = a.size + b.size - inter;
    return union === 0 ? 0 : 1 - inter / union;
  }

  function aestheticDistance(aEntry, bEntry) {
    const ra = aEntry.reference;
    const rb = bEntry.reference;
    if (!ra || !rb) return 0.5;
    let dist = 0;
    if (ra.palette?.mode !== rb.palette?.mode) dist += 0.25;
    dist += 0.25 * jaccardDistance(asArray(ra.style), asArray(rb.style));
    dist += 0.15 * jaccardDistance(asArray(ra.mood), asArray(rb.mood));
    if (ra.typography?.heading_style !== rb.typography?.heading_style) dist += 0.15;
    if (ra.layout?.grid !== rb.layout?.grid) dist += 0.06;
    dist += 0.04 * jaccardDistance(asArray(ra.layout?.structure), asArray(rb.layout?.structure));
    dist += 0.10 * jaccardDistance(aEntry.colorFamilies, bEntry.colorFamilies);
    return Number(dist.toFixed(3));
  }

  function directionLabel(entry) {
    const ref = entry.reference;
    if (!ref) return entry.record.category || entry.record.type || 'reference';
    const parts = [];
    if (ref.palette?.mode) parts.push(ref.palette.mode);
    const topStyles = asArray(ref.style).slice(0, 2);
    if (topStyles.length) parts.push(topStyles.join(' / '));
    if (ref.typography?.heading_style) parts.push(ref.typography.heading_style);
    if (ref.layout?.grid) parts.push(ref.layout.grid);
    return parts.join(' · ');
  }

  function describeDistinctions(entry, others) {
    const ref = entry.reference;
    if (!ref || !others.length) return [];
    const notes = [];
    const otherModes = new Set(others.map((o) => o.reference?.palette?.mode).filter(Boolean));
    if (ref.palette?.mode && !otherModes.has(ref.palette.mode)) {
      notes.push(`palette_mode:${ref.palette.mode} (unique among directions)`);
    }
    const otherHeading = new Set(others.map((o) => o.reference?.typography?.heading_style).filter(Boolean));
    if (ref.typography?.heading_style && !otherHeading.has(ref.typography.heading_style)) {
      notes.push(`typography:${ref.typography.heading_style}`);
    }
    const otherStyles = new Set(others.flatMap((o) => asArray(o.reference?.style)));
    const uniqueStyles = asArray(ref.style).filter((s) => !otherStyles.has(s)).slice(0, 2);
    if (uniqueStyles.length) notes.push(`style:${uniqueStyles.join(', ')}`);

    const otherMoods = new Set(others.flatMap((o) => asArray(o.reference?.mood)));
    const uniqueMoods = asArray(ref.mood).filter((m) => !otherMoods.has(m)).slice(0, 2);
    if (uniqueMoods.length) notes.push(`mood:${uniqueMoods.join(', ')}`);

    const otherGrids = new Set(others.map((o) => o.reference?.layout?.grid).filter(Boolean));
    if (ref.layout?.grid && !otherGrids.has(ref.layout.grid)) {
      notes.push(`grid:${ref.layout.grid}`);
    }
    return notes;
  }

  function composeMoodboard(input = {}) {
    const brief = String(input.brief ?? input.query ?? '').trim();
    if (brief.length > 200) throw new Error('brief must be 200 characters or fewer');
    const count = Math.min(Math.max(Number(input.count) || 3, 2), 5);
    const diversity = input.diversity === 'high' ? 'high' : 'balanced';
    const lambda = diversity === 'high' ? 0.75 : 0.55;

    // Pull a candidate pool of up to 48 relevant references.
    const poolSize = 48;
    const baseInput = {
      ...input,
      query: brief,
      limit: poolSize,
      offset: 0,
      sort: 'relevance',
    };
    let searchRes = searchCards(baseInput);
    let widened = false;

    // If a very narrow brief yielded fewer than `count` items, widen by relaxing
    // the text query while keeping structural filters (surface/kind/palette_mode).
    if (searchRes.items.length < count && brief) {
      const fallbackRes = searchCards({
        ...baseInput,
        query: '',
        limit: poolSize,
      });
      const seen = new Set(searchRes.items.map((item) => item.id));
      const mergedItems = [...searchRes.items];
      for (const item of fallbackRes.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          mergedItems.push(item);
        }
        if (mergedItems.length >= poolSize) break;
      }
      searchRes = { ...searchRes, items: mergedItems };
      widened = true;
    }

    const candidates = searchRes.items
      .map((item, rank) => ({
        item,
        entry: byId.get(item.id),
        // Normalized relevance in (0, 1] favoring higher-ranked search hits + craft quality.
        relevance: 1 / (1 + rank * 0.12) + ((byId.get(item.id)?.reference?.craft?.quality || 7) - 7) * 0.03,
      }))
      .filter((c) => Boolean(c.entry));

    const picked = [];
    const remaining = [...candidates];

    while (picked.length < count && remaining.length > 0) {
      if (picked.length === 0) {
        picked.push(remaining.shift());
        continue;
      }
      let bestIdx = 0;
      let bestMmr = -Infinity;
      for (let i = 0; i < remaining.length; i += 1) {
        const cand = remaining[i];
        let minDist = Infinity;
        for (const chosen of picked) {
          const d = aestheticDistance(cand.entry, chosen.entry);
          if (d < minDist) minDist = d;
        }
        const mmr = (1 - lambda) * cand.relevance + lambda * minDist;
        if (mmr > bestMmr) {
          bestMmr = mmr;
          bestIdx = i;
        }
      }
      picked.push(remaining.splice(bestIdx, 1)[0]);
    }

    const directions = picked.map(({ item, entry }, idx) => {
      const ref = entry.reference;
      const others = picked.filter((_, j) => j !== idx).map((p) => p.entry);
      return {
        direction_index: idx + 1,
        direction_label: directionLabel(entry),
        summary: ref?.summary || item.description || item.title,
        summary_zh: ref?.summary_zh || null,
        distinct_from_others: describeDistinctions(entry, others),
        why_it_works: ref?.craft?.why_it_works || [],
        avoid: ref?.craft?.avoid || [],
        tokens: ref
          ? {
              palette_mode: ref.palette.mode,
              colors: ref.palette.colors,
              color_families: entry.colorFamilies,
              heading_style: ref.typography.heading_style,
              body_style: ref.typography.body_style,
              families: ref.typography.families,
              layout_grid: ref.layout.grid,
              layout_structure: ref.layout.structure,
              whitespace: ref.layout.whitespace,
              motion_presence: ref.motion.presence,
            }
          : null,
        card: item,
      };
    });

    // Pairwise diversity score (0-1) so callers can see how distinct the board is.
    let pairSum = 0;
    let pairCount = 0;
    for (let i = 0; i < picked.length; i += 1) {
      for (let j = i + 1; j < picked.length; j += 1) {
        pairSum += aestheticDistance(picked[i].entry, picked[j].entry);
        pairCount += 1;
      }
    }

    const out = {
      catalog_version: catalogVersion,
      brief: brief || null,
      diversity,
      diversity_score: pairCount ? Number((pairSum / pairCount).toFixed(3)) : 0,
      pool_size: candidates.length,
      directions,
    };
    if (widened) out.widened_from_brief = true;
    return out;
  }

  return {
    root,
    baseUrl,
    catalogVersion,
    size: entries.length,
    searchCards,
    getCard,
    composeMoodboard,
    getStats,
    suggestCardIds,
  };
}

export { mediaKind, normalize, analyzeQuery };
