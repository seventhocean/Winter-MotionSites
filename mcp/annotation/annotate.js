#!/usr/bin/env node
// Annotate catalogue previews with a multimodal model.
//
//   VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 30 --stratified --dry-run
//   VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 30 --stratified
//   VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --concurrency 4
//   npm run annotate -- --check
//
// Resumable & crash-safe: annotations are persisted atomically (.tmp -> rename)
// after each successful card, and already-annotated IDs are skipped unless
// --force is passed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  extractPromptSignals,
  normalizeAnnotation,
  prepareImageForVision,
  sampleImagePalette,
  selectStratified,
} from './extract.js';
import { validateReference } from './validate.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = path.join(ROOT, 'data');
const PROMPT = fs.readFileSync(path.join(HERE, 'prompt.md'), 'utf8');
const SCHEMA = JSON.parse(fs.readFileSync(path.join(HERE, 'reference.schema.json'), 'utf8'));
const PROMPT_VERSION = 'v2';

const IMAGE_EXTENSIONS = new Set(['webp', 'png', 'jpg', 'jpeg', 'gif']);
const MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
};

function arg(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

function flag(name) {
  return process.argv.includes(name);
}

const OUT = path.resolve(ROOT, arg('--out', 'data/catalog-reference.json'));
const LIMIT = Number(arg('--limit', '0')) || 0;
const CONCURRENCY = Math.max(1, Math.min(16, Number(arg('--concurrency', '4')) || 4));
const IDS = arg('--ids') ? new Set(arg('--ids').split(',').map((id) => id.trim()).filter(Boolean)) : null;
const FORCE = flag('--force');
const DRY_RUN = flag('--dry-run');
const CHECK_ONLY = flag('--check');
const STRATIFIED = flag('--stratified');
const MAX_IMAGE_BYTES = Number(arg('--max-image-bytes', '6291456'));
const MAX_TOKENS = Math.max(512, Number(arg('--max-tokens', '6144')) || 6144);
const REASONING_EFFORT = arg('--reasoning-effort', process.env.VISION_REASONING_EFFORT || '');
const BASE_URL = (arg('--base-url') || process.env.VISION_API_BASE || 'https://api.openai.com/v1').replace(/\/+$/, '');
const MODEL = arg('--model') || process.env.VISION_MODEL || '';
const API_KEY = process.env.VISION_API_KEY || process.env.OPENAI_API_KEY || '';

// Process-wide downgrade flag: once a provider rejects response_format.json_schema
// with HTTP 400, subsequent cards go straight to json_object without burning an
// extra roundtrip per card.
let jsonSchemaSupported = !flag('--json-object');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function loadOutput() {
  if (!fs.existsSync(OUT)) {
    return { schema_version: 1, prompt_version: PROMPT_VERSION, model: MODEL || null, cards: {}, meta: {} };
  }
  const raw = readJson(OUT);
  return {
    schema_version: 1,
    prompt_version: raw.prompt_version || PROMPT_VERSION,
    model: raw.model || MODEL || null,
    cards: raw.cards || {},
    meta: raw.meta || {},
  };
}

function saveOutputAtomic(output) {
  const ids = Object.keys(output.cards).sort();
  const cards = {};
  const meta = {};
  for (const id of ids) {
    cards[id] = output.cards[id];
    if (output.meta[id]) meta[id] = output.meta[id];
  }
  output.cards = cards;
  output.meta = meta;
  output.prompt_version = PROMPT_VERSION;
  output.model = output.model || MODEL || null;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const tmpPath = `${OUT}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, OUT);
}

function imageFor(record) {
  for (const rel of [record.local_rel, record.poster_rel]) {
    if (!rel) continue;
    const ext = path.extname(String(rel).split('?')[0]).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext.slice(1))) continue;
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const size = fs.statSync(abs).size;
    if (size > MAX_IMAGE_BYTES) continue;
    const isAnimated = Boolean(record.animated && rel === record.local_rel);
    return { abs, rel, mime: MIME[ext], size, isAnimated };
  }
  return null;
}

function fullPromptText(id, index) {
  const rel = index[id];
  if (!rel) return '';
  const abs = path.join(DATA, rel);
  if (!fs.existsSync(abs)) return '';
  return fs.readFileSync(abs, 'utf8');
}

function metadataText(record, signals, palette) {
  const lines = [
    `id: ${record.id}`,
    `title: ${record.title || ''}`,
    `category: ${record.category || ''}`,
    `type: ${record.type || ''}`,
    `description: ${record.description || '(none)'}`,
    `tags: ${(record.tags || []).join(', ') || '(none)'}`,
  ];
  if (record.width && record.height) {
    lines.push(`preview: ${record.width}x${record.height}${record.animated ? ' animated (frame 0 static still provided)' : ''}`);
  }
  if (record.poster_rel && String(record.local_rel || '').endsWith('.mp4')) {
    lines.push('note: video preview; the image is its extracted poster frame');
  }

  lines.push('');
  lines.push('pre-extracted signals from full prompt text (declared facts):');
  lines.push(`- declared_hexes: ${signals.declared_hexes.length ? signals.declared_hexes.join(', ') : '(none)'}`);
  lines.push(`- declared_fonts: ${signals.declared_fonts.length ? signals.declared_fonts.join(', ') : '(none)'}`);
  lines.push(`- declared_motion: ${signals.declared_motion.length ? signals.declared_motion.join(', ') : '(none)'}`);

  if (palette) {
    const swatches = palette.colors.map((c) => `${c.hex} (${c.pct}%)`).join(', ');
    lines.push('');
    lines.push('pixel-measured image palette (exact hex sampled from preview pixels):');
    lines.push(`- sampled_image_palette: ${swatches}`);
    lines.push(`- estimated_mode: ${palette.estimated_mode}`);
    lines.push(`- dominant_color_family: ${palette.color_family}`);
  }

  lines.push('', 'declared prompt excerpt:', signals.smart_excerpt || '(none)');
  return lines.join('\n');
}

function messagesFor(record, image, signals, palette) {
  const prepared = prepareImageForVision(image.abs, image.mime, image.isAnimated);
  return {
    flattened: prepared.flattened,
    messages: [
      { role: 'system', content: PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: metadataText(record, signals, palette) },
          { type: 'image_url', image_url: { url: `data:${prepared.mime};base64,${prepared.buffer.toString('base64')}` } },
        ],
      },
    ],
  };
}

async function request(messages, useJsonSchema = jsonSchemaSupported) {
  const body = {
    model: MODEL,
    messages,
    max_tokens: MAX_TOKENS,
    temperature: 0.2,
  };
  if (REASONING_EFFORT) {
    body.reasoning_effort = REASONING_EFFORT;
  }
  if (useJsonSchema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: 'reference_annotation', strict: true, schema: SCHEMA },
    };
  } else {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`HTTP ${response.status}: ${detail.slice(0, 500)}`);
    error.status = response.status;
    throw error;
  }
  const payload = await response.json();
  const choice = payload.choices?.[0];
  const content = choice?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => (typeof part === 'string' ? part : part.text || '')).join('')
    : String(content || '');
  if (!text.trim() && choice?.finish_reason === 'length') {
    throw new Error(`empty response truncated at max_tokens=${MAX_TOKENS} (reasoning exhausted budget)`);
  }
  return { text, usage: payload.usage || null };
}

function parseJson(text) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(trimmed);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function callWithRetry(messages) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await request(messages, jsonSchemaSupported);
    } catch (error) {
      if (error.status === 400 && jsonSchemaSupported) {
        // Cache provider downgrade so subsequent cards skip the failed 400 roundtrip.
        jsonSchemaSupported = false;
        return await request(messages, false);
      }
      if (error.status === 429 || (error.status >= 500 && error.status < 600)) {
        if (attempt === 3) throw error;
        await sleep(2000 * attempt);
        continue;
      }
      throw error;
    }
  }
  throw new Error('unreachable');
}

function mergeUsage(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return {
    prompt_tokens: (a.prompt_tokens || 0) + (b.prompt_tokens || 0),
    completion_tokens: (a.completion_tokens || 0) + (b.completion_tokens || 0),
    total_tokens: (a.total_tokens || 0) + (b.total_tokens || 0),
  };
}

async function annotateOne(item) {
  const signals = extractPromptSignals(item.fullText);
  const palette = sampleImagePalette(item.image.abs, 6, item.image.isAnimated);
  const { messages, flattened } = messagesFor(item.record, item.image, signals, palette);

  let { text, usage } = await callWithRetry(messages);
  let parsed = null;
  let errors = [];

  for (let repair = 0; repair <= 1; repair += 1) {
    try {
      parsed = normalizeAnnotation(parseJson(text));
      // Always bind id to the canonical catalogue record id so model typos cannot drift from the map key.
      parsed.id = item.record.id;
      errors = validateReference(parsed);
    } catch (parseErr) {
      parsed = null;
      errors = [`json parse error: ${parseErr.message}`];
    }

    if (errors.length === 0) {
      return {
        parsed,
        usage,
        repaired: repair > 0,
        flattened,
        sampledPalette: Boolean(palette),
      };
    }

    if (repair === 0) {
      const repairMessages = [
        ...messages,
        { role: 'assistant', content: text.slice(0, 4000) },
        {
          role: 'user',
          content:
            'Your JSON failed schema validation with these errors:\n- ' +
            errors.join('\n- ') +
            '\n\nReturn the corrected, complete JSON object only. No markdown or commentary.',
        },
      ];
      const retry = await callWithRetry(repairMessages);
      text = retry.text;
      usage = mergeUsage(usage, retry.usage);
    }
  }

  const err = new Error(`invalid annotation: ${errors.slice(0, 4).join('; ')}`);
  err.validationErrors = errors;
  throw err;
}

async function main() {
  const output = loadOutput();

  if (CHECK_ONLY) {
    const ids = Object.keys(output.cards);
    let failed = 0;
    for (const id of ids) {
      const card = output.cards[id];
      const errors = validateReference(card);
      if (card && card.id !== id) {
        errors.unshift(`id: mismatch with map key "${id}" (got "${card.id}")`);
      }
      if (errors.length) {
        failed += 1;
        console.error(`${id}: ${errors.join('; ')}`);
      }
    }
    console.log(`checked ${ids.length} annotations, ${failed} invalid`);
    process.exit(failed ? 1 : 0);
  }

  const meta = readJson(path.join(DATA, 'catalog-meta.json'));
  const textIndex = readJson(path.join(DATA, 'catalog-text-index.json'));
  const media = fs.existsSync(path.join(DATA, 'catalog-media.json'))
    ? readJson(path.join(DATA, 'catalog-media.json'))
    : {};
  const records = meta
    .filter((record) => (IDS ? IDS.has(record.id) : true))
    .map((record) => ({ ...record, ...(media[record.id] || {}) }));

  const plan = [];
  const skipped = [];
  for (const record of records) {
    if (output.cards[record.id] && !FORCE) {
      skipped.push([record.id, 'already annotated']);
      continue;
    }
    const image = imageFor(record);
    if (!image) {
      skipped.push([record.id, 'no still preview']);
      continue;
    }
    plan.push({ record, image, fullText: fullPromptText(record.id, textIndex) });
  }

  const selected = LIMIT > 0
    ? (STRATIFIED ? selectStratified(plan, LIMIT) : plan.slice(0, LIMIT))
    : plan;

  const animatedCount = selected.filter((item) => item.image.isAnimated).length;
  console.log(
    `candidates: ${plan.length}, selected: ${selected.length}, skipped: ${skipped.length}` +
    (STRATIFIED ? ' (stratified)' : '') +
    (animatedCount ? `, animated stills to flatten: ${animatedCount}` : ''),
  );

  if (DRY_RUN) {
    for (const item of selected.slice(0, 12)) {
      const sig = extractPromptSignals(item.fullText);
      const pal = sampleImagePalette(item.image.abs);
      const palNote = pal ? `mode=${pal.estimated_mode} top=${pal.colors.slice(0, 3).map((c) => c.hex).join(',')}` : 'no-pixel-sample';
      console.log(
        `  ${item.record.id}  [${item.record.type || '-'}]  ${path.relative(ROOT, item.image.abs)}  ` +
        `${(item.image.size / 1024).toFixed(0)}KB  hex=${sig.declared_hexes.length} fonts=${sig.declared_fonts.length}  ${palNote}`,
      );
    }
    const reasons = {};
    for (const [, reason] of skipped) reasons[reason] = (reasons[reason] || 0) + 1;
    console.log('skip reasons:', JSON.stringify(reasons));
    return;
  }

  if (!API_KEY) throw new Error('VISION_API_KEY (or OPENAI_API_KEY) is not set');
  if (!MODEL) throw new Error('VISION_MODEL is not set');

  let done = 0;
  let repairedCount = 0;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  const failures = [];
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= selected.length) return;
      const item = selected[index];
      try {
        const result = await annotateOne(item);
        output.cards[item.record.id] = result.parsed;
        output.meta[item.record.id] = {
          model: MODEL,
          prompt_version: PROMPT_VERSION,
          annotated_at: new Date().toISOString(),
          repaired: result.repaired,
          flattened_image: result.flattened,
          sampled_palette: result.sampledPalette,
          usage: result.usage || null,
        };
        output.model = MODEL;
        saveOutputAtomic(output);
        done += 1;
        if (result.repaired) repairedCount += 1;
        if (result.usage) {
          totalPromptTokens += result.usage.prompt_tokens || 0;
          totalCompletionTokens += result.usage.completion_tokens || 0;
        }
        console.log(
          `[${done}/${selected.length}] ${item.record.id}` +
          (result.repaired ? ' (repaired)' : '') +
          (result.flattened ? ' (flattened)' : ''),
        );
      } catch (error) {
        failures.push({
          id: item.record.id,
          errors: error.validationErrors || [error.message],
        });
        console.error(`${item.record.id}: ${error.message}`);
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, selected.length || 1) }, () => worker());
  await Promise.all(workers);

  console.log(
    `annotated ${done} (repaired ${repairedCount}), failed ${failures.length}, total ${Object.keys(output.cards).length}`,
  );
  if (totalPromptTokens || totalCompletionTokens) {
    console.log(
      `tokens: prompt=${totalPromptTokens}, completion=${totalCompletionTokens}, total=${totalPromptTokens + totalCompletionTokens}`,
    );
  }
  if (failures.length) {
    console.log(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
