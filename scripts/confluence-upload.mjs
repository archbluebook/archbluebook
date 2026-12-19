#!/usr/bin/env node
// Lädt ein Confluence-Paket aus ArchBluebook als Seitenbaum nach Confluence (Cloud, Data Center, Server).
// Braucht Node.js ab Version 18 und sonst nichts. Das Skript liegt jedem Paket bei und läuft im entpackten Ordner:
//
//   node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architektur"
//
// Es spricht die REST-Schnittstelle /rest/api an (in der Cloud unter /wiki). Seiten findet es über ihren Titel.
// Überschrieben wird nur, was das Stichwort des Pakets trägt oder dessen Marke im Text hat.
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = `Lädt ein Confluence-Paket aus ArchBluebook nach Confluence.

  node confluence-upload.mjs --url <Adresse> --space <Bereich> [Optionen]

  --url <Adresse>      Adresse von Confluence, z. B. https://confluence.example.com oder https://example.atlassian.net
  --space <Schlüssel>  Schlüssel des Bereichs
  --parent <Titel>     Seite, unter der der Baum hängen soll. Ohne die Angabe: oberste Ebene des Bereichs.
  --parent-id <Nr>     dieselbe Seite über ihre Kennung
  --user <Name>        Benutzer zum Token. In der Cloud die E-Mail-Adresse. Ohne die Angabe gilt das Token als
                       Personal Access Token (Data Center, Server).
  --dir <Ordner>       Ordner des entpackten Pakets. Vorgabe: der Ordner dieses Skripts.
  --dry-run            zeigt, was geschehen würde, und ändert nichts
  --adopt              überschreibt auch gleichnamige Seiten, die nicht aus ArchBluebook stammen
  --allow-http         erlaubt eine Adresse ohne https (das Token geht dann unverschlüsselt über das Netz)
  --help               diese Hilfe

Das Token kommt aus der Umgebungsvariable CONFLUENCE_TOKEN. Fehlt sie, fragt das Skript danach.
Ebenso gelten CONFLUENCE_URL, CONFLUENCE_SPACE und CONFLUENCE_USER.`;

const MIME = {png: 'image/png', svg: 'image/svg+xml', csv: 'text/csv', json: 'application/json', xml: 'application/xml', txt: 'text/plain'};
const sha = data => createHash('sha256').update(data).digest('hex').slice(0, 16);

/** Liest die Befehlszeile. Unbekannte Optionen sind ein Fehler, damit ein Tippfehler nicht still etwas anderes tut. */
export function parseArgs(argv, env = {}) {
  const o = {url: env.CONFLUENCE_URL || '', space: env.CONFLUENCE_SPACE || '', user: env.CONFLUENCE_USER || '', token: env.CONFLUENCE_TOKEN || '',
    parent: '', parentId: '', dir: '', dryRun: false, adopt: false, allowHttp: false, help: false};
  const flags = {'--dry-run': 'dryRun', '--adopt': 'adopt', '--allow-http': 'allowHttp', '--help': 'help', '-h': 'help'};
  const values = {'--url': 'url', '--space': 'space', '--parent': 'parent', '--parent-id': 'parentId', '--user': 'user', '--dir': 'dir'};
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i], v;
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    if (eq > 0) { v = a.slice(eq + 1); a = a.slice(0, eq); }
    if (flags[a]) o[flags[a]] = true;
    else if (values[a]) { if (v === undefined) v = argv[++i]; if (v === undefined) throw new Error(`Nach ${a} fehlt der Wert.`); o[values[a]] = v; }
    else throw new Error(`Unbekannte Option: ${a}. Die Optionen zeigt --help.`);
  }
  return o;
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Zugriff auf die REST-Schnittstelle. */
function client({url, user, token, allowHttp, fetch: f = globalThis.fetch}) {
  let u;
  try { u = new URL(url); } catch { throw new Error(`„${url}“ ist keine gültige Adresse. Erwartet wird etwas wie https://confluence.example.com.`); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (local || allowHttp))) throw new Error('Die Adresse muss mit https:// beginnen, sonst geht das Token unverschlüsselt über das Netz. Wer das wirklich will, gibt --allow-http an.');
  const cloud = /\.atlassian\.net$/i.test(u.hostname);
  let base = u.origin + u.pathname.replace(/\/+$/, '');
  if (cloud && !/\/wiki$/.test(base)) base += '/wiki';
  const auth = user ? 'Basic ' + Buffer.from(`${user}:${token}`).toString('base64') : 'Bearer ' + token;
  const hint = {401: 'Token oder Benutzer stimmen nicht.' + (cloud && !user ? ' In der Cloud gehört --user mit der E-Mail-Adresse dazu.' : ''), 403: 'Dem Konto fehlt dafür das Recht im Bereich.', 404: 'Nicht gefunden. Adresse und Bereichsschlüssel prüfen.'};

  async function call(method, p, {query, json, form} = {}) {
    const target = new URL(base + '/rest/api' + p);
    for (const [k, v] of Object.entries(query || {})) target.searchParams.set(k, v);
    const headers = {Authorization: auth, Accept: 'application/json'};
    let body;
    if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
    if (form) { headers['X-Atlassian-Token'] = 'nocheck'; body = form(); }
    for (let attempt = 0; ; attempt++) {
      let res;
      try { res = await f(target, {method, headers, body}); }
      catch (e) { throw new Error(`Keine Verbindung zu ${u.host}: ${(e.cause && e.cause.message) || e.message}`); }
      if (res.status === 429 && attempt < 4) {   // zu viele Anfragen: warten, wie der Server es nennt
        const wait = Math.min(60, Math.max(1, Number(res.headers.get('retry-after')) || 2 ** attempt));
        await new Promise(r => setTimeout(r, wait * 1000));
        if (form) body = form();
        continue;
      }
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* keine JSON-Antwort */ }
      if (!res.ok) throw new HttpError(res.status, `${method} ${target.pathname}: ${res.status} ${hint[res.status] || ''} ${(data && (data.message || (data.errors && JSON.stringify(data.errors)))) || ''}`.replace(/\s+/g, ' ').trim());
      if (text && data === null) throw new Error(`${u.host} hat keine Daten geliefert, sondern eine Webseite. Meist ist das die Anmeldeseite: Adresse und Token prüfen.`);
      return data;
    }
  }
  return {call, base, cloud};
}

