# ADR 0001: Entscheidungen als ADR festhalten

- Status: angenommen
- Datum: 2026-12-19

## Kontext

ArchBluebook soll ein Open-Source-Projekt werden. Wer später dazukommt, ob Mensch oder KI-Agent, sieht den Code, aber nicht die Gründe dahinter. Ohne die Gründe werden Entscheidungen entweder versehentlich umgestoßen oder aus Vorsicht nie wieder angefasst.

## Entscheidung

Entscheidungen zu Technik, Dateiformat, Sicherheitsmodell und Lizenz stehen als Architecture Decision Record in `docs/adr/`, eine Datei je Entscheidung, fortlaufend nummeriert, nach `vorlage.md`. Eine angenommene Entscheidung wird nicht umgeschrieben. Wer sie ändert, schreibt ein neues ADR und setzt das alte auf „abgelöst“.

## Folgen

- Ein Pull Request, der eine solche Entscheidung berührt, enthält das ADR dazu.
- Die Liste in `docs/adr/README.md` ist der Einstieg für neue Mitwirkende.
- Kleine Entscheidungen im Code bleiben Kommentare. Ein ADR lohnt erst, wenn eine Umkehr teuer wäre.

## Verworfene Alternativen

- **Nur das README.** Wächst zu einem Dokument, das niemand pflegt, und verliert die Geschichte.
- **Wiki oder Issues.** Liegen außerhalb des Repositories und wandern bei einem Fork nicht mit.
