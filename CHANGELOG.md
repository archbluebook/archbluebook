# Changelog

All notable changes to ArchBluebook. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the version numbers follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The user interface in English and German. It follows the language of the system and can be switched in the menu under "Language …" without a restart. Exports, images and the Confluence package follow the language; the Confluence upload script speaks both and takes `--lang`. See [ADR 0016](docs/adr/0016-bilingual-user-interface.md).
- An English sample project "Customer portal" next to the German "Kundenportal", also as `examples/customer-portal.archbluebook`.
- For going public: code of conduct, templates for bug reports, ideas and pull requests, monthly dependency updates, README with images of all views.
- Groups as a new area that organizes without being a network of its own. They make it possible to model cloud structures and nest them to any depth: subscription, resource group, VNet, subnet, AKS cluster and namespace in Azure, account, region, availability zone, VPC, subnet, EKS and ECS in AWS, folder, project, region, VPC, subnet and GKE in Google Cloud. The role is shown as a badge in the header of the area.
- Around 300 components in the palette, organized by domain: the common services of Azure, AWS and Google Cloud (such as Event Hubs, Databricks, Key Vault, Lambda, BigQuery), Kubernetes and widespread products such as Kafka, Snowflake or Keycloak.
- Search across all components of the palette.
- 23 new component types with their own icon, among them serverless function, event streaming, data warehouse, data platform, cache, secrets, DNS, CDN, VPN, AI service and CI/CD.
- Zone "Intranet".
- Firewall stencils of the clouds: Network Security Group, Azure Firewall, Security Group, Network ACL, VPC firewall rules, NetworkPolicy.
- Canvas with zones, subnets, clusters, namespaces, components, firewalls and connections: create, move, resize, connect, delete.
- Firewall clearances: rules derived from connections and crossings with status and ticket per firewall, object groups, extra rules, zone matrix, ticket list.
- Deployment view as a sheet with title block and legend, modeled on ArchiMate 3.2.
- Component pages with purpose, operations, interfaces, decisions and links.
- 3D view with free rotation and animated data flows.
- Project file `.archbluebook` (JSON, one entry per line), open, save, autosave.
- Undo and redo for all changes to the model.
- Export as SVG, PNG, CSV, Markdown and ArchiMate exchange file (experimental), print.
- Desktop app for Windows, macOS and Linux with native menu and file association.
- View "Schnittstellen" (interfaces): a context diagram shows the system with its neighboring systems, one edge per interface with purpose and technology. An index lists all interfaces as a table.
- Interface contract per edge: partner, support, availability, volumes, data, technical users with permissions and references. The state (contract missing, draft, agreed, ended) is shown in the diagram and in the index.
- Components can be marked as a neighboring system in the canvas. Every connection between the system and a neighboring system counts as an interface.
- Export "Schnittstellen als Markdown" (interfaces as Markdown), the context diagram as SVG and PNG. When the view is printed, all contracts follow the diagram.
- The Confluence package contains the page "Schnittstellen" with context diagram and index, and below it one page per interface with its contract.
- The MCP server knows the interfaces: AI tools mark neighboring systems (`external`), write interface contracts (`contract`), see the context diagram as an image and export the contracts as Markdown.
- MCP server in the desktop app: AI tools such as Claude Code or Codex read and change the open project through 15 tools, lay things out themselves without coordinates, also create groups with a role (subscription, resource group, VPC) and see the result as an image. Address and setup are under "MCP-Verbindung …".
- Skill "architecture-documentation" that the MCP server ships: create architecture documentation from a codebase or bring it up to date.
- Export as a Confluence package: a ZIP archive with the page tree (overview, deployment view, network zones, one page per component and per firewall, connections, tickets), the diagrams and a script that creates the pages in Confluence Cloud or Data Center and updates them later.

### Changed

- Documentation, code comments and test titles are now in English, see [ADR 0015](docs/adr/0015-documentation-and-comments-in-english.md).
- The MCP server speaks English only: tool descriptions, replies and the skill. The skill is now called `architecture-documentation`, the prompts `create-architecture` and `update-architecture` with the argument `scope`; the label position of a firewall is given as `below`, `above`, `right` or `left`. The notes in a reply are now derived from the model: which components changed zone, which connections changed route or status.
- In the English interface dates are written as `2026-12-19`; German keeps `19.12.2026`.
- The license is now MIT instead of Apache 2.0, see [ADR 0014](docs/adr/0014-mit-license-and-open-core.md).
- Calmer UI: no type below 12 px, section labels without all caps, uniform spacing and radii.
- Sidebars show only the essentials. Rarely used items such as object group, appearance, scenarios and zone list are in collapsible sections.
- Usage hints are in the dialog "Bedienung" (usage) behind the question mark in the toolbar instead of permanently in the sidebars.
- Palette as a list with a select box for the stencil set, toolbar as icon buttons, color scheme in the menu.
- Firewall clearances: the detail column only appears once a rule or a ticket is selected.
- The table on the component page is called "Verbindungen" (connections) instead of "Schnittstellen" (interfaces). Interfaces are now only the connections across the system boundary.
- The keyboard shortcuts of the views have shifted by one: "Schnittstellen" is on 2, the 3D view on 6.
- The sample "Kundenportal" marks nine neighboring systems and contains seven interface contracts.
- The legend in the canvas only appears with the first connection or firewall, keeps more distance from the drawing and names only what occurs in the drawing.
- Areas are stacked by size. An area can therefore always be clicked, even if the enclosing one was created later.
- New zones are larger (480 × 340).
