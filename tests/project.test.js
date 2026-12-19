import { describe, expect, it } from 'vitest';
import { emptyProject, normalize, parse, serialize, FORMAT, VERSION } from '../src/core/project.js';
import { readFileSync } from 'node:fs';
import { sample, sampleText } from './helpers.js';
import { EXT } from '../src/core/project.js';

describe('Projektdatei', () => {
  it('liest das Beispiel ohne Warnungen', () => {
    const {project, warnings} = parse(sampleText);
    expect(warnings).toEqual([]);
    expect(project.nodes).toHaveLength(22);
    expect(project.fws).toHaveLength(8);
    expect(project.conns).toHaveLength(24);
  });

  it('schreibt und liest ohne Verlust', () => {
    const text = serialize(sample());
    expect(serialize(parse(text).project)).toBe(text);
  });

  it('die Beispieldatei in examples/ entspricht dem eingebauten Beispiel', () => {
    const file = readFileSync(new URL(`../examples/kundenportal.${EXT}`, import.meta.url), 'utf8');
    expect(file).toBe(serialize(sample()));
  });

  it('schreibt einen Eintrag je Zeile, damit git-Diffs lesbar bleiben', () => {
    const lines = serialize(sample()).split('\n');
    expect(lines.filter(l => l.includes('"id":"waf"') || l.includes('"id": "waf"'))).toHaveLength(1);
    expect(lines.length).toBeGreaterThan(100);
  });

  it('ein leeres Projekt ist gültig', () => {
    const p = emptyProject('Test');
    expect(p.format).toBe(FORMAT);
    expect(p.version).toBe(VERSION);
    expect(normalize(JSON.parse(serialize(p))).warnings).toEqual([]);
  });

  it('lehnt fremde Dateien und neuere Formate ab', () => {
    expect(() => parse('kein json')).toThrow(/JSON/);
    expect(() => parse('[]')).toThrow();
    expect(() => parse('{"format":"etwas-anderes","version":1}')).toThrow(/format/);
    expect(() => parse(JSON.stringify({format: FORMAT, version: VERSION + 1}))).toThrow(/aktualisieren/);
  });

  it('füllt fehlende Angaben auf', () => {
    const {project} = normalize({format: FORMAT, version: 1, nodes: [{id: 'a', name: 'A'}]});
    expect(project.meta.name).toBeTruthy();
    expect(project.nodes[0].grp.m).toEqual([]);
    expect(project.nodes[0].doc.links).toEqual([]);
    expect(project.conns).toEqual([]);
  });

  it('lässt Einträge mit toten Verweisen weg und meldet sie', () => {
    const raw = JSON.parse(sampleText);
    raw.conns.push({id: 'cx', from: 'waf', to: 'gibt-es-nicht', proto: 'HTTPS', port: '443'});
    raw.transitions.push({id: 'tx', a: 'dmz', b: 'nirgendwo', hops: ['fwp']});
    const {project, warnings} = normalize(raw);
    expect(project.conns.some(c => c.id === 'cx')).toBe(false);
    expect(project.transitions.some(t => t.id === 'tx')).toBe(false);
    expect(warnings).toHaveLength(2);
  });
});
