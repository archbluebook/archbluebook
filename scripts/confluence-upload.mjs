#!/usr/bin/env node
// Uploads a Confluence package from ArchBluebook to Confluence as a page tree (Cloud, Data Center, Server).
// Needs Node.js 18 or later and nothing else. The script ships with every package and runs in the unpacked folder:
//
//   node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architecture"
//
// It talks to the REST API /rest/api (under /wiki in the cloud). It finds pages by their title.
// It only overwrites what carries the package's label or has its marker in the text.
// Messages are German or English: --lang, else the language of the package (manifest.lang), else the system locale, else English.
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The script cannot import from the app, so its texts live here. Both languages carry the same keys.
const TEXT = {
  de: {
    help: `Lädt ein Confluence-Paket aus ArchBluebook nach Confluence.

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
  --lang <de|en>       Sprache der Meldungen. Ohne die Angabe: die Sprache des Pakets, sonst die des Systems, sonst Englisch.
  --help               diese Hilfe

Das Token kommt aus der Umgebungsvariable CONFLUENCE_TOKEN. Fehlt sie, fragt das Skript danach.
Ebenso gelten CONFLUENCE_URL, CONFLUENCE_SPACE und CONFLUENCE_USER.`,
    argValue: 'Nach {a} fehlt der Wert.',
    argUnknown: 'Unbekannte Option: {a}. Die Optionen zeigt --help.',
    argLang: '--lang kennt nur de und en, nicht „{v}“.',
    badUrl: '„{url}“ ist keine gültige Adresse. Erwartet wird etwas wie https://confluence.example.com.',
    needHttps: 'Die Adresse muss mit https:// beginnen, sonst geht das Token unverschlüsselt über das Netz. Wer das wirklich will, gibt --allow-http an.',
    http401: 'Token oder Benutzer stimmen nicht.',
    http401Cloud: 'Token oder Benutzer stimmen nicht. In der Cloud gehört --user mit der E-Mail-Adresse dazu.',
    http403: 'Dem Konto fehlt dafür das Recht im Bereich.',
    http404: 'Nicht gefunden. Adresse und Bereichsschlüssel prüfen.',
    noConn: 'Keine Verbindung zu {host}: {err}',
    notJson: '{host} hat keine Daten geliefert, sondern eine Webseite. Meist ist das die Anmeldeseite: Adresse und Token prüfen.',
    noUrl: 'Die Adresse von Confluence fehlt: --url https://confluence.example.com',
    noSpace: 'Der Bereich fehlt: --space SCHLÜSSEL',
    noToken: 'Das Token fehlt: Umgebungsvariable CONFLUENCE_TOKEN setzen.',
    noManifest: 'In {dir} liegt kein lesbares manifest.json. Das Skript gehört in den entpackten Ordner des Pakets, oder --dir nennt ihn. ({err})',
    notPackage: 'manifest.json ist kein Confluence-Paket aus ArchBluebook.',
    newerFormat: 'Das Paket hat Format {v}, dieses Skript kennt nur Format 1. Bitte das Skript aus dem Paket selbst verwenden.',
    outside: 'manifest.json nennt eine Datei außerhalb des Pakets: {rel}',
    badParent: 'manifest.json: Die Seite „{title}“ nennt eine unbekannte Elternseite.',
    start: 'Confluence: {base} ({kind}), Bereich {space}',
    startDry: 'Confluence: {base} ({kind}), Bereich {space}, Probelauf ohne Änderungen',
    kindCloud: 'Cloud',
    kindDc: 'Data Center oder Server',
    spaceMissing: 'Den Bereich „{space}“ gibt es unter {base} nicht, oder das Konto sieht ihn nicht.',
    parentMissing: 'Die Elternseite „{parent}“ gibt es im Bereich {space} nicht.',
    foreign: 'Im Bereich {space} gibt es schon Seiten mit diesen Titeln, die nicht aus ArchBluebook stammen:\n{list}\nNichts wurde geändert. Entweder in ArchBluebook einen anderen Vorsatz der Seitentitel wählen oder mit --adopt überschreiben.',
    versionMsg: 'Export aus {gen}',
    labelsFailed: 'Stichwörter an „{title}“ ließen sich nicht setzen: {err}',
    filling: 'Diese Seite wird gerade aus ArchBluebook gefüllt.',
    logNew: 'neu',
    logMoved: 'verschoben',
    logChanged: 'geändert',
    logFile: 'Anhang',
    fileFailed: 'Der Anhang {name} an „{title}“ ließ sich nicht laden: {err}',
    askUser: 'API-Token oder Passwort für {user}: ',
    askToken: 'Personal Access Token: ',
    dry: 'Probelauf: ',
    pagesOne: '{n} Seite neu, {updated} geändert, {unchanged} unverändert.',
    pagesMany: '{n} Seiten neu, {updated} geändert, {unchanged} unverändert.',
    filesOne: '{n} Anhang geladen, {unchanged} unverändert.',
    filesMany: '{n} Anhänge geladen, {unchanged} unverändert.',
    stale: 'Diese Seiten stammen aus einem früheren Export und stehen nicht mehr im Paket. Bitte in Confluence prüfen und bei Bedarf löschen:',
    note: 'Hinweis: {w}',
    aborted: 'Abgebrochen: {msg}'
  },
  en: {
    help: `Uploads a Confluence package from ArchBluebook to Confluence.

  node confluence-upload.mjs --url <address> --space <space> [options]

  --url <address>      address of Confluence, e.g. https://confluence.example.com or https://example.atlassian.net
  --space <key>        key of the space
  --parent <title>     page the tree is placed under. Without it: top level of the space.
  --parent-id <id>     the same page by its id
  --user <name>        user for the token. In the cloud the email address. Without it the token counts as a
                       personal access token (Data Center, Server).
  --dir <folder>       folder of the unpacked package. Default: the folder of this script.
  --dry-run            shows what would happen and changes nothing
  --adopt              also overwrites pages of the same name that do not come from ArchBluebook
  --allow-http         allows an address without https (the token then crosses the network unencrypted)
  --lang <de|en>       language of the messages. Without it: the language of the package, else that of the system, else English.
  --help               this help

The token comes from the environment variable CONFLUENCE_TOKEN. If it is missing, the script asks for it.
CONFLUENCE_URL, CONFLUENCE_SPACE and CONFLUENCE_USER work the same way.`,
    argValue: 'The value after {a} is missing.',
    argUnknown: 'Unknown option: {a}. --help lists the options.',
    argLang: '--lang accepts only de and en, not "{v}".',
    badUrl: '"{url}" is not a valid address. Expected something like https://confluence.example.com.',
    needHttps: 'The address must start with https://, otherwise the token crosses the network unencrypted. If you really want that, pass --allow-http.',
    http401: 'Token or user is wrong.',
    http401Cloud: 'Token or user is wrong. In the cloud, --user with the email address is required.',
    http403: 'The account lacks the permission for this in the space.',
    http404: 'Not found. Check the address and the space key.',
    noConn: 'No connection to {host}: {err}',
    notJson: '{host} returned a web page instead of data. This is usually the sign-in page: check the address and the token.',
    noUrl: 'The address of Confluence is missing: --url https://confluence.example.com',
    noSpace: 'The space is missing: --space KEY',
    noToken: 'The token is missing: set the environment variable CONFLUENCE_TOKEN.',
    noManifest: 'There is no readable manifest.json in {dir}. The script belongs in the unpacked folder of the package, or --dir names that folder. ({err})',
    notPackage: 'manifest.json is not a Confluence package from ArchBluebook.',
    newerFormat: 'The package has format {v}, this script only knows format 1. Please use the script from the package itself.',
    outside: 'manifest.json names a file outside the package: {rel}',
    badParent: 'manifest.json: the page "{title}" names an unknown parent page.',
    start: 'Confluence: {base} ({kind}), space {space}',
    startDry: 'Confluence: {base} ({kind}), space {space}, dry run without changes',
    kindCloud: 'Cloud',
    kindDc: 'Data Center or Server',
    spaceMissing: 'The space "{space}" does not exist at {base}, or the account cannot see it.',
    parentMissing: 'The parent page "{parent}" does not exist in the space {space}.',
    foreign: 'The space {space} already has pages with these titles that do not come from ArchBluebook:\n{list}\nNothing was changed. Either choose a different prefix for the page titles in ArchBluebook or overwrite them with --adopt.',
    versionMsg: 'Export from {gen}',
    labelsFailed: 'The labels on "{title}" could not be set: {err}',
    filling: 'This page is being filled from ArchBluebook.',
    logNew: 'new',
    logMoved: 'moved',
    logChanged: 'changed',
    logFile: 'attachment',
    fileFailed: 'The attachment {name} on "{title}" could not be uploaded: {err}',
    askUser: 'API token or password for {user}: ',
    askToken: 'Personal access token: ',
    dry: 'Dry run: ',
    pagesOne: '{n} page created, {updated} updated, {unchanged} unchanged.',
    pagesMany: '{n} pages created, {updated} updated, {unchanged} unchanged.',
    filesOne: '{n} attachment uploaded, {unchanged} unchanged.',
    filesMany: '{n} attachments uploaded, {unchanged} unchanged.',
    stale: 'These pages come from an earlier export and are no longer in the package. Please check them in Confluence and delete them if needed:',
    note: 'Note: {w}',
    aborted: 'Aborted: {msg}'
  }
};
/** Lookup for one language: t('key', {name: value}) fills the placeholders {name}. */
const texts = lang => (key, vars = {}) => TEXT[lang][key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const sysLocale = () => { const e = process.env; return String(e.LC_ALL || e.LC_MESSAGES || e.LANG || Intl.DateTimeFormat().resolvedOptions().locale || ''); };
/** Language of the messages: the first usable wish (--lang, then the package's language), else the system locale, else English. */
export const pickLang = (...wishes) => [...wishes, sysLocale().slice(0, 2).toLowerCase()].find(l => Object.hasOwn(TEXT, l)) || 'en';
/** What the command line says after --lang, read ahead of everything else so that its own errors are in that language. */
const argLang = argv => { const i = argv.findIndex(a => a === '--lang' || a.startsWith('--lang=')); return i < 0 ? '' : argv[i].slice(7) || argv[i + 1] || ''; };

const MIME = {png: 'image/png', svg: 'image/svg+xml', csv: 'text/csv', json: 'application/json', xml: 'application/xml', txt: 'text/plain'};
const sha = data => createHash('sha256').update(data).digest('hex').slice(0, 16);

/**
 * Parses the command line. Unknown options are an error, so a typo does not silently do something else.
 * lang: language of the error messages if the command line names none, e.g. that of the package next to the script.
 */
export function parseArgs(argv, env = {}, lang) {
  const t = texts(pickLang(argLang(argv), lang));
  const o = {url: env.CONFLUENCE_URL || '', space: env.CONFLUENCE_SPACE || '', user: env.CONFLUENCE_USER || '', token: env.CONFLUENCE_TOKEN || '',
    parent: '', parentId: '', dir: '', lang: '', dryRun: false, adopt: false, allowHttp: false, help: false};
  const flags = {'--dry-run': 'dryRun', '--adopt': 'adopt', '--allow-http': 'allowHttp', '--help': 'help', '-h': 'help'};
  const values = {'--url': 'url', '--space': 'space', '--parent': 'parent', '--parent-id': 'parentId', '--user': 'user', '--dir': 'dir', '--lang': 'lang'};
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i], v;
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    if (eq > 0) { v = a.slice(eq + 1); a = a.slice(0, eq); }
    if (flags[a]) o[flags[a]] = true;
    else if (values[a]) { if (v === undefined) v = argv[++i]; if (v === undefined) throw new Error(t('argValue', {a})); o[values[a]] = v; }
    else throw new Error(t('argUnknown', {a}));
  }
  if (o.lang && !Object.hasOwn(TEXT, o.lang)) throw new Error(t('argLang', {v: o.lang}));
  return o;
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Access to the REST API. */
function client({url, user, token, allowHttp, fetch: f = globalThis.fetch, t}) {
  let u;
  try { u = new URL(url); } catch { throw new Error(t('badUrl', {url})); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (local || allowHttp))) throw new Error(t('needHttps'));
  const cloud = /\.atlassian\.net$/i.test(u.hostname);
  let base = u.origin + u.pathname.replace(/\/+$/, '');
  if (cloud && !/\/wiki$/.test(base)) base += '/wiki';
  const auth = user ? 'Basic ' + Buffer.from(`${user}:${token}`).toString('base64') : 'Bearer ' + token;
  const hint = {401: t(cloud && !user ? 'http401Cloud' : 'http401'), 403: t('http403'), 404: t('http404')};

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
      catch (e) { throw new Error(t('noConn', {host: u.host, err: (e.cause && e.cause.message) || e.message})); }
      if (res.status === 429 && attempt < 4) {   // too many requests: wait as long as the server says
        const wait = Math.min(60, Math.max(1, Number(res.headers.get('retry-after')) || 2 ** attempt));
        await new Promise(r => setTimeout(r, wait * 1000));
        if (form) body = form();
        continue;
      }
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* not a JSON response */ }
      if (!res.ok) throw new HttpError(res.status, `${method} ${target.pathname}: ${res.status} ${hint[res.status] || ''} ${(data && (data.message || (data.errors && JSON.stringify(data.errors)))) || ''}`.replace(/\s+/g, ' ').trim());
      if (text && data === null) throw new Error(t('notJson', {host: u.host}));
      return data;
    }
  }
  return {call, base, cloud};
}

