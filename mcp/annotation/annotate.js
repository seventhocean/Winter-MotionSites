#!/usr/bin/env node
// Annotate catalogue previews with a multimodal model.
//
//   VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 20 --dry-run
//   VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 20
//   npm run annotate -- --check
//
// The runner is intentionally sequential and resumable: annotations are written
// after every successful card, so an interrupted batch never loses work. Cards
// already present in the output are skipped unless --force is passed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateReference } from './validate.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = path.join(ROOT, 'data');
const PROMPT = fs.readFileSync(path.join(HERE, 'prompt.md'), 'utf8');
const SCHEMA = JSON.parse(fs.readFileSync(path.join(HERE, 'reference.schema.json'), 'utf8'));
const PROMPT_VERSION = 'v1';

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
const IDS = arg('--ids') ? new Set(arg('--ids').split(',').map((id) => id.trim()).filter(Boolean)) : null;
const FORCE = flag('--force');
const DRY_RUN = flag('--dry-run');
const CHECK_ONLY = flag('--check');
const MAX_IMAGE_BYTES = Number(arg('--max-image-bytes', '6291456'));
const BASE_URL = (arg('--base-url') || process.env.VISION_API_BASE || 'https://api.openai.com/v1').replace(/\/+$/, '');
const MODEL = arg('--model') || process.env.VISION_MODEL || '';
const API_KEY = process.env.VISION_API_KEY || process.env.OPENAI_API_KEY || '';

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

function saveOutput(output) {
  const ids = Object.keys(output.cards).sort();
  const cards = {};
  const meta = {};
  for (const id of ids) {
    cards[id] = output.cards[id];
    if (output.meta[id]) meta[id] = output.meta[id];
  }
  output.cards = cards;
  output.meta = meta;
  output.model = output.model || MODEL || null;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(output, null, 2) + '\n');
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
    return { abs, mime: MIME[ext], size };
  }
  return null;
}

function promptExcerpt(id, index) {
  const rel = index[id];
  if (!rel) return '';
  const abs = path.join(DATA, rel);
  if (!fs.existsSync(abs)) return '';
  return fs.readFileSync(abs, 'utf8').slice(0, 1500);
}

function metadataText(record, excerpt) {
  const lines = [
    `id: ${record.id}`,
    `title: ${record.title || ''}`,
    `category: ${record.category || ''}`,
    `type: ${record.type || ''}`,
    `description: ${record.description || '(none)'}`,
    `tags: ${(record.tags || []).join(', ') || '(none)'}`,
  ];
  if (record.width && record.height) lines.push(`preview: ${record.width}x${record.height}${record.animated ? ' animated' : ''}`);
  if (record.poster_rel && String(record.local_rel || '').endsWith('.mp4')) lines.push('note: video preview; the image is its poster frame');
  lines.push('', 'declared prompt excerpt:', excerpt || '(none)');
  return lines.join('\n');
}

function messagesFor(record, image, excerpt) {
  return [
    { role: 'system', content: PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: metadataText(record, excerpt) },
        { type: 'image_url', image_url: { url: `data:${image.mime};base64,${fs.readFileSync(image.abs).toString('base64')}` } },
      ],
    },
  ];
}

async function request(messages, useJsonSchema = true) {
  const body = {
    model: MODEL,
    messages,
    max_tokens: 1600,
  };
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
  const content = payload.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => (typeof part === 'string' ? part : part.text || '')).join('')
    : String(content || '');
  return { text, usage: payload.usage || null };
}

function parseJson(text) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(trimmed);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function annotate(record, image, excerpt) {
  const messages = messagesFor(record, image, excerpt);
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await request(messages, true);
    } catch (error) {
      if (error.status === 400 && attempt === 1) {
        // Some OpenAI-compatible providers reject json_schema but accept json_object.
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

async function main() {
  const output = loadOutput();

  if (CHECK_ONLY) {
    const ids = Object.keys(output.cards);
    let failed = 0;
    for (const id of ids) {
      const errors = validateReference(output.cards[id]);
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
    plan.push({ record, image, excerpt: promptExcerpt(record.id, textIndex) });
  }

  const selected = LIMIT > 0 ? plan.slice(0, LIMIT) : plan;
  console.log(`candidates: ${plan.length}, selected: ${selected.length}, skipped: ${skipped.length}`);
  if (DRY_RUN) {
    for (const item of selected.slice(0, 10)) {
      console.log(`  ${item.record.id}  ${path.relative(ROOT, item.image.abs)}  ${(item.image.size / 1024).toFixed(0)} KB`);
    }
    const reasons = {};
    for (const [, reason] of skipped) reasons[reason] = (reasons[reason] || 0) + 1;
    console.log('skip reasons:', JSON.stringify(reasons));
    return;
  }

  if (!API_KEY) throw new Error('VISION_API_KEY (or OPENAI_API_KEY) is not set');
  if (!MODEL) throw new Error('VISION_MODEL is not set');

  let done = 0;
  const failures = [];
  for (const item of selected) {
    try {
      const { text, usage } = await annotate(item.record, item.image, item.excerpt);
      const parsed = parseJson(text);
      if (!parsed.id) parsed.id = item.record.id;
      const errors = validateReference(parsed);
      if (errors.length) {
        failures.push({ id: item.record.id, errors });
        console.error(`${item.record.id}: invalid annotation: ${errors.slice(0, 3).join('; ')}`);
        continue;
      }
      output.cards[item.record.id] = parsed;
      output.meta[item.record.id] = {
        model: MODEL,
        prompt_version: PROMPT_VERSION,
        annotated_at: new Date().toISOString(),
        usage: usage || null,
      };
      output.model = MODEL;
      saveOutput(output);
      done += 1;
      console.log(`[${done}/${selected.length}] ${item.record.id}`);
    } catch (error) {
      failures.push({ id: item.record.id, errors: [error.message] });
      console.error(`${item.record.id}: ${error.message}`);
    }
  }

  console.log(`annotated ${done}, failed ${failures.length}, total ${Object.keys(output.cards).length}`);
  if (failures.length) {
    console.log(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
