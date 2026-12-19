# ADR 0008: Der Name ArchBluebook

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Das Projekt hieß im Prototyp „ArchDoc“. Vor der ersten Veröffentlichung sollte ein englischer Name feststehen, der noch nicht vergeben ist, damit später nichts umbenannt werden muss: Paketname, Dateiendung, App-Kennung und Dokumentation hängen daran.

## Entscheidung

Das Projekt heißt **ArchBluebook**: das „Blue Book“ als verbindliches Nachschlagewerk, hier für die Architektur.

- Anzeigename `ArchBluebook`, Kennung und Paketname `archbluebook`, Dateiendung `.archbluebook`, App-Kennung `org.archbluebook.app`.
- Der Name steht im Code an vier Stellen: `src/core/brand.js`, `package.json`, `electron/main.cjs` und im Seitentitel von `index.html`. `tests/brand.test.js` prüft, dass sie übereinstimmen.

Am 19.12.2026 war der Name frei bei npm, als GitHub-Konto, bei PyPI und crates.io sowie als Domain unter .com, .dev, .io, .app, .org und .de. Eine Websuche fand kein gleichnamiges Produkt.

## Folgen

- Die Dateiendung ist lang, dafür eindeutig. Sie steht in jeder gespeicherten Datei und lässt sich nach der ersten Veröffentlichung nur noch mit Aufwand ändern.
- **Nicht geprüft sind die Markenregister** (DPMA, EUIPO, USPTO). „Bluebook“ und „Blue Book“ sind als Bestandteil mehrerer Marken in anderen Feldern bekannt, etwa für ein juristisches Zitierhandbuch und für Fahrzeugbewertungen. Vor einer kommerziellen Nutzung gehört eine Markenrecherche dazu.
- Reserviert ist noch nichts. Paketname, GitHub-Organisation und Domains sollten bald gesichert werden.

## Verworfene Alternativen

- **ArchDoc.** Beschreibend und mehrfach vergeben.
- Aus der Recherche mit rund 130 Kandidaten: Zonograph, Borderwright, Zonecarta, Tierarch (alle frei, aber nicht gewählt) sowie deutsche Namen wie Spurplan, Riegelwerk und Plankammer (der Name sollte englisch sein).
