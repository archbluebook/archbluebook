# Beitragen

Danke für das Interesse an ArchBluebook. Fehlerberichte, Ideen und Pull Requests sind willkommen. Für den Umgang miteinander gilt der [Verhaltenskodex](CODE_OF_CONDUCT.md).

## Einrichten

Node.js ab 22.12, dann:

```bash
npm ci
```

```bash
npm run dev
```

Die Oberfläche läuft danach unter <http://localhost:5173>. Die Desktop-App startet mit `npm run desktop:dev`.

## Bevor du einen Pull Request öffnest

- `npm test` und `npm run build` laufen ohne Fehler.
- Bei Änderungen an `electron/` oder am Dateizugriff läuft auch `npm run smoke`.
- Neue Fachlogik in `src/core/` hat einen Test in `tests/`.
- Sichtbare Änderungen stehen mit einer Zeile unter „Unreleased“ in `CHANGELOG.md`.
- Der Commit-Betreff folgt Conventional Commits, zum Beispiel `fix: Übergang ohne Firewall abweisen`.

Aufbau des Codes und die Regeln für Änderungen stehen in [AGENTS.md](AGENTS.md). Sie gelten für Menschen genauso wie für KI-Agenten.

## Größere Änderungen

Wer die Technik, das Dateiformat, das Sicherheitsmodell oder die Lizenz berührt, eröffnet zuerst ein Issue und schreibt dann ein ADR nach [docs/adr/vorlage.md](docs/adr/vorlage.md). So bleibt nachvollziehbar, warum etwas so ist.

## Fehler melden

Am einfachsten über die [Vorlage für Fehlerberichte](https://github.com/archbluebook/archbluebook/issues/new/choose). Hilfreich sind: Betriebssystem, Version von ArchBluebook (Menü, „Über ArchBluebook“), die Schritte bis zum Fehler und, wenn möglich, eine Projektdatei, die ihn zeigt. Bitte vorher echte Adressen, Namen und Ticketnummern entfernen.

Sicherheitslücken bitte nicht als öffentliches Issue, siehe [SECURITY.md](SECURITY.md).

## Lizenz der Beiträge

Beiträge stehen unter derselben Lizenz wie das Projekt, der [MIT-Lizenz](LICENSE). Eine gesonderte Vereinbarung (CLA) gibt es nicht. Mit einem Pull Request bestätigst du, dass du den Beitrag unter dieser Lizenz einreichen darfst.
