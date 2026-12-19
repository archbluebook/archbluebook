# Changelog

Alle nennenswerten Änderungen an ArchBluebook. Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### Hinzugefügt

- Canvas mit Zonen, Teilnetzen, Clustern, Namespaces, Bausteinen, Firewalls und Verbindungen: anlegen, verschieben, Größe ändern, verbinden, löschen.
- Firewall-Freigaben: aus Verbindungen und Übergängen abgeleitete Regeln mit Status und Ticket je Firewall, Objektgruppen, Zusatzregeln, Zonenmatrix, Ticketliste.
- Deployment View als Blatt mit Schriftfeld und Legende, angelehnt an ArchiMate 3.2.
- Komponentenseiten mit Zweck, Betrieb, Schnittstellen, Entscheidungen und Links.
- 3D-Ansicht mit freier Drehung und animierten Datenflüssen.
- Projektdatei `.archbluebook` (JSON, ein Eintrag je Zeile), Öffnen, Speichern, automatische Zwischenspeicherung.
- Rückgängig und Wiederholen für alle Änderungen am Modell.
- Export als SVG, PNG, CSV, Markdown und ArchiMate-Austauschdatei (experimentell), Drucken.
- Desktop-App für Windows, macOS und Linux mit nativem Menü und Dateizuordnung.
- MCP-Server in der Desktop-App: KI-Werkzeuge wie Claude Code oder Codex lesen und ändern das offene Projekt über 15 Werkzeuge, ordnen ohne Koordinaten selbst an und sehen das Ergebnis als Bild. Adresse und Einrichtung stehen unter „MCP-Verbindung …“.
- Skill „architekturdokumentation“, den der MCP-Server mitliefert: Architekturdokumentation aus einer Codebasis neu erstellen oder aktualisieren.
- Export als Confluence-Paket: ein ZIP-Archiv mit dem Seitenbaum (Übersicht, Deployment View, Netzwerkzonen, je Komponente und je Firewall eine Seite, Verbindungen, Tickets), den Diagrammen und einem Skript, das die Seiten in Confluence Cloud oder Data Center anlegt und später aktualisiert.

### Geändert

- Ruhigere Oberfläche: keine Schrift unter 12 px, Abschnittsbeschriftungen ohne Versalien, einheitliche Abstände und Radien.
- Seitenleisten zeigen nur das Wesentliche. Seltenes wie Objektgruppe, Darstellung, Szenarien und Zonenliste steht in einklappbaren Abschnitten.
- Bedienhinweise stehen im Dialog „Bedienung“ hinter dem Fragezeichen der Werkzeugleiste statt dauerhaft in den Seitenleisten.
- Palette als Liste mit Auswahlfeld für den Bausteinsatz, Werkzeugleiste als Symbolknöpfe, Farbschema im Menü.
- Firewall-Freigaben: Die Detailspalte erscheint erst, wenn eine Regel oder ein Ticket gewählt ist.
