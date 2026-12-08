// =======================================================
// MotionSites Prompts - client script (darkroom edition)
//
// Layout of this file:
//   1. i18n            6. views (sheet / reel / index)   11. boot
//   2. helpers         7. hero reel
//   3. data layer      8. table of contents
//   4. media + queue   9. screening room (detail + URL)
//   5. filter + render 10. command palette, theme, keys
// =======================================================

// -------- 1. i18n (default zh-CN) --------
const I18N = {
  'zh-CN': {
    skip: '跳到目录',
    heroTitle: '{n} 个动效页面，<br>附完整复刻提示词。',
    heroLede: '每一页都配着预览和完整提示词：挑一个，复制，或用 MCP 直接交给你的 AI。',
    heroNote: '免费开放 · 无需登录 · 支持 MCP 直连',
    heroNow: '正在放映',
    mcpTitle: '把这 {n} 条接入你的 AI',
    mcpSub: '让 Claude、Cursor、opencode、VS Code 或 ChatGPT 直接搜索目录、读取完整提示词、拿到预览地址。免费、只读、无需账号。',
    mcpCta: '查看接入方式',
    browse: '浏览目录',
    openScene: '打开这一条',
    prev: '上一条',
    next: '下一条',
    tocTitle: '目录',
    tocSub: '{c} 个分类 · 前 {k} 章占 {p}%',
    tocAll: '其余 {n} 个分类',
    tocPeek: '{n} 条',
    reel: '放映',
    sheet: '印相',
    index: '索引',
    viewReel: '放映视图 (1)',
    viewSheet: '印相视图 (2)',
    viewIndex: '索引视图 (3)',
    searchShort: '搜索',
    searchTitle: '搜索与筛选 (⌘K)',
    searchPlaceholder: '搜索标题、描述、标签、编号…',
    theme: '切换明暗 (T)',
    language: '语言',
    backToTop: '回到顶部',
    prompt: '提示词',
    copy: '复制提示词',
    copiedShort: '✓ 已复制',
    copyDone: '已复制到剪贴板',
    copyFail: '复制失败，请手动选中',
    export: '导出 .md',
    exportDone: '已导出',
    close: '关闭 (Esc)',
    catLabel: '分类',
    allCatsChip: '全部',
    videoOnly: '仅看视频',
    typeLabel: '类型',
    mediaLabel: '媒体',
    sourceLabel: '来源',
    keysSelect: '↑↓ 选择',
    keysOpen: '↵ 打开',
    keysClose: 'Esc 关闭',
    countLine: '<b>{n}</b> / {total}',
    empty: '没有匹配的条目',
    emptyHint: '换个关键词，或在 ⌘K 里放宽筛选',
    failedToLoad: '数据加载失败',
    video: '视频',
    image: '图片',
    concept: '概念图',
    sourceMotionsites: 'MotionSites',
    sourceCommunity: '社区',
    fullPrompt: '完整提示词',
    metadataOnly: '仅元数据',
    modalLoading: '加载中…',
    noFullPromptHint: '该条目暂无完整提示词，这里保留公开的预览与来源链接。',
    metaSection: '可用元数据',
    metaSource: '来源链接',
    metaOriginal: '原站页面',
    metaOpenImage: '查看原图',
    metaOpenVideo: '查看原视频',
    metaOpenSource: '打开来源',
    metaCreatedAt: '收录时间',
    metaSortOrder: '排序权重',
    metaLocal: '本地资源',
    metaNoRemote: '该条目未提供远端预览地址。',
    factCategory: '分类',
    factId: 'ID',
    copyMcp: '复制 MCP 引用',
    copiedMcp: '已复制 MCP 引用',
    factType: '类型',
    factSource: '来源',
    factMedia: '媒体',
    factLength: '正文',
    factAuthor: '作者',
    factIndexed: '收录',
    promptStat: '{c} 字符 · ≈{k} tokens',
    sortNum: '编号',
    sortTitle: '标题',
    sortCat: '分类',
    sortKind: '媒体',
    clearFilters: '清除筛选',
    less: '收起',
    cmdCount: '{n} / {total} 条',
    cmdEmpty: '没有匹配项',
    srcOriginal: '原站 ↗',
    srcCommunity: '来源 ↗',
    footerStats: 'MotionSites Prompts · {n} 条提示词 · {v} 条视频 · {c} 个分类',
    keySearch: '搜索',
    keyView: '视图',
    keyFlip: '翻页',
    keyCopy: '复制',
    keyTheme: '主题',
    keySheet: '提示词'
  },
  'en': {
    skip: 'Skip to catalogue',
    heroTitle: '{n} motion pages,<br>prompts included.',
    heroLede: 'Every page ships with its preview and the full prompt. Pick one, copy it, or hand it straight to your AI over MCP.',
    heroNote: 'Free · No login · MCP ready',
    heroNow: 'Now showing',
    mcpTitle: 'Give your AI all {n} cards',
    mcpSub: 'Let Claude, Cursor, opencode, VS Code or ChatGPT search the catalogue, read the complete prompt and get preview URLs. Free, read-only, no account.',
    mcpCta: 'See how to connect',
    browse: 'Browse the catalogue',
    openScene: 'Open this scene',
    prev: 'Previous',
    next: 'Next',
    tocTitle: 'Contents',
    tocSub: '{c} categories · the first {k} cover {p}%',
    tocAll: '{n} more categories',
    tocPeek: '{n} entries',
    reel: 'Reel',
    sheet: 'Sheet',
    index: 'Index',
    viewReel: 'Reel view (1)',
    viewSheet: 'Contact sheet (2)',
    viewIndex: 'Index view (3)',
    searchShort: 'Search',
    searchTitle: 'Search and filter (⌘K)',
    searchPlaceholder: 'Search titles, descriptions, tags, numbers…',
    theme: 'Toggle theme (T)',
    language: 'Language',
    backToTop: 'Back to top',
    prompt: 'Prompt',
    copy: 'Copy prompt',
    copiedShort: '✓ Copied',
    copyDone: 'Copied to clipboard',
    copyFail: 'Copy failed - select manually',
    export: 'Export .md',
    exportDone: 'Exported',
    close: 'Close (Esc)',
    catLabel: 'Cat',
    allCatsChip: 'All',
    videoOnly: 'Videos only',
    typeLabel: 'Type',
    mediaLabel: 'Media',
    sourceLabel: 'Source',
    keysSelect: '↑↓ select',
    keysOpen: '↵ open',
    keysClose: 'Esc close',
    countLine: '<b>{n}</b> / {total}',
    empty: 'Nothing matches',
    emptyHint: 'Try another query, or loosen the filters in ⌘K',
    failedToLoad: 'Failed to load the catalogue',
    video: 'Video',
    image: 'Image',
    concept: 'Concept',
    sourceMotionsites: 'MotionSites',
    sourceCommunity: 'Community',
    fullPrompt: 'Full prompt',
    metadataOnly: 'Metadata only',
    modalLoading: 'Loading…',
    noFullPromptHint: 'The full prompt body is not in this catalogue; the public preview and source link are kept here.',
    metaSection: 'Available metadata',
    metaSource: 'Source links',
    metaOriginal: 'Original page',
    metaOpenImage: 'View source image',
    metaOpenVideo: 'View source video',
    metaOpenSource: 'Open source',
    metaCreatedAt: 'Indexed on',
    metaSortOrder: 'Sort weight',
    metaLocal: 'Local asset',
    metaNoRemote: 'No remote preview URL was published for this entry.',
    factCategory: 'Category',
    factId: 'ID',
    copyMcp: 'Copy MCP ref',
    copiedMcp: 'MCP reference copied',
    factType: 'Type',
    factSource: 'Source',
    factMedia: 'Media',
    factLength: 'Body',
    factAuthor: 'Author',
    factIndexed: 'Indexed',
    promptStat: '{c} chars · ≈{k} tokens',
    sortNum: 'No.',
    sortTitle: 'Title',
    sortCat: 'Category',
    sortKind: 'Media',
    clearFilters: 'Clear filters',
    less: 'Less',
    cmdCount: '{n} / {total}',
    cmdEmpty: 'No matches',
    srcOriginal: 'Original ↗',
    srcCommunity: 'Source ↗',
    footerStats: 'MotionSites Prompts · {n} prompts · {v} videos · {c} categories',
    keySearch: 'search',
    keyView: 'views',
    keyFlip: 'flip',
    keyCopy: 'copy',
    keyTheme: 'theme',
    keySheet: 'prompt'
  }
};

let LANG = (() => {
  try {
    const stored = localStorage.getItem('ms.lang');
    if (stored && I18N[stored]) return stored;
  } catch (e) {}
  return 'zh-CN';
})();

// t() interpolates {name} placeholders. Values are inserted as-is, so callers pass
// already-escaped or numeric values only.
const t = (k, vars) => {
  let s = I18N[LANG][k];
  if (s == null) s = I18N['en'][k];
  if (s == null) s = k;
  if (vars) for (const v in vars) s = s.split('{' + v + '}').join(String(vars[v]));
  return s;
};

