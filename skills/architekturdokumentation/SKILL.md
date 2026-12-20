---
name: architekturdokumentation
description: Architekturdokumentation in ArchBluebook neu erstellen oder aktualisieren. Liest eine Codebasis oder Infrastruktur (Terraform, Kubernetes, Docker Compose, Helm, CI) und legt daraus über die MCP-Werkzeuge von ArchBluebook Netzwerkzonen, Komponenten, Firewalls und Verbindungen an, prüft das Bild und sichert Projektdatei und Exporte. Verwenden bei „Architekturdiagramm erstellen“, „Architekturdokumentation aktualisieren“, „Deployment-Sicht“, „Firewall-Freigaben dokumentieren“, „architecture diagram“, „update architecture docs“.
---

# Architekturdokumentation mit ArchBluebook

ArchBluebook hält ein Modell aus Zonen, Komponenten, Firewalls und Verbindungen. Daraus entstehen Canvas, Schnittstellen mit Kontextdiagramm, Deployment View, Firewall-Freigaben, Komponentenseiten und 3D-Ansicht. Die Werkzeuge dieses MCP-Servers ändern das Projekt, das in der Desktop-App gerade offen ist. Der Mensch sieht jede Änderung sofort und kann sie rückgängig machen.

## Begriffe

- **Zone**: ein Netz mit eigener Grenze, etwa Internet, DMZ, Rechenzentrum, ein VPC oder VNet. Ein **Teilnetz** ist ein abgegrenztes Netz innerhalb einer Zone. Beide zählen für Firewalls.
- **Gruppe**, **Cluster** und **Namespace** gliedern nur die Zeichnung. Sie sind keine Netzgrenze. Eine Gruppe ist eine ordnende Fläche des Anbieters: Subscription, Account, Region, Resource Group. Sie darf um Zonen herum oder in einer Zone liegen.
- Die **Rolle** (`role`) sagt, wie eine Fläche beim Anbieter heißt, etwa `az-rg` für eine Resource Group oder `aws-subnet` für ein Subnet. Sie erscheint als Marke im Kopf der Fläche.
- **Komponente**: ein laufendes Ding mit Verantwortlichem, etwa ein Dienst, eine Datenbank, ein Gateway, ein Akteur. Die Zone ergibt sich aus der Lage.
- **Nachbarsystem**: eine Komponente, die nicht zum eigenen System gehört (`external: true`), etwa Nutzer, ein Partner, ein SaaS-Dienst oder das System eines anderen Teams.
- **Schnittstelle**: jede Verbindung zwischen dem eigenen System und einem Nachbarsystem. `get_model` kennzeichnet sie mit `interface`. Sie trägt den **Schnittstellenvertrag** (`contract`): Partner, Support, Verfügbarkeit, Mengen, Daten, Zugriff.
- **Firewall**: steht zwischen zwei Zonen und bildet deren Übergang. Auch eine Security Group oder Network Policy ist eine Firewall.
- **Verbindung**: gerichtet vom Aufrufer zum Aufgerufenen, mit Protokoll und Port. Führt sie über eine Firewall, leitet ArchBluebook dort eine Regel mit Freigabestatus ab. Regeln legt niemand von Hand an.

## Neu erstellen

1. **Quellen lesen.** Erst die Infrastruktur, dann der Code: Terraform, Bicep, CloudFormation, Kubernetes-Manifeste, Helm-Werte, Docker Compose, Ingress- und Gateway-Regeln, Network Policies, Security Groups, CI-Dateien, README und vorhandene ADRs. Im Code nach Aufrufen zwischen Diensten suchen: Basis-URLs, Verbindungszeichenketten, Queue- und Topic-Namen, Client-Bibliotheken.
2. **Liste aufstellen, bevor etwas angelegt wird.** Zonen mit Netz (CIDR, Region), Komponenten je Zone mit Technik und Zweck, Übergänge zwischen Zonen, Verbindungen mit Protokoll und Port. Was die Quellen nicht hergeben, bleibt weg oder kommt als offene Frage in den Abschlussbericht. Nichts erfinden: keine Adressen, keine Ticketnummern, keine Verantwortlichen.
3. **`get_model` aufrufen.** Ist schon ein Projekt offen, das nicht zur Aufgabe gehört, mit `new_project` ein leeres anlegen. Bei ungespeicherten Änderungen fragt die App den Menschen.
4. **In dieser Reihenfolge anlegen**, jeweils alles einer Art in einem Aufruf:
   1. `add_areas`: von außen nach innen. Erst Gruppen, die Zonen umschließen, dann Zonen, danach Teilnetze, Gruppen, Cluster und Namespaces mit `in`.
   2. `add_nodes`: Komponenten mit `in`.
   3. `add_firewalls`: je Übergang eine Firewall mit `between`.
   4. `add_connections`. An Schnittstellen den Vertrag gleich als `contract` mitgeben, soweit die Quellen ihn belegen.
   5. `add_scenarios` für zwei bis fünf wichtige Abläufe, etwa „Anmeldung“ oder „Bestellung“.
5. **Prüfen.** `get_model` lesen und jede Zeile unter `issues` beheben. Danach `get_image` mit `view: "canvas"` ansehen: Liegt etwas übereinander, kreuzen Leitungen unnötig Zonen, ist eine Zone viel zu groß oder zu klein? Mit `update` verschieben oder Größe ändern und noch einmal ansehen. `view: "context"` zeigt das Kontextdiagramm: Stehen dort alle Nachbarsysteme, und nur sie?
6. **Sichern.** `save_project` mit einem Pfad im Repository, üblich ist `docs/architektur.archbluebook`. Den Speicherort bestätigt der Mensch im Dialog der App. Wer die Dokumentation auch als Text im Repository will: `export` mit `format: "markdown"` und das Ergebnis nach `docs/architektur.md` schreiben, Bilder mit `format: "svg"`.
7. **Berichten.** Was angelegt ist, was offen blieb, welche Verbindungen noch keine Freigabe und welche Schnittstellen noch keinen Vertrag haben.

