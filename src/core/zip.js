// ZIP archive without compression (method “stored”). Sufficient for export packages: the images inside are already compressed,
// the rest is small. Runs without DOM and without third-party libraries.
import { tr } from './i18n.js';

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

/** CRC-32 checksum over a Uint8Array. */
export function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/**
 * Builds a ZIP archive.
 * @param {{name: string, data: string | Uint8Array}[]} files paths with “/” as separator, text is written as UTF-8
 * @param {Date} [date] timestamp of all entries
 * @returns {Uint8Array}
 */
export function zip(files, date = new Date()) {
  const enc = new TextEncoder();
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const seen = new Set();
  const entries = files.map(f => {
    const path = String(f.name).replace(/\\/g, '/').replace(/^\/+/, '');
    if (!path || path.split('/').includes('..')) throw new Error(tr('core.zip.badPath', {path: f.name}));
    if (seen.has(path)) throw new Error(tr('core.zip.dupPath', {path}));
    seen.add(path);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    return {name: enc.encode(path), data, crc: crc32(data)};
  });
  const size = entries.reduce((s, e) => s + 30 + 46 + 2 * e.name.length + e.data.length, 22);
  const out = new Uint8Array(size), v = new DataView(out.buffer);
  let p = 0;
  const u16 = n => { v.setUint16(p, n, true); p += 2; }, u32 = n => { v.setUint32(p, n >>> 0, true); p += 4; };
  const put = b => { out.set(b, p); p += b.length; };
  // common part of file header and directory entry: version, flags (bit 11: names in UTF-8), method 0, time, CRC, sizes
  const common = e => { u16(20); u16(0x0800); u16(0); u16(time); u16(day); u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.name.length); u16(0); };
  for (const e of entries) { e.at = p; u32(0x04034B50); common(e); put(e.name); put(e.data); }
  const dir = p;
  for (const e of entries) { u32(0x02014B50); u16(20); common(e); u16(0); u16(0); u16(0); u32(0); u32(e.at); put(e.name); }
  const dirSize = p - dir;
  u32(0x06054B50); u16(0); u16(0); u16(entries.length); u16(entries.length); u32(dirSize); u32(dir); u16(0);
  return out;
}
