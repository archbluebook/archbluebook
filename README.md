<p align="center">
  <img src="public/logo.svg" width="76" alt="">
</p>

<h1 align="center">ArchBluebook</h1>

<p align="center">
  <b>Architekturdokumentation für Systeme, die über mehrere Netze verteilt sind.</b><br>
  Ein Modell, sechs Ansichten: vom Canvas bis zur einzelnen Firewall-Regel.
</p>

<p align="center">
  <a href="https://github.com/archbluebook/archbluebook/actions/workflows/ci.yml"><img src="https://github.com/archbluebook/archbluebook/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-2F5BEA" alt="Lizenz: MIT"></a>
  <img src="https://img.shields.io/badge/Plattform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20Browser-2F5BEA" alt="Windows, macOS, Linux, Browser">
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/Beitr%C3%A4ge-willkommen-2F5BEA" alt="Beiträge willkommen"></a>
</p>

> **In English:** ArchBluebook documents the architecture of hybrid enterprise systems. One model of network zones, components and connections drives a drag-and-drop canvas, a context diagram with interface contracts, a deployment view, the firewall rule base, per-component docs and a 3D view. Desktop app for Windows, macOS and Linux, also runs in the browser, works offline, and ships an MCP server so AI coding tools can build the model from a codebase. MIT licensed. The user interface is German for now.

![Canvas mit dem Beispielprojekt Kundenportal](docs/screenshot-canvas.png)

## Warum

Das Architekturbild liegt im Zeichenprogramm, die Firewall-Freigaben in einer Tabelle, die Schnittstellenverträge im Wiki. Nach drei Änderungen passt nichts mehr zusammen.

ArchBluebook hält dafür ein einziges Modell. Man zeichnet Zonen, legt Bausteine hinein und verbindet sie. Alles Weitere leitet das Werkzeug ab: welche Firewalls eine Verbindung passiert, welche Regeln dort nötig sind, welche davon ein Ticket haben und welche nicht.

- **Ein Modell statt sechs Dokumente.** Jede Ansicht zeigt denselben Stand.
- **Offline.** Kein Konto, keine Telemetrie, keine Verbindung nach außen.
- **Eine Datei.** Das Projekt ist eine JSON-Datei, ein Eintrag je Zeile, lesbar im Git-Diff.
- **Für KI-Werkzeuge offen.** Claude Code, Codex und andere legen das Modell über MCP aus einer Codebasis an.

## Ansichten

**Canvas** (oben). Zonen, Teilnetze, Gruppen, Cluster und Namespaces als Flächen, beliebig geschachtelt. Rund 300 Bausteine mit Suche für Azure, AWS, Google Cloud, Kubernetes und verbreitete Produkte, Firewalls als Übergänge zwischen Zonen, Szenarien zum Hervorheben.

| | |
| --- | --- |
| **Schnittstellen.** Kontextdiagramm mit den Nachbarsystemen, je Schnittstelle ein Vertrag: Partner, Support, Verfügbarkeit, Mengen, technische Benutzer. | **Firewall-Freigaben.** Je Verbindung und passierter Firewall eine Regel mit Quelle, Ziel, Dienst, Status und Ticket. Dazu Objektgruppen, Zonenmatrix und Ticketliste. |
| ![Schnittstellen](docs/screenshot-schnittstellen.png) | ![Firewall-Freigaben](docs/screenshot-firewall.png) |
| **Deployment View.** Ein Blatt mit Schriftfeld und Legende, angelehnt an ArchiMate 3.2. | **3D-Ansicht.** Dieselben Daten räumlich, frei drehbar, mit animierten Datenflüssen. |
| ![Deployment View](docs/screenshot-deployment.png) | ![3D-Ansicht](docs/screenshot-ansicht-3d.png) |

**Komponenten.** Eine Seite je Baustein: Zweck, Betrieb, Verbindungen, Entscheidungen, Links zu Runbook, Repository und Dashboard.

![Komponenten](docs/screenshot-komponenten.png)

**Export.** SVG und PNG je Ansicht, Regelwerk als CSV, Dokumentation und Schnittstellenverträge als Markdown, Confluence-Paket, ArchiMate-Austauschdatei (experimentell), Drucken oder PDF.

## Loslegen

Voraussetzung ist Node.js ab 22.12.

**Im Browser ausprobieren:**

```bash
git clone https://github.com/archbluebook/archbluebook.git
cd archbluebook
npm ci
npm run dev
```

Die Oberfläche läuft danach unter <http://localhost:5173> und öffnet das Beispielprojekt „Kundenportal“.

