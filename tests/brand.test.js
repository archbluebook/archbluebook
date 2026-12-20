// The name lives in three places that cannot import from each other. This test keeps them in sync.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND } from '../src/core/brand.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const main = read('electron/main.cjs');

describe('tool name', () => {
  it('matches package.json', () => {
    expect(pkg.name).toBe(BRAND.id);
    expect(pkg.build.productName).toBe(BRAND.name);
    expect(pkg.build.fileAssociations[0].ext).toBe(BRAND.ext);
  });

  it('matches the main process of the desktop app', () => {
    expect(main).toContain(`const NAME = '${BRAND.name}';`);
    expect(main).toContain(`const EXT = '${BRAND.ext}';`);
  });

  it('matches the page title', () => {
    expect(read('index.html')).toContain(`<title>${BRAND.name}</title>`);
  });

  it('matches the sample project', () => {
    expect(JSON.parse(read('src/data/sample.json')).format).toBe(BRAND.id);
  });
});
