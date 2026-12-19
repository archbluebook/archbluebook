# ADR 0010: Rückgängig über Schnappschüsse

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Jede Änderung am Modell soll sich zurücknehmen lassen, auch zusammengesetzte: Eine Zone verschieben bewegt Bausteine, ordnet sie Segmenten neu zu und kann Freigaben ändern. Für jede Aktion die Umkehrung zu schreiben wäre fehleranfällig.

## Entscheidung

`commit()` in `src/core/actions.js` legt nach jeder Aktion das ganze Modell als JSON-Text ab, höchstens 100 Schritte. Rückgängig und Wiederholen setzen das Modell aus einem solchen Text neu. Ob es ungespeicherte Änderungen gibt, entscheidet der Vergleich des aktuellen Texts mit dem zuletzt gespeicherten.

## Folgen

- Neue Aktionen sind automatisch rückgängig zu machen, solange sie mit `commit()` enden.
- Wer zum gespeicherten Stand zurückgeht, hat wieder ein unverändertes Dokument.
- Auswahl und Zoom gehören nicht zum Schnappschuss und bleiben beim Rückgängigmachen stehen.
- Speicherbedarf: Modellgröße mal Schritte. Bei einem Modell von 100 KB sind das höchstens 10 MB.
- Während eines Ziehvorgangs entsteht kein Schritt, erst beim Loslassen.

## Verworfene Alternativen

- **Umkehraktionen je Befehl.** Sparsamer, aber jede neue Aktion bräuchte ihr Gegenstück und Tests dafür.
- **Unveränderliche Datenstrukturen.** Elegant, hätte aber eine Bibliothek oder einen Umbau des Modells verlangt.
