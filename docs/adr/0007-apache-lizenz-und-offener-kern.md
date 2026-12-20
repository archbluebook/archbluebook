# ADR 0007: Apache-Lizenz 2.0, offener Kern

- Status: abgelöst durch [ADR 0014](0014-mit-lizenz-und-offener-kern.md)
- Datum: 2026-12-19

## Kontext

ArchBluebook startet als Open-Source-Projekt ohne kommerziellen Zweck. Später kann es bezahlte Funktionen für Unternehmen geben. Die Lizenz soll den Einsatz in Unternehmen nicht behindern und diese Möglichkeit offenhalten.

## Entscheidung

Der Code steht unter der Apache-Lizenz 2.0. Beiträge kommen unter derselben Lizenz herein, ohne gesonderte Vereinbarung (CLA).

Alles, was heute im Repository liegt, bleibt offen. Ob es bezahlte Funktionen geben wird und welche, ist nicht entschieden. Falls ja, entstehen sie als getrennte Erweiterung neben dem offenen Kern und nicht dadurch, dass vorhandene Funktionen nachträglich geschlossen werden.

## Folgen

- Unternehmen können das Werkzeug ohne Auflagen einsetzen, anpassen und weitergeben. Die Lizenz enthält eine Patentklausel.
- Jeder, auch ein Wettbewerber, darf darauf ein geschlossenes Produkt bauen.
- Ohne CLA lässt sich der vorhandene Code später nicht ohne Zustimmung aller Beitragenden unter eine andere Lizenz stellen. Für getrennte Erweiterungen ist das nicht nötig.
- Die mitgelieferten Schriften (SIL Open Font License) und Electron (MIT) vertragen sich damit, siehe `THIRD-PARTY-NOTICES.md`.

## Verworfene Alternativen

- **MIT.** Ähnlich frei, aber ohne Patentklausel.
- **AGPL oder eine Source-available-Lizenz.** Schützt besser vor Trittbrettfahrern, schreckt aber Unternehmen ab, für die das Werkzeug gedacht ist.
- **CLA von Anfang an.** Hielte eine Umlizenzierung offen, erhöht aber die Hürde für erste Beiträge.
