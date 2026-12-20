import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Relative paths so that the build runs both via file:// in the desktop app
// and from any subpath of a web server.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // release/ and mockup/ are not part of the UI: changes there should not reload the page
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/release/**', '**/mockup/**'] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  test: { environment: 'node', include: ['tests/**/*.test.js'], setupFiles: ['tests/setup.js'] }
});
