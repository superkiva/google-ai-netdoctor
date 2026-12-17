const { execFile } = require('child_process');
const net = require('net');
const dns = require('dns').promises;

const CURL_BIN = process.platform === 'win32' ? 'curl.exe' : 'curl';

function execFileAsync(bin, args, opts = {}) {
  return new Promise(resolve => {
    execFile(bin, args, {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
      timeout: opts.timeout || 15000,
      windowsHide: true
    }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        code: err ? (err.code || 1) : 0,
        stdout: stdout || '',
        stderr: stderr || ''
      });
    });
  });
}

async function curlProbe(url, options = {}) {
  const args = ['-sS'];
  if (options.direct) {
    args.push('--noproxy', '*');
  } else if (options.proxyUrl) {
    args.push('-x', options.proxyUrl);
  }
  if (options.followRedirects) args.push('-L');
  if (options.headOnly) args.push('-I');
  args.push('--max-time', String(options.maxTime || 7));

  if (options.body) {
    const start = Date.now();
    const res = await execFileAsync(CURL_BIN, [...args, url], { timeout: ((options.maxTime || 7) + 3) * 1000 });
    return {
      ok: res.ok,
      ms: Date.now() - start,
      body: res.stdout,
      error: res.ok ? '' : (res.stderr || `exit ${res.code}`).trim()
    };
  }

  const outNull = process.platform === 'win32' ? 'NUL' : '/dev/null';
  const res = await execFileAsync(
    CURL_BIN,
    [...args, '-o', outNull, '-w', '%{http_code}|%{time_total}', url],
    { timeout: ((options.maxTime || 7) + 3) * 1000 }
  );
  const [codeStr, timeStr] = (res.stdout || '').trim().split('|');
  const httpCode = Number(codeStr) || 0;
  const ms = timeStr ? Math.round(parseFloat(timeStr) * 1000) : 0;
  return {
    ok: res.ok && httpCode > 0,
    httpCode,
    ms,
    error: res.ok ? '' : (res.stderr || `exit ${res.code}`).trim()
  };
}

function tcpConnectOnce(host, port, timeoutMs = 4500) {
  return new Promise(resolve => {
    const start = Date.now();
    const sock = net.connect({ host, port, timeout: timeoutMs }, () => {
      const ms = Date.now() - start;
      sock.destroy();
      resolve({ ok: true, ms });
    });
    sock.on('timeout', () => {
      sock.destroy();
      resolve({ ok: false, ms: -1, error: 'TIMEOUT' });
    });
    sock.on('error', err => {
      resolve({ ok: false, ms: -1, error: err.code || err.message });
    });
  });
}

async function resolveIPv4(host) {
  if (net.isIPv4(host)) return host;
  try {
    const ips = await dns.resolve4(host);
    return ips[0] || host;
  } catch {
    return host;
  }
}

async function runPowerShell(script, timeoutMs = 12000) {
  if (process.platform !== 'win32') {
    return { ok: false, stdout: '', stderr: 'Non-Windows OS' };
  }
  const wrapped = `[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); $OutputEncoding = [Console]::OutputEncoding; ${script}`;
  return execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', wrapped], { timeout: timeoutMs });
}

module.exports = {
  execFileAsync,
  curlProbe,
  tcpConnectOnce,
  resolveIPv4,
  runPowerShell
};
