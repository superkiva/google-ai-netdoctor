/**
 * Privacy redaction helpers for safe sharing of diagnostic reports.
 * Masks IPs, user home paths, pipe hashes, tokens, and emails.
 */
function maskIp(ip) {
  if (!ip || typeof ip !== 'string') return ip;
  // IPv4: keep first two octets, mask last two
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.*.*`;
  }
  // IPv6: keep first two segments
  if (ip.includes(':')) {
    const segs = ip.split(':');
    return `${segs.slice(0, 2).join(':')}:****:****`;
  }
  return ip;
}

function redactText(str) {
  if (typeof str !== 'string') return str;
  return str
    // Mask Windows/Unix home usernames
    .replace(/([A-Za-z]:\\Users\\)[^\\/\s]+/g, '$1<USER>')
    .replace(/(\/Users\/|\/home\/)[^/\s]+/g, '$1<USER>')
    // Mask Named Pipe hash
    .replace(/(verge-mihomo-[a-z-]+-)[0-9a-f]{16,}/gi, '$1<REDACTED_PIPE>')
    // Mask emails
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<REDACTED_EMAIL>')
    // Mask UUIDs / subscription tokens
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<REDACTED_UUID>')
    .replace(/(token=|key=|secret=)[^&\s"']+/gi, '$1<REDACTED>')
    // Mask IPv4 addresses (except loopback 127.0.0.1 and RFC1918 192.168/10.x)
    .replace(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g, (full, a, b) => {
      if (full === '127.0.0.1' || full === '0.0.0.0') return full;
      if (a === '192' && b === '168') return `192.168.*.*`;
      if (a === '10') return `10.*.*.*`;
      return `${a}.${b}.*.*`;
    });
}

function redactObject(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return redactText(obj);
  if (Array.isArray(obj)) return obj.map(redactObject);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (/secret|password|uuid|token/i.test(k)) {
        out[k] = '<REDACTED>';
      } else {
        out[k] = redactObject(v);
      }
    }
    return out;
  }
  return obj;
}

module.exports = {
  maskIp,
  redactText,
  redactObject
};