/**
 * Uploads the package.
 * @param o url, space, parent, parentId, user, token, dir, lang, dryRun, adopt, allowHttp
 * @param io fetch (replaceable for testing), log (print a line)
 * @returns result with created, updated, unchanged, files, stale, warnings, rootUrl
 */
export async function upload(o, {fetch: f, log = () => {}} = {}) {
  // The manifest is read first because it names the language of the messages. An unreadable one is reported where it always was.
  const dir = path.resolve(o.dir || '.');
  let manifest, unreadable;
  try { manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8')); } catch (e) { unreadable = e; }
  const t = texts(pickLang(o.lang, manifest && manifest.lang));
  if (!o.url) throw new Error(t('noUrl'));
  if (!o.space) throw new Error(t('noSpace'));
  if (!o.token) throw new Error(t('noToken'));
  if (unreadable) throw new Error(t('noManifest', {dir, err: unreadable.message}));
  if (!manifest || manifest.format !== 'archbluebook-confluence' || !Array.isArray(manifest.pages) || !manifest.pages.length) throw new Error(t('notPackage'));
  if (manifest.version > 1) throw new Error(t('newerFormat', {v: manifest.version}));
  const label = String(manifest.label || '').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'archbluebook', marker = new RegExp(`${label}-([0-9a-f]{16})`);
  // Read files from the package folder only, even if the manifest names something else
  const inside = rel => { const p = path.resolve(dir, rel); if (!p.startsWith(dir + path.sep)) throw new Error(t('outside', {rel})); return p; };
  const byKey = new Map(manifest.pages.map(p => [p.key, p]));
  for (const p of manifest.pages) if (p.parent && !byKey.has(p.parent)) throw new Error(t('badParent', {title: p.title}));

  const {call, base, cloud} = client({...o, fetch: f, t});
  const res = {created: [], updated: [], unchanged: [], files: {uploaded: [], unchanged: []}, stale: [], warnings: [], rootUrl: '', dryRun: !!o.dryRun};
  log(t(o.dryRun ? 'startDry' : 'start', {base, kind: t(cloud ? 'kindCloud' : 'kindDc'), space: o.space}));

  await call('GET', `/space/${encodeURIComponent(o.space)}`).catch(e => { throw e.status === 404 ? new Error(t('spaceMissing', {space: o.space, base})) : e; });
  const find = async title => ((await call('GET', '/content', {query: {spaceKey: o.space, title, type: 'page', status: 'current', expand: 'version,ancestors,metadata.labels,body.storage'}})).results || [])[0] || null;
  let parentId = String(o.parentId || '');
  if (!parentId && o.parent) {
    const p = await find(o.parent);
    if (!p) throw new Error(t('parentMissing', {parent: o.parent, space: o.space}));
    parentId = String(p.id);
  }

  // 1. Look at what already exists. Nothing is changed unless no foreign page is in the way.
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
  if (foreign.length) throw new Error(t('foreign', {space: o.space, list: foreign.map(title => '  ' + title).join('\n')}));

  // 2. Create missing pages empty, parents first. That way every target a page links to exists when the pages are filled.
  const want = p => (p.parent ? state.get(p.parent).id : parentId);
  const page = (s, value, number) => ({type: 'page', title: s.page.title, space: {key: o.space}, ...(want(s.page) ? {ancestors: [{id: want(s.page)}]} : {}),
    body: {storage: {value, representation: 'storage'}}, ...(number ? {id: s.id, version: {number, minorEdit: true, message: t('versionMsg', {gen: manifest.generator || 'ArchBluebook'})}} : {})});
  const addLabels = async (s, names) => {
    try { await call('POST', `/content/${s.id}/label`, {json: names.map(name => ({prefix: 'global', name}))}); }
    catch (e) { res.warnings.push(t('labelsFailed', {title: s.page.title, err: e.message})); }
  };
  for (const s of state.values()) {
    if (!s.isNew) continue;
    if (o.dryRun) { s.id = 'new:' + s.page.key; continue; }
    const made = await call('POST', '/content', {json: page(s, `<p>${t('filling')}</p>`)});
    s.id = String(made.id); s.version = made.version.number; s.at = String(want(s.page) || ''); s.link = made._links && made._links.webui;
    await addLabels(s, [label]); s.labels = [label];
  }

  // 3. Content, labels and attachments. Unchanged items stay untouched so the version history remains readable.
  for (const s of state.values()) {
    const p = s.page, moved = !s.isNew && !!want(p) && s.at !== String(want(p));
    if (s.isNew || s.changed || moved) {
      const value = `${s.body}<p><ac:structured-macro ac:name="anchor" ac:schema-version="1"><ac:parameter ac:name="">${label}-${s.hash}</ac:parameter></ac:structured-macro></p>`;
      if (!o.dryRun) await call('PUT', `/content/${s.id}`, {json: page(s, value, s.version + 1)});
      (s.isNew ? res.created : res.updated).push(p.title);
      log(`  ${t(s.isNew ? 'logNew' : moved && !s.changed ? 'logMoved' : 'logChanged').padEnd(10)} ${p.title}`);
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
        log(`  ${t('logFile').padEnd(10)} ${name}`);
      } catch (e) { res.warnings.push(t('fileFailed', {name, title: p.title, err: e.message})); }
    }
  }

  // 4. Pages below the root that carry the label but are missing from the package: only report, never delete
  const root = state.get(manifest.pages[0].key);
  if (!root.isNew) {
    try {
      const titles = new Set(manifest.pages.map(p => p.title.toLowerCase()));
      const hits = (await call('GET', '/content/search', {query: {cql: `ancestor = ${root.id} and label = "${label}" and type = page`, limit: '500'}})).results || [];
      res.stale = hits.map(h => h.title).filter(title => !titles.has(String(title).toLowerCase()));
    } catch { /* the search is a bonus: without it only the hint is missing */ }
  }
  if (root.link) res.rootUrl = base + root.link;
  return res;
}

