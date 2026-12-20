# AGENTS.md

Anleitung für KI-Agenten und Menschen, die an ArchBluebook arbeiten. Sie beschreibt, wie der Code aufgebaut ist, welche Regeln gelten und wie man eine Änderung prüft.

## Was das Projekt ist

ArchBluebook dokumentiert die Architektur von Enterprise-Systemen über mehrere Netze hinweg. Ein Modell (Zonen, Bausteine, Firewalls, Verbindungen) speist sechs Ansichten: Canvas, Schnittstellen, Deployment View, Firewall-Freigaben, Komponenten, 3D-Ansicht. Die Oberfläche ist eine Web-Anwendung ohne Framework, die Desktop-App eine Electron-Hülle darum. Die Desktop-App bringt einen MCP-Server mit, über den KI-Werkzeuge das offene Projekt lesen und ändern.

Das Projekt ist Open Source unter der MIT-Lizenz und verfolgt zunächst keinen kommerziellen Zweck.

## Befehle

```bash
npm ci                 # Abhängigkeiten installieren
npm run dev            # Oberfläche im Browser, http://localhost:5173
npm test               # Tests (vitest, laufen in Node ohne Browser)
npm run build          # Oberfläche nach dist/ bauen
npm run smoke          # Desktop-App unsichtbar starten und prüfen, Ergebnis als JSON, Exit-Code 0 oder 1
npm run desktop:dev    # Desktop-App auf dem Entwicklungsserver
npm run dist           # Pakete für das eigene Betriebssystem
```

Vor jedem Abschluss einer Änderung: `npm test` und `npm run build`. Bei Änderungen an `electron/`, am Dateizugriff oder an der MCP-Schnittstelle zusätzlich `npm run smoke`.

## Aufbau

```
index.html             App-Gerüst mit Content-Security-Policy
src/main.js            Einstieg: Kopfzeile, Befehle (Datei, Export, Rückgängig), Verdrahtung
src/core/              Fachlogik, läuft ohne DOM und ist getestet
  brand.js             Name, Kennung und Dateiendung des Werkzeugs
  catalog.js           Bausteintypen, Anbieter, Flächenarten und ihre Rollen, Statuswerte
  palette.js           Schablonen der Palette: Bausteine, Flächen und Firewalls je Satz, Suche
  icons.js             eigene Strichsymbole im 24er Raster
  project.js           Projektdatei: leeres Projekt, prüfen und auffüllen, lesen, schreiben
  routing.js           Wegführung der Verbindungen, abgeleitete Firewall-Regeln, Status
  interfaces.js        Schnittstellen über die Systemgrenze, Aufbau des Vertrags, Lage im Kontextdiagramm
  state.js             Modell M, abgeleitete Daten R und D, Oberflächenzustand S, Ereignisse
  actions.js           alle Änderungen am Modell, Rückgängig, ungespeicherte Änderungen
  exporters.js         CSV, Markdown, ArchiMate-XML
  mcp.js               MCP-Schnittstelle: Werkzeuge für KI-Agenten und die Antworten auf JSON-RPC-Nachrichten
  confluence.js        Confluence-Export: Seitenbaum im Speicherformat, Paket mit Inhaltsverzeichnis
  zip.js               ZIP-Archiv ohne Kompression
src/views/             je Ansicht ein Modul, dazu ui.js (Dialoge, Menüs, Formularfelder) und image.js (SVG, PNG)
src/platform/io.js     Dateizugriff: im Browser über dessen Dialoge, in der Desktop-App über window.desktop
src/styles/            app.css (Grundgestaltung), editor.css (Formulare, Dialoge, Druck)
src/data/sample.json   das eingebaute Beispiel „Kundenportal“
electron/main.cjs      Hauptprozess: Fenster, Menü, Dateidialoge, Protokoll app://, MCP-Server (HTTP auf 127.0.0.1)
electron/preload.cjs   die Brücke window.desktop
skills/                der Skill „architekturdokumentation“, den der MCP-Server mitliefert
scripts/               Entwicklungsstart, Symbol, Beispieldatei, Release, Hochladeskript für Confluence
tests/                 vitest
docs/adr/              Architekturentscheidungen
docs/dateiformat.md    Aufbau der Projektdatei
docs/screenshot-*.png  Bilder der Ansichten für das README
.github/              Workflows (CI, Release, Pages), Vorlagen für Issues und Pull Requests, Dependabot
mockup/                der ursprüngliche Prototyp als Gestaltungsreferenz, nicht Teil des Builds
```

