import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  classifyColorFamily,
  extractPromptSignals,
  hasFfmpeg,
  normalizeAnnotation,
  prepareImageForVision,
  sampleImagePalette,
  selectStratified,
} from '../annotation/extract.js';
import { validateReference } from '../annotation/validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function valid(overrides = {}) {
  return {
    schema_version: 1,
    id: 'nova-space-landing',
    kind: 'page',
    surface: 'web',
    summary: 'Monochrome aerospace landing page built on stark type and full-bleed footage.',
    summary_zh: '黑白高对比航天落地页，以巨幅排版和全屏动态影像构建克制的科技感。',
    mood: ['cinematic', 'technical'],
    style: ['monochrome', 'aerospace'],
    era: 'contemporary',
    palette: {
      mode: 'dark',
      colors: [
        { hex: '#0A0A0A', role: 'background' },
        { hex: '#F5F5F5', role: 'text' },
      ],
      contrast: 'high',
      temperature: 'neutral',
      saturation: 'muted',
      accent_usage: 'sparse',
    },
    typography: {
      heading_style: 'display',
      body_style: 'sans',
      families: ['Space Grotesk'],
      scale_contrast: 'high',
      casing: 'uppercase',
    },
    layout: {
      structure: ['full-bleed', 'centered-hero'],
      grid: 'single-column',
      whitespace: 'generous',
      sections: 5,
      navigation: 'minimal',
      hierarchy: 'strong',
    },
    media: {
      hero_media: 'video',
      treatment: ['photographic', 'grain'],
      imagery: 'abstract',
    },
    motion: {
      presence: 'subtle',
      types: ['video-background', 'fade-in'],
      timing: 'slow',
    },
    content: {
      page_type: 'landing',
      industry: 'aerospace',
      tone: 'confident',
      cta_style: 'minimal',
    },
    deck: null,
    craft: {
      why_it_works: ['The type scale carries the page; colour is doing almost nothing.'],
      avoid: ['Adding a second accent colour would flatten the hierarchy.'],
      pairs_with: ['editorial', 'monochrome'],
      quality: 8,
    },
    confidence: {
      palette: 0.9,
      typography: 0.7,
      layout: 0.9,
      mood: 0.8,
      content: 0.7,
    },
    ...overrides,
  };
}

test('valid annotation passes', () => {
  assert.deepEqual(validateReference(valid()), []);
});

test('invalid hex values and roles are rejected', () => {
  const annotation = valid();
  annotation.palette.colors[0].hex = 'black';
  annotation.palette.colors[1].role = 'primary';
  const errors = validateReference(annotation);
  assert.ok(errors.some((error) => error.includes('palette.colors[0].hex')));
  assert.ok(errors.some((error) => error.includes('palette.colors[1].role')));
});

test('slides require a deck block, pages must not have one', () => {
  const slide = valid({ kind: 'slide', surface: 'deck' });
  assert.ok(validateReference(slide).some((error) => error.includes('deck: required')));

  slide.deck = { slide_type: 'title', aspect: '16:9', density: 'sparse', template_consistency: 'high' };
  assert.deepEqual(validateReference(slide), []);

  const page = valid({ deck: slide.deck });
  assert.ok(validateReference(page).some((error) => error.includes('deck: must be null')));
});

test('confidence values stay in range', () => {
  const annotation = valid();
  annotation.confidence.palette = 1.4;
  assert.ok(validateReference(annotation).some((error) => error.includes('confidence.palette')));
});

test('empty summaries, summary_zh, and craft notes are rejected', () => {
  const annotation = valid({ summary: 'too short', summary_zh: '短', mood: [] });
  annotation.craft.why_it_works = [];
  const errors = validateReference(annotation);
  assert.ok(errors.some((error) => error.includes('summary:')));
  assert.ok(errors.some((error) => error.includes('summary_zh:')));
  assert.ok(errors.some((error) => error.includes('mood')));
  assert.ok(errors.some((error) => error.includes('craft.why_it_works')));
});

