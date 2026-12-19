# Die Projektdatei

Ein Projekt ist eine JSON-Datei mit der Endung `.archbluebook`, kodiert in UTF-8. Jede Liste steht mit einem Eintrag je Zeile in der Datei, damit eine Versionsverwaltung wie Git Änderungen zeilenweise zeigt. Ein vollständiges Beispiel liegt in [examples/kundenportal.archbluebook](../examples/kundenportal.archbluebook).

In der Datei steht nur, was ein Mensch eingegeben hat. Wege der Verbindungen, Firewall-Regeln und ihr Status werden beim Laden daraus berechnet (siehe [ADR 0002](adr/0002-ein-modell-abgeleitete-sichten.md)).

## Kopf

| Feld | Bedeutung |
| --- | --- |
| `format` | immer `"archbluebook"` |
| `version` | Formatversion, zurzeit `1`. Eine neuere Version als die App kennt, lehnt sie mit einem Hinweis ab. |
| `meta` | `name`, `env` (Umgebung), `modelVersion`, `ticketSystem`, `ticketUrl` (mit `{id}` als Platzhalter für die Ticketnummer), `ticketPrefix`, `confluencePrefix` (Vorsatz der Seitentitel im Confluence-Export, leer heißt Projektname und Umgebung) |

## Listen

| Liste | Eintrag | Felder |
| --- | --- | --- |
| `segments` | Netzsegment, zu dem Zonen und Teilnetze gehören | `id`, `name` |
| `junctions` | Verteilerknoten ohne eigene Komponenten, etwa ein Transit-Hub | `id`, `name` |
| `areas` | Fläche auf der Zeichnung | `id`, `kind` (`zone`, `subzone`, `group`, `cluster`, `ns`), `label`, `sub` (Unterzeile), `x`, `y`, `w`, `h`; bei Zone und Teilnetz zusätzlich `prov` (`onprem`, `dmz`, `intranet`, `inet`, `aws`, `azure`, `gcp`, `otc`, `other`), `seg` und wahlweise `inline` (Unterzeile neben dem Titel); bei Teilnetz, Gruppe und Cluster wahlweise `role` |
| `nodes` | Komponente | `id`, `name`, `tech`, `type` (Bausteintyp aus `src/core/catalog.js`), `seg`, `x`, `y`, `owner`, `crit`, `desc`, `grp` (Objektgruppe: `name` und `m` als Liste von `[Adresse, Bezeichnung]`), `doc` (`more`: Absätze, `adr`: Entscheidungen, `links`: Liste von `[Titel, Ziel]`) |
| `fws` | Firewall oder Security Group | `id`, `name`, `vendor`, `kind`, `mgmt`, `a`, `b` (Beschriftung der beiden Seiten), `x`, `y`, `lbl` (Lage der Beschriftung), `shape` (`x`, `y`, `hub`: Form in der 3D-Ansicht) |
| `transitions` | Übergang zwischen zwei Segmenten oder Verteilerknoten | `id`, `a`, `b`, `hops` (Firewall-Kennungen und Stützpunkte `[x, y]` in Reihenfolge von `a` nach `b`), `sa`, `sb` (Knick an der jeweiligen Seite als `{ax, bend}` oder `null` für automatisch) |
| `conns` | Verbindung zwischen zwei Komponenten | `id`, `from`, `to`, `proto`, `port`, `purpose`, `status`, `ticket`; wahlweise `transport` (wenn nicht `tcp`), `valid` (Befristung), `lane` (feste Fahrspur neben parallelen Leitungen, sonst automatisch), `per` (abweichender Stand je Firewall: `{Firewall-Kennung: {status, ticket}}`) |
| `extraRules` | Regel, die auf einer Firewall steht, aber zu keiner Verbindung gehört | `id`, `fw`, `name`, `src`, `dst` (Objektgruppen wie bei `grp`), `svc`, `proto`, `action`, `ticket`, `status`, `valid`, `note` |
| `scenarios` | benannter Ablauf | `id`, `label`, `conns` (Kennungen der Verbindungen) |

## Flächen

Zone (`zone`) und Teilnetz (`subzone`) sind Netzsegmente: Sie tragen `seg`, und eine Verbindung über ihre Grenze braucht einen Übergang. Gruppe (`group`), Cluster (`cluster`) und Namespace (`ns`) ordnen nur. Ein Baustein darin gehört zum Netzsegment der Zone oder des Teilnetzes, in dem die Fläche liegt.

`role` sagt, wie die Fläche bei einem Anbieter heißt, etwa `az-rg` für eine Resource Group oder `aws-vpc` für eine VPC. Die Rollen stehen als `ROLES` in `src/core/catalog.js`, jede passt zu genau einer Art. Eine unbekannte oder unpassende Rolle fällt beim Laden weg. Subnetze (`az-subnet`, `aws-subnet`, `gcp-subnet`) sind Teilnetze, alle übrigen Rollen Gruppen oder Cluster.

Flächen dürfen beliebig ineinanderliegen. Gezeichnet wird von groß nach klein, die Reihenfolge in der Datei spielt dafür keine Rolle.

`tickets` ist ein Objekt: Ticketnummer als Schlüssel, darunter `title`, `by`, `date` und wahlweise `state` und `url`.

## Status einer Freigabe

`ok` (umgesetzt), `pending` (beantragt), `missing` (Ticket fehlt), `expired` (abgelaufen), `undoc` (nicht dokumentiert, nur bei Zusatzregeln). Der Status einer Verbindung gilt für jede Firewall auf ihrem Weg, solange `per` nichts anderes sagt.

## Was beim Laden passiert

- Fehlende Felder bekommen Vorgabewerte.
- Einträge mit doppelter oder fehlender Kennung und Einträge, die auf etwas Unbekanntes verweisen, werden übersprungen. Die App meldet, wie viele es waren.
- Koordinaten sind Zeichnungseinheiten, der Ursprung liegt links oben, `x` und `y` einer Komponente bezeichnen ihre Mitte.

## Änderungen am Format

Neue Felder mit Vorgabewert sind ohne neue Formatversion möglich. Alles, was alte Dateien anders lesen würde, hebt `version` und bekommt eine Umwandlung in `normalize()` in `src/core/project.js`.
