<p align="center">
  <img src="public/logo.svg" width="76" alt="">
</p>

<h1 align="center">ArchBluebook</h1>

<p align="center">
  <b>Architecture documentation for systems that span several networks.</b><br>
  One model, six views: from the canvas down to the single firewall rule.
</p>

<p align="center">
  <a href="https://github.com/archbluebook/archbluebook/actions/workflows/ci.yml"><img src="https://github.com/archbluebook/archbluebook/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2F5BEA" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20browser-2F5BEA" alt="Windows, macOS, Linux, browser">
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/contributions-welcome-2F5BEA" alt="Contributions welcome"></a>
</p>

![Canvas with the sample project "Customer portal"](docs/screenshot-canvas.png)

The user interface is available in English and German. It follows the language of your system and can be switched in the menu under "Language …".

## Why

The architecture diagram lives in a drawing tool, the firewall clearances in a spreadsheet, the interface contracts in a wiki. Three changes later, nothing matches anymore.

ArchBluebook keeps a single model instead. You draw zones, place components in them and connect them. The tool derives everything else: which firewalls a connection passes, which rules are needed there, which of them have a ticket and which do not.

- **One model instead of six documents.** Every view shows the same state.
- **Offline.** No account, no telemetry, no outbound connection.
- **One file.** The project is a JSON file with one entry per line, readable in a Git diff.
- **Open to AI tools.** Claude Code, Codex and others build the model from a codebase over MCP.

## Views

**Canvas** (above). Zones, subnets, groups, clusters and namespaces as areas, nested to any depth. Around 300 components with search for Azure, AWS, Google Cloud, Kubernetes and common products, firewalls as crossings between zones, scenarios for highlighting.

| | |
| --- | --- |
| **Interfaces.** A context diagram with the neighboring systems, and a contract per interface: partner, support, availability, volumes, technical users. | **Firewall clearances.** One rule per connection and firewall on its route, with source, destination, service, status and ticket. Plus object groups, zone matrix and ticket list. |
| ![Interfaces](docs/screenshot-interfaces.png) | ![Firewall clearances](docs/screenshot-firewall.png) |
| **Deployment view.** A sheet with title block and legend, modeled on ArchiMate 3.2. | **3D view.** The same data in space, freely rotatable, with animated data flows. |
| ![Deployment view](docs/screenshot-deployment.png) | ![3D view](docs/screenshot-3d.png) |

**Components.** One page per component: purpose, operations, connections, decisions, links to runbook, repository and dashboard.

![Components](docs/screenshot-components.png)

**Export.** SVG and PNG per view, the rule base as CSV, documentation and interface contracts as Markdown, a Confluence package, an ArchiMate exchange file (experimental), print or PDF.

## Getting started

You need Node.js 22.12 or later.

**Try it in the browser:**

```bash
git clone https://github.com/archbluebook/archbluebook.git
cd archbluebook
npm ci
npm run dev
```

The UI then runs at <http://localhost:5173> and opens the sample project "Customer portal" ("Kundenportal" in German).

**Build the desktop app:**

```bash
npm run dist
```

