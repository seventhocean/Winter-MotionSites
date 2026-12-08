import assert from 'node:assert/strict';
import test from 'node:test';

import { validateReference } from '../annotation/validate.js';

function valid(overrides = {}) {
  return {
    schema_version: 1,
    id: 'nova-space-landing',
    kind: 'page',
    surface: 'web',
    summary: 'Monochrome aerospace landing page built on stark type and full-bleed footage.',
    mood: ['cinematic', 'technical'],
    style: ['monochrome', 'aerospace'],
    era: 'contemporary',
    palette: {
      mode: 'dark',
      colors: [
        { hex: '#0A0A0A', role: 'background', name: 'near-black' },
        { hex: '#F5F5F5', role: 'text', name: 'paper' },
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

test('empty summaries and craft notes are rejected', () => {
  const annotation = valid({ summary: 'too short', mood: [] });
  annotation.craft.why_it_works = [];
  const errors = validateReference(annotation);
  assert.ok(errors.some((error) => error.includes('summary')));
  assert.ok(errors.some((error) => error.includes('mood')));
  assert.ok(errors.some((error) => error.includes('craft.why_it_works')));
});
