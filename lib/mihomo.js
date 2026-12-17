const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');

/**
 * Auto-discover Clash Verge Rev / Mihomo runtime configuration and controller endpoint.
 * Supports Windows Named Pipe, localhost HTTP controller, and manual overrides.
 */
function findConfigPaths() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const candidates = [
    path.join(appData, 'io.github.clash-verge-rev.clash-verge-rev', 'clash-verge.yaml'),
    path.join(appData, 'io.github.clash-verge-rev.clash-verge-rev', 'config.yaml'),
    path.join(home, '.config', 'clash-verge', 'clash-verge.yaml'),
    path.join(home, '.config', 'mihomo', 'config.yaml'),
    path.join(home, '.config', 'clash', 'config.yaml')
  ];
  return candidates.filter(p => {
    try { return fs.existsSync(p); } catch { return false; }
  });
}

function parseYamlScalar(text, key) {
  const re = new RegExp('^' + key + ':\\s*(.+?)\\s*$', 'm');
  const m = text.match(re);
  if (!m) return '';
  return m[1].replace(/^['"]|['"]$/g, '').trim();
}

function discoverMihomo(overrides = {}) {
  const configFiles = findConfigPaths();
  let pipePath = overrides.pipePath || '';
  let controllerUrl = overrides.controllerUrl || '';
  let secret = overrides.secret !== undefined ? overrides.secret : '';
  let mixedPort = overrides.proxyPort ? Number(overrides.proxyPort) : 0;
  let configPath = '';
  let rawYaml = '';

  if (configFiles.length > 0) {
    configPath = configFiles[0];
    try {
      rawYaml = fs.readFileSync(configPath, 'utf8');
      if (!pipePath) pipePath = parseYamlScalar(rawYaml, 'external-controller-pipe');
      if (!controllerUrl) controllerUrl = parseYamlScalar(rawYaml, 'external-controller');
      if (!secret) secret = parseYamlScalar(rawYaml, 'secret');
      if (!mixedPort) {
        const mp = parseYamlScalar(rawYaml, 'mixed-port') || parseYamlScalar(rawYaml, 'port');
        if (mp && /^\d+$/.test(mp)) mixedPort = Number(mp);
      }
    } catch {
      // Ignore unreadable config; will fall back to standard ports
    }
  }

  if (!mixedPort) {
    const envProxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
    const pm = envProxy.match(/:(\d+)/);
    mixedPort = pm ? Number(pm[1]) : 7897;
  }

  const proxyUrl = overrides.proxyUrl || `http://127.0.0.1:${mixedPort}`;

  return {
    configPath,
    pipePath,
    controllerUrl,
    secret,
    mixedPort,
    proxyUrl,
    rawYaml
  };
}

function mihomoRequest(conn, method, apiPath, bodyObj = null, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const body = bodyObj ? JSON.stringify(bodyObj) : null;
    const headers = {};
    if (conn.secret) headers.Authorization = `Bearer ${conn.secret}`;
    if (body) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(body);
    }

    const opts = { method, path: apiPath, headers, timeout: timeoutMs };
    if (conn.pipePath && process.platform === 'win32') {
      opts.socketPath = conn.pipePath;
    } else if (conn.controllerUrl) {
      const normalized = conn.controllerUrl.startsWith('http')
        ? conn.controllerUrl
        : `http://${conn.controllerUrl}`;
      try {
        const u = new URL(normalized);
        opts.hostname = u.hostname === '0.0.0.0' ? '127.0.0.1' : u.hostname;
        opts.port = Number(u.port) || 9090;
      } catch {
        opts.hostname = '127.0.0.1';
        opts.port = 9090;
      }
    } else {
      opts.hostname = '127.0.0.1';
      opts.port = 9090;
    }

    const req = http.request(opts, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let parsed = data;
        try { parsed = JSON.parse(data); } catch {}
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body: parsed });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 0, error: 'Controller timeout' });
    });
    req.on('error', err => {
      resolve({ ok: false, status: 0, error: err.message });
    });
    if (body) req.write(body);
    req.end();
  });
}

async function testNodeDelay(conn, nodeName, url, timeoutMs = 5000) {
  const apiPath = `/proxies/${encodeURIComponent(nodeName)}/delay?url=${encodeURIComponent(url)}&timeout=${timeoutMs}`;
  const res = await mihomoRequest(conn, 'GET', apiPath, null, timeoutMs + 2500);
  if (res.ok && res.body && typeof res.body.delay === 'number') {
    return { ok: true, delay: res.body.delay };
  }
  return { ok: false, delay: -1, error: res.body?.message || res.error || `HTTP ${res.status}` };
}

