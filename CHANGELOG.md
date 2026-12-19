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
- Ansicht „Schnittstellen“: Ein Kontextdiagramm zeigt das System mit seinen Nachbarsystemen, je Schnittstelle eine Kante mit Zweck und Technologie. Ein Verzeichnis listet alle Schnittstellen als Tabelle.
- Schnittstellenvertrag je Kante: Partner, Support, Verfügbarkeit, Mengen, Daten, technische Benutzer mit Berechtigungen und Verweise. Der Stand (Vertrag fehlt, Entwurf, vereinbart, beendet) steht im Diagramm und im Verzeichnis.
- Bausteine lassen sich im Canvas als Nachbarsystem kennzeichnen. Jede Verbindung zwischen dem System und einem Nachbarsystem gilt als Schnittstelle.
- Export „Schnittstellen als Markdown“, das Kontextdiagramm als SVG und PNG. Beim Drucken der Ansicht folgen alle Verträge auf das Diagramm.

### Geändert

- Ruhigere Oberfläche: keine Schrift unter 12 px, Abschnittsbeschriftungen ohne Versalien, einheitliche Abstände und Radien.
- Seitenleisten zeigen nur das Wesentliche. Seltenes wie Objektgruppe, Darstellung, Szenarien und Zonenliste steht in einklappbaren Abschnitten.
- Bedienhinweise stehen im Dialog „Bedienung“ hinter dem Fragezeichen der Werkzeugleiste statt dauerhaft in den Seitenleisten.
- Palette als Liste mit Auswahlfeld für den Bausteinsatz, Werkzeugleiste als Symbolknöpfe, Farbschema im Menü.
- Firewall-Freigaben: Die Detailspalte erscheint erst, wenn eine Regel oder ein Ticket gewählt ist.
- Die Tabelle auf der Komponentenseite heißt „Verbindungen“ statt „Schnittstellen“. Schnittstellen sind jetzt nur noch die Verbindungen über die Systemgrenze.
- Die Tastenkürzel der Ansichten haben sich um eins verschoben: „Schnittstellen“ liegt auf 2, die 3D-Ansicht auf 6.
- Das Beispiel „Kundenportal“ kennzeichnet neun Nachbarsysteme und enthält sieben Schnittstellenverträge.
