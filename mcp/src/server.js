import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createMcpHandler } from '@modelcontextprotocol/server';
import { hostHeaderValidation, originValidation, toNodeHandler } from '@modelcontextprotocol/node';

import { createCatalog } from './catalog.js';
import { buildMcpServer } from './server-factory.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'));
const STARTED_AT = Date.now();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY_BYTES = Number(process.env.MAX_BODY_BYTES || 65536);
const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN || 60);
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';
const ALLOWED_HOSTS = (process.env.MCP_ALLOWED_HOSTS || 'mcp.wintertool.bond,localhost,127.0.0.1,mcp')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const ALLOWED_ORIGINS = (process.env.MCP_ALLOWED_ORIGINS || '*')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const ALLOW_ANY_ORIGIN = ALLOWED_ORIGINS.includes('*');

const catalog = createCatalog();
const validateHost = hostHeaderValidation(ALLOWED_HOSTS);
// A public, read-only server has no cookies or auth state, so it can accept
// browser clients from any origin. Set MCP_ALLOWED_ORIGINS to a comma-separated
// host list to enable strict origin validation instead.
const validateOrigin = ALLOW_ANY_ORIGIN ? null : originValidation(ALLOWED_ORIGINS);

const mcpHandler = createMcpHandler(() => buildMcpServer(catalog), {
  maxRequestBodySize: MAX_BODY_BYTES,
  onerror: (error) => log({ level: 'error', message: 'mcp_handler_error', error: error.message }),
});
const nodeHandler = toNodeHandler(mcpHandler, {
  maxRequestBodySize: MAX_BODY_BYTES,
  onerror: (error) => log({ level: 'error', message: 'mcp_node_error', error: error.message }),
});

const rateBuckets = new Map();

function clientIp(req) {
  if (TRUST_PROXY) {
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && cf.trim()) return cf.trim();
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function rateLimit(req) {
  if (!Number.isFinite(RATE_LIMIT_PER_MIN) || RATE_LIMIT_PER_MIN <= 0) return { allowed: true };
  const key = clientIp(req);
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return { allowed: true, remaining: RATE_LIMIT_PER_MIN - 1, resetAt: now + 60_000 };
  }
  bucket.count += 1;
  if (bucket.count > RATE_LIMIT_PER_MIN) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }
  return { allowed: true, remaining: RATE_LIMIT_PER_MIN - bucket.count, resetAt: bucket.resetAt };
}

function log(entry) {
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), ...entry }) + '\n');
}

function json(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

function corsHeaders(req) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id',
    Vary: 'Origin',
  };
}

function handleMcp(req, res) {
  const started = Date.now();
  const requestId = crypto.randomUUID();
  const origin = req.headers.origin;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }

  for (const [key, value] of Object.entries(corsHeaders(req))) res.setHeader(key, value);

  if (!validateHost(req, res) || (validateOrigin && !validateOrigin(req, res))) {
    log({ level: 'warn', message: 'request_rejected', request_id: requestId, reason: 'host_or_origin' });
    return;
  }

  const limit = rateLimit(req);
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_PER_MIN));
  res.setHeader('X-RateLimit-Remaining', String(limit.remaining));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(limit.resetAt / 1000)));
  if (!limit.allowed) {
    res.setHeader('Retry-After', '60');
    log({ level: 'warn', message: 'rate_limited', request_id: requestId, origin, ip: clientIp(req) });
    json(res, 429, {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Rate limit exceeded. Try again later.',
        data: { code: 'RATE_LIMITED', retry_after_s: 60 },
      },
      id: null,
    });
    return;
  }

  void nodeHandler(req, res)
    .catch((error) => {
      log({ level: 'error', message: 'request_error', request_id: requestId, error: error.message });
      if (!res.headersSent) {
        json(res, 500, { jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
      }
    })
    .finally(() => {
      log({
        level: 'info',
        message: 'mcp_request',
        request_id: requestId,
        method: req.method,
        path: req.url,
        status: res.statusCode,
        duration_ms: Date.now() - started,
        origin: origin || null,
      });
    });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');

  if (url.pathname === '/healthz') {
    json(res, 200, {
      status: 'ok',
      service: 'motionsites-reference-mcp',
      version: PACKAGE.version,
      catalog_version: catalog.catalogVersion,
      uptime_s: Math.round((Date.now() - STARTED_AT) / 1000),
      cards: catalog.size,
    });
    return;
  }

  if (url.pathname === '/') {
    json(res, 200, {
      service: 'motionsites-reference-mcp',
      version: PACKAGE.version,
      endpoint: 'https://mcp.wintertool.bond/mcp',
      docs: 'https://wintertool.bond/mcp/',
      catalog_version: catalog.catalogVersion,
      cards: catalog.size,
    });
    return;
  }

  if (url.pathname === '/mcp') {
    handleMcp(req, res);
    return;
  }

  json(res, 404, { error: 'not_found' });
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;

server.listen(PORT, HOST, () => {
  log({
    level: 'info',
    message: 'server_started',
    host: HOST,
    port: PORT,
    cards: catalog.size,
    catalog_version: catalog.catalogVersion,
  });
});

function shutdown(signal) {
  log({ level: 'info', message: 'server_stopping', signal });
  mcpHandler.close().catch((error) => log({ level: 'error', message: 'handler_close_error', error: error.message }));
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) {
    if (now >= bucket.resetAt) rateBuckets.delete(key);
  }
}, 60_000).unref();
