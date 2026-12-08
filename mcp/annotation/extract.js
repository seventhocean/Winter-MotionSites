// Pre-extraction, pixel palette sampling, animated-image flattening,
// vocabulary normalization, and stratified pilot selection for annotation.
// Zero npm dependencies; uses ffmpeg on PATH when available for pixel sampling
// and animated WebP/GIF frame extraction.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// Well-known UI/editorial typefaces commonly declared in design prompts.
const KNOWN_FONTS = [
  'Inter', 'Geist', 'Geist Mono', 'Space Grotesk', 'Space Mono', 'Plus Jakarta Sans',
  'DM Sans', 'DM Serif Display', 'DM Mono', 'Playfair Display', 'Instrument Serif',
  'Instrument Sans', 'Syne', 'Satoshi', 'Cabinet Grotesk', 'Clash Display', 'General Sans',
  'Switzer', 'Manrope', 'Outfit', 'Bricolage Grotesque', 'Fraunces', 'Cormorant Garamond',
  'Cormorant', 'Newsreader', 'JetBrains Mono', 'IBM Plex Sans', 'IBM Plex Mono',
  'IBM Plex Serif', 'Fira Code', 'Roboto', 'Roboto Mono', 'Poppins', 'Montserrat',
  'Sora', 'Figtree', 'Source Serif 4', 'Source Serif Pro', 'Source Sans 3', 'Lato',
  'Work Sans', 'Archivo', 'Unbounded', 'Bebas Neue', 'Oswald', 'Lora', 'Merriweather',
  'Cinzel', 'Bodoni Moda', 'Didot', 'Helvetica Neue', 'Helvetica', 'Neue Haas Grotesk',
  'SF Pro', 'SF Pro Display', 'SF Mono', 'Editorial New', 'PP Editorial New',
  'PP Neue Montreal', 'Neue Montreal', 'Suisse Int\'l', 'Aeonik', 'GT America',
  'GT Walsheim', 'Sohne', 'Söhne', 'Aktiv Grotesk', 'Circular', 'Graphik', 'Founders Grotesk',
  'Roobert', 'Matter', 'Tiempos', 'Lausanne', 'TWK Lausanne', 'ABCDiatype', 'ABC Diatype',
  'Baskerville', 'Libre Baskerville', 'Garamond', 'EB Garamond', 'JetBrains',
  'Chakra Petch', 'Orbitron', 'Michroma', 'Audiowide', 'Oxanium', 'Silkscreen',
  'Press Start 2P', 'VT323', 'Major Mono Display', 'Cormorant Infant', 'Italiana',
  'Prata', 'Tenor Sans', 'Bodoni', 'Raleway', 'Nunito', 'Rubik', 'Urbanist', 'Lexend',
  'Epilogue', 'Red Hat Display', 'Red Hat Mono', 'Onest', 'Albert Sans', 'Schibsted Grotesk',
];

