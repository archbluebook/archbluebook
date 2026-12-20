# AGENTS.md

Instructions for AI agents and people working on ArchBluebook. This file describes how the code is organized, which rules apply and how to check a change.

## What the project is

ArchBluebook documents the architecture of enterprise systems across several networks. One model (zones, components, firewalls, connections) feeds six views: canvas, interfaces, deployment view, firewall clearances, components, 3D view. The UI is a web application without a framework, the desktop app an Electron shell around it. The desktop app ships an MCP server through which AI tools read and change the open project.

The project is open source under the MIT license and has no commercial purpose for now.

## Commands

```bash
npm ci                 # install dependencies
npm run dev            # UI in the browser, http://localhost:5173
npm test               # tests (vitest, run in Node without a browser)
npm run build          # build the UI into dist/
npm run smoke          # start the desktop app invisibly and check it, result as JSON, exit code 0 or 1
npm run desktop:dev    # desktop app on the dev server
npm run dist           # packages for your own operating system
```

Before finishing any change: `npm test` and `npm run build`. For changes to `electron/`, to file access or to the MCP interface also run `npm run smoke`.

## Structure

```
index.html             app skeleton with the Content Security Policy
src/main.js            entry point: header, commands (file, export, undo), wiring
src/core/              domain logic, runs without a DOM and is tested
  brand.js             name, id and file extension of the tool
  i18n.js              language layer: tr(), trn(), current language
  catalog.js           component types, providers, area kinds and their roles, status values
  palette.js           stencils of the palette: components, areas and firewalls per set, search
  icons.js             our own line icons on a 24 px grid
  project.js           project file: empty project, validate and fill in, read, write
  routing.js           routing of the connections, derived firewall rules, status
  interfaces.js        interfaces across the system boundary, structure of the contract, layout in the context diagram
  state.js             model M, derived data R and D, UI state S, events
  actions.js           all changes to the model, undo, unsaved changes
  exporters.js         CSV, Markdown, ArchiMate XML
  mcp.js               MCP interface: tools for AI agents and the replies to JSON-RPC messages
  confluence.js        Confluence export: page tree in storage format, package with table of contents
  zip.js               ZIP archive without compression
src/views/             one module per view, plus ui.js (dialogs, menus, form fields) and image.js (SVG, PNG)
src/platform/io.js     file access: in the browser through its dialogs, in the desktop app through window.desktop
src/styles/            app.css (base styling), editor.css (forms, dialogs, print)
src/i18n/              the texts of the UI, one table per area and language
src/data/              the built-in sample: sample.json (German), sample.en.json (English)
electron/main.cjs      main process: window, menu, file dialogs, protocol app://, MCP server (HTTP on 127.0.0.1)
electron/preload.cjs   the bridge window.desktop
electron/i18n.cjs      texts of the main process: menu, dialogs
skills/                the skill "architecture-documentation" that the MCP server ships
scripts/               dev start, icon, example file, release, upload script for Confluence
tests/                 vitest
docs/adr/              architecture decisions
docs/file-format.md    structure of the project file
docs/screenshot-*.png  images of the views for the README
.github/               workflows (CI, release, Pages), templates for issues and pull requests, Dependabot
mockup/                the original prototype as a design reference, not part of the build
```

## How the data flows

- `M` is the project as it is stored in the file. `R` (route per connection) and `D.rules` (firewall rules) are recomputed from `M` on every change. `S` is UI state such as selection and zoom.
- A change works like this: a view calls a function from `actions.js`, which changes `M` and calls `commit()`. `commit()` recomputes `R` and `D`, creates an undo step and emits `change`. `main.js` then redraws the visible view.
- Form fields carry `data-o`, `data-id`, `data-p`. A central `change` handler in `main.js` writes them back through `act.setField`. Buttons carry `data-act`, `data-cmd` or `data-go`.
- A call over MCP works like this: `electron/main.cjs` checks address and access token and passes the message to the UI. `main.js` hands it to `createMcp()` from `src/core/mcp.js`. A tool calls functions from `actions.js` inside `act.batch()`, which turns them into one undo step.
- Views build HTML or SVG as text and set it with `innerHTML`. Everything that comes from the model goes through `esc()` on the way.

## Rules

