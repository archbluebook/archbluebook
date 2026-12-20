// Prepares a release: checks the working tree, bumps the version number, dates the changelog, creates commit and tag.
// Usage:  npm run release -- <patch|minor|major|x.y.z> [--dry-run]
// Nothing is published until `git push --follow-tags`: the tag triggers .github/workflows/release.yml,
// which builds the packages for Windows, macOS and Linux and attaches them to a draft release.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const win = process.platform === 'win32';
const sh = (cmd, args, capture = false) => execFileSync(cmd, args, {cwd: root, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', shell: win && cmd === 'npm'});
const fail = msg => { console.error(`Abgebrochen: ${msg}`); process.exit(1); };

const args = process.argv.slice(2), dry = args.includes('--dry-run'), want = args.find(a => !a.startsWith('-'));
if (!want) fail('Bitte patch, minor, major oder eine Versionsnummer wie 0.2.0 angeben.');

const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const [ma, mi, pa] = pkg.version.split('.').map(Number);
const next = {patch: `${ma}.${mi}.${pa + 1}`, minor: `${ma}.${mi + 1}.0`, major: `${ma + 1}.0.0`}[want] || want;
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(next)) fail(`„${want}“ ist keine gültige Versionsnummer.`);
const tag = `v${next}`;

// 1. Check the working tree
try { sh('git', ['rev-parse', '--is-inside-work-tree'], true); } catch { fail('Das Verzeichnis ist kein Git-Repository.'); }
if (sh('git', ['status', '--porcelain'], true).trim()) fail('Es gibt nicht eingecheckte Änderungen. Bitte erst committen oder verwerfen.');
if (sh('git', ['tag', '--list', tag], true).trim()) fail(`Den Tag ${tag} gibt es schon.`);

// 2. Changelog: "Unreleased" must have entries and becomes the new version
const logUrl = new URL('CHANGELOG.md', root), log = readFileSync(logUrl, 'utf8');
const m = log.match(/## \[Unreleased\]\n([\s\S]*?)(?=\n## \[|$)/);
if (!m || !m[1].trim()) fail('Unter „## [Unreleased]“ in CHANGELOG.md steht nichts. Bitte die Änderungen dieser Version eintragen.');
const today = new Date().toISOString().slice(0, 10);
const newLog = log.replace('## [Unreleased]\n', `## [Unreleased]\n\n## [${next}] - ${today}\n`);

console.log(`Version ${pkg.version} → ${next}${dry ? ' (Probelauf, es wird nichts geschrieben)' : ''}`);

// 3. Verify before anything is written
sh('npm', ['test']);
sh('npm', ['run', 'build']);
if (dry) { console.log(`Probelauf in Ordnung. Ohne --dry-run entstünden der Commit „release: ${tag}“ und der Tag ${tag}.`); process.exit(0); }

// 4. Write, commit, tag
sh('npm', ['version', next, '--no-git-tag-version', '--allow-same-version']);
writeFileSync(logUrl, newLog);
sh('git', ['add', 'package.json', 'package-lock.json', 'CHANGELOG.md']);
sh('git', ['commit', '-m', `release: ${tag}`]);
sh('git', ['tag', '-a', tag, '-m', `${pkg.build.productName} ${next}`]);

console.log(`\nFertig: Commit und Tag ${tag} sind lokal angelegt.\nVeröffentlichen mit:  git push --follow-tags\nDer Tag startet den Release-Workflow. Die Pakete landen in einem Entwurf, den du auf GitHub prüfst und freigibst.`);