// -------- 2. helpers --------
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad3 = (n) => String(n == null ? 0 : n).padStart(3, '0');
// A handful of source titles are stored all lowercase ("guardnet landing"). Normalise those for
// display, and leave titles that already carry intentional casing alone.
const displayTitle = (s) => {
  const str = String(s == null ? '' : s);
  return /[A-Z]/.test(str) ? str : str.replace(/\b[a-z]/g, (c) => c.toUpperCase());
};
// Section labels come out of the prompt body verbatim; strip the Markdown punctuation.
const cleanLabel = (s) => String(s || '').replace(/[`*_]/g, '').replace(/[:：]\s*$/, '').replace(/\s+/g, ' ').trim();
const fnv = (id) => { let h = 2166136261 >>> 0; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

function debounce(fn, ms) {
  let timer = null;
  return function () {
    const args = arguments;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; fn.apply(null, args); }, ms);
  };
}

// Run a DOM mutation inside a view transition when the browser has one.
function withVT(fn) {
  if (!document.startViewTransition || reducedMotion()) { fn(); return Promise.resolve(); }
  try {
    const vt = document.startViewTransition(fn);
    return vt.finished.catch(function () {});
  } catch (e) {
    fn();
    return Promise.resolve();
  }
}

const STATE = { q: '', cat: '', type: '', source: '', media: '', view: 'sheet', sort: 'num', dir: 1 };

// Normalised type keys -> [en, zh] labels. The source data has casing duplicates
// ("Mobile"/"mobile", "component"/"components"), so filtering groups on the key.
const TYPE_LABELS = {
  'hero': ['Hero', '首屏'],
  'landing-page': ['Landing Page', '落地页'],
  'landing': ['Landing Page', '落地页'],
  'component': ['Component', '组件'],
  'components': ['Component', '组件'],
  'features': ['Features', '功能区'],
  'mobile': ['Mobile', '移动端'],
  'mobile-app': ['Mobile App', '移动应用'],
  'section': ['Section', '区块'],
  'pricing': ['Pricing', '定价'],
  'form': ['Form', '表单'],
  'dashboard': ['Dashboard', '仪表盘'],
  'footer': ['Footer', '页脚'],
  'background': ['Background', '背景'],
  'cta': ['CTA', '行动号召'],
  'about': ['About', '关于'],
  'carousel': ['Carousel', '轮播'],
  'animation': ['Animation', '动效'],
  'onboarding': ['Onboarding', '引导'],
  'testimonials': ['Testimonials', '用户评价'],
  'email': ['Email', '邮件'],
  'design-systems-styles': ['Design System', '设计系统'],
  'faq': ['FAQ', '常见问题'],
  'other': ['Other', '其他'],
  'auth-login': ['Auth', '登录注册'],
  'portfolio': ['Portfolio', '作品集'],
  'blog-editorial': ['Editorial', '博客 / 编辑'],
  'blog': ['Editorial', '博客 / 编辑'],
  '404': ['404', '404 页'],
  'stats': ['Stats', '数据'],
  'calendar': ['Calendar', '日历'],
  'ai-chat': ['AI Chat', 'AI 对话'],
  '3d website': ['3D', '3D'],
  '3d-website': ['3D', '3D']
};
const normType = (v) => String(v || '').trim().toLowerCase();
const typeLabel = (key) => {
  const pair = TYPE_LABELS[key];
  if (pair) return LANG === 'zh-CN' ? pair[1] : pair[0];
  return String(key || '—').replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
};
const kindLabel = (kind) => (kind === 'video' ? t('video') : kind === 'image' ? t('image') : t('concept'));
const sourceLabel = (x) => ((x.source_kind || 'motionsites') === 'community' ? t('sourceCommunity') : t('sourceMotionsites'));

// -------- 3. data layer --------
let DATA = [];
let LIST = [];
let LITE = null;
let __MS_BOOT_DONE = false;
let __MS_TEXT_CACHE = Object.create(null);
let __MS_TEXT_PROMISES = Object.create(null);
let __MS_TEXT_INDEX = null;
let __MS_TEXT_INDEX_PROMISE = null;
let __MS_DETAILS_PROMISE = null;
let __MS_MEDIA_OBSERVER = null;
const __MS_VIDEO_MAX_CONCURRENT = 8;
const __MS_VIDEO_MAX_RETRIES = 2;
const __MS_VIDEO_RETRY_DELAY_MS = 700;
const __MS_VIDEO_STALL_TIMEOUT_MS = 30000;
const __MS_VIDEO_QUEUE = [];
let __MS_VIDEO_ACTIVE = 0;

async function fetchJSON(url) {
  // BUST-CACHE: append a build stamp so each deploy invalidates browser caches.
  const sep = url.includes('?') ? '&' : '?';
  const fullUrl = url + sep + 'v=20261208v2';
  const res = await fetch(fullUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error('fetchJSON ' + url + ' ' + res.status);
  return res.json();
}

function loadDetails() {
  if (window.__MS_DETAILS_CACHE__) return Promise.resolve(window.__MS_DETAILS_CACHE__);
  if (!__MS_DETAILS_PROMISE) {
    __MS_DETAILS_PROMISE = fetchJSON('data/catalog-details.json')
      .then(function (value) {
        window.__MS_DETAILS_CACHE__ = value || {};
        return window.__MS_DETAILS_CACHE__;
      })
      .catch(function () {
        // Do not cache a transient failure; the next open can retry.
        __MS_DETAILS_PROMISE = null;
        return {};
      });
  }
  return __MS_DETAILS_PROMISE;
}

function ensureTextIndex() {
  if (!__MS_TEXT_INDEX_PROMISE) {
    __MS_TEXT_INDEX_PROMISE = fetchJSON('data/catalog-text-index.json')
      .then(function (v) { __MS_TEXT_INDEX = v; return v; })
      .catch(function () {
        // A failed prefetch must not poison every later open.
        __MS_TEXT_INDEX_PROMISE = null;
        throw new Error('text index unavailable');
      });
  }
  return __MS_TEXT_INDEX_PROMISE;
}

async function loadPromptText(id) {
  if (!id) return '';
  if (__MS_TEXT_CACHE[id] != null) return __MS_TEXT_CACHE[id];
  if (__MS_TEXT_PROMISES[id]) return __MS_TEXT_PROMISES[id];
  let idx;
  try {
    idx = await ensureTextIndex();
  } catch (e) {
    return '';
  }
  const rel = idx[id];
  if (!rel) { __MS_TEXT_CACHE[id] = ''; return ''; }
  const p = (async function () {
    try {
      const res = await fetch('data/' + rel + '?v=20261208v2', { cache: 'no-store' });
      if (!res.ok) throw new Error('text ' + id + ' ' + res.status);
      const txt = await res.text();
      __MS_TEXT_CACHE[id] = txt;
      return txt;
    } catch (e) {
      // Leave the cache empty so reopening can retry.
      return '';
    } finally {
      delete __MS_TEXT_PROMISES[id];
    }
  })();
  __MS_TEXT_PROMISES[id] = p;
  return p;
}

function mergeDetails(card, details) {
  if (!card || !details) return;
  for (const key in details) {
    if (details[key] !== undefined && card[key] === undefined) card[key] = details[key];
  }
}

// -------- 4. media + lazy queue --------
// The published data has 54 records with no `local_kind` (50 of them are .mp4 by
// extension), so the extension is the source of truth and `local_kind` is a fallback.
function kindOf(x) {
  const rel = x.local_rel || x.poster_rel || '';
  const ext = (String(rel).split('?')[0].split('#')[0].split('.').pop() || '').toLowerCase();
  if (ext === 'mp4' || ext === 'webm' || ext === 'mov' || ext === 'm4v') return 'video';
  if (ext === 'm3u8') return 'concept';
  if (ext === 'webp' || ext === 'gif' || ext === 'png' || ext === 'jpg' || ext === 'jpeg') return 'image';
  const k = x.local_kind;
  if (k === 'mp4' || k === 'webm') return 'video';
  if (k === 'hls') return 'concept';
  if (k === 'webp' || k === 'gif' || k === 'png' || k === 'jpeg') return 'image';
  return rel ? 'image' : 'concept';
}

// Neutral loading state: the number is the only thing on screen until the frame paints.
function placeholderHTML(x) {
  return '<div class="ph-art"><span class="ph-num">' + pad3(x._n) + '</span></div>';
}

function onImgError(e) {
  const img = e.target;
  if (!img || img.tagName !== 'IMG') return;
  const tries = Number(img.dataset.retry || 0);
  if (tries < 2) {
    img.dataset.retry = String(tries + 1);
    const current = img.getAttribute('src') || '';
    if (!current) return;
    const base = current.replace(/([?&])r=\d+/g, '$1').replace(/[?&]$/, '');
    const sep = base.includes('?') ? '&' : '?';
    setTimeout(() => { img.src = base + sep + 'r=' + Date.now(); }, 400 * (tries + 1));
    return;
  }
  if (img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.style.display = 'none';
  const card = img.closest('.frame');
  if (!card) return;
  const rec = DATA.find((x) => x.id === card.dataset.id);
  if (!rec) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = placeholderHTML(rec);
  img.parentNode.appendChild(wrap.firstChild);
}

function lazyMediaOf(x) {
  const kind = x._kind;
  const src = x.local_rel || '';
  const title = esc(x.title || x.id || '');
  const ph = placeholderHTML(x);
  const poster = (x.poster_rel && typeof x.poster_rel === 'string') ? x.poster_rel : '';
  if (kind !== 'video' && kind !== 'image') {
    return '<div class="media" data-armed="1" data-kind="placeholder">' + ph + '</div>';
  }
  return '<div class="media" data-armed="1" data-kind="' + kind + '" data-src="' + esc(src) + '" data-title="' + title + '"' + (poster ? ' data-poster="' + esc(poster) + '"' : '') + '>' + ph + '</div>';
}

function finishVideoMedia(item, state) {
  if (item.settled) return;
  item.settled = true;
  if (item.timer) clearTimeout(item.timer);
  const el = item.el;
  if (state === 'ready') {
    el.dataset.mediaState = 'ready';
    const ph = el.querySelector('.ph-art');
    if (ph) ph.remove();
    const v = el.querySelector('video');
    if (v) v.style.opacity = '1';
  } else {
    el.dataset.mediaState = 'error';
    const ph = el.querySelector('.ph-art');
    if (ph) ph.remove();
    const error = document.createElement('div');
    error.className = 'media-error';
    error.textContent = t('failedToLoad');
    el.appendChild(error);
  }
  __MS_VIDEO_ACTIVE = Math.max(0, __MS_VIDEO_ACTIVE - 1);
  pumpVideoMedia();
}

function retryVideoMedia(item, video) {
  if (item.settled) return;
  item.settled = true;
  if (item.timer) clearTimeout(item.timer);
  if (video) video.remove();
  __MS_VIDEO_ACTIVE = Math.max(0, __MS_VIDEO_ACTIVE - 1);
  if (item.attempt < __MS_VIDEO_MAX_RETRIES && item.el.isConnected) {
    item.el.dataset.mediaState = 'retrying';
    setTimeout(function () {
      if (item.el.isConnected) {
        __MS_VIDEO_QUEUE.push({ el: item.el, src: item.src, tit: item.tit, poster: item.poster || '', attempt: item.attempt + 1, settled: false });
      }
      pumpVideoMedia();
    }, __MS_VIDEO_RETRY_DELAY_MS * (item.attempt + 1));
  } else {
    item.el.dataset.mediaState = 'error';
    const ph = item.el.querySelector('.ph-art');
    if (ph) ph.remove();
    const error = document.createElement('div');
    error.className = 'media-error';
    error.textContent = t('failedToLoad');
    item.el.appendChild(error);
  }
  pumpVideoMedia();
}

function startVideoMedia(item) {
  const el = item.el;
  if (!el || !el.isConnected) {
    __MS_VIDEO_ACTIVE = Math.max(0, __MS_VIDEO_ACTIVE - 1);
    pumpVideoMedia();
    return;
  }
  el.dataset.mediaState = 'loading';
  const video = document.createElement('video');
  video.className = 'media-video';
  video.autoplay = true;
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  // Hide the video until it has actually painted a frame: a stalled response would
  // otherwise leave a black <video> covering the placeholder.
  video.style.opacity = '0';
  video.style.transition = 'opacity .35s ease';
  video.setAttribute('aria-label', item.tit);
  if (item.poster) video.poster = item.poster;
  video.addEventListener('loadeddata', function () { finishVideoMedia(item, 'ready'); }, { once: true });
  video.addEventListener('canplay', function () { finishVideoMedia(item, 'ready'); }, { once: true });
  video.addEventListener('error', function () { retryVideoMedia(item, video); }, { once: true });
  item.timer = setTimeout(function () { retryVideoMedia(item, video); }, __MS_VIDEO_STALL_TIMEOUT_MS);
  video.src = item.src;
  el.appendChild(video);
  video.load();
  const playPromise = video.play();
  if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(function () {});
}

function queueVideoMedia(el, src, tit, poster) {
  if (!el || !el.isConnected || el.dataset.mediaState) return;
  el.dataset.mediaState = 'queued';
  __MS_VIDEO_QUEUE.push({ el: el, src: src, tit: tit, poster: poster || '', attempt: 0, settled: false });
  pumpVideoMedia();
}

function pumpVideoMedia() {
  while (__MS_VIDEO_ACTIVE < __MS_VIDEO_MAX_CONCURRENT && __MS_VIDEO_QUEUE.length) {
    const item = __MS_VIDEO_QUEUE.shift();
    if (!item.el || !item.el.isConnected || item.el.dataset.mediaState === 'ready') continue;
    __MS_VIDEO_ACTIVE += 1;
    startVideoMedia(item);
  }
}

function setupMediaObserver() {
  if (typeof IntersectionObserver === 'undefined') return null;
  if (__MS_MEDIA_OBSERVER) return __MS_MEDIA_OBSERVER;
  __MS_MEDIA_OBSERVER = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      const el = en.target;
      if (!el || el.dataset.armed !== '1') return;
      delete el.dataset.armed;
      __MS_MEDIA_OBSERVER.unobserve(el);
      const kind = el.dataset.kind;
      const src = el.dataset.src || '';
      const tit = el.dataset.title || '';
      const poster = el.dataset.poster || '';
      if (kind === 'image') {
        const ph = el.querySelector('.ph-art');
        if (ph) ph.remove();
        const tmp = document.createElement('div');
        tmp.innerHTML = '<img src="' + esc(src) + '" alt="' + tit + '" loading="lazy" decoding="async">';
        while (tmp.firstChild) el.appendChild(tmp.firstChild);
      } else if (kind === 'video') {
        // Hand the video to the global queue (concurrency-capped, retries on stall
        // or error). The placeholder stays until a frame actually plays.
        queueVideoMedia(el, src, tit, poster);
      }
    });
  }, { rootMargin: '300px 0px', threshold: 0.01 });
  return __MS_MEDIA_OBSERVER;
}

function observeMediaIn(root) {
  const obs = setupMediaObserver();
  if (!obs || !root) return;
  const nodes = (root.nodeType === 1 ? root : document).querySelectorAll('.media[data-armed="1"]');
  for (let i = 0; i < nodes.length; i++) obs.observe(nodes[i]);
}

// -------- 5. filter + render --------
// Chinese has no spaces, so a whole phrase would only match cards containing that
// exact phrase. Match overlapping CJK bigrams instead; a card has to cover at least
// half of them. Mirrors analyzeQuery() in mcp/src/catalog.js.
const CJK_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const CJK_STOP_RE = /[的了和与及或在是有个款种带让把从到对也就都很超又而并等为以于之被将着过吗呢吧啊]/;

function analyzeQuery(query) {
  const ascii = [];
  const terms = [];
  query.split(/[^\p{L}\p{N}]+/u).filter(Boolean).forEach(function (part) {
    const runs = part.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+|[^\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+/g) || [part];
    runs.forEach(function (run) {
      if (!CJK_CHAR.test(run)) {
        ascii.push(run);
        return;
      }
      run.split(CJK_STOP_RE).forEach(function (segment) {
        if (!segment) return;
        if (segment.length === 1) {
          terms.push(segment);
          return;
        }
        for (let i = 0; i < segment.length - 1; i += 1) terms.push(segment.slice(i, i + 2));
      });
    });
  });
  if (!terms.length && !ascii.length && CJK_CHAR.test(query)) terms.push(query);
  const need = terms.length <= 2 ? terms.length : Math.max(2, Math.ceil(terms.length * 0.5));
  return { ascii: ascii, terms: terms, need: need };
}

function matchesQuery(x, parsed) {
  const hay = (x.title + ' ' + (x.description || '') + ' ' + x.id + ' ' + (x.category || '') + ' ' + (x.type || '') + ' ' + pad3(x._n) + ' ' + (x.prompt_text || '') + ' ' + (x.source_repo || '') + ' ' + (x.source_path || '') + ' ' + (Array.isArray(x.tags) ? x.tags.join(' ') : '')).toLowerCase();
  if (!parsed.ascii.every((tk) => hay.includes(tk))) return false;
  if (!parsed.terms.length) return true;
  let matched = 0;
  for (const tk of parsed.terms) {
    if (hay.includes(tk)) matched += 1;
  }
  return matched >= parsed.need;
}

const SORTERS = {
  num: (a, b) => a._n - b._n,
  title: (a, b) => a.title.localeCompare(b.title, LANG === 'zh-CN' ? 'zh-Hans-CN' : 'en'),
  cat: (a, b) => (a.category || '').localeCompare(b.category || '', 'en') || a._n - b._n,
  kind: (a, b) => a._kind.localeCompare(b._kind) || a._n - b._n
};

function filtered() {
  let list = DATA;
  if (STATE.cat) list = list.filter((x) => x.category === STATE.cat);
  if (STATE.type) list = list.filter((x) => x._type === STATE.type);
  if (STATE.media) list = list.filter((x) => x._kind === STATE.media);
  if (STATE.source) list = list.filter((x) => (x.source_kind || 'motionsites') === STATE.source);
  const q = STATE.q.trim().toLowerCase();
  if (q) {
    const parsed = analyzeQuery(q);
    list = list.filter((x) => matchesQuery(x, parsed));
  }
  if (STATE.sort !== 'num') {
    const cmp = SORTERS[STATE.sort] || SORTERS.num;
    list = list.slice().sort((a, b) => cmp(a, b) * STATE.dir);
  }
  return list;
}

function render() {
  LIST = filtered();
  $('count').innerHTML = t('countLine', { n: LIST.length.toLocaleString(), total: DATA.length.toLocaleString() }) + (STATE.cat ? ' · ' + esc(STATE.cat) : '');
  $('crumbs').textContent = LIST.length.toLocaleString() + ' / ' + DATA.length.toLocaleString() + (STATE.cat ? ' · ' + STATE.cat : '');
  renderActiveFilters();
  renderCatChips();
  renderVideoToggle();
  syncTocCurrent();
  renderProgressive(LIST);
  if (CMD.open) renderCmdResults();
}

let __MS_RENDER_GEN = 0;
let __MS_RENDER_PAUSED = false;
let __MS_RENDER_RESUME = null;

function resumeProgressiveRender() {
  __MS_RENDER_PAUSED = false;
  const resume = __MS_RENDER_RESUME;
  __MS_RENDER_RESUME = null;
  if (resume && typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(resume);
}

function renderProgressive(list) {
  const gen = ++__MS_RENDER_GEN;
  if (typeof requestAnimationFrame === 'undefined') {
    renderBatch(list, 0, list.length);
    return;
  }
  // The first batch is synchronous so a view transition (or a FLIP) has real DOM to
  // snapshot; the rest streams in on the next frames.
  const BATCH = STATE.view === 'index' ? 240 : 60;
  let i = renderBatch(list, 0, BATCH);
  function step() {
    if (gen !== __MS_RENDER_GEN) return;
    if (__MS_RENDER_PAUSED) { __MS_RENDER_RESUME = step; return; }
    const n = renderBatch(list, i, i + BATCH);
    i += n;
    if (i < list.length) requestAnimationFrame(step);
  }
  if (i < list.length) requestAnimationFrame(step);
}

function renderBatch(list, start, end) {
  const grid = $('grid');
  if (start === 0) {
    grid.innerHTML = '';
    if (list.length === 0) {
      grid.innerHTML = '<div class="empty"><b>' + esc(t('empty')) + '</b><span>' + esc(t('emptyHint')) + '</span></div>';
      grid.dataset.state = 'empty';
      return 0;
    }
    grid.dataset.state = 'ready';
  }
  const endClamped = Math.min(end, list.length);
  const slice = list.slice(start, endClamped);
  if (slice.length === 0) return 0;
  const tmp = document.createElement('div');
  tmp.innerHTML = (start === 0 && STATE.view === 'index' ? indexHeadHTML() : '') + slice.map(STATE.view === 'index' ? rowHTML : frameHTML).join('');
  const frag = document.createDocumentFragment();
  while (tmp.firstChild) frag.appendChild(tmp.firstChild);
  grid.appendChild(frag);
  if (STATE.view !== 'index') observeMediaIn(grid);
  return slice.length;
}

// -------- 6. views --------
function frameHTML(x) {
  const ttl = displayTitle(x.title);
  return '<article class="frame" tabindex="0" role="button" data-id="' + esc(x.id) + '" data-kind="' + x._kind + '" aria-label="' + esc(pad3(x._n) + ' ' + ttl) + '">'
    + lazyMediaOf(x)
    + '<div class="cap"><span class="row1"><span class="num">' + pad3(x._n) + '</span><span class="cat">' + esc(x.category || '') + '</span></span><span class="ttl">' + esc(ttl) + '</span></div>'
    + '<i class="dot"></i>'
    + '</article>';
}

function indexHeadHTML() {
  const col = function (key, label) {
    const on = STATE.sort === key;
    const arrow = on ? (STATE.dir > 0 ? '↑' : '↓') : '';
    return '<button type="button" data-sort="' + key + '"' + (on ? ' aria-sort="' + (STATE.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + esc(label) + (arrow ? ' <i>' + arrow + '</i>' : '') + '</button>';
  };
  return '<div class="row head">'
    + '<span>' + col('num', t('sortNum')) + '</span>'
    + '<span>' + col('title', t('sortTitle')) + '</span>'
    + '<span>' + col('cat', t('sortCat')) + '</span>'
    + '<span class="typ">' + esc(t('typeLabel')) + '</span>'
    + '<span class="src">' + esc(t('sourceLabel')) + '</span>'
    + '<span>' + col('kind', t('sortKind')) + '</span>'
    + '</div>';
}

function rowHTML(x) {
  return '<div class="row" tabindex="0" role="button" data-id="' + esc(x.id) + '" aria-label="' + esc(pad3(x._n) + ' ' + displayTitle(x.title)) + '">'
    + '<span class="num">' + pad3(x._n) + '</span>'
    + '<span class="ttl">' + esc(displayTitle(x.title)) + '</span>'
    + '<span class="cat">' + esc(x.category || '—') + '</span>'
    + '<span class="typ">' + esc(typeLabel(x._type)) + '</span>'
    + '<span class="src">' + esc(sourceLabel(x)) + '</span>'
    + '<span class="kind" data-kind="' + x._kind + '">' + esc(kindLabel(x._kind)) + '</span>'
    + '</div>';
}

function applyView() {
  const v = STATE.view;
  $('grid').dataset.view = v;
  $('catalogue').dataset.view = v;
  document.querySelectorAll('.views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
}

function setView(v) {
  if (v !== 'reel' && v !== 'sheet' && v !== 'index') return;
  if (STATE.view === v) return;
  STATE.view = v;
  applyView();
  try { localStorage.setItem('ms.view', v); } catch (e) {}
  const before = flipSnapshot();
  withVT(function () {
    render();
    flipPlay(before);
  });
  // Switching views from the hero changes something the visitor cannot see. Bring the
  // catalogue into view so the switch has a visible effect.
  const cat = $('catalogue');
  if (cat) {
    const r = cat.getBoundingClientRect();
    if (r.top >= window.innerHeight || r.bottom <= 0) {
      cat.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  }
}

// FLIP fallback for browsers without view transitions: cards already on screen
// glide to their new position instead of popping.
function flipSnapshot() {
  if (document.startViewTransition || reducedMotion() || STATE.view === 'index') return null;
  const map = new Map();
  const vh = window.innerHeight;
  document.querySelectorAll('#grid .frame').forEach(function (el) {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    map.set(el.dataset.id, r);
  });
  return map.size ? map : null;
}

function flipPlay(before) {
  if (!before) return;
  const vh = window.innerHeight;
  document.querySelectorAll('#grid .frame').forEach(function (el) {
    const from = before.get(el.dataset.id);
    if (!from) return;
    const to = el.getBoundingClientRect();
    if (to.bottom < 0 || to.top > vh) return;
    const dx = from.left - to.left, dy = from.top - to.top;
    if (!dx && !dy) return;
    if (Math.abs(dx) > vh || Math.abs(dy) > vh * 2) return;
    if (!el.animate) return;
    el.animate(
      [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  });
}

function renderActiveFilters() {
  const box = $('active-filters');
  const chips = [];
  if (STATE.type) chips.push(['type', typeLabel(STATE.type)]);
  // The video toggle already shows the video filter, so do not repeat it as a chip.
  if (STATE.media && STATE.media !== 'video') chips.push(['media', kindLabel(STATE.media)]);
  if (STATE.source) chips.push(['source', STATE.source === 'community' ? t('sourceCommunity') : t('sourceMotionsites')]);
  if (STATE.q.trim()) chips.push(['q', '"' + STATE.q.trim() + '"']);
  let html = chips.map(function (c) {
    return '<button type="button" class="fchip active" data-clear="' + c[0] + '">' + esc(c[1]) + ' <span class="x">×</span></button>';
  }).join('');
  if (chips.length > 1) html += '<button type="button" class="fchip" data-clear="all">' + esc(t('clearFilters')) + '</button>';
  box.innerHTML = html;
}

// The eight biggest chapters as one-click chips, right above the grid.
function renderCatChips() {
  const box = $('cat-chips');
  if (!box) return;
  const top = categoryCounts().slice(0, 8);
  const chip = function (value, label, n) {
    return '<button type="button" class="fchip" data-cat="' + esc(value) + '" aria-pressed="' + String(STATE.cat === value) + '">' + esc(label) + ' <span class="x">' + n + '</span></button>';
  };
  box.innerHTML = chip('', t('allCatsChip'), DATA.length) + top.map(function (c) { return chip(c[0], c[0], c[1]); }).join('');
  syncChipsFade();
}

// The chip row scrolls sideways on narrow screens; fade its right edge so that is visible.
function syncChipsFade() {
  const wrap = $('cat-chips-wrap');
  const box = $('cat-chips');
  if (!wrap || !box) return;
  wrap.dataset.overflow = box.scrollWidth > box.clientWidth + 2 ? '1' : '0';
  wrap.dataset.end = box.scrollLeft + box.clientWidth >= box.scrollWidth - 4 ? '1' : '0';
}

function renderVideoToggle() {
  const b = $('video-only');
  if (!b) return;
  const n = DATA.filter(function (x) { return x._kind === 'video'; }).length;
  b.innerHTML = esc(t('videoOnly')) + ' <span class="x">' + n + '</span>';
  b.setAttribute('aria-pressed', String(STATE.media === 'video'));
}

function setFilter(key, value, opts) {
  opts = opts || {};
  if (STATE[key] === value) return;
  STATE[key] = value;
  if (key === 'q') { const q = $('q'); if (q && q.value !== value) q.value = value; }
  if (key === 'cat' && !opts.fromHash && !ROOM.open) {
    try { history.replaceState(null, '', value ? '#c/' + encodeURIComponent(value) : location.pathname + location.search); } catch (e) {}
  }
  syncFilterChips();
  const before = flipSnapshot();
  render();
  flipPlay(before);
}

function clearFilters() {
  STATE.q = ''; STATE.cat = ''; STATE.type = ''; STATE.media = ''; STATE.source = '';
  const q = $('q'); if (q) q.value = '';
  try { if (!ROOM.open) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  syncFilterChips();
  render();
}

// -------- 7. hero reel --------
// Hand-picked scenes: dark, high-contrast stills at 1280px or wider. The previews are the only
// imagery the catalogue has (videos are ~480p), so the full-bleed layer is a blurred extension of
// the same frame and the sharp preview sits in a frame that is never upscaled.
const HERO_PICKS = ['cosmic', 'guardnet-landing', 'automation-machines-hero', 'framelix-3d-studios', 'lifeline-sun-hero', 'ashley'];
const HERO = { items: [], i: 0, timer: null, visible: true, ready: false };

// Contact-sheet tile for a card: 240x150, so it is always downscaled and always sharp.
function thumbOf(x) {
  return 'assets/thumbs/' + String(x.id).replace(/[^a-zA-Z0-9._-]/g, '_') + '.webp';
}

// The hero backdrop is a wall of real catalogue tiles drifting in alternating directions.
// Full previews are 640-1280px wide and would smear at this size; a tile never does.
function heroWallInit() {
  const pool = DATA.filter(function (x) { return x._kind === 'image' || !!x.poster_rel; });
  if (!pool.length) return;
  // Deterministic shuffle so neighbouring tiles are not all from one category.
  pool.sort(function (a, b) { return fnv(a.id) - fnv(b.id); });
  const ROWS = 8;
  const perRow = Math.max(8, Math.ceil(window.innerWidth / 190) + 2);
  const need = ROWS * perRow;
  const tiles = [];
  for (let i = 0; i < need; i++) tiles.push(pool[i % pool.length]);
  let html = '';
  for (let r = 0; r < ROWS; r++) {
    let cells = '';
    for (let i = 0; i < perRow; i++) {
      const x = tiles[r * perRow + i];
      cells += '<img src="' + esc(thumbOf(x)) + '" alt="" loading="lazy" decoding="async" fetchpriority="low">';
    }
    // Each track holds its tiles twice so translating by -50% loops seamlessly.
    html += '<div class="wall-row' + (r % 2 ? ' rev' : '') + '"><div class="wall-track">' + cells + cells + '</div></div>';
  }
  $('hero-wall').innerHTML = html;
}

function heroInit() {
  heroWallInit();
  const picks = HERO_PICKS.map(function (id) { return DATA.find(function (x) { return x.id === id; }); }).filter(Boolean);
  // Top up from stills if a pick ever disappears from the catalogue.
  if (picks.length < 6) {
    for (let i = 0; i < DATA.length && picks.length < 6; i++) {
      const x = DATA[i];
      if (x._kind === 'image' && picks.indexOf(x) < 0) picks.push(x);
    }
  }
  HERO.items = picks.slice(0, 6);
  if (!HERO.items.length) return;
  HERO.ready = true;
  $('hero-total').textContent = String(DATA.length);
  $('hero-title').innerHTML = t('heroTitle', { n: DATA.length.toLocaleString() });
  $('hero-dots').innerHTML = HERO.items.map(function (x, i) {
    return '<button type="button" data-i="' + i + '" aria-label="' + esc(x.title) + '"></button>';
  }).join('');
  heroShow(0);
  heroStart();
  if (typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver(function (entries) {
      HERO.visible = entries[0].isIntersecting;
      const v = $('hero-frame-media').querySelector('video');
      if (!v) return;
      if (HERO.visible) { const p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else { try { v.pause(); } catch (e) {} }
    }, { threshold: 0.05 }).observe($('hero'));
  }
}

function heroFrameHTML(x) {
  if (x._kind === 'video') {
    return '<video src="' + esc(x.local_rel) + '" autoplay loop muted playsinline preload="auto"></video>';
  }
  return '<img src="' + esc(x.local_rel) + '" alt="' + esc(x.title) + '" decoding="async">';
}

function heroShow(i) {
  const items = HERO.items;
  if (!items.length) return;
  HERO.i = (i + items.length) % items.length;
  const item = items[HERO.i];

  const frame = $('hero-frame-media');
  const prev = frame.querySelector('video');
  if (prev) { try { prev.pause(); } catch (e) {} }
  frame.innerHTML = heroFrameHTML(item);
  const v = frame.querySelector('video');
  if (v) { const p = v.play(); if (p && p.catch) p.catch(function () {}); }
  $('hero-frame-cap').textContent = displayTitle(item.title);

  $('hero-idx').textContent = pad3(item._n);
  $('hero-cat').textContent = item.category || '';
  const dots = $('hero-dots').querySelectorAll('button');
  for (let d = 0; d < dots.length; d++) dots[d].setAttribute('aria-current', String(d === HERO.i));
}

function heroTick() {
  if (!HERO.ready) return;
  if (HERO.visible && !document.hidden && !ROOM.open) heroShow(HERO.i + 1);
}

function heroStart() {
  if (HERO.timer || reducedMotion()) return;
  HERO.timer = setInterval(heroTick, 7000);
}

function heroStop() {
  if (HERO.timer) { clearInterval(HERO.timer); HERO.timer = null; }
}

document.addEventListener('visibilitychange', function () {
  const v = $('hero-frame-media').querySelector('video');
  if (!v) return;
  if (document.hidden) { try { v.pause(); } catch (e) {} }
  else if (HERO.visible && !ROOM.open) { const p = v.play(); if (p && p.catch) p.catch(function () {}); }
});

// -------- 8. table of contents --------
function categoryCounts() {
  const counts = {};
  DATA.forEach((x) => { counts[x.category] = (counts[x.category] || 0) + 1; });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function tocInit() {
  const sorted = categoryCounts();
  const top = sorted.slice(0, 8);
  const rest = sorted.slice(8);
  const cover = Math.round(top.reduce((s, c) => s + c[1], 0) / Math.max(1, DATA.length) * 100);
  $('toc-sub').textContent = t('tocSub', { c: sorted.length, k: top.length, p: cover });
  const rows = top.map(function (c, i) {
    return '<li><button type="button" class="toc-btn" data-cat="' + esc(c[0]) + '"><span class="num">' + String(i + 1).padStart(2, '0') + '</span><span class="name">' + esc(c[0]) + '</span><span class="count">' + c[1] + '</span></button></li>';
  });
  rows.push('<li><button type="button" class="toc-btn all" data-all="1"><span class="num">··</span><span class="name">' + esc(t('tocAll', { n: rest.length })) + '</span><span class="count">' + rest.reduce((s, c) => s + c[1], 0) + '</span></button></li>');
  $('toc-list').innerHTML = rows.join('');
  syncTocCurrent();
}

function syncTocCurrent() {
  document.querySelectorAll('#toc-list .toc-btn[data-cat]').forEach(function (b) {
    b.setAttribute('aria-current', String(b.dataset.cat === STATE.cat));
  });
}

function peekCategory(cat) {
  const box = $('toc-peek');
  if (!box) return;
  if (!cat || window.matchMedia('(max-width:1000px)').matches) { box.innerHTML = ''; return; }
  const items = DATA.filter((x) => x.category === cat && x._kind === 'image').slice(0, 4);
  const total = DATA.filter((x) => x.category === cat).length;
  box.innerHTML = items.map(function (x) {
    return '<img loading="lazy" decoding="async" src="' + esc(x.local_rel) + '" alt="">';
  }).join('') + '<div class="peek-cap">' + esc(cat) + ' · ' + esc(t('tocPeek', { n: total })) + '</div>';
}

// -------- 9. screening room --------
const ROOM = { open: false, id: null, token: 0 };

function frameMediaOf(id) {
  const el = document.querySelector('#grid .frame[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"] .media');
  return el;
}

function roomMediaHTML(x) {
  if (x._kind === 'video') {
    return '<video src="' + esc(x.local_rel) + '" controls autoplay loop muted playsinline preload="auto"></video>';
  }
  if (x._kind === 'image') {
    return '<img src="' + esc(x.local_rel) + '" alt="' + esc(x.title) + '" decoding="async">';
  }
  return placeholderHTML(x);
}

function renderRoomMeta(item) {
  const tags = ['<span class="tag accent">' + esc(item.category || '—') + '</span>',
    '<span class="tag">' + esc(typeLabel(item._type)) + '</span>',
    '<span class="tag">' + esc(kindLabel(item._kind)) + '</span>'];
  if ((item.source_kind || 'motionsites') === 'community') tags.push('<span class="tag">' + esc(t('sourceCommunity')) + '</span>');
  $('tags').innerHTML = tags.join('');
  $('description').textContent = item.description || '—';

  const rows = [];
  const push = function (k, v) { if (v != null && v !== '') rows.push('<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>'); };
  push(t('factId'), item.id);
  push(t('factCategory'), item.category);
  push(t('factType'), typeLabel(item._type));
  push(t('factSource'), sourceLabel(item));
  push(t('factMedia'), kindLabel(item._kind));
  if (item.text_len) push(t('factLength'), Number(item.text_len).toLocaleString() + ' ' + (LANG === 'zh-CN' ? '字符' : 'chars'));
  if (item.author) push(t('factAuthor'), item.author);
  if (item.created_at) push(t('factIndexed'), String(item.created_at).slice(0, 10));
  $('facts').innerHTML = rows.join('');

  const src = $('room-src');
  let href = '', label = '';
  if ((item.source_kind || 'motionsites') === 'motionsites') { href = 'https://motionsites.ai/p/' + item.id; label = t('srcOriginal'); }
  else if (item.source_url) { href = item.source_url; label = t('srcCommunity'); }
  if (href) { src.href = href; src.textContent = label; src.hidden = false; }
  else { src.hidden = true; src.removeAttribute('href'); }
}

// A prompt body is a spec document: pull out its section headings so the sheet can
// offer anchors instead of one endless scroll.
function headingOf(line) {
  let m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
  if (m) return m[1].slice(0, 60);
  m = /^\*\*([^*]{2,70})\*\*\s*(?:[-–—:]{1,2})?\s*$/.exec(line);
  if (m) return m[1].slice(0, 60);
  m = /^([A-Z][A-Z0-9 &/().,'+-]{3,60})$/.exec(line);
  if (m) return m[1].slice(0, 60);
  m = /^([A-Z][A-Za-z0-9 &/()]{2,50}):\s*$/.exec(line);
  if (m) return m[1].slice(0, 60);
  return '';
}

function renderPrompt(body) {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const toc = [];
  let html = '';
  for (let i = 0; i < lines.length; i++) {
    const h = headingOf(lines[i]);
    if (h && toc.length < 40) toc.push({ i: i, label: h });
    html += '<div class="pl' + (h ? ' h' : '') + '" id="pl-' + i + '"><span class="ln">' + (i + 1) + '</span><span class="tx">' + esc(lines[i]) + '</span></div>';
  }
  const box = $('prompt');
  box.innerHTML = html;
  box.scrollTop = 0;
  $('prompt-toc').innerHTML = toc.map(function (h) {
    const label = cleanLabel(h.label);
    return label ? '<button type="button" data-l="' + h.i + '">' + esc(label) + '</button>' : '';
  }).join('');
  const chars = body.length;
  $('prompt-stat').textContent = t('promptStat', { c: chars.toLocaleString(), k: Math.round(chars / 4).toLocaleString() });
}

function metaPanelHTML(x) {
  const rows = [];
  const push = function (k, v) { if (v != null && v !== '') rows.push('<div class="m-k">' + esc(k) + '</div><div class="m-v">' + esc(v) + '</div>'); };
  if (x.created_at) push(t('metaCreatedAt'), String(x.created_at).replace('T', ' ').replace(/\..*$/, '').replace('+00:00', ' UTC'));
  if (x.page_type) push('page_type', x.page_type);
  if (x.sort_order != null) push(t('metaSortOrder'), x.sort_order);
  if (x.local_kind) push(t('metaLocal'), x.local_kind);
  if (x.text_len) push('text_len', x.text_len);
  if (x.local_rel) push('local_rel', x.local_rel);
  if (x.source_repo) push('source_repo', x.source_repo);
  if (x.source_license) push('source_license', x.source_license);
  const links = [];
  if (x.image_preview_url) links.push('<a class="meta-link" target="_blank" rel="noopener" href="' + esc(x.image_preview_url) + '">' + esc(t('metaOpenImage')) + '</a>');
  if (x.video_preview_url) links.push('<a class="meta-link" target="_blank" rel="noopener" href="' + esc(x.video_preview_url) + '">' + esc(t('metaOpenVideo')) + '</a>');
  if ((x.source_kind || 'motionsites') === 'motionsites') links.push('<a class="meta-link" target="_blank" rel="noopener" href="https://motionsites.ai/p/' + esc(x.id) + '">' + esc(t('metaOriginal')) + '</a>');
  if (x.source_url) links.push('<a class="meta-link" target="_blank" rel="noopener" href="' + esc(x.source_url) + '">' + esc(t('metaOpenSource')) + '</a>');
  return ''
    + '<div class="meta-note">' + esc(t('noFullPromptHint')) + '</div>'
    + '<div class="meta-section-title">' + esc(t('metaSection')) + '</div>'
    + '<div class="meta-grid">' + rows.join('') + '</div>'
    + '<div class="meta-section-title">' + esc(t('metaSource')) + '</div>'
    + (links.length ? '<div class="meta-links">' + links.join('') + '</div>' : '<div class="meta-note">' + esc(t('metaNoRemote')) + '</div>');
}

async function renderRoom(item) {
  const token = ++ROOM.token;
  $('room-num').textContent = pad3(item._n);
  $('room-total').textContent = String(DATA.length);
  $('room-title').textContent = displayTitle(item.title);
  $('room-media').innerHTML = roomMediaHTML(item);
  const bd = $('room-backdrop');
  if (item._kind === 'image') { bd.style.backgroundImage = 'url("' + item.local_rel.replace(/"/g, '%22') + '")'; bd.classList.add('on'); }
  else { bd.style.backgroundImage = ''; bd.classList.remove('on'); }
  renderRoomMeta(item);

  $('prompt').innerHTML = '<div class="pl"><span class="ln">·</span><span class="tx">' + esc(t('modalLoading')) + '</span></div>';
  $('prompt-toc').innerHTML = '';
  $('prompt-stat').textContent = '';
  $('copy').disabled = true;
  $('download').disabled = true;

  loadDetails().then(function (details) {
    if (token !== ROOM.token) return;
    mergeDetails(item, details && details[item.id]);
    renderRoomMeta(item);
  });

  let body = item.prompt_text;
  if (!body || !body.trim()) body = await loadPromptText(item.id);
  if (token !== ROOM.token) return;
  item.prompt_text = body;
  const full = !!(body && body.trim());
  if (full) renderPrompt(body);
  else {
    $('prompt').innerHTML = metaPanelHTML(item);
    $('prompt-stat').textContent = t('metadataOnly');
  }
  $('copy').disabled = !full;
  $('download').disabled = !full;
}

function openRoomById(id) {
  const item = DATA.find((x) => x.id === id);
  if (!item) return;
  const first = !ROOM.open;
  const same = ROOM.open && ROOM.id === id;
  ROOM.open = true;
  ROOM.id = id;
  if (same) return;
  const src = frameMediaOf(id);
  if (src) src.style.viewTransitionName = 'scene';
  withVT(function () {
    if (src) src.style.viewTransitionName = '';
    const room = $('room');
    room.hidden = false;
    document.body.classList.add('room-open');
    document.documentElement.style.overflow = 'hidden';
    $('room-media').style.viewTransitionName = 'scene';
    renderRoom(item);
    if (first) $('close').focus({ preventScroll: true });
  }).then(function () {
    $('room-media').style.viewTransitionName = '';
  });
}

function closeRoom() {
  if (!ROOM.open) return;
  ROOM.open = false;
  const id = ROOM.id;
  ROOM.id = null;
  ROOM.token++;
  const target = id ? frameMediaOf(id) : null;
  const media = $('room-media');
  if (target) media.style.viewTransitionName = 'scene';
  withVT(function () {
    media.style.viewTransitionName = '';
    const v = media.querySelector('video');
    if (v) { try { v.pause(); } catch (e) {} }
    media.innerHTML = '';
    $('room-backdrop').classList.remove('on');
    $('room').hidden = true;
    document.body.classList.remove('room-open');
    document.documentElement.style.overflow = '';
    if (target) {
      target.style.viewTransitionName = 'scene';
      // Focus has to move now: once the room is hidden the close button drops focus
      // to <body> and keyboard users lose their place.
      const frame = target.closest('.frame');
      if (frame) frame.focus({ preventScroll: true });
    }
  }).then(function () {
    if (target) target.style.viewTransitionName = '';
  });
  resumeProgressiveRender();
}

function roomStep(delta) {
  if (!ROOM.open) return;
  const pool = LIST.length && LIST.some((x) => x.id === ROOM.id) ? LIST : DATA;
  const i = pool.findIndex((x) => x.id === ROOM.id);
  if (i < 0) return;
  const next = pool[(i + delta + pool.length) % pool.length];
  if (!next) return;
  goRoom(next.id);
}

function toggleSheet(force) {
  const room = $('room');
  const open = force == null ? room.dataset.sheet !== 'open' : force;
  room.dataset.sheet = open ? 'open' : 'closed';
  $('room-toggle').setAttribute('aria-expanded', String(open));
}

function goRoom(id) {
  if (!id) {
    // Clearing the hash fires hashchange, which closes the room. With no hash there
    // is no event to wait for, so close directly.
    if (location.hash) location.hash = '';
    else closeRoom();
    return;
  }
  const h = '#p/' + encodeURIComponent(id);
  if (location.hash === h) openRoomById(id);
  else location.hash = h;
}

function syncHash() {
  const h = location.hash || '';
  const m = /^#p\/(.+)$/.exec(h);
  if (m) {
    let id = m[1];
    try { id = decodeURIComponent(id); } catch (e) {}
    openRoomById(id);
    return;
  }
  if (h.indexOf('#c/') === 0) {
    let cat = h.slice(3);
    try { cat = decodeURIComponent(cat); } catch (e) {}
    setFilter('cat', cat, { fromHash: true });
  }
  closeRoom();
}

// -------- 10. command palette, theme, keys --------
const CMD = { open: false, sel: 0, results: [], expanded: { cat: false, type: false } };

function filterOptions() {
  const cats = categoryCounts().map(function (c) { return { key: c[0], label: c[0], n: c[1] }; });
  const typeCounts = {};
  DATA.forEach(function (x) { typeCounts[x._type] = (typeCounts[x._type] || 0) + 1; });
  const types = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(function (c) { return { key: c[0], label: typeLabel(c[0]), n: c[1] }; });
  const media = [['image', t('image')], ['video', t('video')]].map(function (m) {
    return { key: m[0], label: m[1], n: DATA.filter((x) => x._kind === m[0]).length };
  }).filter(function (m) { return m.n > 0; });
  const sources = ['motionsites', 'community'].map(function (s) {
    return { key: s, label: s === 'community' ? t('sourceCommunity') : t('sourceMotionsites'), n: DATA.filter((x) => (x.source_kind || 'motionsites') === s).length };
  }).filter(function (s) { return s.n > 0; });
  return { cat: cats, type: types, media: media, source: sources };
}

function renderFilterChips() {
  const o = filterOptions();
  const chip = function (key, item) {
    return '<button type="button" class="fchip" data-filter="' + key + '" data-value="' + esc(item.key) + '" aria-pressed="' + String(STATE[key] === item.key) + '">' + esc(item.label) + ' <span class="x">' + item.n + '</span></button>';
  };
  // 62 categories and 33 types would bury the results, so each group shows its
  // head and expands on demand.
  const group = function (key, list, limit) {
    const head = list.slice(0, limit);
    const rest = list.slice(limit);
    let html = head.map(function (item) { return chip(key, item); }).join('');
    if (rest.length) {
      html += '<button type="button" class="fchip" data-more="' + key + '">' + (CMD.expanded[key] ? esc(t('less')) : '+' + rest.length) + '</button>';
      if (CMD.expanded[key]) html += rest.map(function (item) { return chip(key, item); }).join('');
    }
    return html;
  };
  $('f-cat').innerHTML = group('cat', o.cat, 10);
  $('f-type').innerHTML = group('type', o.type, 8);
  $('f-media').innerHTML = group('media', o.media, 4);
  $('f-source').innerHTML = group('source', o.source, 4);
}

function syncFilterChips() {
  document.querySelectorAll('#cmd-filters .fchip').forEach(function (b) {
    b.setAttribute('aria-pressed', String(STATE[b.dataset.filter] === b.dataset.value));
  });
}

function resHTML(x, i) {
  let thumb = '<span class="res-thumb">' + (x._kind === 'video' ? esc(t('video')) : '') + '</span>';
  const src = x._kind === 'image' ? x.local_rel : (x.poster_rel || '');
  if (src) thumb = '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="">';
  return '<div class="res" role="option" data-id="' + esc(x.id) + '" aria-selected="' + String(i === CMD.sel) + '">'
    + thumb
    + '<span class="txt"><span class="ttl">' + esc(displayTitle(x.title)) + '</span><span class="sub">' + esc((x.category || '—') + ' · ' + typeLabel(x._type)) + '</span></span>'
    + '<span class="num">' + pad3(x._n) + '</span>'
    + '</div>';
}

function renderCmdResults() {
  const top = LIST.slice(0, 8);
  CMD.results = top;
  if (CMD.sel >= top.length) CMD.sel = 0;
  $('cmd-results').innerHTML = top.length
    ? top.map(resHTML).join('')
    : '<div class="empty"><b>' + esc(t('cmdEmpty')) + '</b><span>' + esc(t('emptyHint')) + '</span></div>';
  $('cmd-count').textContent = t('cmdCount', { n: LIST.length.toLocaleString(), total: DATA.length.toLocaleString() });
}

function moveSel(delta) {
  const n = CMD.results.length;
  if (!n) return;
  CMD.sel = (CMD.sel + delta + n) % n;
  document.querySelectorAll('#cmd-results .res').forEach(function (el, i) {
    el.setAttribute('aria-selected', String(i === CMD.sel));
    if (i === CMD.sel && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  });
}

function openSel() {
  const item = CMD.results[CMD.sel];
  if (!item) return;
  closeCmd();
  goRoom(item.id);
}

function openCmd() {
  if (CMD.open) return;
  CMD.open = true;
  CMD.sel = 0;
  $('cmdk').hidden = false;
  const q = $('q');
  q.value = STATE.q;
  renderFilterChips();
  renderCmdResults();
  q.focus({ preventScroll: true });
  q.select();
}

function closeCmd() {
  if (!CMD.open) return;
  CMD.open = false;
  $('cmdk').hidden = true;
  // The input is still focused inside a hidden panel; without this the next
  // keystroke is treated as typing and shortcuts stay dead.
  $('q').blur();
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'paper' ? 'dark' : 'paper';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('ms.theme', next); } catch (e) {}
}

function applyLang() {
  document.documentElement.lang = LANG === 'zh-CN' ? 'zh-CN' : 'en';
  document.title = (LANG === 'zh-CN'
    ? 'MotionSites Prompts · 动效 UI 提示词资料库'
    : 'MotionSites Prompts · A Curated Library of Motion-Driven UI');

  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    const v = t(el.getAttribute('data-i18n'));
    if (v) el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.title = t(el.getAttribute('data-i18n-title')); });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) { el.placeholder = t(el.getAttribute('data-i18n-placeholder')); });
  document.querySelectorAll('[data-i18n-lang]').forEach(function (el) { el.textContent = (LANG === 'zh-CN') ? 'EN' : '中'; });

  if (DATA.length) {
    $('hero-title').innerHTML = t('heroTitle', { n: DATA.length.toLocaleString() });
    const mcpH = $('mcp-h');
    if (mcpH) mcpH.textContent = t('mcpTitle', { n: DATA.length.toLocaleString() });
    tocInit();
    renderFooter();
    renderFilterChips();
    if (ROOM.open && ROOM.id) { const item = DATA.find((x) => x.id === ROOM.id); if (item) renderRoom(item); }
  }
  render();
}

function renderFooter() {
  const videos = DATA.filter((x) => x._kind === 'video').length;
  const cats = new Set(DATA.map((x) => x.category)).size;
  const kbd = function (k, label) { return '<span><kbd>' + esc(k) + '</kbd> ' + esc(label) + '</span>'; };
  $('footer-app').innerHTML =
    '<span>' + esc(t('footerStats', { n: DATA.length.toLocaleString(), v: videos, c: cats })) + '</span>'
    + '<span class="keys">'
    + kbd('/', t('keySearch')) + kbd('1 2 3', t('keyView')) + kbd('← →', t('keyFlip')) + kbd('C', t('keyCopy')) + kbd('P', t('keySheet')) + kbd('T', t('keyTheme'))
    + '</span>'
    + '<span><a href="mcp/">MCP</a></span>';
}

// -------- toast / copy --------
let toastTimer = null;
function toast(msg, kind) {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'toast show ' + (kind || '');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.className = 'toast'; }, 2400);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand && document.execCommand('copy');
    document.body.removeChild(ta);
    return !!ok;
  } catch (e) {
    return false;
  }
}

function flashButton(btn, text, kind) {
  if (!btn) return;
  btn.classList.add('flash', kind || '');
  const span = btn.querySelector('[data-i18n]');
  if (span) {
    const prev = span.textContent;
    span.textContent = text;
    setTimeout(function () {
      btn.classList.remove('flash', kind || '');
      span.textContent = prev;
    }, 1600);
  }
}

function currentItem() {
  return ROOM.open && ROOM.id ? DATA.find((x) => x.id === ROOM.id) : null;
}

$('copy').addEventListener('click', async function () {
  const item = currentItem();
  if (!item || !item.prompt_text) return;
  const btn = $('copy');
  const ok = await copyText(item.prompt_text);
  if (ok) {
    toast(t('copyDone'), 'success');
    flashButton(btn, t('copiedShort'), 'success');
  } else {
    toast(t('copyFail'), 'warn');
    flashButton(btn, t('copyFail'), 'warn');
    const p = $('prompt');
    try { p.focus(); window.getSelection().selectAllChildren(p); } catch (e) {}
  }
});

$('download').addEventListener('click', function () {
  const item = currentItem();
  if (!item || !item.prompt_text) return;
  const txt = '# ' + item.title + '\n\n' + (item.description || '') + '\n\n## ' + t('fullPrompt') + '\n\n' + item.prompt_text + '\n';
  const url = URL.createObjectURL(new Blob([txt], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = item.id + '.md'; a.click();
  URL.revokeObjectURL(url);
  toast(t('exportDone') + ' ' + item.id + '.md', 'success');
});

$('close').addEventListener('click', function () { goRoom(null); });
$('room-toggle').addEventListener('click', function () { toggleSheet(); });
$('room-prev').addEventListener('click', function () { roomStep(-1); });
$('room-next').addEventListener('click', function () { roomStep(1); });
$('cmd-trigger').addEventListener('click', openCmd);
$('theme-toggle').addEventListener('click', toggleTheme);
$('lang-toggle').addEventListener('click', function () {
  LANG = LANG === 'zh-CN' ? 'en' : 'zh-CN';
  try { localStorage.setItem('ms.lang', LANG); } catch (e) {}
  applyLang();
  if (HERO.ready) heroShow(HERO.i);
});
$('hero-open').addEventListener('click', function () { if (HERO.items[HERO.i]) goRoom(HERO.items[HERO.i].id); });
$('hero-prev').addEventListener('click', function () { heroShow(HERO.i - 1); heroStart(); });
$('hero-next').addEventListener('click', function () { heroShow(HERO.i + 1); heroStart(); });
$('hero-dots').addEventListener('click', function (e) {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  heroShow(Number(b.dataset.i));
  heroStart();
});
$('fab').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

// Sheet / index rows: click and keyboard both open the room. The index header
// carries the sort buttons, so it is handled here too.
$('grid').addEventListener('click', function (e) {
  const sortBtn = e.target.closest('button[data-sort]');
  if (sortBtn) {
    const key = sortBtn.dataset.sort;
    if (STATE.sort === key) STATE.dir = -STATE.dir;
    else { STATE.sort = key; STATE.dir = 1; }
    render();
    return;
  }
  const el = e.target.closest('.frame,.row');
  if (el && el.dataset.id) goRoom(el.dataset.id);
});
$('grid').addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('.frame,.row');
  if (!el || !el.dataset.id) return;
  e.preventDefault();
  goRoom(el.dataset.id);
});
$('grid').addEventListener('error', onImgError, true);

$('cat-chips').addEventListener('click', function (e) {
  const b = e.target.closest('button[data-cat]');
  if (!b) return;
  const value = b.dataset.cat;
  setFilter('cat', STATE.cat === value && value ? '' : value);
});
$('cat-chips').addEventListener('scroll', syncChipsFade, { passive: true });
window.addEventListener('resize', syncChipsFade);

$('video-only').addEventListener('click', function () {
  setFilter('media', STATE.media === 'video' ? '' : 'video');
});

$('copy-mcp').addEventListener('click', async function () {
  const item = currentItem();
  if (!item) return;
  const ok = await copyText('get_card("' + item.id + '")');
  toast(ok ? t('copiedMcp') : t('copyFail'), ok ? 'success' : 'warn');
});

$('active-filters').addEventListener('click', function (e) {
  const b = e.target.closest('button[data-clear]');
  if (!b) return;
  const key = b.dataset.clear;
  if (key === 'all') { clearFilters(); return; }
  setFilter(key, '');
});

$('cmd-filters').addEventListener('click', function (e) {
  const more = e.target.closest('button[data-more]');
  if (more) {
    const key = more.dataset.more;
    CMD.expanded[key] = !CMD.expanded[key];
    renderFilterChips();
    return;
  }
  const b = e.target.closest('button[data-filter]');
  if (!b) return;
  const key = b.dataset.filter;
  const value = b.dataset.value;
  setFilter(key, STATE[key] === value ? '' : value);
  CMD.sel = 0;
  renderCmdResults();
});

$('cmd-results').addEventListener('click', function (e) {
  const el = e.target.closest('.res');
  if (!el) return;
  closeCmd();
  goRoom(el.dataset.id);
});

$('cmdk').addEventListener('mousedown', function (e) {
  if (e.target === $('cmdk')) closeCmd();
});

$('q').addEventListener('input', debounce(function () {
  STATE.q = $('q').value;
  CMD.sel = 0;
  render();
}, 140));

$('toc-list').addEventListener('click', function (e) {
  const b = e.target.closest('.toc-btn');
  if (!b) return;
  if (b.dataset.all) { openCmd(); return; }
  setFilter('cat', STATE.cat === b.dataset.cat ? '' : b.dataset.cat);
  const cat = $('catalogue');
  if (cat) cat.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
});
$('toc-list').addEventListener('mouseover', function (e) {
  const b = e.target.closest('.toc-btn[data-cat]');
  if (b) peekCategory(b.dataset.cat);
});
$('toc-list').addEventListener('focusin', function (e) {
  const b = e.target.closest('.toc-btn[data-cat]');
  if (b) peekCategory(b.dataset.cat);
});
$('toc-list').addEventListener('mouseleave', function () { peekCategory(''); });

document.querySelectorAll('.views button').forEach(function (b) {
  b.addEventListener('click', function () { setView(b.dataset.view); });
});

window.addEventListener('scroll', function () {
  const f = $('fab');
  if (window.scrollY > 600 && !ROOM.open) f.classList.add('show'); else f.classList.remove('show');
}, { passive: true });

window.addEventListener('hashchange', syncHash);

document.addEventListener('keydown', function (e) {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    if (CMD.open) closeCmd(); else openCmd();
    return;
  }
  if (CMD.open) {
    if (e.key === 'Escape') { e.preventDefault(); closeCmd(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); openSel(); }
    return;
  }
  if (typing) return;

  if (e.key === 't' || e.key === 'T') { toggleTheme(); return; }

  if (ROOM.open) {
    if (e.key === 'Escape') { e.preventDefault(); goRoom(null); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); roomStep(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); roomStep(-1); }
    else if (e.key === 'c' || e.key === 'C') { if (!e.metaKey && !e.ctrlKey) $('copy').click(); }
    else if (e.key === 'p' || e.key === 'P') { toggleSheet(); }
    else if (e.key === '/') { e.preventDefault(); openCmd(); }
    return;
  }

  if (e.key === '/') { e.preventDefault(); openCmd(); }
  else if (e.key === '1') setView('reel');
  else if (e.key === '2') setView('sheet');
  else if (e.key === '3') setView('index');
});

// -------- 11. boot --------
async function bootstrap() {
  if (__MS_BOOT_DONE) return;
  __MS_BOOT_DONE = true;

  setupMediaObserver();
  toggleSheet(window.matchMedia('(min-width:1001px)').matches);

  const [liteResult, metaResult] = await Promise.allSettled([
    fetchJSON('data/catalog-lite.json'),
    fetchJSON('data/catalog-meta.json')
  ]);
  if (liteResult.status === 'fulfilled') LITE = liteResult.value;
  if (metaResult.status === 'rejected') {
    toast(t('failedToLoad'), 'warn');
    return;
  }
  DATA = metaResult.value;
  if (DATA && !Array.isArray(DATA) && Array.isArray(DATA.cards)) DATA = DATA.cards;
  if (!Array.isArray(DATA)) DATA = [];
  // Stable identity numbers: 001..995 in published order, independent of filters.
  DATA.forEach(function (x, i) {
    x._n = i + 1;
    x._kind = kindOf(x);
    x._type = normType(x.type);
  });

  if (typeof window.__MS_CLEAR_SKELETONS === 'function') window.__MS_CLEAR_SKELETONS();

  try {
    const v = localStorage.getItem('ms.view');
    if (v === 'reel' || v === 'sheet' || v === 'index') STATE.view = v;
  } catch (e) {}
  applyView();
  applyLang();
  heroInit();
  syncHash();

  // Warm-cache the first few prompt bodies so the first room open feels instant.
  DATA.slice(0, 4).forEach(function (x) { loadPromptText(x.id); });

  // Prefetch room-only data after the first paint.
  const warm = function () { loadDetails(); ensureTextIndex(); };
  setTimeout(warm, 600);
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 2500 });
}

bootstrap();