## Wie die Daten fließen

- `M` ist das Projekt, so wie es in der Datei steht. `R` (Route je Verbindung) und `D.rules` (Firewall-Regeln) werden bei jeder Änderung aus `M` neu berechnet. `S` ist Oberflächenzustand wie Auswahl und Zoom.
- Eine Änderung läuft so: Ansicht ruft eine Funktion aus `actions.js`, die ändert `M` und ruft `commit()`. `commit()` berechnet `R` und `D` neu, legt einen Rückgängig-Schritt an und meldet `change`. `main.js` zeichnet daraufhin die sichtbare Ansicht neu.
- Formularfelder tragen `data-o`, `data-id`, `data-p`. Ein zentraler `change`-Handler in `main.js` schreibt sie über `act.setField` zurück. Schaltflächen tragen `data-act`, `data-cmd` oder `data-go`.
- Ein Aufruf über MCP läuft so: `electron/main.cjs` prüft Adresse und Zugangsschlüssel und reicht die Nachricht an die Oberfläche. `main.js` gibt sie an `createMcp()` aus `src/core/mcp.js`. Ein Werkzeug ruft Funktionen aus `actions.js` innerhalb von `act.batch()`, das daraus einen Rückgängig-Schritt macht.
- Ansichten bauen HTML oder SVG als Text und setzen es mit `innerHTML`. Alles, was aus dem Modell kommt, geht dabei durch `esc()`.

## Regeln

1. **Das Modell ändert nur `actions.js`.** Ansichten und `main.js` schreiben nie direkt in `M`. Jede Aktion endet mit `commit()`, sonst fehlen Rückgängig-Schritt und Neuberechnung.
2. **Abgeleitetes wird nicht gespeichert.** Routen, Regeln und Status stehen nie in der Projektdatei. Eine Regel entsteht aus Verbindung mal Firewall auf ihrem Weg. Abweichungen je Firewall stehen in `conn.per`. Auch Schnittstellen sind abgeleitet: Verbindungen, bei denen genau ein Ende ein Nachbarsystem ist (`node.ext`). Gespeichert wird nur ihr Vertrag in `conn.ifc`. Ein neues Vertragsfeld gehört in `IFC_SECTIONS`, daraus entstehen Formular, Leseansicht, Prüfung beim Laden und Markdown-Export.
3. **Wer Lage oder Topologie ändert, erhält die Freigaben.** Vor der Änderung `clearancesBefore()` (oder `dragStart()`), danach `keepClearances()` (oder `dragEnd()`). Firewalls, die auf dem Weg bleiben, behalten Status und Ticket, neue brauchen eine Freigabe.
4. **`src/core/` bleibt ohne DOM.** Die Tests laufen in Node. Neue Fachlogik gehört dorthin und bekommt einen Test in `tests/`.
5. **Der Name steht an vier Stellen:** `src/core/brand.js`, `package.json`, `electron/main.cjs` und im Seitentitel von `index.html`. `tests/brand.test.js` prüft, dass sie übereinstimmen. Im übrigen Code `BRAND` verwenden.
6. **Das Dateiformat ist ein Versprechen.** Neue Felder brauchen einen Vorgabewert in `normalize()`. Eine Änderung, die alte Dateien anders liest, hebt `VERSION`, bekommt eine Umwandlung in `normalize()`, einen Test, einen Eintrag in `docs/dateiformat.md` und ein ADR.
7. **Kein Netzwerk nach außen.** Keine Telemetrie, keine nachgeladenen Schriften oder Skripte. Die Content-Security-Policy in `index.html` bleibt bei `'self'`. Nach Confluence lädt deshalb nicht die App, sondern `scripts/confluence-upload.mjs`, das jedem Confluence-Paket beiliegt, siehe [ADR 0011](docs/adr/0011-confluence-export-als-paket.md). Die einzige offene Tür ist der MCP-Server: nur `127.0.0.1`, nur mit Zugangsschlüssel, siehe [ADR 0012](docs/adr/0012-mcp-server-in-der-desktop-app.md).
8. **Die Desktop-Hülle bleibt eng.** Kein Node in der Oberfläche. Jeder neue Kanal in `electron/main.cjs` prüft `trusted(e)` und seine Argumente. Geschrieben wird nur in Pfade, die in einem Dialog gewählt wurden (`approved`). Siehe [ADR 0006](docs/adr/0006-sicherheitsmodell-der-desktop-app.md).
9. **`mockup/` nicht anfassen.** Es ist die Gestaltungsreferenz.
10. **MCP-Werkzeuge stehen in `src/core/mcp.js`.** Sie prüfen ihre Eingaben, ändern das Modell nur über `actions.js` in `act.batch()` und lesen oder schreiben keine Dateien: Pfade bestätigt der Mensch in einem Dialog. Wer ein Werkzeug ändert, hält `skills/architekturdokumentation/SKILL.md` und `tests/mcp.test.js` mit.

