# ADR 0006: Security model of the desktop app

- Status: accepted
- Date: 2026-12-19

## Context

A project file describes networks, addresses and firewall rules and often comes from someone else: from a repository, by mail, from a ticket. The app displays content from it. A mistake in escaping must not lead to a foreign file executing code with access to the machine or sending data to the network.

## Decision

1. **Isolated user interface.** `contextIsolation`, `sandbox`, no `nodeIntegration`, no `webview`. Through `electron/preload.cjs` the user interface gets exactly one bridge, `window.desktop`, with a few functions.
2. **Custom protocol.** The user interface loads via `app://bundle/` instead of `file://`. The handler serves only files from `dist/` and rejects paths that lead outside. Navigation to foreign addresses is blocked, and so are new windows. Addresses with `http` or `https` are opened by the system's browser.
3. **Checked channels.** Every channel in the main process checks that the message comes from its own window and its own page, and checks its arguments.
4. **Writing only after a dialog.** The main process remembers paths that were chosen in a file dialog or handed over by the operating system. Saving without a dialog only goes there. A path that the user interface names itself leads to the dialog.
5. **No network.** The Content Security Policy in `index.html` allows scripts, fonts and connections only from its own origin. The app denies permission requests (camera, location and so on).

## Consequences

- Even an injected script could neither read files nor overwrite arbitrary paths nor send data.
- Every new capability of the desktop app needs its own checked channel. That is cumbersome on purpose.
- Inline styles are allowed (`style-src 'unsafe-inline'`) because the drawings need them. Inline scripts stay blocked.
- There are no automatic updates, because they require network access and signed packages.

## Rejected alternatives

- **Load the user interface via `file://`.** No clean origin for the Content Security Policy and the user interface's storage.
- **Node in the user interface.** More convenient, but turns every escaping mistake into code execution on the machine.
