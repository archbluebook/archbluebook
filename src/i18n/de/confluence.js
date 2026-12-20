// Texts of the namespace "confluence" (de).
export default {
  // Page titles: the upload script finds its pages by them, so a title that differs between the languages is a different page
  'confluence.title.root': 'Architektur',
  'confluence.title.deployment': 'Deployment View',
  'confluence.title.zones': 'Netzwerkzonen',
  'confluence.title.nodes': 'Komponenten',
  'confluence.title.conns': 'Verbindungen',
  'confluence.title.ifcs': 'Schnittstellen',
  'confluence.title.fws': 'Firewall-Freigaben',
  'confluence.title.tickets': 'Tickets',

  // Second part of the labels on component, interface and firewall pages
  'confluence.label.component': 'komponente',
  'confluence.label.ifc': 'schnittstelle',
  'confluence.label.fw': 'firewall',

  // Headings
  'confluence.h.overview': 'Übersicht',
  'confluence.h.figures': 'Kennzahlen',
  'confluence.h.pages': 'Seiten',
  'confluence.h.elements': 'Elemente',
  'confluence.h.relations': 'Beziehungen',
  'confluence.h.crossings': 'Übergänge',
  'confluence.h.matrix': 'Zonenmatrix',
  'confluence.h.purpose': 'Zweck und Verantwortung',
  'confluence.h.conns': 'Verbindungen',
  'confluence.h.group': 'Objektgruppe',
  'confluence.h.adr': 'Architekturentscheidungen',
  'confluence.h.links': 'Weiterführende Dokumentation',
  'confluence.h.scenarios': 'Szenarien',
  'confluence.h.rules': 'Regeln',
  'confluence.h.groups': 'Objektgruppen',

  // Column headers and property names
  'confluence.col.project': 'Projekt',
  'confluence.col.env': 'Umgebung',
  'confluence.col.modelVersion': 'Modellversion',
  'confluence.col.zones': 'Netzwerkzonen',
  'confluence.col.components': 'Komponenten',
  'confluence.col.conns': 'Verbindungen',
  'confluence.col.ifcs': 'Schnittstellen',
  'confluence.col.fws': 'Firewalls',
  'confluence.col.fwRules': 'Firewall-Regeln',
  'confluence.col.amElement': 'ArchiMate-Element',
  'confluence.col.layer': 'Schicht',
  'confluence.col.count': 'Anzahl',
  'confluence.col.zone': 'Zone',
  'confluence.col.kind': 'Art',
  'confluence.col.prov': 'Anbieter',
  'confluence.col.net': 'Netz, Standort',
  'confluence.col.between': 'Zwischen',
  'confluence.col.and': 'und',
  'confluence.col.fwsOnRoute': 'Firewalls auf dem Weg',
  'confluence.col.component': 'Komponente',
  'confluence.col.type': 'Typ',
  'confluence.col.tech': 'Technologie',
  'confluence.col.owner': 'Verantwortlich',
  'confluence.col.crit': 'Kritikalität',
  'confluence.col.host': 'Laufzeitumgebung',
  'confluence.col.sla': 'Verfügbarkeit',
  'confluence.col.dir': 'Richtung',
  'confluence.col.peer': 'Gegenstelle',
  'confluence.col.proto': 'Protokoll',
  'confluence.col.clearance': 'Freigabe',
  'confluence.col.purpose': 'Zweck',
  'confluence.col.group': 'Gruppe',
  'confluence.col.addr': 'Adressen',
  'confluence.col.from': 'Von',
  'confluence.col.to': 'Nach',
  'confluence.col.ticket': 'Ticket',
  'confluence.col.other': 'Nachbarsystem',
  'confluence.col.ifc': 'Schnittstelle',
  'confluence.col.support': 'Support',
  'confluence.col.contract': 'Vertrag',
  'confluence.col.user': 'Benutzer',
  'confluence.col.perm': 'Berechtigung',
  'confluence.col.ours': 'Eigener Baustein',
  'confluence.col.since': 'Gültig seit',
  'confluence.col.fw': 'Firewall',
  'confluence.col.vendor': 'Hersteller',
  'confluence.col.mgmt': 'Verwaltung',
  'confluence.col.rules': 'Regeln',
  'confluence.col.nr': 'Nr.',
  'confluence.col.rule': 'Regel',
  'confluence.col.src': 'Quelle',
  'confluence.col.dst': 'Ziel',
  'confluence.col.svc': 'Dienst',
  'confluence.col.status': 'Status',
  'confluence.col.valid': 'Gültig',
  'confluence.col.title': 'Titel',
  'confluence.col.state': 'Stand',
  'confluence.col.date': 'Datum',
  'confluence.col.by': 'Antragsteller',

  // Shared values
  'confluence.dir.in': 'eingehend',
  'confluence.dir.out': 'ausgehend',
  'confluence.open': 'noch offen',
  'confluence.noZone': 'ohne Zone',
  'confluence.noZoneHeading': 'Ohne Zone',
  'confluence.noAddr': 'noch keine Adressen',
  'confluence.noDesc': 'Noch nicht beschrieben.',
  'confluence.date': '{d}.{m}.{y}',
  'confluence.foot': 'Erzeugt mit {app}. Änderungen gehören ins Modell: Der nächste Export überschreibt diese Seite.',

  // Root page
  'confluence.root.info': 'Diese Seiten erzeugt {app} aus dem Architekturmodell, Stand {date}. Änderungen gehören ins Modell: Der nächste Export überschreibt die Seiten.',
  'confluence.root.infoVersion': 'Diese Seiten erzeugt {app} aus dem Architekturmodell (Modell v{v}), Stand {date}. Änderungen gehören ins Modell: Der nächste Export überschreibt die Seiten.',
  'confluence.root.attached': 'Das Modell hängt als {file} an dieser Seite.',
  'confluence.root.crossing': '{link}, davon {n} über eine Firewall',
  'confluence.root.neighbors.one': '{link} zu {n} Nachbarsystem',
  'confluence.root.neighbors.other': '{link} zu {n} Nachbarsystemen',

  // Deployment view
  'confluence.deploy.note': 'Die Sicht entsteht aus dem Modell und wird nicht getrennt gepflegt. Die Notation lehnt sich an ArchiMate 3.2 an.',
  'confluence.deploy.svg': 'Blatt als SVG',
  'confluence.deploy.grouping': 'Grouping (Zone, Gruppe)',
  'confluence.deploy.composition': '{n} (Cluster, Namespaces)',

  // Network zones
  'confluence.zones.none': 'Noch keine Zonen.',
  'confluence.zones.noCrossings': 'Noch keine Übergänge zwischen Zonen.',
  'confluence.zones.matrixNote': 'Anzahl der Verbindungen von Zeile nach Spalte. Die Farbe zeigt den schlechtesten Freigabestatus im Feld.',
  'confluence.zones.fromTo': 'von \\ nach',

  // Components and connections
  'confluence.nodes.none': 'Noch keine Komponenten.',
  'confluence.node.noConns': 'Keine Verbindungen dokumentiert.',
  'confluence.conns.none': 'Noch keine Verbindungen.',
  'confluence.conns.noneAssigned': 'Noch keine Verbindungen zugeordnet.',

  // Interfaces
  'confluence.ifcs.note': 'Schnittstellen sind die Verbindungen zwischen dem System und seinen Nachbarsystemen. Der Vertrag steht auf der Seite der Schnittstelle.',
  'confluence.ifc.noContract': 'Für diese Schnittstelle gibt es noch keinen Vertrag.',

  // Firewall clearances
  'confluence.fws.none': 'Noch keine Firewalls.',
  'confluence.fws.note': 'Die Regeln entstehen aus den Verbindungen des Modells: je Verbindung eine Regel auf jeder Firewall, die auf ihrem Weg liegt.',
  'confluence.fws.csv': 'Regelwerk als CSV',
  'confluence.fw.extra': '(Zusatzregel ohne Verbindung im Modell)',
  'confluence.fw.noRules': 'Keine Regeln.',

  // File and folder names in the package
  'confluence.file.project': 'projekt',
  'confluence.file.overview': 'uebersicht',
  'confluence.file.context': 'kontext',
  'confluence.file.rules': 'firewall-regeln',
  'confluence.file.pages': 'seiten',
  'confluence.file.attachments': 'anhaenge',
  'confluence.file.page': 'seite',
  'confluence.file.readme': 'LIESMICH.txt',

  // Instructions file in the package. Folder names as in confluence.file.pages and confluence.file.attachments.
  'confluence.readme': `{title}
Confluence-Paket, erzeugt mit {generator} am {date}.

INHALT

  manifest.json           der Seitenbaum: Titel, Reihenfolge, Anhänge
  seiten/                 je Seite eine Datei im Speicherformat von Confluence
  anhaenge/               Diagramme, Projektdatei und Regelwerk
  confluence-upload.mjs   lädt alles nach Confluence

SEITENBAUM

{tree}

HOCHLADEN

Nötig sind Node.js ab Version 18 (https://nodejs.org) und ein Zugangstoken mit Schreibrecht im Bereich.
Das Archiv entpacken und in diesem Ordner aufrufen:

  Confluence Data Center oder Server, mit einem Personal Access Token:

    node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architektur"

  Confluence Cloud, mit E-Mail-Adresse und API-Token:

    node confluence-upload.mjs --url https://example.atlassian.net --space ARCH --parent "Architektur" --user name@example.com

Das Skript fragt nach dem Token. Ohne Rückfrage geht es mit der Umgebungsvariable CONFLUENCE_TOKEN.

  --space     Schlüssel des Bereichs
  --parent    Titel der Seite, unter der der Baum hängen soll. Ohne die Angabe liegt er auf der obersten Ebene des Bereichs.
  --dry-run   zeigt, was geschehen würde, und ändert nichts
  --adopt     überschreibt auch gleichnamige Seiten, die nicht aus {app} stammen

ERNEUT HOCHLADEN

Ein neues Paket mit denselben Angaben hochladen. Das Skript findet die Seiten über ihren Titel, überschreibt nur,
was sich geändert hat, und legt neue Seiten an. Seiten, deren Komponente, Firewall oder Schnittstelle es im Modell nicht mehr gibt,
löscht es nicht. Es nennt sie am Ende, damit jemand sie in Confluence prüft.

Jede erzeugte Seite trägt das Stichwort „{label}“. Daran erkennt das Skript, welche Seiten es überschreiben darf.
Änderungen, die jemand in Confluence an diesen Seiten vornimmt, gehen beim nächsten Hochladen verloren.

WENN ES NICHT KLAPPT

  401  Token oder Benutzer stimmen nicht. In der Cloud gehört --user dazu.
  403  Das Konto darf im Bereich keine Seiten anlegen oder ändern.
  404  Adresse oder Bereichsschlüssel stimmen nicht. Liegt Confluence unter einem Pfad, gehört er zur Adresse,
       zum Beispiel https://intranet.example.com/confluence.
  Zertifikatsfehler: Bei einer eigenen Zertifizierungsstelle deren Zertifikat mit NODE_EXTRA_CA_CERTS angeben.
`
};
