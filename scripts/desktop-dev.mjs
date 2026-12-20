// Desktop app development: starts the Vite server and Electron on top of it. Changes to src/ show up immediately,
// changes to electron/ need a restart.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const server = await createServer();
await server.listen();
const url = server.resolvedUrls.local[0].replace(/\/$/, '');
console.log(`Oberfläche: ${url}`);

// Further arguments are passed to the app, for example: npm run desktop:dev -- --smoke
const child = spawn(require('electron'), ['.', ...process.argv.slice(2)], {stdio: 'inherit', env: {...process.env, DEV_SERVER_URL: url}});
const stop = async code => { await server.close(); process.exit(code ?? 0); };
child.on('exit', stop);
process.on('SIGINT', () => child.kill());
process.on('SIGTERM', () => child.kill());
