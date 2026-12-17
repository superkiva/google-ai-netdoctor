#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { MODULES, createContext, runSingleCheck, runBatchScan, traceDomains } = require('./lib/checks');
const { discoverMihomo } = require('./lib/mihomo');
const { redactObject } = require('./lib/redactor');

const PORT = Number(process.env.NETDOCTOR_PORT) || 18900;
const HOST = '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise(resolve => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { resolve({}); }
    });
  });
}

function sseWrite(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://${HOST}:${PORT}`);
  const pathname = parsed.pathname;

  // API: Health & Metadata
  if (req.method === 'GET' && pathname === '/api/meta') {
    const discovered = discoverMihomo();
    return sendJson(res, 200, {
      ok: true,
      mode: 'live',
      version: '1.0.0',
      platform: process.platform,
      detectedProxyUrl: discovered.proxyUrl,
      hasMihomoController: Boolean(discovered.pipePath || discovered.controllerUrl),
      modules: MODULES
    });
  }

  // API: Run a single check
  if (req.method === 'POST' && pathname === '/api/check') {
    const body = await readBody(req);
    const result = await runSingleCheck(body.checkId, body.overrides || {});
    return sendJson(res, 200, { ok: true, result });
  }

  // API: SSE Stream for full checkup or single module checkup
  if (req.method === 'GET' && pathname === '/api/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive'
    });

    const moduleId = parsed.searchParams.get('module') || 'all';
    const proxyUrl = parsed.searchParams.get('proxyUrl') || '';
    const controllerUrl = parsed.searchParams.get('controllerUrl') || '';
    const secret = parsed.searchParams.get('secret') || '';
    const overrides = {};
    if (proxyUrl) overrides.proxyUrl = proxyUrl;
    if (controllerUrl) overrides.controllerUrl = controllerUrl;
    if (secret) overrides.secret = secret;

    const targetModules = moduleId === 'all'
      ? MODULES.filter(m => !m.isInteractive) // Safe default: do not switch active node during full checkup
      : MODULES.filter(m => m.id === moduleId);

    const checkIds = targetModules.flatMap(m => m.checks.map(c => c.id));
    const ctx = createContext(overrides);

    sseWrite(res, 'start', { total: checkIds.length, checkIds });
    let closed = false;
    req.on('close', () => { closed = true; });

    for (let i = 0; i < checkIds.length; i++) {
      if (closed) break;
      const cid = checkIds[i];
      sseWrite(res, 'progress', { checkId: cid, index: i + 1, total: checkIds.length, state: 'running' });
      const result = await runSingleCheck(cid, overrides, ctx);
      if (closed) break;
      sseWrite(res, 'result', { checkId: cid, index: i + 1, total: checkIds.length, result });
    }

    if (!closed) {
      sseWrite(res, 'done', { finishedAt: new Date().toISOString() });
      res.end();
    }
    return;
  }

  // API: Batch Node Scanner (SSE streaming with guaranteed restore of original node)
  if (req.method === 'GET' && pathname === '/api/batch-scan') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive'
    });

    const keyword = parsed.searchParams.get('keyword') || '日本|JP|Tokyo';
    const limit = Number(parsed.searchParams.get('limit')) || 8;
    const proxyUrl = parsed.searchParams.get('proxyUrl') || '';
    const overrides = proxyUrl ? { proxyUrl } : {};

    sseWrite(res, 'start', { keyword, limit });
    const summary = await runBatchScan(overrides, { keyword, limit }, prog => {
      if (!res.writableEnded) sseWrite(res, 'progress', prog);
    });
    if (!res.writableEnded) {
      sseWrite(res, 'done', summary);
      res.end();
    }
    return;
  }

  // API: Domain Rule Tracer
  if (req.method === 'POST' && pathname === '/api/trace-domain') {
    const body = await readBody(req);
    const domains = Array.isArray(body.domains) ? body.domains : (body.domain ? [body.domain] : []);
    const result = await traceDomains(body.overrides || {}, domains);
    return sendJson(res, 200, result);
  }

  // API: Redact report payload before export
  if (req.method === 'POST' && pathname === '/api/redact') {
    const body = await readBody(req);
    return sendJson(res, 200, { ok: true, redacted: redactObject(body.data) });
  }

  // Static files from public/
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════════════╗');
  console.log('  ║          Google AI NetDoctor · Local Studio             ║');
  console.log(`  ║   Open in browser: http://${HOST}:${PORT}                ║`);
  console.log('  ║   Press Ctrl+C to stop                                   ║');
  console.log('  ╚══════════════════════════════════════════════════════════╝');
  console.log('');
});
