# The project file

A project is a JSON file with the extension `.archbluebook`, encoded in UTF-8. Every list is written with one entry per line, so that version control such as Git shows changes line by line. A complete example is in [examples/customer-portal.archbluebook](../examples/customer-portal.archbluebook), the same project in German in [examples/kundenportal.archbluebook](../examples/kundenportal.archbluebook).

The file contains only what a person entered. The routes of the connections, the firewall rules and their status are computed from it on load (see [ADR 0002](adr/0002-one-model-derived-views.md)). The same holds for the interfaces and the context diagram (see [ADR 0013](adr/0013-interfaces-as-connections-across-the-system-boundary.md)).

## Header

| Field | Meaning |
| --- | --- |
| `format` | always `"archbluebook"` |
| `version` | format version, currently `1`. The app rejects a version newer than the one it knows, with a message. |
| `meta` | `name`, `env` (environment), `modelVersion`, `ticketSystem`, `ticketUrl` (with `{id}` as the placeholder for the ticket number), `ticketPrefix`, `confluencePrefix` (prefix of the page titles in the Confluence export; empty means project name and environment) |

## Lists

| List | Entry | Fields |
| --- | --- | --- |
| `segments` | network segment that zones and subnets belong to | `id`, `name` |
| `junctions` | distribution node without components of its own, such as a transit hub | `id`, `name` |
| `areas` | area on the drawing | `id`, `kind` (`zone`, `subzone`, `group`, `cluster`, `ns`), `label`, `sub` (subtitle), `x`, `y`, `w`, `h`; for zones and subnets also `prov` (`onprem`, `dmz`, `intranet`, `inet`, `aws`, `azure`, `gcp`, `otc`, `other`), `seg` and optionally `inline` (subtitle next to the title); for subnets, groups and clusters optionally `role` |
| `nodes` | component | `id`, `name`, `tech`, `type` (component type from `src/core/catalog.js`), `ext` (`true`: neighboring system, not part of the system itself), `seg`, `x`, `y`, `owner`, `crit`, `desc`, `grp` (object group: `name` and `m` as a list of `[address, label]`), `doc` (`more`: paragraphs, `adr`: decisions, `links`: list of `[title, target]`) |
| `fws` | firewall or security group | `id`, `name`, `vendor`, `kind`, `mgmt`, `a`, `b` (labels of the two sides), `x`, `y`, `lbl` (position of the label), `shape` (`x`, `y`, `hub`: shape in the 3D view) |
| `transitions` | crossing between two segments or distribution nodes | `id`, `a`, `b`, `hops` (firewall ids and waypoints `[x, y]` in order from `a` to `b`), `sa`, `sb` (bend on the respective side as `{ax, bend}`, or `null` for automatic) |
| `conns` | connection between two components | `id`, `from`, `to`, `proto`, `port`, `purpose`, `status`, `ticket`; optionally `transport` (if not `tcp`), `valid` (expiry), `lane` (fixed lane next to parallel lines, otherwise automatic), `per` (deviating state per firewall: `{firewall id: {status, ticket}}`), `ifc` (interface contract, see below) |
| `extraRules` | rule that exists on a firewall but belongs to no connection | `id`, `fw`, `name`, `src`, `dst` (object groups as in `grp`), `svc`, `proto`, `action`, `ticket`, `status`, `valid`, `note` |
| `scenarios` | named flow | `id`, `label`, `conns` (ids of the connections) |

## Areas

Zone (`zone`) and subnet (`subzone`) are network segments: they carry `seg`, and a connection across their boundary needs a crossing. Group (`group`), cluster (`cluster`) and namespace (`ns`) only organize. A component inside them belongs to the network segment of the zone or subnet the area lies in.

`role` says what the area is called at a provider, for example `az-rg` for a resource group or `aws-vpc` for a VPC. The roles are defined as `ROLES` in `src/core/catalog.js`, and each one fits exactly one kind. An unknown or unsuitable role is dropped on load. Subnets (`az-subnet`, `aws-subnet`, `gcp-subnet`) are subnets, all other roles are groups or clusters.

Areas may be nested to any depth. They are drawn from large to small; the order in the file does not matter.

`tickets` is an object: the ticket number as the key, with `title`, `by`, `date` and optionally `state` and `url` beneath it.

## Interface contract

A connection where exactly one end is a neighboring system (`ext`) is an interface. Its contract is stored in `ifc` on the connection. If `ifc` is missing, there is no contract yet. Apart from `state`, a field is only written to the file when it is filled in.

| Field | Meaning |
| --- | --- |
| `state` | state: `draft`, `agreed`, `ended` |
| `since` | valid since, as text |
| `team`, `contact` | team and contact person at the partner. Without `team` the app shows the owner (`owner`) of the neighboring system. |
| `hours`, `channel`, `escalation` | support hours, support channel, escalation |
| `sla`, `latency`, `maint` | availability, response time, maintenance window |
| `rate`, `volume`, `limit` | requests, data volume, limit |
| `data`, `class` | content and format of the data, protection requirement |
| `auth` | authentication |
| `users` | technical users and their permissions as a list of `[user, permission]`. The same user may appear more than once. |
| `links` | references as a list of `[title, target]` |
| `note` | remark |

The heading of an interface is the purpose of the connection (`purpose`).

## Status of a clearance

`ok` (implemented), `pending` (requested), `missing` (ticket missing), `expired`, `undoc` (not documented, extra rules only). The status of a connection applies to every firewall on its route unless `per` says otherwise.

## What happens on load

- Missing fields get default values. If `ext` is missing on a component, the component types of the category `ext` (external, such as actor, external system, SaaS service) count as neighboring systems, all others as part of the system.
- In an interface contract, unknown fields and empty values are dropped.
- Entries with a duplicate or missing id and entries that refer to something unknown are skipped. The app reports how many there were.
- Coordinates are drawing units, the origin is at the top left, and `x` and `y` of a component denote its center.

## Changes to the format

New fields with a default value are possible without a new format version. Anything that would make old files read differently raises `version` and gets a conversion in `normalize()` in `src/core/project.js`.
