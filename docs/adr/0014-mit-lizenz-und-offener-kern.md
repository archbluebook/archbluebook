# ADR 0014: MIT-Lizenz, offener Kern

- Status: angenommen
- Datum: 2026-12-20

## Kontext

[ADR 0007](0007-apache-lizenz-und-offener-kern.md) hatte die Apache-Lizenz 2.0 gesetzt, solange das Repository privat war. Vor der Veröffentlichung stand die Lizenz noch einmal zur Wahl. Gewünscht ist die Lizenz, die jeder kennt und die sich in einer Minute lesen lässt.

Bis zu diesem Tag stammen alle Beiträge von einem Urheber. Der Wechsel braucht deshalb keine Zustimmung Dritter.

## Entscheidung

Der Code steht unter der MIT-Lizenz. Beiträge kommen unter derselben Lizenz herein, ohne gesonderte Vereinbarung (CLA). Dieses ADR löst ADR 0007 ab.

Der offene Kern aus ADR 0007 gilt weiter: Alles, was im Repository liegt, bleibt offen. Ob es bezahlte Funktionen geben wird und welche, ist nicht entschieden. Falls ja, entstehen sie als getrennte Erweiterung neben dem offenen Kern und nicht dadurch, dass vorhandene Funktionen nachträglich geschlossen werden.

## Folgen

- Unternehmen können das Werkzeug ohne Auflagen einsetzen, anpassen und weitergeben. Einzige Pflicht: Urheberhinweis und Lizenztext bleiben erhalten.
- Die Lizenz ist kurz und verbreitet. Die Datei `NOTICE`, die Apache verlangt, entfällt.
- Die ausdrückliche Patentklausel der Apache-Lizenz fehlt. Für ein Werkzeug ohne eigene Patente wiegt das gering.
- Jeder, auch ein Wettbewerber, darf darauf ein geschlossenes Produkt bauen.
- Ohne CLA lässt sich der Code später nicht ohne Zustimmung aller Beitragenden unter eine strengere Lizenz stellen. Für getrennte Erweiterungen ist das nicht nötig.
- Die mitgelieferten Schriften (SIL Open Font License) und Electron (MIT) vertragen sich damit, siehe `THIRD-PARTY-NOTICES.md`.

## Verworfene Alternativen

- **Bei Apache 2.0 bleiben.** Bringt die Patentklausel, ist aber länger und verlangt die Datei `NOTICE`.
- **AGPL oder eine Source-available-Lizenz.** Schützt besser vor Trittbrettfahrern, schreckt aber Unternehmen ab, für die das Werkzeug gedacht ist.
- **CLA von Anfang an.** Hielte eine Umlizenzierung offen, erhöht aber die Hürde für erste Beiträge.