## Texte der Oberfläche

Deutsch, mit echten Umlauten und deutschen Anführungszeichen („so“). Eine Meldung sagt, was passiert ist und was als Nächstes zu tun ist. Fachbegriffe wie Deployment View, Canvas oder Security Group bleiben englisch, wenn sie im Betrieb so heißen.

## Eine Änderung an der Oberfläche prüfen

`npm run dev` starten und die betroffene Ansicht im Browser durchspielen. Nur im Entwicklungsserver gibt es `window.__app` mit `M`, `S`, `R`, `D`, `act` und den Exportfunktionen für die Konsole. Module per `import()` in der Konsole nachzuladen liefert eine zweite, leere Instanz und führt in die Irre.

Dateidialoge lassen sich im Browser nicht automatisieren. Den Dateikanal und den MCP-Server der Desktop-App prüft `npm run smoke`. Die MCP-Werkzeuge selbst lassen sich im Entwicklungsserver ohne Desktop-App ausprobieren: `await __app.mcp.handle({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'get_model'}})`.

Gegen ein echtes KI-Werkzeug prüft man so: die App mit eigenem Profilordner starten (`npx electron . --user-data-dir=<Ordner>`, der Zugangsschlüssel steht dann in `<Ordner>/mcp.json`), eine MCP-Konfiguration mit Adresse und Schlüssel schreiben und zum Beispiel `claude -p --mcp-config <Datei> --strict-mcp-config --allowedTools mcp__archbluebook "…"` aufrufen. Das ändert die eigene Einrichtung des Werkzeugs nicht. Die Testinstanz danach schließen: Solange sie läuft, hält sie den Port 47821, und die eigentliche App weicht auf einen anderen aus. Mit ungespeicherten Änderungen fragt sie beim Beenden nach und bleibt so lange offen.

## Commits und Versionen

- Commit-Betreff nach Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `build:`, `chore:`.
- Jede sichtbare Änderung bekommt eine Zeile unter „Unreleased“ in `CHANGELOG.md`.
- Eine Version entsteht mit `npm run release -- <patch|minor|major|x.y.z>`. Das Skript legt Commit und Tag an. Erst `git push --follow-tags` veröffentlicht: Der Tag startet `.github/workflows/release.yml`, das die Pakete für Windows, macOS und Linux baut und an einen Release-Entwurf hängt.
- Keine Zugangsdaten, keine echten IP-Adressen oder Ticketnummern aus Kundensystemen in Beispiele oder Tests.

## Entscheidungen

Größere Entscheidungen stehen als ADR in `docs/adr/`. Wer eine davon ändert oder eine neue trifft (Technik, Dateiformat, Sicherheitsmodell, Lizenz), schreibt ein neues ADR nach `docs/adr/vorlage.md` und trägt es in `docs/adr/README.md` ein.
