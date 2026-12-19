// Der Name steht an drei Stellen, die nicht voneinander importieren können. Dieser Test hält sie zusammen.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND } from '../src/core/brand.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const main = read('electron/main.cjs');

describe('Name des Werkzeugs', () => {
  it('stimmt in package.json', () => {
    expect(pkg.name).toBe(BRAND.id);
    expect(pkg.build.productName).toBe(BRAND.name);
    expect(pkg.build.fileAssociations[0].ext).toBe(BRAND.ext);
  });

  it('stimmt im Hauptprozess der Desktop-App', () => {
    expect(main).toContain(`const NAME = '${BRAND.name}';`);
    expect(main).toContain(`const EXT = '${BRAND.ext}';`);
  });

  it('stimmt im Seitentitel', () => {
    expect(read('index.html')).toContain(`<title>${BRAND.name}</title>`);
  });

  it('stimmt im Beispielprojekt', () => {
    expect(JSON.parse(read('src/data/sample.json')).format).toBe(BRAND.id);
  });
});