/**
 * Lädt das Paket hoch.
 * @param o url, space, parent, parentId, user, token, dir, dryRun, adopt, allowHttp
 * @param io fetch (zum Testen austauschbar), log (Zeile ausgeben)
 * @returns Ergebnis mit created, updated, unchanged, files, stale, warnings, rootUrl
 */
export async function upload(o, {fetch: f, log = () => {}} = {}) {
  if (!o.url) throw new Error('Die Adresse von Confluence fehlt: --url https://confluence.example.com');
  if (!o.space) throw new Error('Der Bereich fehlt: --space SCHLÜSSEL');
  if (!o.token) throw new Error('Das Token fehlt: Umgebungsvariable CONFLUENCE_TOKEN setzen.');
  const dir = path.resolve(o.dir || '.');
  let manifest;
  try { manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8')); }
  catch (e) { throw new Error(`In ${dir} liegt kein lesbares manifest.json. Das Skript gehört in den entpackten Ordner des Pakets, oder --dir nennt ihn. (${e.message})`); }
  if (manifest.format !== 'archbluebook-confluence' || !Array.isArray(manifest.pages) || !manifest.pages.length) throw new Error('manifest.json ist kein Confluence-Paket aus ArchBluebook.');
  if (manifest.version > 1) throw new Error(`Das Paket hat Format ${manifest.version}, dieses Skript kennt nur Format 1. Bitte das Skript aus dem Paket selbst verwenden.`);
  const label = String(manifest.label || '').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'archbluebook', marker = new RegExp(`${label}-([0-9a-f]{16})`);
  // Dateien nur aus dem Paketordner lesen, auch wenn das Inhaltsverzeichnis etwas anderes nennt
  const inside = rel => { const p = path.resolve(dir, rel); if (!p.startsWith(dir + path.sep)) throw new Error(`manifest.json nennt eine Datei außerhalb des Pakets: ${rel}`); return p; };
  const byKey = new Map(manifest.pages.map(p => [p.key, p]));
  for (const p of manifest.pages) if (p.parent && !byKey.has(p.parent)) throw new Error(`manifest.json: Die Seite „${p.title}“ nennt eine unbekannte Elternseite.`);

  const {call, base, cloud} = client({...o, fetch: f});
  const res = {created: [], updated: [], unchanged: [], files: {uploaded: [], unchanged: []}, stale: [], warnings: [], rootUrl: '', dryRun: !!o.dryRun};
  log(`Confluence: ${base} (${cloud ? 'Cloud' : 'Data Center oder Server'}), Bereich ${o.space}${o.dryRun ? ', Probelauf ohne Änderungen' : ''}`);

  await call('GET', `/space/${encodeURIComponent(o.space)}`).catch(e => { throw e.status === 404 ? new Error(`Den Bereich „${o.space}“ gibt es unter ${base} nicht, oder das Konto sieht ihn nicht.`) : e; });
  const find = async title => ((await call('GET', '/content', {query: {spaceKey: o.space, title, type: 'page', status: 'current', expand: 'version,ancestors,metadata.labels,body.storage'}})).results || [])[0] || null;
  let parentId = String(o.parentId || '');
  if (!parentId && o.parent) {
    const p = await find(o.parent);
    if (!p) throw new Error(`Die Elternseite „${o.parent}“ gibt es im Bereich ${o.space} nicht.`);
    parentId = String(p.id);
  }

  // 1. Nachsehen, was es schon gibt. Erst wenn nichts Fremdes im Weg steht, wird etwas geändert.
  const state = new Map(), foreign = [];
  for (const p of manifest.pages) {
    const body = await readFile(inside(p.file), 'utf8'), hash = sha(p.title + '\n' + body), found = await find(p.title);
    const s = {page: p, body, hash, id: found ? String(found.id) : '', version: found ? found.version.number : 0, isNew: !found, changed: true, labels: []};
    if (found) {
      const stored = (found.body && found.body.storage && found.body.storage.value) || '', mark = marker.exec(stored);
      s.labels = (((found.metadata || {}).labels || {}).results || []).map(l => l.name);
      s.at = String(((found.ancestors || []).at(-1) || {}).id || '');
      if (!s.labels.includes(label) && !mark && !o.adopt) foreign.push(p.title);
      s.changed = !mark || mark[1] !== hash;
      s.link = found._links && found._links.webui;
    }
    state.set(p.key, s);
  }
  if (foreign.length) throw new Error(`Im Bereich ${o.space} gibt es schon Seiten mit diesen Titeln, die nicht aus ArchBluebook stammen:\n${foreign.map(t => '  ' + t).join('\n')}\nNichts wurde geändert. Entweder in ArchBluebook einen anderen Vorsatz der Seitentitel wählen oder mit --adopt überschreiben.`);

  // 2. Fehlende Seiten leer anlegen, Eltern zuerst. So gibt es beim Füllen jedes Ziel, auf das eine Seite verweist.
  const want = p => (p.parent ? state.get(p.parent).id : parentId);
  const page = (s, value, number) => ({type: 'page', title: s.page.title, space: {key: o.space}, ...(want(s.page) ? {ancestors: [{id: want(s.page)}]} : {}),
    body: {storage: {value, representation: 'storage'}}, ...(number ? {id: s.id, version: {number, minorEdit: true, message: `Export aus ${manifest.generator || 'ArchBluebook'}`}} : {})});
  const addLabels = async (s, names) => {
    try { await call('POST', `/content/${s.id}/label`, {json: names.map(name => ({prefix: 'global', name}))}); }
    catch (e) { res.warnings.push(`Stichwörter an „${s.page.title}“ ließen sich nicht setzen: ${e.message}`); }
  };
  for (const s of state.values()) {
    if (!s.isNew) continue;
    if (o.dryRun) { s.id = 'neu:' + s.page.key; continue; }
    const made = await call('POST', '/content', {json: page(s, '<p>Diese Seite wird gerade aus ArchBluebook gefüllt.</p>')});
    s.id = String(made.id); s.version = made.version.number; s.at = String(want(s.page) || ''); s.link = made._links && made._links.webui;
    await addLabels(s, [label]); s.labels = [label];
  }

  // 3. Inhalte, Stichwörter und Anhänge. Unverändertes bleibt unberührt, damit die Versionsgeschichte lesbar bleibt.
  for (const s of state.values()) {
    const p = s.page, moved = !s.isNew && !!want(p) && s.at !== String(want(p));
    if (s.isNew || s.changed || moved) {
      const value = `${s.body}<p><ac:structured-macro ac:name="anchor" ac:schema-version="1"><ac:parameter ac:name="">${label}-${s.hash}</ac:parameter></ac:structured-macro></p>`;
      if (!o.dryRun) await call('PUT', `/content/${s.id}`, {json: page(s, value, s.version + 1)});
      (s.isNew ? res.created : res.updated).push(p.title);
      log(`  ${s.isNew ? 'neu       ' : moved && !s.changed ? 'verschoben' : 'geändert  '} ${p.title}`);
    } else res.unchanged.push(p.title);
    if (o.dryRun) continue;
    const missing = (p.labels || [label]).filter(l => !s.labels.includes(l));
    if (missing.length) await addLabels(s, missing);
    for (const rel of p.attachments || []) {
      const name = path.basename(rel), data = await readFile(inside(rel)), hash = sha(data);
      try {
        const old = ((await call('GET', `/content/${s.id}/child/attachment`, {query: {filename: name, expand: 'version,metadata'}})).results || [])[0];
        if (old && `${(old.metadata || {}).comment || ''} ${(old.version || {}).message || ''}`.includes(hash)) { res.files.unchanged.push(name); continue; }
        const form = () => { const fd = new FormData(); fd.append('file', new Blob([data], {type: MIME[name.split('.').pop().toLowerCase()] || 'application/octet-stream'}), name); fd.append('comment', `${label}-${hash}`); fd.append('minorEdit', 'true'); return fd; };
        await call('POST', old ? `/content/${s.id}/child/attachment/${old.id}/data` : `/content/${s.id}/child/attachment`, {form});
        res.files.uploaded.push(name);
        log(`  Anhang     ${name}`);
      } catch (e) { res.warnings.push(`Der Anhang ${name} an „${p.title}“ ließ sich nicht laden: ${e.message}`); }
    }
  }

  // 4. Seiten unter der Wurzel, die das Stichwort tragen, im Paket aber fehlen: nur nennen, nie löschen
  const root = state.get(manifest.pages[0].key);
  if (!root.isNew) {
    try {
      const titles = new Set(manifest.pages.map(p => p.title.toLowerCase()));
      const hits = (await call('GET', '/content/search', {query: {cql: `ancestor = ${root.id} and label = "${label}" and type = page`, limit: '500'}})).results || [];
      res.stale = hits.map(h => h.title).filter(t => !titles.has(String(t).toLowerCase()));
    } catch { /* die Suche ist eine Zugabe: ohne sie fehlt nur der Hinweis */ }
  }
  if (root.link) res.rootUrl = base + root.link;
  return res;
}

function ask(question, hidden) {
  return new Promise(resolve => {
    const rl = createInterface({input: process.stdin, output: process.stdout, terminal: true});
    if (hidden) rl._writeToOutput = s => { if (s.includes(question)) process.stdout.write(question); };   // Eingabe nicht anzeigen
    rl.question(question, a => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  });
}

async function main() {
  const o = parseArgs(process.argv.slice(2), process.env);
  if (o.help) { console.log(HELP); return; }
  if (!o.dir) o.dir = path.dirname(fileURLToPath(import.meta.url));
  if (!o.token && o.url && o.space) {
    if (!process.stdin.isTTY) throw new Error('Das Token fehlt: Umgebungsvariable CONFLUENCE_TOKEN setzen.');
    o.token = await ask(o.user ? `API-Token oder Passwort für ${o.user}: ` : 'Personal Access Token: ', true);
  }
  const r = await upload(o, {log: console.log});
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  console.log(`\n${r.dryRun ? 'Probelauf: ' : ''}${n(r.created.length, 'Seite', 'Seiten')} neu, ${r.updated.length} geändert, ${r.unchanged.length} unverändert.${r.dryRun ? '' : ` ${n(r.files.uploaded.length, 'Anhang', 'Anhänge')} geladen, ${r.files.unchanged.length} unverändert.`}`);
  if (r.stale.length) console.log(`\nDiese Seiten stammen aus einem früheren Export und stehen nicht mehr im Paket. Bitte in Confluence prüfen und bei Bedarf löschen:\n${r.stale.map(t => '  ' + t).join('\n')}`);
  for (const w of r.warnings) console.log(`\nHinweis: ${w}`);
  if (r.rootUrl) console.log(`\n${r.rootUrl}`);
  if (r.warnings.length) process.exitCode = 2;
}

// Nur beim direkten Aufruf starten, nicht beim Einbinden (Tests)
const self = fileURLToPath(import.meta.url);
if (process.argv[1] && (await realpath(process.argv[1]).catch(() => '')) === (await realpath(self).catch(() => self))) {
  main().catch(e => { console.error(`\nAbgebrochen: ${e.message}`); process.exit(1); });
}
