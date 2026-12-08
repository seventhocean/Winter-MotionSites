// Lightweight validator for vision-model annotations. The JSON Schema is the
// contract for the model; this module gives the batch runner and tests a
// dependency-free way to reject malformed output before it is merged.

const ENUMS = {
  kind: ['page', 'slide', 'section', 'component', 'flow', 'other'],
  surface: ['web', 'mobile', 'deck', 'component', 'other'],
  era: ['contemporary', 'retro', 'futurist', 'timeless', 'mixed'],
  'palette.mode': ['light', 'dark', 'mixed'],
  'palette.contrast': ['low', 'medium', 'high'],
  'palette.temperature': ['warm', 'cool', 'neutral', 'mixed'],
  'palette.saturation': ['muted', 'balanced', 'vivid'],
  'palette.accent_usage': ['none', 'sparse', 'balanced', 'dominant'],
  'typography.heading_style': ['serif', 'sans', 'display', 'mono', 'mixed'],
  'typography.body_style': ['serif', 'sans', 'mono', 'mixed'],
  'typography.scale_contrast': ['low', 'medium', 'high'],
  'typography.casing': ['sentence', 'title', 'uppercase', 'mixed'],
  'layout.grid': ['single-column', 'two-column', 'multi-column', 'bento', 'editorial', 'overlay', 'mixed'],
  'layout.whitespace': ['tight', 'balanced', 'generous'],
  'layout.navigation': ['none', 'minimal', 'sticky', 'full'],
  'layout.hierarchy': ['weak', 'clear', 'strong'],
  'media.hero_media': ['none', 'image', 'video', '3d', 'illustration', 'abstract', 'mixed'],
  'media.imagery': ['product', 'people', 'abstract', 'architecture', 'nature', 'typographic', 'none', 'mixed'],
  'motion.presence': ['none', 'subtle', 'strong'],
  'motion.timing': ['fast', 'medium', 'slow', 'unknown'],
  'content.tone': ['calm', 'confident', 'playful', 'luxurious', 'technical', 'editorial', 'bold', 'warm', 'neutral'],
  'content.cta_style': ['none', 'minimal', 'prominent', 'playful', 'form', 'mixed'],
  'deck.slide_type': ['title', 'agenda', 'section', 'content', 'data', 'quote', 'closing', 'other'],
  'deck.aspect': ['16:9', '4:3', '4:5', '1:1', 'other'],
  'deck.density': ['sparse', 'balanced', 'dense'],
  'deck.template_consistency': ['low', 'medium', 'high'],
};

const LAYOUT_STRUCTURES = [
  'full-bleed', 'centered-hero', 'split-screen', 'bento', 'editorial-columns',
  'card-grid', 'sidebar', 'stacked-sections', 'overlay', 'asymmetric', 'other',
];
const MEDIA_TREATMENTS = [
  'photographic', 'duotone', 'grain', 'blur', 'gradient', 'collage', 'line-art',
  'render-3d', 'glass', 'none',
];
const MOTION_TYPES = [
  'parallax', 'scroll', 'hover', 'fade-in', 'marquee', 'cursor', 'video-background',
  'page-transition', 'none',
];
const COLOR_ROLES = ['background', 'surface', 'text', 'accent', 'border', 'gradient'];

function at(value, path) {
  return path.split('.').reduce((node, key) => (node == null ? undefined : node[key]), value);
}

function checkEnum(errors, value, path, allowed) {
  if (!allowed.includes(value)) errors.push(`${path}: expected one of ${allowed.join(', ')}`);
}

function checkStringArray(errors, value, path, { min = 0, max = Infinity, maxLength = 200 } = {}) {
  if (!Array.isArray(value)) {
    errors.push(`${path}: expected array`);
    return;
  }
  if (value.length < min) errors.push(`${path}: needs at least ${min} item(s)`);
  if (value.length > max) errors.push(`${path}: allows at most ${max} item(s)`);
  value.forEach((item, index) => {
    if (typeof item !== 'string' || !item.trim()) errors.push(`${path}[${index}]: expected non-empty string`);
    else if (item.length > maxLength) errors.push(`${path}[${index}]: longer than ${maxLength} characters`);
  });
}

function checkNumber(errors, value, path, min, max) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    errors.push(`${path}: expected number`);
    return;
  }
  if (value < min || value > max) errors.push(`${path}: expected ${min}-${max}`);
}

