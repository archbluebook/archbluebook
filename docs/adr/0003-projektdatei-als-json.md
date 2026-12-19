# ADR 0003: Projektdatei als JSON, ein Eintrag je Zeile

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Architekturdokumentation gehört unter Versionskontrolle und in Reviews. Das Format muss dafür zeilenweise vergleichbar sein, ohne Werkzeug lesbar bleiben und sich über Jahre weiterentwickeln lassen.

## Entscheidung

Ein Projekt ist eine einzelne JSON-Datei mit der Endung `.archbluebook`. Sie trägt `format` und `version`. Jede Liste wird mit einem Eintrag je Zeile geschrieben, die Reihenfolge der Schlüssel ist fest. Beim Laden prüft `normalize()` die Datei, füllt fehlende Felder und überspringt Einträge mit toten Verweisen, statt abzubrechen. Eine Datei mit höherer Formatversion lehnt die App mit einem Hinweis ab.

Der Aufbau steht in `docs/dateiformat.md`.

## Folgen

- Ein Diff zeigt genau die geänderte Komponente oder Verbindung.
- Andere Werkzeuge und Skripte können die Datei lesen und schreiben.
- Positionen stehen in derselben Datei wie die Fachdaten. Wer nur etwas verschiebt, erzeugt trotzdem einen Diff.
- Bilder oder Anhänge passen nicht hinein. Die Datei verweist per Link darauf.

## Verworfene Alternativen

- **YAML.** Angenehmer zu schreiben, aber mehrdeutig beim Lesen und ohne eingebauten Parser im Browser.
- **Ein Ordner mit einer Datei je Komponente.** Noch feinere Diffs, aber im Browser nicht ohne Weiteres zu öffnen und zu speichern.
- **SQLite oder ein Binärformat.** Nicht vergleichbar, nicht von Hand zu reparieren.
