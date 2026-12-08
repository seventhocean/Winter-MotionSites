import assert from 'node:assert/strict';
import test from 'node:test';

import { createCatalog } from '../src/catalog.js';

const catalog = createCatalog();

test('catalog loads all 995 cards and text bodies', () => {
  const stats = catalog.getStats();
  assert.equal(stats.total, 995);
  assert.equal(stats.complete, 995);
  assert.equal(stats.images, 871);
  assert.equal(stats.videos, 124);
  assert.equal(stats.motionsites, 515);
  assert.equal(stats.community, 480);
  assert.equal(stats.concepts, 0);
  assert.match(stats.catalog_version, /^dev-[a-f0-9]{12}$/);
});

test('search returns compact cards and a prompt match snippet', () => {
  const result = catalog.searchCards({ query: '3D', limit: 3 });
  assert.ok(result.total > 0);
  assert.equal(result.items.length, 3);
  assert.equal(result.limit, 3);
  assert.equal(result.offset, 0);
  assert.equal(result.next_offset, 3);
  assert.ok(result.items.every((card) => card.id && card.title));
  assert.ok(result.items.every((card) => !('prompt_text' in card)));
  assert.ok(result.items.some((card) => typeof card.match_snippet === 'string'));
});

test('search filters by category, source, media and free flag', () => {
  const result = catalog.searchCards({
    category: 'components',
    source_kind: 'community',
    media_kind: 'video',
    is_free: true,
    limit: 5,
  });
  assert.ok(result.total > 0);
  assert.ok(result.items.every((card) => card.category === 'Components'));
  assert.ok(result.items.every((card) => card.source_kind === 'community'));
  assert.ok(result.items.every((card) => card.media_kind === 'video'));
  assert.ok(result.items.every((card) => card.is_free === true));
});

test('empty query uses curated sort order and supports pagination', () => {
  const first = catalog.searchCards({ limit: 5 });
  const second = catalog.searchCards({ limit: 5, offset: 5 });
  assert.equal(first.total, 995);
  assert.equal(second.offset, 5);
  assert.notDeepEqual(first.items.map((card) => card.id), second.items.map((card) => card.id));
  assert.equal(first.next_offset, 5);
});

test('getCard returns the full prompt and an absolute preview URL', () => {
  const result = catalog.getCard('dreamcore-landing');
  assert.ok(result);
  assert.equal(result.card.id, 'dreamcore-landing');
  assert.ok(result.card.prompt_text.length > 1000);
  assert.equal(result.card.prompt_chars, result.card.prompt_text.length);
  assert.match(result.card.preview_url, /^https:\/\/wintertool\.bond\/assets\//);
  assert.equal(result.card.has_text, true);
});

test('unknown cards return null', () => {
  assert.equal(catalog.getCard('no-such-card'), null);
});

test('query length is bounded', () => {
  assert.throws(() => catalog.searchCards({ query: 'x'.repeat(201) }), /200/);
});

test('Chinese natural-language queries match beyond the exact phrase', () => {
  const broad = catalog.searchCards({ query: '深色', limit: 5 });
  const natural = catalog.searchCards({ query: '深色背景的落地页', limit: 5 });
  assert.ok(natural.total > 0);
  assert.ok(natural.items.length > 0);
  assert.ok(natural.total < broad.total);
});

test('stopword-only Chinese queries do not match the whole catalog', () => {
  const result = catalog.searchCards({ query: '的', limit: 5 });
  assert.ok(result.total > 0);
  assert.ok(result.total < 995);
});

test('CJK bigrams keep words that contain function characters', () => {
  const result = catalog.searchCards({ query: '中文', limit: 5 });
  assert.ok(result.total > 0);
  assert.ok(result.items.length > 0);
});

test('Chinese exact terms keep their precision', () => {
  const result = catalog.searchCards({ query: '玻璃拟态', limit: 10 });
  assert.ok(result.total >= 1);
  assert.ok(result.total <= 5);
});

test('ASCII-only queries keep token AND semantics', () => {
  assert.equal(catalog.searchCards({ query: '3D' }).total, 332);
  assert.equal(catalog.searchCards({ query: 'dark hero' }).total, 565);
});

