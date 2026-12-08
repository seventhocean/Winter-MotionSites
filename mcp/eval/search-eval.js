#!/usr/bin/env node
// Retrieval quality harness for the MCP search.
//
//   npm run eval                 # print per-suite metrics and the worst cases
//   npm run eval -- --json       # machine-readable output
//   npm run eval -- --check      # fail when metrics fall below baseline.json
//   npm run eval -- --write-baseline
//
// recall@10 uses min(|relevant|, 10) as the denominator so broad intents are
// not punished for having more relevant cards than one page can hold.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCatalog } from '../src/catalog.js';
import { cases, suites } from './cases.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASELINE = path.join(HERE, 'baseline.json');
const ROOT = path.resolve(HERE, '..', '..');
const args = new Set(process.argv.slice(2));
const K = 10;
const TOLERANCE = 0.02;

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'catalog-meta.json'), 'utf8'));
const byId = new Map(meta.map((card) => [card.id, card]));
const catalog = createCatalog({ root: ROOT });

function metric(resultIds, relevantIds) {
  const relevant = new Set(relevantIds);
  const top = resultIds.slice(0, K);
  const hits = top.filter((id) => relevant.has(id)).length;
  const denominator = Math.min(relevant.size, K) || 1;
  const recall = hits / denominator;
  const precision = top.length ? hits / top.length : 0;
  const firstHit = top.findIndex((id) => relevant.has(id));
  const mrr = firstHit === -1 ? 0 : 1 / (firstHit + 1);

  let dcg = 0;
  top.forEach((id, index) => {
    if (relevant.has(id)) dcg += 1 / Math.log2(index + 2);
  });
  let idcg = 0;
  for (let i = 0; i < Math.min(relevant.size, K); i += 1) idcg += 1 / Math.log2(i + 2);
  const ndcg = idcg ? dcg / idcg : 0;

  return { recall, precision, mrr, ndcg, hits };
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function round(value) {
  return Math.round(value * 10000) / 10000;
}

const seen = new Set();
const problems = [];
const results = [];
for (const testCase of cases) {
  if (seen.has(testCase.id)) problems.push(`duplicate case id: ${testCase.id}`);
  seen.add(testCase.id);
  if (!testCase.query && !testCase.filters) problems.push(`${testCase.id}: needs a query or filters`);

  const relevantIds = meta.filter((card) => testCase.relevant(card)).map((card) => card.id);
  if (relevantIds.length === 0) {
    problems.push(`${testCase.id}: relevant set is empty`);
    continue;
  }

  const found = catalog.searchCards({ query: testCase.query || '', limit: K, ...(testCase.filters || {}) });
  const ids = found.items.map((item) => item.id);
  const score = metric(ids, relevantIds);
  results.push({
    id: testCase.id,
    suite: testCase.filters && !testCase.query ? 'filter' : testCase.id.slice(0, 2),
    query: testCase.query,
    filters: testCase.filters || null,
    relevant: relevantIds.length,
    ...score,
    missed: relevantIds.filter((id) => !ids.includes(id)).slice(0, 3),
  });
}

if (problems.length) {
  for (const problem of problems) console.error(`eval: ${problem}`);
  process.exit(1);
}

const suiteNames = [...new Set(results.map((result) => result.suite))].sort();
const summary = {};
for (const suite of suiteNames) {
  const rows = results.filter((result) => result.suite === suite);
  summary[suite] = {
    label: suites[suite] || suite,
    cases: rows.length,
    recall: round(mean(rows.map((row) => row.recall))),
    precision: round(mean(rows.map((row) => row.precision))),
    mrr: round(mean(rows.map((row) => row.mrr))),
    ndcg: round(mean(rows.map((row) => row.ndcg))),
  };
}
const overall = {
  cases: results.length,
  recall: round(mean(results.map((row) => row.recall))),
  precision: round(mean(results.map((row) => row.precision))),
  mrr: round(mean(results.map((row) => row.mrr))),
  ndcg: round(mean(results.map((row) => row.ndcg))),
};

const payload = { catalog_version: catalog.catalogVersion, overall, suites: summary, cases: results };

if (args.has('--write-baseline')) {
  fs.writeFileSync(BASELINE, JSON.stringify({ catalog_version: payload.catalog_version, overall, suites: summary }, null, 2) + '\n');
  console.log(`wrote ${path.relative(ROOT, BASELINE)}`);
  process.exit(0);
}

if (args.has('--json')) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

console.log(`catalogue ${catalog.catalogVersion} · ${overall.cases} cases · recall@10 ${overall.recall.toFixed(3)} · nDCG@10 ${overall.ndcg.toFixed(3)}`);
console.log('');
console.log('suite    cases  recall@10  precision@10  MRR    nDCG@10');
for (const suite of suiteNames) {
  const row = summary[suite];
  console.log(
    `${suite.padEnd(8)} ${String(row.cases).padStart(5)}  ${row.recall.toFixed(3).padStart(9)}  ${row.precision.toFixed(3).padStart(12)}  ${row.mrr.toFixed(3)}  ${row.ndcg.toFixed(3)}`,
  );
}
console.log(
  `${'overall'.padEnd(8)} ${String(overall.cases).padStart(5)}  ${overall.recall.toFixed(3).padStart(9)}  ${overall.precision.toFixed(3).padStart(12)}  ${overall.mrr.toFixed(3)}  ${overall.ndcg.toFixed(3)}`,
);

const worst = results.slice().sort((a, b) => a.recall - b.recall || a.ndcg - b.ndcg).slice(0, 8);
console.log('\nworst cases');
for (const row of worst) {
  const label = row.query ? `"${row.query}"` : JSON.stringify(row.filters);
  console.log(
    `  ${row.recall.toFixed(2)}  ${row.id.padEnd(26)} ${label}  (${row.hits}/${Math.min(row.relevant, K)} of ${row.relevant} relevant)`,
  );
  if (row.missed.length) console.log(`        missed: ${row.missed.join(', ')}`);
}

if (args.has('--check')) {
  if (!fs.existsSync(BASELINE)) {
    console.error('\neval --check: baseline.json missing; run with --write-baseline first');
    process.exit(1);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
  const drops = [];
  for (const key of ['recall', 'ndcg']) {
    if (overall[key] + TOLERANCE < baseline.overall[key]) {
      drops.push(`overall ${key}: ${overall[key].toFixed(3)} < ${baseline.overall[key].toFixed(3)} - ${TOLERANCE}`);
    }
  }
  for (const suite of suiteNames) {
    const previous = baseline.suites[suite];
    if (!previous) {
      drops.push(`suite ${suite}: missing from baseline`);
      continue;
    }
    for (const key of ['recall', 'ndcg']) {
      if (summary[suite][key] + TOLERANCE < previous[key]) {
        drops.push(`${suite} ${key}: ${summary[suite][key].toFixed(3)} < ${previous[key].toFixed(3)} - ${TOLERANCE}`);
      }
    }
  }
  if (drops.length) {
    console.error('\neval --check failed:');
    for (const drop of drops) console.error(`  ${drop}`);
    process.exit(1);
  }
  console.log('\neval --check: metrics within baseline tolerance');
}
