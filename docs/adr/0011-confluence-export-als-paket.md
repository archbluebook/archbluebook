# ADR 0011: Confluence-Export als Paket mit Hochladeskript

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Architekturdokumentation wird in vielen Unternehmen in Confluence gelesen. Gewünscht ist ein Export, der dort einen Seitenbaum mit Diagrammen und Beschreibungen anlegt und sich nach Änderungen am Modell wiederholen lässt.

Confluence nimmt strukturierte Inhalte mit Seitenbaum, Verweisen und Anhängen nur über seine REST-Schnittstelle an. Dafür braucht es ein Zugangstoken und Netzzugriff. Die App geht zur Laufzeit aber nicht ins Netz (ADR 0006, Regel 7 in `AGENTS.md`), und die Fassung im Browser dürfte ein fremdes Confluence ohnehin nicht ansprechen.

## Entscheidung

1. **Die App erzeugt ein Paket und lädt nichts hoch.** „Confluence-Paket“ schreibt ein ZIP-Archiv mit je einer Datei pro Seite im Speicherformat von Confluence, den Diagrammen als PNG, der Projektdatei, dem Regelwerk als CSV, einem Inhaltsverzeichnis (`manifest.json`) und einer Anleitung.
2. **Das Hochladen erledigt ein Skript außerhalb der App.** `scripts/confluence-upload.mjs` liegt jedem Paket bei, braucht nur Node.js und spricht `/rest/api` an, in der Cloud unter `/wiki`. Das Token kommt aus einer Umgebungsvariable oder einer verdeckten Eingabe und wird nirgends gespeichert.
3. **Seiten werden über ihren Titel wiedergefunden.** Alle Titel tragen einen Vorsatz, weil Titel in einem Bereich eindeutig sind. Der Vorsatz steht als `meta.confluencePrefix` in der Projektdatei.
4. **Überschrieben wird nur Eigenes.** Jede erzeugte Seite trägt das Stichwort `archbluebook` und am Ende einen unsichtbaren Anker mit einer Prüfsumme ihres Inhalts. Eine gleichnamige Seite ohne beides bricht den Lauf ab, bevor etwas geändert wurde. Stimmt die Prüfsumme, bleibt die Seite unberührt.
5. **Gelöscht wird nichts.** Seiten aus einem früheren Export, die im Paket fehlen, nennt das Skript nur.
6. **Das Archiv entsteht ohne fremde Bibliothek.** `src/core/zip.js` schreibt unkomprimiert. Die Bilder sind schon gepackt, der Rest ist klein.

## Folgen

- Die App bleibt ohne Netzzugriff, die Content-Security-Policy unverändert. Wer hochlädt, sieht im Skript, was wohin geht.
- Der Weg hat zwei Schritte und braucht Node.js auf dem Rechner. Das ist unbequemer als ein Knopf in der App.
- Was jemand in Confluence an einer erzeugten Seite ändert, geht beim nächsten Hochladen verloren, sobald sich ihr Inhalt im Modell geändert hat.
- Wird eine Komponente umbenannt, entsteht eine neue Seite. Die alte bleibt stehen, bis jemand sie löscht.
- Das Skript ist gegen ein nachgebautes Confluence getestet (`tests/confluence-upload.test.js`), noch nicht gegen ein echtes. Die Annahmen über die Schnittstelle stehen im Test.

## Verworfene Alternativen

- **Aus der Desktop-App direkt veröffentlichen.** Bequemer, verlangt aber Netzzugriff und die Aufbewahrung eines Tokens im Hauptprozess und damit eine Ausnahme vom Sicherheitsmodell. Bleibt möglich: Das Skript ist so gebaut, dass sich sein Kern wiederverwenden ließe. Dafür bräuchte es ein eigenes ADR.
- **Word-Datei für den Import in Confluence.** Braucht kein Token, verliert aber Verweise zwischen Seiten, Statusmarken und die Möglichkeit, gezielt zu aktualisieren.
- **Export eines ganzen Bereichs im XML-Format von Confluence.** Das Format ist nicht dokumentiert, hängt an der Version und ersetzt beim Import einen ganzen Bereich.
- **Nur Markdown.** Gibt es schon. Confluence übernimmt daraus weder Seitenbaum noch Bilder.
