import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { crc32, zip } from '../src/core/zip.js';

const bytes = s => new TextEncoder().encode(s);

describe('ZIP archive', () => {
  it('CRC-32 matches the known check value', () => {
    expect(crc32(bytes('123456789'))).toBe(0xCBF43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it('writes file header, content, central directory and end record', () => {
    const z = zip([{name: 'ordner/a.txt', data: 'Grüße'}, {name: 'b.bin', data: new Uint8Array([1, 2, 3])}], new Date(2026, 11, 19, 10, 30, 0));
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034B50);
    const end = z.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054B50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    const dir = v.getUint32(end + 16, true);
    expect(v.getUint32(dir, true)).toBe(0x02014B50);
    expect(v.getUint32(dir + 16, true)).toBe(crc32(bytes('Grüße')));
    expect(dir + v.getUint32(end + 12, true)).toBe(end);
    expect(new TextDecoder().decode(z.subarray(30, 30 + 12))).toBe('ordner/a.txt');
  });

  it('rejects duplicate paths and paths leading outside', () => {
    expect(() => zip([{name: 'a', data: ''}, {name: 'a', data: ''}])).toThrow(/Doppelter/);
    expect(() => zip([{name: '../a', data: ''}])).toThrow(/Ungültiger/);
  });

  it('can be unpacked with unzip if the program is available', () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'abb-zip-')), 't.zip');
    writeFileSync(file, zip([{name: 'x/a.txt', data: 'Grüße'}, {name: 'y.txt', data: ''}]));
    let out;
    try { out = execFileSync('unzip', ['-p', file, 'x/a.txt'], {encoding: 'utf8'}); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    expect(out).toBe('Grüße');
    expect(execFileSync('unzip', ['-t', file], {encoding: 'utf8'})).toMatch(/No errors/);
  });
});
