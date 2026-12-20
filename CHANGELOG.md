# Changelog

Alle nennenswerten Änderungen an ArchBluebook. Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### Hinzugefügt

- Für die Veröffentlichung: Verhaltenskodex, Vorlagen für Fehlerberichte, Ideen und Pull Requests, monatliche Aktualisierung der Abhängigkeiten, README mit Bildern aller Ansichten.
- Gruppen als neue Fläche, die ordnet, ohne ein eigenes Netz zu sein. Damit lassen sich Cloud-Strukturen nachbauen und beliebig schachteln: Subscription, Resource Group, VNet, Subnetz, AKS-Cluster und Namespace in Azure, Account, Region, Availability Zone, VPC, Subnet, EKS und ECS in AWS, Ordner, Projekt, Region, VPC, Subnetz und GKE in Google Cloud. Die Rolle steht als Marke im Kopf der Fläche.
- Rund 300 Bausteine in der Palette, nach Bereichen gegliedert: die üblichen Dienste von Azure, AWS und Google Cloud (etwa Event Hubs, Databricks, Key Vault, Lambda, BigQuery), Kubernetes und verbreitete Produkte wie Kafka, Snowflake oder Keycloak.
- Suche über alle Bausteine der Palette.
- 23 neue Bausteintypen mit eigenem Symbol, darunter Serverless-Funktion, Event-Streaming, Data Warehouse, Datenplattform, Cache, Secrets, DNS, CDN, VPN, KI-Dienst und CI/CD.
- Zone „Intranet“.
- Firewall-Schablonen der Clouds: Network Security Group, Azure Firewall, Security Group, Network ACL, VPC-Firewallregeln, NetworkPolicy.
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
- Das Confluence-Paket enthält die Seite „Schnittstellen“ mit Kontextdiagramm und Verzeichnis, darunter je Schnittstelle eine Seite mit dem Vertrag.
- Der MCP-Server kennt die Schnittstellen: KI-Werkzeuge kennzeichnen Nachbarsysteme (`external`), schreiben Schnittstellenverträge (`contract`), sehen das Kontextdiagramm als Bild und exportieren die Verträge als Markdown.
- MCP-Server in der Desktop-App: KI-Werkzeuge wie Claude Code oder Codex lesen und ändern das offene Projekt über 15 Werkzeuge, ordnen ohne Koordinaten selbst an, legen auch Gruppen mit Rolle an (Subscription, Resource Group, VPC) und sehen das Ergebnis als Bild. Adresse und Einrichtung stehen unter „MCP-Verbindung …“.
- Skill „architekturdokumentation“, den der MCP-Server mitliefert: Architekturdokumentation aus einer Codebasis neu erstellen oder aktualisieren.
- Export als Confluence-Paket: ein ZIP-Archiv mit dem Seitenbaum (Übersicht, Deployment View, Netzwerkzonen, je Komponente und je Firewall eine Seite, Verbindungen, Tickets), den Diagrammen und einem Skript, das die Seiten in Confluence Cloud oder Data Center anlegt und später aktualisiert.

### Geändert

- Die Lizenz ist jetzt MIT statt Apache 2.0, siehe [ADR 0014](docs/adr/0014-mit-lizenz-und-offener-kern.md).
- Ruhigere Oberfläche: keine Schrift unter 12 px, Abschnittsbeschriftungen ohne Versalien, einheitliche Abstände und Radien.
- Seitenleisten zeigen nur das Wesentliche. Seltenes wie Objektgruppe, Darstellung, Szenarien und Zonenliste steht in einklappbaren Abschnitten.
- Bedienhinweise stehen im Dialog „Bedienung“ hinter dem Fragezeichen der Werkzeugleiste statt dauerhaft in den Seitenleisten.
- Palette als Liste mit Auswahlfeld für den Bausteinsatz, Werkzeugleiste als Symbolknöpfe, Farbschema im Menü.
- Firewall-Freigaben: Die Detailspalte erscheint erst, wenn eine Regel oder ein Ticket gewählt ist.
- Die Tabelle auf der Komponentenseite heißt „Verbindungen“ statt „Schnittstellen“. Schnittstellen sind jetzt nur noch die Verbindungen über die Systemgrenze.
- Die Tastenkürzel der Ansichten haben sich um eins verschoben: „Schnittstellen“ liegt auf 2, die 3D-Ansicht auf 6.
- Das Beispiel „Kundenportal“ kennzeichnet neun Nachbarsysteme und enthält sieben Schnittstellenverträge.
- Die Legende im Canvas erscheint erst mit der ersten Verbindung oder Firewall, hält mehr Abstand zur Zeichnung und nennt nur, was in der Zeichnung vorkommt.
- Flächen liegen nach Größe übereinander. Eine Fläche ist damit immer anklickbar, auch wenn die umschließende später angelegt wurde.
- Neue Zonen sind größer (480 × 340).
