// Entwicklung der Desktop-App: startet den Vite-Server und Electron darauf. Änderungen an src/ erscheinen sofort,
// Änderungen an electron/ brauchen einen Neustart.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const server = await createServer();
await server.listen();
const url = server.resolvedUrls.local[0].replace(/\/$/, '');
console.log(`Oberfläche: ${url}`);

// Weitere Argumente gehen an die App, zum Beispiel: npm run desktop:dev -- --smoke
const child = spawn(require('electron'), ['.', ...process.argv.slice(2)], {stdio: 'inherit', env: {...process.env, DEV_SERVER_URL: url}});
const stop = async code => { await server.close(); process.exit(code ?? 0); };
child.on('exit', stop);
process.on('SIGINT', () => child.kill());
process.on('SIGTERM', () => child.kill());
