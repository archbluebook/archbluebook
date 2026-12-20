---
name: architecture-documentation
description: Create or update architecture documentation in ArchBluebook. Reads a codebase or infrastructure (Terraform, Kubernetes, Docker Compose, Helm, CI) and uses the MCP tools of ArchBluebook to create network zones, components, firewalls and connections from it, checks the picture and saves the project file and exports. Use for "create an architecture diagram", "update architecture docs", "deployment view", "document firewall clearances", „Architekturdiagramm erstellen“, „Architekturdokumentation aktualisieren“, „Deployment-Sicht“, „Firewall-Freigaben dokumentieren“.
---

# Architecture documentation with ArchBluebook

ArchBluebook keeps one model of zones, components, firewalls and connections. From it come the Canvas, the Interfaces with the Context diagram, the Deployment view, the Firewall clearances, the component pages and the 3D view. The tools of this MCP server change the project that is currently open in the desktop app. The user sees every change immediately and can undo it.

Write names and descriptions in the model in the language of the codebase or of the user's request. That need not be English.

## Terms

- **Zone**: a network with a boundary of its own, such as the internet, a DMZ, a data center, a VPC or a VNet. A **Subnet** is a separate network inside a zone. Both count for firewalls.
- **Group**, **Cluster** and **Namespace** only organize the drawing. They are not a network boundary. A group is an organizing area of the provider: subscription, account, region, resource group. It may lie around zones or inside a zone.
- The **role** (`role`) says what an area is called at the provider, such as `az-rg` for a resource group or `aws-subnet` for a subnet. It appears as a badge in the header of the area.
- **Component**: a running thing with an owner, such as a service, a database, a gateway, an actor. Its zone follows from its position.
- **Neighboring system**: a component that is not part of your own system (`external: true`), such as users, a partner, a SaaS service or another team's system.
- **Interface**: every connection between your own system and a neighboring system. `get_model` marks it with `interface`. It carries the **Interface contract** (`contract`): partner, support, availability, volumes, data, access.
- **Firewall**: stands between two zones and forms the **Crossing** between them. `get_model` lists crossings under `transitions`. A security group or a network policy is a firewall too.
- **Connection**: directed from the caller to the callee, with protocol and port. If it passes a firewall, ArchBluebook derives a **Rule** with a **Clearance** status there. Nobody creates rules by hand.

## Creating from scratch

1. **Read the sources.** First the infrastructure, then the code: Terraform, Bicep, CloudFormation, Kubernetes manifests, Helm values, Docker Compose, ingress and gateway rules, network policies, security groups, CI files, the README and existing ADRs. In the code, look for calls between services: base URLs, connection strings, queue and topic names, client libraries.
2. **Draw up a list before creating anything.** Zones with their network (CIDR, region), components per zone with technology and purpose, crossings between zones, connections with protocol and port. What the sources do not show is left out or goes into the final report as an open question. Invent nothing: no addresses, no ticket numbers, no owners.
3. **Call `get_model`.** If a project is already open that does not belong to the task, create an empty one with `new_project`. If there are unsaved changes, the app asks the user.
4. **Create in this order**, everything of one kind in one call:
   1. `add_areas`: from the outside in. First groups that enclose zones, then zones, after that subnets, groups, clusters and namespaces with `in`.
   2. `add_nodes`: components with `in`.
   3. `add_firewalls`: one firewall per crossing with `between`.
   4. `add_connections`. On interfaces, pass the contract along right away as `contract`, as far as the sources back it.
   5. `add_scenarios` for two to five important flows, such as "Sign-in" or "Order".
5. **Check.** Read `get_model` and fix every line under `issues`. Then look at `get_image` with `view: "canvas"`: does anything lie on top of something else, do lines cross zones needlessly, is a zone much too large or too small? Move or resize with `update` and look again. `view: "context"` shows the Context diagram: are all neighboring systems there, and only they?
6. **Save.** `save_project` with a path in the repository, the usual one is `docs/architecture.archbluebook`. The user confirms the location in the app's dialog. To also have the documentation as text in the repository: `export` with `format: "markdown"` and write the result to `docs/architecture.md`, images with `format: "svg"`.
7. **Report.** What was created, what stayed open, which connections have no clearance yet and which interfaces have no contract yet.

