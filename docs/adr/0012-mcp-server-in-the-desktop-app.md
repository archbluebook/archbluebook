# ADR 0012: MCP server in the desktop app

- Status: accepted
- Date: 2026-12-19

## Context

AI tools such as Claude Code or Codex read a codebase and are supposed to create the architecture documentation in ArchBluebook from it and keep it up to date later. For that they need a way to read and change the open project. The usual way is the Model Context Protocol (MCP).

This conflicts with two earlier commitments: "no network at runtime" and "every capability of the desktop app needs a narrow, checked channel" ([ADR 0006](0006-security-model-of-the-desktop-app.md)). A server that listens on a port is reachable by every program on the machine and, without a countermeasure, by every web page in the browser.

## Decision

1. **The server is part of the desktop app and starts with it.** It runs in the main process (`electron/main.cjs`), without an additional dependency. "MCP-Verbindung …" (MCP connection) in the menu shows the address and the setup for Claude Code, Codex and other tools. It can be switched off there. The choice persists across restarts.
2. **Only the local machine.** It listens on `127.0.0.1`, port 47821. If the port is in use, it takes a free one. It rejects requests with a foreign `Host` or with an `Origin` (that is, from a web page).
3. **Access token.** Every request needs `Authorization: Bearer …`. The token is generated randomly on first start, is stored in `mcp.json` in the profile folder (readable only by the user) and can be renewed in the dialog.
4. **The main process is transport only.** It checks address and token and passes the message on to the user interface. The tools are in `src/core/mcp.js`, run without the DOM and are tested. They change the model exclusively through `actions.js`, as one undo step per call. If a call fails, the model stays as it was.
5. **Files only with the person's consent.** A tool can name a path, but it may not write or read there on its own: on opening, the app shows the path in a confirmation prompt; on saving, the path only prefills the save dialog. No tool discards unsaved changes without the usual confirmation prompt. Exports go back to the tool as text, and the tool stores them with its own permissions.
6. **Two versions of the protocol.** Streamable HTTP with responses as JSON, in version 2026-07-28 (without handshake) and in the older versions with `initialize`. The new version is a prerequisite for the skills extension.
7. **The skill comes along.** `skills/architecture-documentation/SKILL.md` describes procedure and rules. The server delivers it through the skills extension (`io.modelcontextprotocol/skills`), as a resource, as prompts (`architektur-erstellen`, `architektur-aktualisieren`) and through the `guide` tool. The dialog also saves it as a file.

From now on, "no network" means: the app opens no connection to the outside and accepts none from the outside. The Content Security Policy of the user interface stays unchanged.

## Consequences

- One sentence to an AI tool is enough to get a model out of a codebase. The person sees every change in the window immediately and takes it back with "Rückgängig" (undo).
- Whoever has the token can read and change the open project. The token is in the AI tool's configuration in plain text, as with other local MCP servers. Other programs of the same user could read it there or in the profile folder. The token does not protect against them, but it does protect against web pages and other users of the machine.
- The user interface knows the token because it displays it. An injected script could read it, but not send it (no network) and not do anything with it that it could not do anyway.
- Contents of the project go to the AI tool and with that to its provider. That is decided by whoever connects the tool.
- New tools are added in `src/core/mcp.js` and need a test. A new channel in the main process is only necessary when a tool needs something outside the model.
- In the browser the server does not exist.

## Rejected alternatives

- **Server as a separate program over stdio** that edits the project file directly. No open port, but the person would not see the changes appear, "Rückgängig" (undo) would be missing, and images could not be produced without a user interface.
- **Switched off by default.** Safer as a default, but the purpose is that an AI tool can get started without preparation. The token and the binding to `127.0.0.1` carry the protection.
- **Include the official MCP SDK.** It would bring runtime dependencies into a project that has none so far. The required subset of the protocol is small and covered in `tests/mcp.test.js` and in the smoke test.
- **Tools that mimic the user's operations** (drop a component at position x, y, set a field). An agent would have to compute every position itself and would need one call per element. Instead, the tools take lists and arrange things themselves without coordinates.