const KNOWN_FONT_REGEXES = KNOWN_FONTS.map((name) => ({
  name,
  re: new RegExp(`(?<![A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'i'),
}));

const MOTION_KEYWORDS = [
  ['parallax', /\bparallax\b/i],
  ['scroll', /\b(scroll[- ]?trigger|scroll[- ]?driven|lenis|locomotive|sticky scroll|scroll reveal)\b/i],
  ['hover', /\b(hover\s+(effect|state|scale|lift|glow|reveal|transition)|magnetic\s+hover)\b/i],
  ['fade-in', /\b(fade[- ]?in|stagger(ed)?\s+(reveal|entrance|fade)|blur[- ]?in)\b/i],
  ['marquee', /\b(marquee|infinite\s+(ticker|scroll|strip|loop))\b/i],
  ['cursor', /\b(custom\s+cursor|magnetic\s+cursor|cursor[- ]?follow|spotlight\s+cursor)\b/i],
  ['video-background', /\b(video\s+background|background\s+video|looping\s+video|ambient\s+video)\b/i],
  ['page-transition', /\b(page\s+transition|view\s+transition|curtain\s+reveal)\b/i],
  ['3d-webgl', /\b(three\.?js|webgl|spline|shader|glsl|canvas\s+3d|r3f|react\s+three\s+fiber)\b/i],
  ['gsap-framer', /\b(gsap|framer[- ]?motion|motion\/react)\b/i],
];

const GENERIC_FONT_STOPWORDS = new Set([
  'sans', 'serif', 'sans-serif', 'monospace', 'mono', 'display', 'system-ui',
  'ui-sans-serif', 'ui-serif', 'ui-monospace', 'inherit', 'initial', 'auto',
  'normal', 'bold', 'medium', 'light', 'regular', 'semibold', 'italic',
  'primary', 'secondary', 'heading', 'headings', 'body', 'font', 'fonts',
  'typeface', 'typography', 'clean', 'modern', 'geometric', 'editorial', 'custom',
]);

function expandHex(raw) {
  const clean = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9A-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return null;
}

/**
 * Scan the FULL prompt text (not truncated at 1,500 chars) to extract declared
 * hex colours, declared font families, motion cues, and a smart excerpt that
 * includes both the opening summary and any later colour/typography sections.
 */
export function extractPromptSignals(fullText) {
  const text = String(fullText || '');

  // 1. Hex colours ordered by frequency then first appearance
  const hexCounts = new Map();
  for (const match of text.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const hex = expandHex(match[0]);
    if (!hex) continue;
    hexCounts.set(hex, (hexCounts.get(hex) || 0) + 1);
  }
  const declared_hexes = [...hexCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([hex]) => hex);

  // 2. Declared font families
  const fontSet = new Set();
  for (const { name, re } of KNOWN_FONT_REGEXES) {
    if (re.test(text)) fontSet.add(name);
  }
  // Also catch explicit CSS font-family declarations: font-family: 'Foo Bar', sans-serif
  for (const match of text.matchAll(/font-family\s*:\s*['"]([A-Za-z][A-Za-z0-9 .-]{1,36})['"]/gi)) {
    const candidate = match[1].trim();
    if (!GENERIC_FONT_STOPWORDS.has(candidate.toLowerCase())) {
      fontSet.add(candidate);
    }
  }
  const declared_fonts = [...fontSet].slice(0, 8);

  // 3. Declared motion / interaction cues
  const declared_motion = [];
  for (const [label, re] of MOTION_KEYWORDS) {
    if (re.test(text)) declared_motion.push(label);
  }

  // 4. Smart excerpt: opening 1400 chars + targeted design-spec lines later in prompt
  const head = text.slice(0, 1400);
  let tailSnippets = '';
  if (text.length > 1400) {
    const rest = text.slice(1400);
    const lines = rest.split(/\r?\n/);
    const picked = [];
    let chars = 0;
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/(#[0-9a-fA-F]{6}|font|typeface|typography|palette|color|colour|background|layout|grid|motion|animation|transition)/i.test(trimmed)) {
        const piece = trimmed.slice(0, 220);
        if (chars + piece.length > 1000) break;
        picked.push(piece);
        chars += piece.length + 1;
      }
    }
    if (picked.length) {
      tailSnippets = '\n[...design spec excerpts from later in prompt...]\n' + picked.join('\n');
    }
  }

  return {
    declared_hexes,
    declared_fonts,
    declared_motion,
    smart_excerpt: (head + tailSnippets).trim(),
  };
}

let ffmpegChecked = false;
let ffmpegAvailable = false;

export function hasFfmpeg() {
  if (!ffmpegChecked) {
    ffmpegChecked = true;
    try {
      execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
      ffmpegAvailable = true;
    } catch {
      ffmpegAvailable = false;
    }
  }
  return ffmpegAvailable;
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function luminance(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function colorDistanceSq(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

export function rgbToHsl(r, g, b) {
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

export function classifyColorFamily(hex) {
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

/**
 * Measure dominant colours directly from image pixels by decoding frame 0 via
 * ffmpeg into an RGB24 buffer and quantizing/merging nearby colour clusters.
 * Returns null if ffmpeg is not installed or decoding fails.
 */
export function sampleImagePalette(imagePath, maxColors = 6, isAnimated = false) {
  if (!hasFfmpeg()) return null;
  let raw;
  const vf = isAnimated
    ? 'thumbnail=24,scale=96:96:force_original_aspect_ratio=decrease'
    : 'scale=96:96:force_original_aspect_ratio=decrease';
  try {
    raw = execFileSync(
      'ffmpeg',
      [
        '-v', 'error',
        '-i', imagePath,
        '-frames:v', '1',
        '-vf', vf,
        '-f', 'rawvideo',
        '-pix_fmt', 'rgb24',
        '-',
      ],
      { maxBuffer: 2 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
  } catch {
    return null;
  }

  const pixelCount = Math.floor(raw.length / 3);
  if (pixelCount < 16) return null;

  // Quantize to 5-bit per channel (32^3 = 32768 bins) while accumulating exact sums.
  const bins = new Map();
  let darkPixels = 0;
  let lightPixels = 0;

  for (let i = 0; i < pixelCount * 3; i += 3) {
    const r = raw[i];
    const g = raw[i + 1];
    const b = raw[i + 2];
    const lum = luminance(r, g, b);
    if (lum < 0.42) darkPixels += 1;
    else if (lum > 0.62) lightPixels += 1;

    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let bin = bins.get(key);
    if (!bin) {
      bin = { count: 0, r: 0, g: 0, b: 0 };
      bins.set(key, bin);
    }
    bin.count += 1;
    bin.r += r;
    bin.g += g;
    bin.b += b;
  }

  // Sort bins by population and greedily merge visually near colours (distance < 34 in RGB).
  const sorted = [...bins.values()].sort((a, b) => b.count - a.count);
  const clusters = [];
  const MERGE_SQ = 34 * 34;

  for (const bin of sorted) {
    const rgb = [bin.r / bin.count, bin.g / bin.count, bin.b / bin.count];
    let merged = false;
    for (const cluster of clusters) {
      if (colorDistanceSq(cluster.rgb, rgb) < MERGE_SQ) {
        const total = cluster.count + bin.count;
        cluster.rgb = [
          (cluster.rgb[0] * cluster.count + bin.r) / total,
          (cluster.rgb[1] * cluster.count + bin.g) / total,
          (cluster.rgb[2] * cluster.count + bin.b) / total,
        ];
        cluster.count = total;
        merged = true;
        break;
      }
    }
    if (!merged) {
      clusters.push({ rgb, count: bin.count });
      if (clusters.length >= 24) break;
    }
  }

  clusters.sort((a, b) => b.count - a.count);
  const colors = clusters.slice(0, maxColors).map((cluster) => ({
    hex: rgbToHex(cluster.rgb[0], cluster.rgb[1], cluster.rgb[2]),
    pct: Math.max(1, Math.round((cluster.count / pixelCount) * 100)),
  }));

  const darkRatio = darkPixels / pixelCount;
  const lightRatio = lightPixels / pixelCount;
  const estimated_mode = darkRatio >= 0.58 ? 'dark' : lightRatio >= 0.58 ? 'light' : 'mixed';
  const accentCandidate = colors.find((c) => classifyColorFamily(c.hex) !== 'neutral');

  return {
    colors,
    estimated_mode,
    color_family: accentCandidate ? classifyColorFamily(accentCandidate.hex) : 'neutral',
  };
}

/**
 * Prepare a static image buffer for vision APIs. Animated WebP and GIF files
 * are flattened to a single-frame PNG so OpenAI-compatible vision endpoints do
 * not reject multi-frame images.
 */
export function prepareImageForVision(imagePath, mime, isAnimated = false) {
  const needsFlatten = Boolean(isAnimated) || mime === 'image/gif';
  if (needsFlatten && hasFfmpeg()) {
    try {
      const png = execFileSync(
        'ffmpeg',
        ['-v', 'error', '-i', imagePath, '-vf', 'thumbnail=24', '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'],
        { maxBuffer: 12 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
      );
      if (png.length > 0) {
        return { buffer: png, mime: 'image/png', flattened: true };
      }
    } catch {
      // Fall through to frame 0 or raw bytes if thumbnail filter fails.
      try {
        const png = execFileSync(
          'ffmpeg',
          ['-v', 'error', '-i', imagePath, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'],
          { maxBuffer: 12 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
        );
        if (png.length > 0) return { buffer: png, mime: 'image/png', flattened: true };
      } catch {
        // Fall through to raw bytes.
      }
    }
  }
  return { buffer: fs.readFileSync(imagePath), mime, flattened: false };
}

const MOOD_ALIASES = new Map([
  ['minimalist', 'minimal'],
  ['minimalism', 'minimal'],
  ['clean-minimal', 'minimal'],
  ['calm-minimal', 'calm'],
  ['luxury', 'luxurious'],
  ['high-luxury', 'luxurious'],
  ['futurist', 'futuristic'],
  ['tech', 'technical'],
  ['high-tech', 'technical'],
  ['retro', 'nostalgic'],
  ['sophisticated', 'refined'],
  ['serene', 'calm'],
  ['vibrant', 'energetic'],
]);

const STYLE_ALIASES = new Map([
  ['minimal', 'minimalist'],
  ['minimalism', 'minimalist'],
  ['glass', 'glassmorphism'],
  ['frosted-glass', 'glassmorphism'],
  ['neobrutalist', 'neo-brutalist'],
  ['neo-brutalism', 'neo-brutalist'],
  ['brutalism', 'brutalist'],
  ['3d', '3d-webgl'],
  ['webgl', '3d-webgl'],
  ['swiss-style', 'swiss'],
  ['swiss-grid', 'swiss'],
  ['bento-grid', 'bento'],
  ['monochromatic', 'monochrome'],
  ['dark-mode', 'dark-ui'],
]);

const INDUSTRY_ALIASES = new Map([
  ['b2b-saas', 'saas'],
  ['software', 'saas'],
  ['dev-tools', 'developer-tools'],
  ['devtools', 'developer-tools'],
  ['developer', 'developer-tools'],
  ['artificial-intelligence', 'ai'],
  ['agency', 'design-agency'],
  ['creative-agency', 'design-agency'],
  ['studio', 'design-agency'],
  ['e-commerce', 'ecommerce'],
  ['retail', 'ecommerce'],
  ['crypto', 'crypto-web3'],
  ['web3', 'crypto-web3'],
  ['finance', 'fintech'],
  ['food', 'food-beverage'],
  ['coffee', 'food-beverage'],
  ['media', 'media-entertainment'],
  ['entertainment', 'media-entertainment'],
  ['space', 'aerospace'],
]);

function normalizeTagList(list, aliases) {
  if (!Array.isArray(list)) return list;
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const slug = raw.trim().toLowerCase().replace(/\s+/g, '-');
    if (!slug) continue;
    const mapped = aliases.get(slug) || slug;
    if (!seen.has(mapped)) {
      seen.add(mapped);
      out.push(mapped);
    }
  }
  return out;
}

function dedupeList(list) {
  if (!Array.isArray(list)) return list;
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Light canonicalization of vocabulary slugs and uppercase hex codes before
 * validation and persistence, keeping search facets clean across 995 cards.
 */
export function normalizeAnnotation(annotation) {
  if (!annotation || typeof annotation !== 'object') return annotation;
  if (Array.isArray(annotation.mood)) {
    annotation.mood = normalizeTagList(annotation.mood, MOOD_ALIASES);
  }
  if (Array.isArray(annotation.style)) {
    annotation.style = normalizeTagList(annotation.style, STYLE_ALIASES);
  }
  if (annotation.layout && Array.isArray(annotation.layout.structure)) {
    annotation.layout.structure = dedupeList(annotation.layout.structure);
  }
  if (annotation.media && Array.isArray(annotation.media.treatment)) {
    annotation.media.treatment = dedupeList(annotation.media.treatment);
  }
  if (annotation.motion && Array.isArray(annotation.motion.types)) {
    annotation.motion.types = dedupeList(annotation.motion.types);
  }
  if (annotation.craft && Array.isArray(annotation.craft.pairs_with)) {
    annotation.craft.pairs_with = dedupeList(annotation.craft.pairs_with);
  }
  if (annotation.palette && Array.isArray(annotation.palette.colors)) {
    for (const c of annotation.palette.colors) {
      if (c && typeof c.hex === 'string') c.hex = c.hex.trim().toUpperCase();
    }
  }
  if (annotation.content && typeof annotation.content === 'object') {
    if (typeof annotation.content.industry === 'string') {
      const slug = annotation.content.industry.trim().toLowerCase().replace(/\s+/g, '-');
      annotation.content.industry = INDUSTRY_ALIASES.get(slug) || slug;
    }
    if (typeof annotation.content.page_type === 'string') {
      annotation.content.page_type = annotation.content.page_type.trim().toLowerCase().replace(/\s+/g, '-');
    }
  }
  return annotation;
}

function pilotBucket(record) {
  const type = String(record.type || '').toLowerCase();
  const cat = String(record.category || '').toLowerCase();
  const id = String(record.id || '').toLowerCase();
  if (id.includes('deck') || type.includes('slide')) return 'deck';
  if (type.includes('mobile') || cat.includes('mobile')) return 'mobile';
  if (type === 'component' || cat === 'components' || type === 'form' || type === 'footer') return 'component';
  if (['pricing', 'dashboard', 'features', 'auth'].includes(type) || cat.includes('pricing')) return 'product-page';
  if (cat.includes('portfolio') || cat.includes('editorial') || cat.includes('agency')) return 'editorial-portfolio';
  if (type === 'landing-page') return 'landing-page';
  if (type === 'hero') return 'hero';
  return 'other';
}

/**
 * Round-robin across design buckets so a small pilot (--limit 30 --stratified)
 * exercises hero, landing, component, mobile, product-page, editorial, and deck
 * cards instead of only the top 30 heroes.
 */
export function selectStratified(plan, limit) {
  if (!limit || limit <= 0 || limit >= plan.length) return plan;
  const buckets = new Map();
  for (const item of plan) {
    const key = pilotBucket(item.record);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const order = ['deck', 'mobile', 'component', 'product-page', 'editorial-portfolio', 'landing-page', 'hero', 'other'];
  const keys = [...order.filter((k) => buckets.has(k)), ...[...buckets.keys()].filter((k) => !order.includes(k))];
  const selected = [];
  let cursor = 0;
  while (selected.length < limit) {
    let added = false;
    for (const key of keys) {
      const list = buckets.get(key);
      if (cursor < list.length) {
        selected.push(list[cursor]);
        added = true;
        if (selected.length >= limit) break;
      }
    }
    if (!added) break;
    cursor += 1;
  }
  return selected;
}