## Updating

1. If the project file is in the repository, call `open_project` with its absolute path. Otherwise the open project is the one to work on.
2. Read `get_model` and compare it with the sources: new, renamed and removed components, changed ports, new routes.
3. Change only the differences, with `update`, `add_…` and `remove`. Existing ids, positions, descriptions, tickets and status stay, otherwise manual work and clearances are lost. Do not delete anything just because it cannot be found in the code: ask.
4. Check and save as above. Raise the `modelVersion` in `update` with `kind: "project"`.

## Modeling

- One zone per network boundary, not per team or repository. Three to eight zones are typical.
- `prov` determines color and abbreviation: `inet`, `dmz`, `onprem`, `aws`, `azure`, `gcp`, `otc`, `other`.
- Keep `label` short ("AWS Production"), put the network into `sub` ("eu-central-1 · vpc-shop-prod 10.20.0.0/16").
- Users and foreign systems are components of type `actor` or `partner` in a zone with `prov: "inet"`. They count as neighboring systems by themselves, and so does `saas`.
- Mark what another team operates and your own system only uses (central IAM, ERP, a data warehouse) with `external: true`, whatever its type. What belongs to your own system gets `external: false`.
- The contract of an interface (`contract`) takes only what the sources back: rate limits and timeouts from the configuration, technical users and roles from IAM files, authentication from the code, references to existing specifications. Do not invent availability, support hours or contact persons. The state stays `draft`, `agreed` only if an agreement is documented. Do not enter passwords or keys, only where they are kept.
- One component per operated service. Replicas, pods and sidecars are not drawn individually.
- `name` about 17 characters at most, `tech` about 22 at most, otherwise the card cuts them off. Everything else belongs in `desc`.
- `desc` says in one to three sentences what the component is there for. `owner` and `addresses` only if the sources name them.
- Connections point from the caller to the target. `port` is the port of the target, `purpose` a short phrase ("write orders").
- New connections across a firewall have the status `missing`. Set `ok` only if the clearance is documented, and then with `ticket`.
- If many zones hang off one common point (transit gateway, hub VNet), create it with `add_areas` and `kind: "junction"`, and one crossing per zone with `add_firewalls` and `between: [zone, junction]`.

## Layout

- Without `x` and `y`, ArchBluebook places new areas, components and firewalls at a free spot by itself. That is usually enough. Areas grow when components no longer fit into them.
- Your own coordinates: the unit is one pixel at 100 %, the origin is at the top left. For areas, `x`, `y` is the top left corner, for components and firewalls the center. A component card is 156 × 44. Allow about 180 × 80 of room per component, plus 58 for the header in a zone.
- Traffic runs from left to right or from top to bottom: the internet on the outside, then the DMZ, then the inner networks. Leave a gap of about 120 between two zones, that is where the firewall stands.
- Moving an area takes its content along.

## Tools

| Tool | Purpose |
| --- | --- |
| `get_model` | The whole model with ids, positions, derived status and `issues` |
| `add_areas`, `add_nodes`, `add_firewalls`, `add_connections`, `add_scenarios` | Create, many at once |
| `update` | Change fields, move, resize, project details |
| `remove` | Delete |
| `undo` | Take back the last step. Every changing call is one step. |
| `get_image` | Look at the Canvas, the Context diagram, the Deployment view or the 3D view as PNG |
| `export` | Markdown, interfaces with contracts as Markdown, CSV of the firewall rules, ArchiMate, SVG or the project file as text. Headings and labels are in the language the app is set to. |
| `new_project`, `open_project`, `save_project` | Project file. The user confirms in the app. |

Wherever an id is required, the unique name works as well. Every changing call applies as a whole or not at all: on an error the model stays as it was. The reply names the new ids, under `notes` what the call changed beyond the elements it named (components that are now in another zone, connections with another route or status), and open points under `issues`.
