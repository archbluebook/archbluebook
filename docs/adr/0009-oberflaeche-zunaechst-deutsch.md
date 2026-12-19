# ADR 0009: Oberfläche zunächst deutsch

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Der Prototyp und die ersten Anwender sind deutschsprachig. Der Name und die Lizenz zielen auf ein internationales Open-Source-Projekt. Eine Übersetzungsschicht von Anfang an hätte jede Ansicht verlangsamt, solange sich die Texte noch ändern.

## Entscheidung

Die Oberfläche, die Kommentare im Code und die Dokumentation sind vorerst deutsch. Das README beginnt mit einer englischen Zusammenfassung. Texte stehen direkt in den Ansichten.

## Folgen

- Schnelle Arbeit an Texten und Meldungen, solange das Werkzeug seine Form sucht.
- Englischsprachige Anwender und Mitwirkende haben eine Hürde.
- Eine spätere Übersetzung heißt: Texte aus den Ansichten in Tabellen ziehen und eine Sprachwahl einbauen. Das ist Fleißarbeit über alle Ansichten und sollte vor einer breiten Veröffentlichung geschehen. Diese Entscheidung wird dann durch ein neues ADR abgelöst.

## Verworfene Alternativen

- **Von Anfang an englisch.** Passt zum Namen, aber nicht zu den ersten Anwendern und ihren Fachbegriffen (Freigabe, Übergang, Objektgruppe).
- **Von Anfang an zweisprachig.** Doppelte Pflege aller Texte in einer Phase, in der sie sich täglich ändern.