**Desktop-App bauen:**

```bash
npm run dist
```

Die Pakete für das eigene Betriebssystem liegen danach in `release/`: DMG und ZIP für macOS, Installer und portable EXE für Windows, AppImage und tar.gz für Linux. Fertige Pakete erscheinen unter [Releases](https://github.com/archbluebook/archbluebook/releases), sobald die erste Version veröffentlicht ist.

Die Pakete sind nicht signiert. macOS und Windows warnen deshalb beim ersten Start. Auf macOS öffnet ein Rechtsklick auf die App und „Öffnen“ sie trotzdem, auf Windows „Weitere Informationen“ und „Trotzdem ausführen“.

## Bedienung in Kürze

1. Links unter „Struktur“ eine Zone auf die Zeichenfläche ziehen, an den Griffen auf Größe bringen.
2. Bausteine aus einer Palette hineinlegen. Die Zone ergibt sich aus der Lage.
3. Am blauen Punkt eines Bausteins ziehen, um ihn mit einem anderen zu verbinden.
4. Eine Firewall zwischen zwei Zonen setzen. Verbindungen zwischen den Zonen laufen dann hindurch und bekommen dort eine Regel.
5. Im Reiter „Firewall-Freigaben“ Status und Ticket je Regel pflegen.

| Taste | Wirkung |
| --- | --- |
| `V`, `H`, `C` | Auswahl, Verschieben, Verbinden |
| `Entf` | Auswahl löschen |
| `Strg+D` | Baustein duplizieren |
| Pfeiltasten | Auswahl verschieben |
| `Strg+Z`, `Strg+Y` | Rückgängig, Wiederholen |
| `Strg+S`, `Strg+O` | Speichern, Öffnen |

Auf dem Mac steht `Cmd` an Stelle von `Strg`. Der Aufbau der Projektdatei steht in [docs/dateiformat.md](docs/dateiformat.md), ein Beispiel liegt unter [examples/](examples/).

## Mit KI-Werkzeugen arbeiten

Die Desktop-App startet einen MCP-Server mit, der nur auf dem eigenen Rechner erreichbar ist (`http://127.0.0.1:47821/mcp`) und einen Zugangsschlüssel verlangt. Unter „MCP-Verbindung …“ im Menü „Datei“ steht die fertige Einrichtung zum Kopieren, für Claude Code, Codex und als JSON für andere Werkzeuge. Dort lässt sich der Server auch ausschalten.

Danach genügt im KI-Werkzeug ein Satz, während ArchBluebook offen ist:

> Hier ist meine Codebasis. Erstelle dafür ein Architekturdiagramm in ArchBluebook.

Das Werkzeug liest Infrastruktur und Code, legt Zonen, Komponenten, Firewalls und Verbindungen an, kennzeichnet Nachbarsysteme, trägt in die Schnittstellenverträge ein, was die Quellen belegen, sieht sich das Canvas als Bild an und bessert nach. Jede Änderung erscheint sofort im Fenster. Ein Aufruf ist ein Schritt für „Rückgängig“. Dateien öffnet und speichert das Werkzeug nur, nachdem man in der App zugestimmt hat.

Wie es dabei vorgeht, steht im Skill [architekturdokumentation](skills/architekturdokumentation/SKILL.md). Der Server liefert ihn mit: Claude Code ab Version 2.1.331 zeigt ihn als `/archbluebook:architekturdokumentation`, andere Werkzeuge bekommen ihn über das Werkzeug `guide` und die Vorlagen `architektur-erstellen` und `architektur-aktualisieren`. Der Dialog speichert ihn auch als Datei, etwa nach `~/.claude/skills/architekturdokumentation/SKILL.md`.

| Werkzeug | Zweck |
| --- | --- |
| `guide` | Vorgehen und Regeln lesen |
| `get_model` | Modell mit Kennungen, Status und offenen Punkten lesen |
| `add_areas`, `add_nodes`, `add_firewalls`, `add_connections`, `add_scenarios` | anlegen, viele auf einmal, wahlweise ohne Koordinaten |
| `update`, `remove`, `undo` | ändern, verschieben, löschen, zurücknehmen |
| `get_image`, `export` | Ansicht als PNG, Exporte als Text |
| `new_project`, `open_project`, `save_project` | Projektdatei, mit Rückfrage in der App |

Warum der Server so gebaut ist und was er absichert, steht in [ADR 0012](docs/adr/0012-mcp-server-in-der-desktop-app.md).

## Nach Confluence

„Exportieren › Confluence-Paket“ schreibt ein ZIP-Archiv. Darin liegen alle Seiten im Format von Confluence, die Diagramme und ein Skript, das daraus einen Seitenbaum anlegt:

```
Kundenportal, Produktion – Architektur        Übersichtsdiagramm, Kennzahlen
├─ … – Deployment View                        das Blatt als Bild und SVG
├─ … – Netzwerkzonen                          Zonen, Übergänge, Zonenmatrix
├─ … – Komponenten                            Verzeichnis, darunter je Komponente eine Seite
├─ … – Verbindungen                           alle Verbindungen mit Weg und Freigabe, Szenarien
├─ … – Schnittstellen                         Kontextdiagramm und Verzeichnis, darunter je Schnittstelle eine Seite mit dem Vertrag
└─ … – Firewall-Freigaben                     Übersicht, darunter je Firewall eine Seite und die Tickets
```

Archiv entpacken und im Ordner aufrufen, Node.js ab 18 vorausgesetzt:

```bash
node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architektur"
```

Das Skript fragt nach dem Token. Für Confluence Cloud kommt `--user` mit der E-Mail-Adresse dazu. Ein neues Paket lädt man genauso hoch: Geändert wird nur, was sich im Modell geändert hat, und nur Seiten, die aus ArchBluebook stammen. `--dry-run` zeigt vorher, was geschehen würde. Die Einzelheiten stehen in `LIESMICH.txt` im Archiv, die Gründe in [ADR 0011](docs/adr/0011-confluence-export-als-paket.md).

## Entwickeln

| Befehl | Wirkung |
| --- | --- |
| `npm run dev` | Oberfläche im Browser, <http://localhost:5173> |
| `npm run desktop:dev` | Desktop-App auf dem Entwicklungsserver, Änderungen erscheinen sofort |
| `npm test` | Tests für Modell, Wegführung, Regeln, Aktionen und Exporte |
| `npm run build` | Oberfläche nach `dist/` bauen |
| `npm run smoke` | Desktop-App unsichtbar starten und Oberfläche, Dateizugriff und MCP-Server prüfen |
| `npm run check` | Tests und Selbsttest nacheinander |
| `npm run dist` | Pakete für das eigene Betriebssystem bauen |
| `npm run example` | `examples/kundenportal.archbluebook` aus dem eingebauten Beispiel schreiben |
| `npm run icon` | `build/icon.png` aus `public/logo.svg` erzeugen |
| `npm run release -- 0.2.0` | Version vorbereiten: prüfen, Nummer heben, Commit und Tag anlegen |

Die Oberfläche kommt ohne Framework aus, die Fachlogik in `src/core/` läuft ohne DOM und ist getestet. Der Aufbau des Codes und die Regeln für Änderungen stehen in [AGENTS.md](AGENTS.md), die Gründe für die großen Entscheidungen in [docs/adr](docs/adr/README.md).

## Stand und Grenzen

Version 0.1.0, eine frühe Fassung. Was sich ändert, steht im [Changelog](CHANGELOG.md).

- Die Oberfläche ist deutsch, eine Übersetzung gibt es noch nicht.
- Der Confluence-Export ist gegen ein nachgebautes Confluence getestet, noch nicht gegen eine echte Cloud- oder Data-Center-Instanz. Vor dem ersten Hochladen `--dry-run` und einen Testbereich verwenden.
- Die Deployment View lehnt sich an ArchiMate 3.2 an, ist aber nicht normgeprüft. TOGAF selbst schreibt keine Notation vor.
- Der ArchiMate-Export enthält Elemente und Beziehungen ohne Diagramme und ist gegen kein anderes Werkzeug geprüft.
- Kein Import aus anderen Werkzeugen, keine gemeinsame Bearbeitung, ein Projekt je Fenster.
- Die Pakete sind nicht signiert und aktualisieren sich nicht selbst.

## Mitmachen

Fehlerberichte, Ideen und Pull Requests sind willkommen.

- Einen Fehler oder eine Idee meldet man als [Issue](https://github.com/archbluebook/archbluebook/issues/new/choose).
- Wie man einrichtet, prüft und einen Pull Request vorbereitet, steht in [CONTRIBUTING.md](CONTRIBUTING.md).
- Für den Umgang miteinander gilt der [Verhaltenskodex](CODE_OF_CONDUCT.md).
- Sicherheitslücken bitte vertraulich melden, siehe [SECURITY.md](SECURITY.md).

## Lizenz

[MIT](LICENSE). Die mitgelieferten Schriften und die Laufzeit stehen unter eigenen Lizenzen, siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