function ask(question, hidden) {
  return new Promise(resolve => {
    const rl = createInterface({input: process.stdin, output: process.stdout, terminal: true});
    if (hidden) rl._writeToOutput = s => { if (s.includes(question)) process.stdout.write(question); };   // do not echo the input
    rl.question(question, a => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  });
}

async function main() {
  const argv = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url));
  // Language of the package in a folder, if it holds a readable one
  const langIn = async dir => { try { return JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8')).lang; } catch { return ''; } };
  const near = await langIn(here);
  let t = texts(pickLang(argLang(argv), near));
  try {
    const o = parseArgs(argv, process.env, near);
    if (!o.dir) o.dir = here;
    o.lang = pickLang(o.lang, o.dir === here ? near : await langIn(o.dir));
    t = texts(o.lang);
    if (o.help) { console.log(t('help')); return; }
    if (!o.token && o.url && o.space) {
      if (!process.stdin.isTTY) throw new Error(t('noToken'));
      o.token = await ask(o.user ? t('askUser', {user: o.user}) : t('askToken'), true);
    }
    const r = await upload(o, {log: console.log});
    const n = (k, key, vars) => t(key + (k === 1 ? 'One' : 'Many'), {n: k, ...vars});
    console.log(`\n${r.dryRun ? t('dry') : ''}${n(r.created.length, 'pages', {updated: r.updated.length, unchanged: r.unchanged.length})}${r.dryRun ? '' : ` ${n(r.files.uploaded.length, 'files', {unchanged: r.files.unchanged.length})}`}`);
    if (r.stale.length) console.log(`\n${t('stale')}\n${r.stale.map(title => '  ' + title).join('\n')}`);
    for (const w of r.warnings) console.log(`\n${t('note', {w})}`);
    if (r.rootUrl) console.log(`\n${r.rootUrl}`);
    if (r.warnings.length) process.exitCode = 2;
  } catch (e) { console.error(`\n${t('aborted', {msg: e.message})}`); process.exit(1); }
}

// Start only when called directly, not when imported (tests)
const self = fileURLToPath(import.meta.url);
if (process.argv[1] && (await realpath(process.argv[1]).catch(() => '')) === (await realpath(self).catch(() => self))) {
  await main();
}