1. **Only `actions.js` changes the model.** Views and `main.js` never write to `M` directly. Every action ends with `commit()`, otherwise the undo step and the recomputation are missing.
2. **Derived data is not stored.** Routes, rules and status are never in the project file. A rule results from a connection times a firewall on its route. Deviations per firewall are in `conn.per`. Interfaces are derived as well: connections where exactly one end is a neighboring system (`node.ext`). Only their contract is stored, in `conn.ifc`. A new contract field belongs in `IFC_SECTIONS`; the form, the read view, the validation on load and the Markdown export follow from it.
3. **Whoever changes position or topology preserves the clearances.** Call `clearancesBefore()` (or `dragStart()`) before the change and `keepClearances()` (or `dragEnd()`) after it. Firewalls that stay on the route keep status and ticket, new ones need a clearance.
4. **`src/core/` stays free of the DOM.** The tests run in Node. New domain logic belongs there and gets a test in `tests/`.
5. **The name is in four places:** `src/core/brand.js`, `package.json`, `electron/main.cjs` and the page title in `index.html`. `tests/brand.test.js` checks that they agree. Use `BRAND` in the rest of the code.
6. **The file format is a promise.** New fields need a default value in `normalize()`. A change that makes old files read differently raises `VERSION` and gets a conversion in `normalize()`, a test, an entry in `docs/file-format.md` and an ADR.
7. **No outbound network.** No telemetry, no fonts or scripts loaded at runtime. The Content Security Policy in `index.html` stays at `'self'`. That is why the upload to Confluence is not done by the app but by `scripts/confluence-upload.mjs`, which is included in every Confluence package, see [ADR 0011](docs/adr/0011-confluence-export-as-a-package.md). The only open door is the MCP server: `127.0.0.1` only, with an access token only, see [ADR 0012](docs/adr/0012-mcp-server-in-the-desktop-app.md).
8. **The desktop shell stays tight.** No Node in the UI. Every new channel in `electron/main.cjs` checks `trusted(e)` and its arguments. Writing is only allowed to paths that were chosen in a dialog (`approved`). See [ADR 0006](docs/adr/0006-security-model-of-the-desktop-app.md).
9. **Do not touch `mockup/`.** It is the design reference.
10. **MCP tools live in `src/core/mcp.js`.** They validate their inputs, change the model only through `actions.js` inside `act.batch()` and neither read nor write files: paths are confirmed by a person in a dialog. Whoever changes a tool keeps `skills/architecture-documentation/SKILL.md` and `tests/mcp.test.js` in step.

## Language

Documentation, code comments, test titles and commit messages are in English, see [ADR 0015](docs/adr/0015-documentation-and-comments-in-english.md).

The user interface is German and English, see [ADR 0016](docs/adr/0016-bilingual-user-interface.md). No text that the product shows is written into the code:

- Every text has a key `area.name` and an entry in `src/i18n/de/<area>.js` and `src/i18n/en/<area>.js`. `tests/i18n.test.js` fails if the two languages differ in keys or placeholders.
- Look texts up with `tr(key, vars)` and `trn(key, n)` from `src/core/i18n.js` at the time they are needed, never at module load: the language changes at runtime. Tables at module level use `lazyMap()`, `localize()` or getters.
- Values go into placeholders (`'{n} Regeln auf {m} Firewalls'`). Do not build sentences from fragments.
- Stored values and form values are ids, even where they are German words (`hoch`, `Abgelaufen`, `unbefristet`, the label positions `unten`/`oben`). Translate their display, never the value.
- The main process has its own table in `electron/i18n.cjs`, the Confluence upload script carries its own as well: neither can import from `src/`.
- The MCP server and the skill are English only and do not follow the language of the user interface.

German texts use real umlauts and German quotation marks („so“), English texts sentence case and straight quotes. A message says what happened and what to do next. Technical terms such as Deployment View, Canvas or Security Group stay English where operations teams call them that.

## Checking a change to the UI

Start `npm run dev` and walk through the affected view in the browser. Only the dev server provides `window.__app` with `M`, `S`, `R`, `D`, `act` and the export functions for the console. Loading modules with `import()` in the console yields a second, empty instance and is misleading. `__app.setLang('en')` and `__app.setLang('de')` switch the language as the menu does; check a change to a text in both.

File dialogs cannot be automated in the browser. The file channel and the MCP server of the desktop app are checked by `npm run smoke`. The MCP tools themselves can be tried in the dev server without the desktop app: `await __app.mcp.handle({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'get_model'}})`.

To test against a real AI tool: start the app with its own profile folder (`npx electron . --user-data-dir=<folder>`; the access token is then in `<folder>/mcp.json`), write an MCP configuration with address and token and call, for example, `claude -p --mcp-config <file> --strict-mcp-config --allowedTools mcp__archbluebook "…"`. This does not change the tool's own setup. Close the test instance afterwards: as long as it runs it holds port 47821, and the real app falls back to another one. With unsaved changes it asks on quit and stays open until answered.

## Commits and versions

- Commit subject follows Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `build:`, `chore:`.
- Every visible change gets a line under "Unreleased" in `CHANGELOG.md`.
- A version is created with `npm run release -- <patch|minor|major|x.y.z>`. The script creates the commit and the tag. Only `git push --follow-tags` publishes: the tag starts `.github/workflows/release.yml`, which builds the packages for Windows, macOS and Linux and attaches them to a draft release.
- No credentials, no real IP addresses or ticket numbers from customer systems in examples or tests.

## Decisions

Major decisions are recorded as ADRs in `docs/adr/`. Whoever changes one of them or makes a new one (technology, file format, security model, license) writes a new ADR based on `docs/adr/template.md` and adds it to `docs/adr/README.md`.
