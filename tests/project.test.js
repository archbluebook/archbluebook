import { describe, expect, it } from 'vitest';
import { emptyProject, normalize, parse, serialize, FORMAT, VERSION } from '../src/core/project.js';
import { readFileSync } from 'node:fs';
import { sample, sampleText } from './helpers.js';
import { EXT } from '../src/core/project.js';
import { setLang } from '../src/core/i18n.js';

describe('project file', () => {
  it('reads the sample without warnings', () => {
    const {project, warnings} = parse(sampleText);
    expect(warnings).toEqual([]);
    expect(project.nodes).toHaveLength(22);
    expect(project.fws).toHaveLength(8);
    expect(project.conns).toHaveLength(24);
  });

  it('writes and reads without loss', () => {
    const text = serialize(sample());
    expect(serialize(parse(text).project)).toBe(text);
  });

  it('the example file in examples/ matches the built-in sample', () => {
    const file = readFileSync(new URL(`../examples/kundenportal.${EXT}`, import.meta.url), 'utf8');
    expect(file).toBe(serialize(sample()));
  });

  it('writes one entry per line so git diffs stay readable', () => {
    const lines = serialize(sample()).split('\n');
    expect(lines.filter(l => l.includes('"id":"waf"') || l.includes('"id": "waf"'))).toHaveLength(1);
    expect(lines.length).toBeGreaterThan(100);
  });

  it('an empty project is valid', () => {
    const p = emptyProject('Test');
    expect(p.format).toBe(FORMAT);
    expect(p.version).toBe(VERSION);
    expect(normalize(JSON.parse(serialize(p))).warnings).toEqual([]);
  });

  it('rejects foreign files and newer formats', () => {
    expect(() => parse('kein json')).toThrow(/JSON/);
    expect(() => parse('[]')).toThrow();
    expect(() => parse('{"format":"etwas-anderes","version":1}')).toThrow(/format/);
    expect(() => parse(JSON.stringify({format: FORMAT, version: VERSION + 1}))).toThrow(/aktualisieren/);
  });

  it('fills in missing values', () => {
    const {project} = normalize({format: FORMAT, version: 1, nodes: [{id: 'a', name: 'A'}]});
    expect(project.meta.name).toBeTruthy();
    expect(project.nodes[0].grp.m).toEqual([]);
    expect(project.nodes[0].doc.links).toEqual([]);
    expect(project.conns).toEqual([]);
  });

  it('drops entries with dangling references and reports them', () => {
    const raw = JSON.parse(sampleText);
    raw.conns.push({id: 'cx', from: 'waf', to: 'gibt-es-nicht', proto: 'HTTPS', port: '443'});
    raw.transitions.push({id: 'tx', a: 'dmz', b: 'nirgendwo', hops: ['fwp']});
    const {project, warnings} = normalize(raw);
    expect(project.conns.some(c => c.id === 'cx')).toBe(false);
    expect(project.transitions.some(t => t.id === 'tx')).toBe(false);
    expect(warnings).toHaveLength(2);
  });

  it('reports in the current language and reads the same model in every language', () => {
    const de = serialize(normalize(JSON.parse(sampleText)).project);
    expect(emptyProject().meta.name).toBe('Neues Projekt');
    setLang('en');
    expect(emptyProject().meta.name).toBe('New project');
    expect(() => parse(JSON.stringify({format: FORMAT, version: VERSION + 1}))).toThrow(/Please update/);
    expect(normalize({format: FORMAT, version: 1, nodes: [{}]}).warnings).toEqual(['Component without a unique id skipped.']);
    expect(serialize(normalize(JSON.parse(sampleText)).project)).toBe(de);
  });
});