The packages for your operating system end up in `release/`: DMG and ZIP for macOS, installer and portable EXE for Windows, AppImage and tar.gz for Linux. Ready-made packages will appear under [Releases](https://github.com/archbluebook/archbluebook/releases) once the first version is published.

The packages are not signed, so macOS and Windows warn on first launch. On macOS, right-click the app and choose "Open"; on Windows, choose "More info" and "Run anyway".

## Usage in brief

1. Drag a zone from "Structure" on the left onto the drawing surface and size it with the handles.
2. Drop components from a palette into it. The zone follows from the position.
3. Drag from the blue dot of a component to connect it to another one.
4. Place a firewall between two zones. Connections between the zones then run through it and get a rule there.
5. Maintain status and ticket per rule in the tab "Firewall clearances".

| Key | Effect |
| --- | --- |
| `V`, `H`, `C` | select, pan, connect |
| `Del` | delete selection |
| `Ctrl+D` | duplicate component |
| Arrow keys | move selection |
| `Ctrl+Z`, `Ctrl+Y` | undo, redo |
| `Ctrl+S`, `Ctrl+O` | save, open |

On the Mac, `Cmd` takes the place of `Ctrl`. The structure of the project file is described in [docs/file-format.md](docs/file-format.md), and an example is in [examples/](examples/).

## Working with AI tools

The desktop app starts an MCP server that is reachable only on your own machine (`http://127.0.0.1:47821/mcp`) and requires an access token. "MCP connection …" in the "File" menu shows the ready-made setup to copy, for Claude Code, Codex and as JSON for other tools. The server can also be switched off there.

After that, one sentence in the AI tool is enough while ArchBluebook is open:

> Here is my codebase. Create an architecture diagram for it in ArchBluebook.

The tool reads infrastructure and code, creates zones, components, firewalls and connections, marks neighboring systems, fills in the interface contracts with what the sources support, looks at the canvas as an image and corrects it. Every change appears in the window immediately. One call is one undo step. The tool opens and saves files only after you have agreed in the app.

How it proceeds is described in the skill [architecture-documentation](skills/architecture-documentation/SKILL.md). The server ships it: Claude Code from version 2.1.331 shows it as `/archbluebook:architecture-documentation`, other tools get it through the `guide` tool and the prompts `create-architecture` and `update-architecture`. The dialog also saves it as a file, for example to `~/.claude/skills/architecture-documentation/SKILL.md`. The server and the skill speak English whatever the language of the user interface; the AI tool still answers in your language and names things in the model in the language of your codebase.

| Tool | Purpose |
| --- | --- |
| `guide` | read the procedure and rules |
| `get_model` | read the model with ids, status and open items |
| `add_areas`, `add_nodes`, `add_firewalls`, `add_connections`, `add_scenarios` | create, many at once, optionally without coordinates |
| `update`, `remove`, `undo` | change, move, delete, take back |
| `get_image`, `export` | a view as PNG, exports as text |
| `new_project`, `open_project`, `save_project` | project file, with a confirmation prompt in the app |

Why the server is built this way and what it protects is explained in [ADR 0012](docs/adr/0012-mcp-server-in-the-desktop-app.md).

## Publishing to Confluence

"Export › Confluence package" writes a ZIP archive. It contains all pages in Confluence storage format, the diagrams and a script that creates a page tree from them:

```
Customer portal, Production – Architecture   overview diagram, key figures
├─ … – Deployment view                        the sheet as image and SVG
├─ … – Network zones                          zones, crossings, zone matrix
├─ … – Components                             index, with one page per component below
├─ … – Connections                            all connections with route and clearance, scenarios
├─ … – Interfaces                             context diagram and index, with one page per interface and its contract below
└─ … – Firewall clearances                    overview, with one page per firewall and the tickets below
```

Unpack the archive and run this in the folder, with Node.js 18 or later:

```bash
node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architecture"
```

The script asks for the token. For Confluence Cloud, add `--user` with your email address. A new package is uploaded the same way: only what changed in the model is changed, and only pages that come from ArchBluebook. `--dry-run` shows beforehand what would happen. The package is written in the language of the user interface, and the script speaks that language too (`--lang de|en` overrides it). Page titles are part of that: a page tree published in one language and uploaded again in the other gets new section pages next to the old ones, so stay with one language per tree. The details are in `README.txt` (`LIESMICH.txt` in a German package) in the archive, the reasons in [ADR 0011](docs/adr/0011-confluence-export-as-a-package.md).

## Development

| Command | Effect |
| --- | --- |
| `npm run dev` | UI in the browser, <http://localhost:5173> |
| `npm run desktop:dev` | desktop app on the dev server, changes appear immediately |
| `npm test` | tests for model, routing, rules, actions and exports |
| `npm run build` | build the UI into `dist/` |
| `npm run smoke` | start the desktop app invisibly and check UI, file access and MCP server |
| `npm run check` | tests and smoke test in sequence |
| `npm run dist` | build packages for your operating system |
| `npm run example` | write `examples/customer-portal.archbluebook` and `examples/kundenportal.archbluebook` from the built-in samples |
| `npm run icon` | generate `build/icon.png` from `public/logo.svg` |
| `npm run release -- 0.2.0` | prepare a version: check, bump the number, create commit and tag |

The UI works without a framework; the domain logic in `src/core/` runs without a DOM and is tested. The structure of the code and the rules for changes are in [AGENTS.md](AGENTS.md), the reasons for the major decisions in [docs/adr](docs/adr/README.md).

## Status and limitations

Version 0.1.0, an early release. What changes is recorded in the [changelog](CHANGELOG.md).

- The Confluence export is tested against a mock Confluence, not yet against a real Cloud or Data Center instance. Use `--dry-run` and a test space before the first upload.
- The deployment view is modeled on ArchiMate 3.2 but has not been checked against the standard. TOGAF itself does not prescribe a notation.
- The ArchiMate export contains elements and relationships without diagrams and has not been verified against any other tool.
- No import from other tools, no collaborative editing, one project per window.
- The packages are not signed and do not update themselves.

## Contributing

Bug reports, ideas and pull requests are welcome.

- Report a bug or an idea as an [issue](https://github.com/archbluebook/archbluebook/issues/new/choose).
- How to set up, check and prepare a pull request is described in [CONTRIBUTING.md](CONTRIBUTING.md).
- The [code of conduct](CODE_OF_CONDUCT.md) applies to all interaction.
- Please report security vulnerabilities confidentially, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The bundled fonts and the runtime are under their own licenses, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
