#!/usr/bin/env node
// Build the public static site directory used by Caddy.
//
// This deliberately copies only browser-facing files. The repository root also
// contains .git, MCP source, tests and deployment scripts, which must not be
// exposed by the static file server.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const SITE_MCP = path.join(ROOT, 'site', 'mcp');

function fail(message) {
  console.error('[stage-public] ' + message);
  process.exit(1);
}

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  fail('index.html is missing; run "node scripts/build.js" first');
}

const publicData = [
  'catalog-lite.json',
  'catalog-lite.json.gz',
  'catalog-meta.json',
  'catalog-meta.json.gz',
  'catalog-text-index.json',
  'catalog-details.json',
];

for (const file of publicData) {
  if (!fs.existsSync(path.join(DATA, file))) {
    fail('missing data/' + file + '; run "node scripts/build.js" first');
  }
}

fs.rmSync(PUBLIC, { recursive: true, force: true });
fs.mkdirSync(path.join(PUBLIC, 'data'), { recursive: true });

for (const file of ['index.html', 'ms_script.js']) {
  fs.copyFileSync(path.join(ROOT, file), path.join(PUBLIC, file));
}

if (fs.existsSync(path.join(ROOT, 'CNAME'))) {
  fs.copyFileSync(path.join(ROOT, 'CNAME'), path.join(PUBLIC, 'CNAME'));
}

for (const file of publicData) {
  fs.copyFileSync(path.join(DATA, file), path.join(PUBLIC, 'data', file));
}

fs.cpSync(path.join(DATA, 'catalog-text'), path.join(PUBLIC, 'data', 'catalog-text'), {
  recursive: true,
});
fs.cpSync(path.join(ROOT, 'assets'), path.join(PUBLIC, 'assets'), { recursive: true });

if (fs.existsSync(SITE_MCP)) {
  fs.cpSync(SITE_MCP, path.join(PUBLIC, 'mcp'), { recursive: true });
} else {
  fail('site/mcp/ is missing; the MCP tutorial page has not been created yet');
}

function directorySize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    total += entry.isDirectory() ? directorySize(abs) : fs.statSync(abs).size;
  }
  return total;
}

const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);
console.log('[stage-public] wrote ' + path.relative(ROOT, PUBLIC) + ' (' + mb(directorySize(PUBLIC)) + ' MB)');
console.log('[stage-public] public data files: ' + publicData.length + ', cards: ' + fs.readdirSync(path.join(PUBLIC, 'data', 'catalog-text')).length);
