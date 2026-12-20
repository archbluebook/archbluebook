// Writes the built-in samples as project files to examples/. Usage: npm run example
// Re-run after changes to src/data/sample.json or src/data/sample.en.json;
// tests/project.test.js and tests/sample.test.js check that the files match.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { normalize, serialize, EXT } from '../src/core/project.js';

// Sample in src/data/ → name of the project file in examples/
const SAMPLES = [
  ['sample.json', 'kundenportal'],
  ['sample.en.json', 'customer-portal']
];

mkdirSync(new URL('../examples/', import.meta.url), {recursive: true});
for (const [source, name] of SAMPLES) {
  const raw = JSON.parse(readFileSync(new URL(`../src/data/${source}`, import.meta.url), 'utf8'));
  const {project, warnings} = normalize(raw);
  if (warnings.length) { console.error(`src/data/${source}:\n${warnings.join('\n')}`); process.exit(1); }
  writeFileSync(new URL(`../examples/${name}.${EXT}`, import.meta.url), serialize(project));
  console.log(`examples/${name}.${EXT} written`);
}
