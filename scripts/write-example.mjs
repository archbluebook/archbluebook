// Writes the built-in example as a project file to examples/. Usage: npm run example
// Re-run after changes to src/data/sample.json; tests/project.test.js checks that both match.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { normalize, serialize, EXT } from '../src/core/project.js';

const raw = JSON.parse(readFileSync(new URL('../src/data/sample.json', import.meta.url), 'utf8'));
const {project, warnings} = normalize(raw);
if (warnings.length) { console.error(warnings.join('\n')); process.exit(1); }
mkdirSync(new URL('../examples/', import.meta.url), {recursive: true});
const file = new URL(`../examples/kundenportal.${EXT}`, import.meta.url);
writeFileSync(file, serialize(project));
console.log(`examples/kundenportal.${EXT} geschrieben`);
