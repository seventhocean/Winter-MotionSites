const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

test('.gitignore only ignores the root server.js scratch file', () => {
  const rules = fs
    .readFileSync(path.join(ROOT, '.gitignore'), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('!'));

  // A bare "server.js" matches mcp/src/server.js too and silently keeps the MCP
  // entrypoint out of git, which breaks npm start and Docker in a fresh clone.
  assert.ok(!rules.includes('server.js'), 'use /server.js so only the repo root is ignored');
  assert.ok(rules.includes('/server.js'));
});

test('the MCP entrypoint exists where package.json and Dockerfile expect it', () => {
  const entry = path.join(ROOT, 'mcp', 'src', 'server.js');
  assert.ok(fs.existsSync(entry), 'mcp/src/server.js must exist');

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'mcp', 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.start, 'node src/server.js');

  const dockerfile = fs.readFileSync(path.join(ROOT, 'mcp', 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /CMD \["node", "src\/server\.js"\]/);
});
