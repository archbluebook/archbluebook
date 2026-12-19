import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Relative Pfade, damit der Build sowohl über file:// in der Desktop-App
// als auch von einem beliebigen Unterpfad eines Webservers läuft.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // release/ und mockup/ gehören nicht zur Oberfläche: Änderungen dort sollen die Seite nicht neu laden
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/release/**', '**/mockup/**'] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  test: { environment: 'node', include: ['tests/**/*.test.js'] }
});
