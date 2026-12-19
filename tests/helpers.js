// Gemeinsame Hilfen: das Beispielprojekt als frische Kopie
import { readFileSync } from 'node:fs';
import { normalize } from '../src/core/project.js';

const raw = readFileSync(new URL('../src/data/sample.json', import.meta.url), 'utf8');
export const sampleText = raw;
export const sample = () => normalize(JSON.parse(raw)).project;