## Aktualisieren

1. Liegt die Projektdatei im Repository, `open_project` mit ihrem absoluten Pfad. Sonst gilt das offene Projekt.
2. `get_model` lesen und mit den Quellen vergleichen: neue, umbenannte, entfernte Komponenten, geänderte Ports, neue Wege.
3. Nur die Unterschiede ändern, mit `update`, `add_…` und `remove`. Bestehende Kennungen, Lage, Beschreibungen, Tickets und Status bleiben, sonst gehen Handarbeit und Freigaben verloren. Nichts löschen, nur weil es im Code nicht zu finden ist: nachfragen.
4. Prüfen und sichern wie oben. In `update` mit `kind: "project"` die `modelVersion` heben.

## Modellieren

- Eine Zone je Netzgrenze, nicht je Team oder Repository. Typisch sind drei bis acht Zonen.
- `prov` bestimmt Farbe und Kürzel: `inet`, `dmz`, `onprem`, `aws`, `azure`, `gcp`, `otc`, `other`.
- `label` kurz („AWS Produktion“), das Netz in `sub` („eu-central-1 · vpc-shop-prod 10.20.0.0/16“).
- Nutzer und fremde Systeme sind Komponenten vom Typ `actor` oder `partner` in einer Zone mit `prov: "inet"`. Sie gelten von selbst als Nachbarsysteme, ebenso `saas`.
- Was ein anderes Team betreibt und das eigene System nur nutzt (zentrales IAM, ERP, ein Data Warehouse), mit `external: true` kennzeichnen, gleich welchen Typs. Was zum eigenen System gehört, bekommt `external: false`.
- Der Vertrag einer Schnittstelle (`contract`) nimmt nur auf, was die Quellen belegen: Rate-Limits und Timeouts aus der Konfiguration, technische Benutzer und Rollen aus IAM-Dateien, Authentifizierung aus dem Code, Verweise auf vorhandene Spezifikationen. Verfügbarkeit, Supportzeiten und Ansprechpersonen nicht erfinden. Der Stand bleibt `draft`, `agreed` nur, wenn eine Vereinbarung belegt ist. Keine Kennwörter oder Schlüssel eintragen, nur wo sie liegen.
- Eine Komponente je betriebenem Dienst. Replikate, Pods und Sidecars werden nicht einzeln gezeichnet.
- `name` höchstens etwa 17 Zeichen, `tech` höchstens etwa 22, sonst schneidet die Karte ab. Alles Weitere gehört in `desc`.
- `desc` sagt in ein bis drei Sätzen, wozu es die Komponente gibt. `owner` und `addresses` nur, wenn die Quellen sie nennen.
- Verbindungen zeigen vom Aufrufer zum Ziel. `port` ist der Port des Ziels, `purpose` ein kurzer Satzteil („Bestellungen schreiben“).
- Neue Verbindungen über eine Firewall haben den Status `missing`. `ok` nur setzen, wenn die Freigabe belegt ist, und dann mit `ticket`.
- Hängen viele Zonen an einem gemeinsamen Punkt (Transit Gateway, Hub-VNet), diesen mit `add_areas` und `kind: "junction"` anlegen und je Zone einen Übergang mit `add_firewalls` und `between: [Zone, Verteilerknoten]`.

## Anordnen

- Ohne `x` und `y` setzt ArchBluebook neue Flächen, Komponenten und Firewalls selbst an eine freie Stelle. Das reicht meist. Flächen wachsen mit, wenn Komponenten nicht mehr hineinpassen.
- Eigene Koordinaten: Einheit ist ein Bildpunkt bei 100 %, Ursprung links oben. Bei Flächen ist `x`, `y` die linke obere Ecke, bei Komponenten und Firewalls die Mitte. Eine Komponentenkarte ist 156 × 44 groß. Je Komponente etwa 180 × 80 Platz rechnen, dazu 58 Kopf in einer Zone.
- Der Verkehr läuft von links nach rechts oder von oben nach unten: außen das Internet, dann DMZ, dann die inneren Netze. Zwischen zwei Zonen etwa 120 Abstand lassen, dort steht die Firewall.
- Eine Fläche zu verschieben nimmt ihren Inhalt mit.

## Werkzeuge

| Werkzeug | Zweck |
| --- | --- |
| `get_model` | Das ganze Modell mit Kennungen, Lage, abgeleitetem Status und `issues` |
| `add_areas`, `add_nodes`, `add_firewalls`, `add_connections`, `add_scenarios` | Anlegen, viele auf einmal |
| `update` | Felder ändern, verschieben, Größe ändern, Projektangaben |
| `remove` | Löschen |
| `undo` | Den letzten Schritt zurücknehmen. Jeder ändernde Aufruf ist ein Schritt. |
| `get_image` | Canvas, Kontextdiagramm, Deployment View oder 3D-Ansicht als PNG ansehen |
| `export` | Markdown, Schnittstellen mit Verträgen als Markdown, CSV der Firewall-Regeln, ArchiMate, SVG oder die Projektdatei als Text |
| `new_project`, `open_project`, `save_project` | Projektdatei. Der Mensch bestätigt in der App. |

Wo eine Kennung verlangt ist, geht auch der eindeutige Name. Jeder ändernde Aufruf gilt ganz oder gar nicht: Bei einem Fehler bleibt das Modell, wie es war. Die Antwort nennt die neuen Kennungen, Hinweise der App unter `notes` und offene Punkte unter `issues`.
