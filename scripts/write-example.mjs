// Schreibt das eingebaute Beispiel als Projektdatei nach examples/. Aufruf: npm run example
// Nach Änderungen an src/data/sample.json neu ausführen, tests/project.test.js prüft, dass beide übereinstimmen.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { normalize, serialize, EXT } from '../src/core/project.js';

const raw = JSON.parse(readFileSync(new URL('../src/data/sample.json', import.meta.url), 'utf8'));
const {project, warnings} = normalize(raw);
if (warnings.length) { console.error(warnings.join('\n')); process.exit(1); }
mkdirSync(new URL('../examples/', import.meta.url), {recursive: true});
const file = new URL(`../examples/kundenportal.${EXT}`, import.meta.url);
writeFileSync(file, serialize(project));
console.log(`examples/kundenportal.${EXT} geschrieben`);