test('extractPromptSignals finds hex colours and fonts beyond 1500 chars', () => {
  const filler = 'Overview section. '.repeat(120); // > 2000 chars
  const prompt = [
    filler,
    'Color Palette: background #0d0f12, accent #ff5a1f, ink #fff.',
    "Typography: Instrument Serif for display headings, font-family: 'Satoshi', sans-serif.",
    'Motion: GSAP scroll-triggered parallax reveal with marquee ticker.',
  ].join('\n');

  const signals = extractPromptSignals(prompt);
  assert.ok(signals.declared_hexes.includes('#0D0F12'));
  assert.ok(signals.declared_hexes.includes('#FF5A1F'));
  assert.ok(signals.declared_hexes.includes('#FFFFFF'));
  assert.ok(signals.declared_fonts.includes('Instrument Serif'));
  assert.ok(signals.declared_fonts.includes('Satoshi'));
  assert.ok(signals.declared_motion.includes('parallax'));
  assert.ok(signals.declared_motion.includes('marquee'));
  assert.ok(signals.smart_excerpt.includes('#0d0f12'));
});

test('normalizeAnnotation canonicalizes mood, style, industry aliases and hex case', () => {
  const sample = valid({
    mood: ['Minimalist', 'Clean Minimal', 'Luxury'],
    style: ['Glass', '3D', 'Minimal'],
  });
  sample.palette.colors[0].hex = '#0a0b0c';
  sample.content.industry = 'B2B SaaS';
  sample.content.page_type = 'Landing Page';

  normalizeAnnotation(sample);
  assert.deepEqual(sample.mood, ['minimal', 'luxurious']);
  assert.deepEqual(sample.style, ['glassmorphism', '3d-webgl', 'minimalist']);
  assert.equal(sample.palette.colors[0].hex, '#0A0B0C');
  assert.equal(sample.content.industry, 'saas');
  assert.equal(sample.content.page_type, 'landing-page');
});

test('classifyColorFamily maps hex values into deterministic hue buckets', () => {
  assert.equal(classifyColorFamily('#0A0A0A'), 'neutral');
  assert.equal(classifyColorFamily('#F4F4F5'), 'neutral');
  assert.equal(classifyColorFamily('#2563EB'), 'blue');
  assert.equal(classifyColorFamily('#F97316'), 'orange');
  assert.equal(classifyColorFamily('#10B981'), 'green');
});

test('selectStratified balances diverse card types instead of taking only the prefix', () => {
  const plan = [
    ...Array.from({ length: 20 }, (_, i) => ({ record: { id: `hero-${i}`, type: 'hero', category: 'Hero Section' } })),
    { record: { id: 'comp-1', type: 'component', category: 'Components' } },
    { record: { id: 'mob-1', type: 'mobile', category: 'Mobile App' } },
    { record: { id: 'deck-investor', type: 'section', category: 'Sections' } },
    { record: { id: 'price-1', type: 'pricing', category: 'Pricing Page' } },
  ];
  const picked = selectStratified(plan, 6).map((item) => item.record.id);
  assert.equal(picked.length, 6);
  assert.ok(picked.includes('deck-investor'));
  assert.ok(picked.includes('mob-1'));
  assert.ok(picked.includes('comp-1'));
  assert.ok(picked.includes('price-1'));
});

test('pixel sampling and animated WebP flattening work on real catalogue assets when ffmpeg exists', { skip: !hasFfmpeg() }, () => {
  const animatedPath = path.join(ROOT, 'assets', 'previews', 'nova-space-landing.webp');
  const palette = sampleImagePalette(animatedPath, 5);
  assert.ok(palette);
  assert.ok(palette.colors.length >= 1 && palette.colors.length <= 5);
  assert.match(palette.colors[0].hex, /^#[0-9A-F]{6}$/);
  assert.ok(['dark', 'light', 'mixed'].includes(palette.estimated_mode));

  const flattened = prepareImageForVision(animatedPath, 'image/webp', true);
  assert.equal(flattened.flattened, true);
  assert.equal(flattened.mime, 'image/png');
  assert.equal(flattened.buffer[0], 0x89);
  assert.equal(flattened.buffer.subarray(1, 4).toString('ascii'), 'PNG');
});
