import assert from 'node:assert/strict';
import test from 'node:test';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';

import { createCatalog } from '../src/catalog.js';
import { buildMcpServer } from '../src/server-factory.js';

const catalog = createCatalog();

async function withClient(run) {
  const handler = createMcpHandler(() => buildMcpServer(catalog));
  const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  });
  const client = new Client({ name: 'motionsites-test', version: '0.1.0' }, {
    versionNegotiation: { mode: 'auto' },
  });
  await client.connect(transport);
  try {
    await run(client);
  } finally {
    await client.close();
    await handler.close();
  }
}

test('tools/list exposes the four read-only Reference tools with output schemas', async () => {
  await withClient(async (client) => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      'compose_moodboard',
      'get_catalog_stats',
      'get_reference',
      'search_references',
    ]);
    assert.ok(tools.every((tool) => tool.annotations?.readOnlyHint === true));
    assert.ok(tools.every((tool) => tool.outputSchema && tool.outputSchema.type === 'object'));
  });
});

test('search_references, get_reference and compose_moodboard are callable over MCP', async () => {
  await withClient(async (client) => {
    const search = await client.callTool({
      name: 'search_references',
      arguments: { query: '3D', limit: 1 },
    });
    assert.notEqual(search.isError, true);
    const payload = JSON.parse(search.content[0].text);
    assert.equal(payload.items.length, 1);
    assert.equal(search.structuredContent.items[0].id, payload.items[0].id);
    assert.ok(search.content.some((block) => block.type === 'resource_link'));

    const cardBrief = await client.callTool({
      name: 'get_reference',
      arguments: { id: payload.items[0].id },
    });
    assert.notEqual(cardBrief.isError, true);
    const briefPayload = JSON.parse(cardBrief.content[0].text);
    assert.equal(briefPayload.mode, 'brief');
    assert.equal(briefPayload.card.id, payload.items[0].id);
    assert.equal(briefPayload.card.prompt_text, undefined);
    assert.ok(briefPayload.card.prompt_chars > 0);
    assert.equal(cardBrief.structuredContent.card.id, payload.items[0].id);
    assert.ok(cardBrief.content.filter((block) => block.type === 'resource_link').length >= 1);

    const cardFull = await client.callTool({
      name: 'get_reference',
      arguments: { id: payload.items[0].id, mode: 'full' },
    });
    assert.notEqual(cardFull.isError, true);
    const fullPayload = JSON.parse(cardFull.content[0].text);
    assert.equal(fullPayload.mode, 'full');
    assert.ok(fullPayload.card.prompt_text.length > 0);

    const attrSearch = await client.callTool({
      name: 'search_references',
      arguments: { surface: 'web', palette_mode: 'dark', mood: 'cinematic', limit: 3 },
    });
    assert.notEqual(attrSearch.isError, true);
    assert.ok(attrSearch.structuredContent.total > 0);
    assert.ok(attrSearch.structuredContent.items[0].reference?.summary_zh);
    assert.ok(Array.isArray(attrSearch.structuredContent.items[0].match_reasons));

    const board = await client.callTool({
      name: 'compose_moodboard',
      arguments: { brief: 'SaaS pricing page', count: 3, diversity: 'high' },
    });
    assert.notEqual(board.isError, true);
    assert.equal(board.structuredContent.directions.length, 3);
    assert.ok(board.structuredContent.diversity_score > 0.25);
    assert.ok(board.structuredContent.directions.every((d) => d.tokens && d.why_it_works.length > 0));
    assert.ok(board.content.filter((block) => block.type === 'resource_link').length === 3);
  });
});

test('unknown card IDs return a structured error with suggestions', async () => {
  await withClient(async (client) => {
    const result = await client.callTool({
      name: 'get_reference',
      arguments: { id: 'dreamcore-landin' },
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /CARD_NOT_FOUND/);
    assert.match(result.content[0].text, /Did you mean: dreamcore-landing/);
    assert.equal(result._meta?.['motionsites/error']?.code, 'CARD_NOT_FOUND');
    assert.ok(result._meta['motionsites/error'].suggestions.includes('dreamcore-landing'));
  });
});

test('resources expose the summary and card template', async () => {
  await withClient(async (client) => {
    const summary = await client.readResource({ uri: 'motionsites://catalog/summary' });
    const stats = JSON.parse(summary.contents[0].text);
    assert.equal(stats.total, 995);

    const templates = await client.listResourceTemplates();
    assert.ok(templates.resourceTemplates.some((item) => item.uriTemplate === 'motionsites://cards/{id}'));

    const card = await client.readResource({ uri: 'motionsites://cards/dreamcore-landing' });
    const payload = JSON.parse(card.contents[0].text);
    assert.equal(payload.card.id, 'dreamcore-landing');
  });
});