/**
 * Extract node protocol / server / port / tls / flow metadata from clash-verge.yaml
 * for the given node name.
 */
function extractNodeMetaFromYaml(rawYaml, nodeName) {
  if (!rawYaml || !nodeName) return null;
  const escaped = nodeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Inline YAML object: - { name: '...', type: vless, server: ..., port: 443, ... }
  const inlineRe = new RegExp(`-\\s*\\{[^\\n]*name:\\s*['"]?${escaped}['"]?[^\\n]*\\}`, 'm');
  const inlineMatch = rawYaml.match(inlineRe);
  if (inlineMatch) {
    const line = inlineMatch[0];
    const getField = k => {
      const m = line.match(new RegExp(`${k}:\\s*['"]?([^,'"}]+)['"]?`));
      return m ? m[1].trim() : '';
    };
    return {
      name: nodeName,
      type: getField('type'),
      server: getField('server'),
      port: Number(getField('port')) || 0,
      cipher: getField('cipher'),
      flow: getField('flow'),
      tls: getField('tls') === 'true' || /reality-opts/.test(line),
      reality: /reality-opts/.test(line),
      plugin: getField('plugin'),
      udp: getField('udp') === 'true'
    };
  }

  // Multi-line YAML proxy block
  const lines = rawYaml.split(/\r?\n/);
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.match(new RegExp(`^\\s*-?\\s*name:\\s*['"]?${escaped}['"]?\\s*$`))) {
      idx = i;
      break;
    }
  }
  if (idx === -1) return null;

  // Walk backwards to start of list item if `name:` wasn't the first key
  let start = idx;
  while (start > 0 && !lines[start].trim().startsWith('- ')) {
    start--;
    if (idx - start > 15) { start = idx; break; }
  }
  const block = [];
  for (let i = start; i < Math.min(lines.length, start + 25); i++) {
    if (i > start && /^\s*-\s+/.test(lines[i])) break;
    if (/^[a-zA-Z0-9_-]+:/.test(lines[i])) break;
    block.push(lines[i]);
  }
  const text = block.join('\n');
  const getKey = k => {
    const m = text.match(new RegExp(`^\\s*-?\\s*${k}:\\s*['"]?([^'"\\r\\n]+)['"]?`, 'm'));
    return m ? m[1].trim() : '';
  };
  return {
    name: nodeName,
    type: getKey('type'),
    server: getKey('server'),
    port: Number(getKey('port')) || 0,
    cipher: getKey('cipher'),
    flow: getKey('flow'),
    tls: getKey('tls') === 'true' || /reality-opts:/.test(text),
    reality: /reality-opts:/.test(text),
    plugin: getKey('plugin'),
    udp: getKey('udp') === 'true'
  };
}

function resolveActiveNode(proxiesMap) {
  if (!proxiesMap) return { group: '', node: '', chain: [] };
  const groupTypes = new Set(['Selector', 'URLTest', 'Fallback', 'LoadBalance', 'Relay']);
  // Prefer Google group, then common main selector groups
  const preferredGroups = ['Google', '手动选择', 'PROXY', 'Proxy'];
  let startGroup = preferredGroups.find(g => proxiesMap[g] && proxiesMap[g].type === 'Selector');
  if (!startGroup) {
    startGroup = Object.keys(proxiesMap).find(k =>
      k !== 'GLOBAL' && proxiesMap[k].type === 'Selector' && proxiesMap[k].now && proxiesMap[k].now !== 'DIRECT'
    );
  }
  if (!startGroup) return { group: '', node: '', chain: [] };

  const chain = [];
  const seen = new Set();
  let cur = startGroup;
  while (cur && proxiesMap[cur] && !seen.has(cur)) {
    seen.add(cur);
    chain.push(cur);
    if (!groupTypes.has(proxiesMap[cur].type)) break;
    cur = proxiesMap[cur].now;
  }
  return {
    group: startGroup,
    node: chain[chain.length - 1] || '',
    chain
  };
}

module.exports = {
  discoverMihomo,
  mihomoRequest,
  testNodeDelay,
  extractNodeMetaFromYaml,
  resolveActiveNode
};