export function validateReference(value) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['root: expected object'];

  if (value.schema_version !== 1) errors.push('schema_version: expected 1');
  if (typeof value.id !== 'string' || !value.id.trim()) errors.push('id: expected non-empty string');

  for (const key of ['kind', 'surface', 'era']) {
    checkEnum(errors, value[key], key, ENUMS[key]);
  }
  if (typeof value.summary !== 'string' || value.summary.trim().length < 10) errors.push('summary: expected at least 10 characters');
  else if (value.summary.length > 280) errors.push('summary: longer than 280 characters');
  else if (/^(?:unused\s+|x\s+nope\s+)?placeholder\b/i.test(value.summary.trim())) errors.push('summary: must not be placeholder text');

  if (typeof value.summary_zh !== 'string' || value.summary_zh.trim().length < 4) errors.push('summary_zh: expected at least 4 characters');
  else if (value.summary_zh.length > 140) errors.push('summary_zh: longer than 140 characters');
  else if ((value.summary_zh.match(/[\u3400-\u4DBF\u4E00-\u9FFF]/g) || []).length < 2) errors.push('summary_zh: must contain Chinese text');
  else if (/^(?:unused\s+|x\s+nope\s+)?placeholder\b/i.test(value.summary_zh.trim())) errors.push('summary_zh: must not be placeholder text');

  checkStringArray(errors, value.mood, 'mood', { min: 1, max: 6, maxLength: 32 });
  checkStringArray(errors, value.style, 'style', { min: 0, max: 6, maxLength: 40 });

  const palette = value.palette || {};
  for (const key of ['mode', 'contrast', 'temperature', 'saturation', 'accent_usage']) {
    checkEnum(errors, palette[key], `palette.${key}`, ENUMS[`palette.${key}`]);
  }
  if (!Array.isArray(palette.colors) || palette.colors.length < 1 || palette.colors.length > 8) {
    errors.push('palette.colors: expected 1-8 colours');
  } else {
    palette.colors.forEach((color, index) => {
      if (!color || !/^#[0-9a-fA-F]{6}$/.test(String(color.hex))) errors.push(`palette.colors[${index}].hex: expected #rrggbb`);
      if (!COLOR_ROLES.includes(color.role)) errors.push(`palette.colors[${index}].role: invalid role`);
    });
  }

  const typography = value.typography || {};
  for (const key of ['heading_style', 'body_style', 'scale_contrast', 'casing']) {
    checkEnum(errors, typography[key], `typography.${key}`, ENUMS[`typography.${key}`]);
  }
  checkStringArray(errors, typography.families, 'typography.families', { max: 4, maxLength: 48 });

  const layout = value.layout || {};
  checkEnum(errors, layout.grid, 'layout.grid', ENUMS['layout.grid']);
  checkEnum(errors, layout.whitespace, 'layout.whitespace', ENUMS['layout.whitespace']);
  checkEnum(errors, layout.navigation, 'layout.navigation', ENUMS['layout.navigation']);
  checkEnum(errors, layout.hierarchy, 'layout.hierarchy', ENUMS['layout.hierarchy']);
  checkStringArray(errors, layout.structure, 'layout.structure', { min: 1, max: 6, maxLength: 40 });
  for (const item of Array.isArray(layout.structure) ? layout.structure : []) {
    if (!LAYOUT_STRUCTURES.includes(item)) errors.push(`layout.structure: invalid value ${item}`);
  }
  if (!Number.isInteger(layout.sections) || layout.sections < 1 || layout.sections > 20) errors.push('layout.sections: expected 1-20');

  const media = value.media || {};
  checkEnum(errors, media.hero_media, 'media.hero_media', ENUMS['media.hero_media']);
  checkEnum(errors, media.imagery, 'media.imagery', ENUMS['media.imagery']);
  checkStringArray(errors, media.treatment, 'media.treatment', { max: 5, maxLength: 24 });
  for (const item of Array.isArray(media.treatment) ? media.treatment : []) {
    if (!MEDIA_TREATMENTS.includes(item)) errors.push(`media.treatment: invalid value ${item}`);
  }

  const motion = value.motion || {};
  checkEnum(errors, motion.presence, 'motion.presence', ENUMS['motion.presence']);
  checkEnum(errors, motion.timing, 'motion.timing', ENUMS['motion.timing']);
  checkStringArray(errors, motion.types, 'motion.types', { max: 6, maxLength: 24 });
  for (const item of Array.isArray(motion.types) ? motion.types : []) {
    if (!MOTION_TYPES.includes(item)) errors.push(`motion.types: invalid value ${item}`);
  }

  const content = value.content || {};
  if (typeof content.page_type !== 'string' || !content.page_type.trim()) errors.push('content.page_type: expected non-empty string');
  if (typeof content.industry !== 'string' || !content.industry.trim()) errors.push('content.industry: expected non-empty string');
  checkEnum(errors, content.tone, 'content.tone', ENUMS['content.tone']);
  checkEnum(errors, content.cta_style, 'content.cta_style', ENUMS['content.cta_style']);

  if (value.kind === 'slide' || value.surface === 'deck') {
    if (!value.deck || typeof value.deck !== 'object') {
      errors.push('deck: required for slides/decks');
    } else {
      for (const key of ['slide_type', 'aspect', 'density', 'template_consistency']) {
        checkEnum(errors, value.deck[key], `deck.${key}`, ENUMS[`deck.${key}`]);
      }
    }
  } else if (value.deck !== null) {
    errors.push('deck: must be null for non-slide references');
  }

  const craft = value.craft || {};
  checkStringArray(errors, craft.why_it_works, 'craft.why_it_works', { min: 1, max: 5, maxLength: 160 });
  checkStringArray(errors, craft.avoid, 'craft.avoid', { min: 0, max: 5, maxLength: 160 });
  checkStringArray(errors, craft.pairs_with, 'craft.pairs_with', { min: 0, max: 5, maxLength: 40 });
  if (!Number.isInteger(craft.quality) || craft.quality < 1 || craft.quality > 10) errors.push('craft.quality: expected 1-10');

  const confidence = value.confidence || {};
  for (const key of ['palette', 'typography', 'layout', 'mood', 'content']) {
    checkNumber(errors, confidence[key], `confidence.${key}`, 0, 1);
  }

  return errors;
}

export { ENUMS };
