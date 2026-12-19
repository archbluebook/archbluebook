# ADR 0005: Electron als Desktop-Hülle

- Status: angenommen
- Datum: 2026-12-19

## Kontext

ArchBluebook soll als einfache App für Windows, macOS und Linux zu haben sein. Die Oberfläche ist eine Web-Anwendung mit einer aufwendigen SVG-Zeichnung, deren Darstellung und Bildexport auf allen Plattformen gleich aussehen sollen. Der Kreis der Mitwirkenden soll nicht durch eine zweite Programmiersprache kleiner werden.

## Entscheidung

Die Desktop-App ist eine Electron-Hülle um die gebaute Oberfläche. electron-builder erzeugt die Pakete: DMG und ZIP für macOS, NSIS-Installer und portable EXE für Windows, AppImage und tar.gz für Linux. Die Oberfläche bleibt ohne Änderung im Browser lauffähig. Der Unterschied steckt in `src/platform/io.js`.

## Folgen

- Überall dieselbe Chromium-Version: Die Zeichnung, die Schriften und der PNG-Export verhalten sich gleich.
- Eine Sprache und ein Werkzeugkasten für Oberfläche und Hülle.
- Die Pakete sind groß, rund 100 MB, und brauchen mehr Arbeitsspeicher als eine native Hülle.
- Electron muss wegen Sicherheitskorrekturen in Chromium regelmäßig aktualisiert werden.
- Signieren und Notarisieren kostet Geld und Einrichtung. Bis dahin warnen macOS und Windows beim ersten Start.

## Verworfene Alternativen

- **Tauri.** Deutlich kleinere Pakete, aber die Darstellung hängt vom WebView des Systems ab (WebKit auf macOS und Linux, WebView2 auf Windows), und die Hülle braucht Rust. Eine spätere Prüfung lohnt, wenn die Paketgröße zum Hindernis wird. Die Trennung über `io.js` hält den Weg offen.
- **Nur Web-Anwendung.** Kein Installieren, aber Dateizugriff ohne Dialog gibt es nur in Chromium-Browsern, und viele Unternehmen wollen ein Werkzeug, das nachweislich lokal läuft.
- **Native Oberflächen je Plattform.** Dreifacher Aufwand.
