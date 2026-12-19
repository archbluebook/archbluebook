# ADR 0012: MCP-Server in der Desktop-App

- Status: angenommen
- Datum: 2026-12-19

## Kontext

KI-Werkzeuge wie Claude Code oder Codex lesen eine Codebasis und sollen daraus die Architekturdokumentation in ArchBluebook anlegen und später nachführen. Dafür brauchen sie einen Weg, das offene Projekt zu lesen und zu ändern. Der übliche Weg ist das Model Context Protocol (MCP).

Das steht gegen zwei bisherige Festlegungen: „kein Netzwerk zur Laufzeit“ und „jede Fähigkeit der Desktop-App braucht einen engen, geprüften Kanal“ ([ADR 0006](0006-sicherheitsmodell-der-desktop-app.md)). Ein Server, der auf einem Port lauscht, ist für jedes Programm auf dem Rechner und, ohne Gegenmaßnahme, für jede Webseite im Browser erreichbar.

## Entscheidung

1. **Der Server gehört zur Desktop-App und startet mit ihr.** Er läuft im Hauptprozess (`electron/main.cjs`), ohne zusätzliche Abhängigkeit. Unter „MCP-Verbindung …“ im Menü stehen Adresse und Einrichtung für Claude Code, Codex und andere Werkzeuge. Dort lässt er sich ausschalten. Die Wahl bleibt über Neustarts erhalten.
2. **Nur der eigene Rechner.** Er lauscht auf `127.0.0.1`, Port 47821. Ist der Port belegt, nimmt er einen freien. Anfragen mit fremdem `Host` oder mit einem `Origin` (also aus einer Webseite) weist er ab.
3. **Zugangsschlüssel.** Jede Anfrage braucht `Authorization: Bearer …`. Der Schlüssel entsteht beim ersten Start zufällig, liegt in `mcp.json` im Profilordner (nur für den Benutzer lesbar) und lässt sich im Dialog erneuern.
4. **Der Hauptprozess ist nur Transport.** Er prüft Adresse und Schlüssel und reicht die Nachricht an die Oberfläche weiter. Die Werkzeuge stehen in `src/core/mcp.js`, laufen ohne DOM und sind getestet. Sie ändern das Modell ausschließlich über `actions.js`, je Aufruf als ein Rückgängig-Schritt. Schlägt ein Aufruf fehl, bleibt das Modell, wie es war.
5. **Dateien nur mit Zustimmung des Menschen.** Ein Werkzeug kann einen Pfad nennen, schreiben und lesen darf es dort nicht von sich aus: Beim Öffnen zeigt die App den Pfad in einer Rückfrage, beim Speichern füllt der Pfad nur den Speichern-Dialog vor. Ungespeicherte Änderungen verwirft kein Werkzeug ohne die übliche Rückfrage. Exporte gehen als Text an das Werkzeug zurück, das sie mit seinen eigenen Rechten ablegt.
6. **Zwei Fassungen des Protokolls.** Streamable HTTP mit Antworten als JSON, in der Fassung 2026-07-28 (ohne Handshake) und in den älteren Fassungen mit `initialize`. Die neue Fassung ist Voraussetzung für die Skills-Erweiterung.
7. **Der Skill kommt mit.** `skills/architekturdokumentation/SKILL.md` beschreibt Vorgehen und Regeln. Der Server liefert ihn über die Skills-Erweiterung (`io.modelcontextprotocol/skills`), als Ressource, als Vorlagen (`architektur-erstellen`, `architektur-aktualisieren`) und über das Werkzeug `guide`. Der Dialog speichert ihn auch als Datei.

„Kein Netzwerk“ heißt ab jetzt: Die App baut keine Verbindung nach außen auf und nimmt keine von außen an. Die Content-Security-Policy der Oberfläche bleibt unverändert.

## Folgen

- Ein Satz an ein KI-Werkzeug genügt, um aus einer Codebasis ein Modell zu bekommen. Der Mensch sieht jede Änderung sofort im Fenster und nimmt sie mit „Rückgängig“ zurück.
- Wer den Schlüssel hat, kann das offene Projekt lesen und ändern. Der Schlüssel steht in der Einrichtung des KI-Werkzeugs im Klartext, wie bei anderen lokalen MCP-Servern auch. Andere Programme desselben Benutzers könnten ihn dort oder im Profilordner lesen. Gegen sie schützt der Schlüssel nicht, wohl aber gegen Webseiten und andere Benutzer des Rechners.
- Die Oberfläche kennt den Schlüssel, weil sie ihn anzeigt. Eingeschleustes Skript könnte ihn lesen, aber nicht versenden (kein Netz) und nichts damit tun, was es nicht ohnehin könnte.
- Inhalte des Projekts gehen an das KI-Werkzeug und damit an dessen Anbieter. Das entscheidet, wer das Werkzeug verbindet.
- Neue Werkzeuge kommen in `src/core/mcp.js` dazu und brauchen einen Test. Ein neuer Kanal im Hauptprozess ist nur nötig, wenn ein Werkzeug etwas außerhalb des Modells braucht.
- Im Browser gibt es den Server nicht.

## Verworfene Alternativen

- **Server als eigenes Programm über stdio**, das die Projektdatei direkt bearbeitet. Kein offener Port, aber der Mensch sähe die Änderungen nicht entstehen, „Rückgängig“ fehlte, und Bilder ließen sich ohne Oberfläche nicht erzeugen.
- **Standardmäßig ausgeschaltet.** Sicherer als Vorgabe, aber der Zweck ist, dass ein KI-Werkzeug ohne Vorarbeit loslegen kann. Der Schlüssel und die Bindung an `127.0.0.1` tragen die Absicherung.
- **Das offizielle MCP-SDK einbinden.** Es brächte Laufzeit-Abhängigkeiten in ein Projekt, das bisher keine hat. Der benötigte Ausschnitt des Protokolls ist klein und in `tests/mcp.test.js` und im Selbsttest abgedeckt.
- **Werkzeuge, die die Bedienung nachbilden** (Baustein an Stelle x, y ablegen, Feld setzen). Ein Agent müsste jede Lage selbst rechnen und bräuchte je Element einen Aufruf. Stattdessen nehmen die Werkzeuge Listen und ordnen ohne Koordinaten selbst an.
