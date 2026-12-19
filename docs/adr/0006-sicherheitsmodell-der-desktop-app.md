# ADR 0006: Sicherheitsmodell der Desktop-App

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Eine Projektdatei beschreibt Netze, Adressen und Firewall-Regeln und kommt oft von jemand anderem: aus einem Repository, per Mail, aus einem Ticket. Die App zeigt Inhalte daraus an. Ein Fehler beim Maskieren dürfte nicht dazu führen, dass eine fremde Datei Code mit Zugriff auf den Rechner ausführt oder Daten ins Netz schickt.

## Entscheidung

1. **Abgeschottete Oberfläche.** `contextIsolation`, `sandbox`, kein `nodeIntegration`, kein `webview`. Die Oberfläche bekommt über `electron/preload.cjs` genau eine Brücke, `window.desktop`, mit wenigen Funktionen.
2. **Eigenes Protokoll.** Die Oberfläche lädt über `app://bundle/` statt `file://`. Der Handler liefert nur Dateien aus `dist/` und weist Pfade ab, die hinausführen. Navigation zu fremden Adressen ist gesperrt, neue Fenster ebenfalls. Adressen mit `http` oder `https` öffnet der Browser des Systems.
3. **Geprüfte Kanäle.** Jeder Kanal im Hauptprozess prüft, dass die Nachricht vom eigenen Fenster und von der eigenen Seite kommt, und prüft seine Argumente.
4. **Schreiben nur nach Dialog.** Der Hauptprozess merkt sich Pfade, die in einem Dateidialog gewählt oder vom Betriebssystem übergeben wurden. Speichern ohne Dialog geht nur dorthin. Ein Pfad, den die Oberfläche selbst nennt, führt zum Dialog.
5. **Kein Netz.** Die Content-Security-Policy in `index.html` erlaubt Skripte, Schriften und Verbindungen nur vom eigenen Ursprung. Berechtigungsanfragen (Kamera, Standort und so weiter) lehnt die App ab.

## Folgen

- Selbst eingeschleustes Skript könnte weder Dateien lesen noch beliebige Pfade überschreiben noch Daten versenden.
- Jede neue Fähigkeit der Desktop-App braucht einen eigenen, geprüften Kanal. Das ist gewollt umständlich.
- Inline-Stile sind erlaubt (`style-src 'unsafe-inline'`), weil die Zeichnungen sie brauchen. Inline-Skripte bleiben gesperrt.
- Automatische Updates gibt es nicht, weil sie Netzzugriff und signierte Pakete voraussetzen.

## Verworfene Alternativen

- **Oberfläche über `file://` laden.** Kein sauberer Ursprung für die Content-Security-Policy und den Speicher der Oberfläche.
- **Node in der Oberfläche.** Bequemer, macht aber jeden Maskierungsfehler zur Codeausführung auf dem Rechner.
