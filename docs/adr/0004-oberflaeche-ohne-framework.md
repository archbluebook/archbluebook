# ADR 0004: Oberfläche ohne Framework, gebaut mit Vite

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Die Oberfläche besteht im Kern aus einer SVG-Zeichenfläche mit eigener Zeigerlogik (ziehen, verbinden, Größe ändern, zoomen) und einigen Formularen. Der Prototyp war eine einzelne HTML-Datei in schlichtem JavaScript und hat gezeigt, dass das trägt. Das Projekt soll über Jahre mit wenig Pflegeaufwand lauffähig bleiben.

## Entscheidung

Schlichtes JavaScript in ES-Modulen, kein UI-Framework, kein TypeScript. Vite bündelt, Vitest testet. Ansichten erzeugen HTML und SVG als Text und reagieren über delegierte Ereignisse auf `data-`Attribute. Die Fachlogik in `src/core/` kommt ohne DOM aus.

Zur Laufzeit gibt es außer den Schriften keine Abhängigkeit.

## Folgen

- Wenig, was veralten kann: Updates betreffen Bauwerkzeuge, nicht die Anwendung.
- Der Einstieg braucht nur Kenntnis von JavaScript und SVG.
- Ohne Typen fängt der Compiler keine Fehler ab. Dafür stehen Tests für die Fachlogik und der Selbsttest der Desktop-App.
- Jede Änderung zeichnet die sichtbare Ansicht neu. Bei sehr großen Modellen müsste das feiner werden.
- Wer Text aus dem Modell in HTML setzt, muss `esc()` verwenden. Das ist eine Regel, kein Automatismus.

## Verworfene Alternativen

- **React, Vue oder Svelte.** Lösen ein Problem (viele verschachtelte, zustandsbehaftete Formulare), das hier klein ist, und bringen einen Update-Takt mit.
- **Eine Diagramm-Bibliothek.** Hätte die Wegführung über Firewalls und Fahrspuren nicht abgedeckt und das Aussehen vorgegeben.
- **TypeScript.** Sinnvoll, sobald mehrere Leute am Kern arbeiten. Ein späterer Umstieg über JSDoc-Typen ist möglich.
