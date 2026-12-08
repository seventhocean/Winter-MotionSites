import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { analyzeQuery, createCatalog } from '../src/catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const lite = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'catalog-lite.json'), 'utf8'));
const catalog = createCatalog();

// Assert against the generated counters instead of a card count snapshot: the
// catalogue grows on purpose, and a hard-coded 995 only proves that somebody
// edited the number. These checks catch an inconsistent or truncated build.
test('catalog counters match the generated catalogue', () => {
  const stats = catalog.getStats();
  assert.ok(stats.total > 0);
  assert.equal(stats.total, lite.total);
  assert.equal(stats.complete, lite.complete);
  assert.equal(stats.images, lite.images);
  assert.equal(stats.videos, lite.videos);
  assert.equal(stats.concepts, lite.concepts);
  assert.equal(stats.motionsites, lite.motionsites);
  assert.equal(stats.community, lite.community);
  assert.equal(stats.images + stats.videos + stats.concepts, stats.total);
  assert.equal(stats.motionsites + stats.community, stats.total);
  assert.equal(stats.complete, stats.total, 'every published card must have prompt text');

  const version = process.env.CATALOG_VERSION;
  if (version) assert.equal(stats.catalog_version, version);
  else assert.match(stats.catalog_version, /^dev-[a-f0-9]{12}$/);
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
  assert.equal(first.total, catalog.size);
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

test('cards expose preview dimensions, animation and a thumbnail URL', () => {
  const animated = catalog.getCard('nova-space-landing').card;
  assert.equal(animated.media_kind, 'image');
  assert.ok(animated.width > 0 && animated.height > 0);
  assert.equal(animated.animated, true);
  assert.match(animated.thumb_url, /^https:\/\/wintertool\.bond\/assets\/thumbs\/nova-space-landing\.webp$/);

  const still = catalog.getCard('dreamcore-landing').card;
  assert.equal(still.animated, null);
  assert.ok(still.width > 0 && still.height > 0);

  const video = catalog.getCard('financial-suite').card;
  assert.equal(video.media_kind, 'video');
  assert.ok(video.width > 0 && video.height > 0);
  assert.match(video.poster_url, /^https:\/\/wintertool\.bond\/assets\/previews\/financial-suite\.webp$/);
  assert.match(video.thumb_url, /^https:\/\/wintertool\.bond\/assets\/thumbs\/financial-suite\.webp$/);
});

test('unknown ids suggest near matches, gibberish suggests nothing', () => {
  assert.equal(catalog.suggestCardIds('dreamcore-landin')[0], 'dreamcore-landing');
  assert.deepEqual(catalog.suggestCardIds('zzzzzz'), []);
});

test('taxonomy is canonical in stats and card output', () => {
  const stats = catalog.getStats();
  assert.equal(stats.types.Mobile, undefined);
  assert.equal(stats.types.Blog, undefined);
  assert.equal(stats.types.components, undefined);
  assert.equal(stats.types.landing, undefined);
  assert.ok(stats.types.mobile >= 20);
  assert.ok(stats.types.component >= 90);
  assert.equal(stats.categories.Footers, undefined);
  assert.equal(stats.categories['3D'], undefined);
  assert.ok(stats.categories['Footer Section'] >= 11);
  assert.ok(stats.categories['3D Website'] >= 4);

  assert.equal(catalog.getCard('innovation-summit').card.type, 'mobile');
  assert.equal(catalog.getCard('blog-showcase').card.type, 'blog');
  assert.equal(catalog.getCard('space-planet').card.category, '3D Website');
  assert.equal(catalog.getCard('3d-collectible-hero').card.type, '3d-website');
  assert.equal(catalog.getCard('zenith-footer').card.category, 'Footer Section');
});

test('details metadata enriches tags, authors and attribution', () => {
  const synapse = catalog.getCard('community-superdesign-synapse').card;
  assert.equal(synapse.author, 'Jason Zhou');
  assert.equal(synapse.industry, 'General');
  assert.ok(synapse.tags.includes('landing page'));
  assert.equal(synapse.created_at, null);
  assert.equal(synapse.attribution.source_id, 'superdesign-prompts');
  assert.equal(synapse.attribution.license, 'MIT');
  assert.match(synapse.attribution.url, /^https:\/\/github\.com\//);

  const glass = catalog.getCard('liquid-glass-agency').card;
  assert.match(glass.created_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(glass.attribution.license);
  assert.match(glass.attribution.url, /github\.com/);

  assert.ok(catalog.searchCards({ query: 'Jason Zhou', limit: 1 }).total > 0);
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
  assert.ok(result.total < catalog.size);
});

test('CJK bigrams keep words that contain function characters', () => {
  const result = catalog.searchCards({ query: '中文', limit: 5 });
  assert.ok(result.total > 0);
  assert.ok(result.items.length > 0);
});

test('Chinese synonym queries reach the catalogue vocabulary', () => {
  const glass = catalog.searchCards({ query: '玻璃拟态', limit: 10 });
  assert.ok(glass.total > 0);
  assert.ok(glass.items.some((card) => /玻璃|glass/i.test(`${card.title} ${card.description}`)));

  const english = catalog.searchCards({ query: 'glassmorphism', limit: 10 });
  assert.ok(english.total > 0);
  assert.ok(english.items.some((card) => /玻璃|glass/i.test(`${card.title} ${card.description}`)));

  // 暗黑 is not in the data (it says 深色); 页脚 is not in the data (it says footer).
  const darkLanding = catalog.searchCards({ query: '暗黑系落地页', limit: 10 });
  assert.ok(darkLanding.items.some((card) => card.id === 'dreamcore-landing'));

  const footer = catalog.searchCards({ query: '页脚', limit: 10 });
  assert.ok(footer.items.some((card) => card.id === 'vize-footer'));
});

test('generic modifiers are optional instead of excluding results', () => {
  const coffee = catalog.searchCards({ query: '咖啡品牌移动端', limit: 10 });
  assert.ok(coffee.total > 0);
  assert.ok(coffee.items.some((card) => card.id === 'coffee-rewards'));

  const plain = catalog.searchCards({ query: '咖啡', limit: 10 });
  assert.ok(coffee.total <= plain.total, 'adding a brand modifier must not widen the result set');
});

test('analyzeQuery marks filler words optional', () => {
  const concepts = analyzeQuery('咖啡品牌移动端');
  const required = concepts.filter((concept) => concept.required);
  const optional = concepts.filter((concept) => !concept.required);
  assert.equal(required.length, 2);
  assert.ok(optional.some((concept) => concept.alternatives.includes('品牌')));
});

test('ASCII-only queries keep token AND semantics', () => {
  const broad = catalog.searchCards({ query: 'dark', limit: 1 });
  const narrow = catalog.searchCards({ query: 'dark hero', limit: 1 });
  assert.ok(narrow.total > 0);
  assert.ok(narrow.total <= broad.total, 'AND semantics must not widen the result set');
  assert.ok(broad.total < catalog.size);
  assert.ok(catalog.searchCards({ query: '3D', limit: 1 }).total > 0);
});

test('Reference annotations power attribute hard filters, soft boosts, brief mode and stats facets', () => {
  const stats = catalog.getStats();
  assert.ok(stats.annotated >= 30, 'expected annotated cards from data/catalog-reference.json');
  assert.ok(stats.surfaces.web > 0);
  assert.ok(stats.palette_modes.dark > 0);
  assert.ok(Object.keys(stats.moods).length > 0);

  // Hard filter + soft boost returns match_reasons and ranks matching cards first
  const res = catalog.searchCards({
    surface: 'web',
    palette_mode: 'dark',
    mood: ['cinematic', 'minimal'],
    style: 'dark-ui',
    limit: 5,
  });
  assert.ok(res.total > 0);
  assert.ok(res.items.every((item) => item.reference?.surface === 'web'));
  assert.ok(res.items.every((item) => item.reference?.palette_mode === 'dark'));
  assert.ok(Array.isArray(res.items[0].match_reasons) && res.items[0].match_reasons.length >= 2);

  // Soft filter that matches no card relaxes gracefully instead of returning zero results
  const relaxed = catalog.searchCards({
    surface: 'web',
    mood: 'nonexistent-vibe-xyz',
    limit: 3,
  });
  assert.ok(relaxed.total > 0);
  assert.deepEqual(relaxed.relaxed_filters, ['mood']);

  // Brief mode omits prompt_text while preserving full Reference judgment + prompt_chars
  const brief = catalog.getCard('coffee-rewards', { mode: 'brief' });
  assert.equal(brief.mode, 'brief');
  assert.equal(brief.card.prompt_text, undefined);
  assert.ok(brief.card.prompt_chars > 500);
  assert.ok(brief.card.reference && brief.card.reference.craft.why_it_works.length > 0);
  assert.ok(Array.isArray(brief.card.reference.color_families));
});

test('composeMoodboard selects distinct visual directions with tokens and tradeoffs', () => {
  const board = catalog.composeMoodboard({ brief: 'SaaS landing page', count: 3, diversity: 'high' });
  assert.equal(board.directions.length, 3);
  const ids = new Set(board.directions.map((d) => d.card.id));
  assert.equal(ids.size, 3, 'moodboard must not return duplicate cards');
  assert.ok(board.diversity_score > 0.25, `expected diverse board, got ${board.diversity_score}`);
  for (const dir of board.directions) {
    assert.ok(dir.direction_label.length > 0);
    assert.ok(dir.summary_zh);
    assert.ok(dir.tokens && dir.tokens.colors.length >= 1);
    assert.ok(dir.why_it_works.length >= 1);
  }
});

