# Security

## Reporting a vulnerability

Please do not open a public issue. Use "Report a vulnerability" under "Security" in the repository (GitHub Security Advisories). Describe what is affected, how the vulnerability can be exploited and which version you use.

## What ArchBluebook protects

- The UI of the desktop app runs isolated: without Node, with `contextIsolation` and `sandbox`.
- It reaches the file system only through a few checked channels and writes only to paths that were chosen in a file dialog.
- The app loads nothing from the network. A Content Security Policy allows only its own scripts and fonts.
- The MCP server of the desktop app listens only on `127.0.0.1`, requires an access token and rejects requests from web pages. It opens and saves files only after a person has agreed in the app.
- Links from a project file open in the system browser, and only if they start with `http://` or `https://`.

The reasons are in [docs/adr/0006-security-model-of-the-desktop-app.md](docs/adr/0006-security-model-of-the-desktop-app.md) and [docs/adr/0012-mcp-server-in-the-desktop-app.md](docs/adr/0012-mcp-server-in-the-desktop-app.md).

## What you should keep in mind yourself

A project file contains what you put into it: networks, IP groups, firewall rules, ticket numbers. Treat it as confidentially as the systems it describes. The app also keeps an autosave copy of the open project in the user's profile folder, so that nothing is lost after a crash.

A Confluence package contains the same as the project file, plus the project file itself as an attachment. The bundled script sends everything to the address you give it, and only there. It reads the token from the environment or from a hidden prompt and does not store it.

If you connect an AI tool over MCP, you let it read and change the open project. The content thereby also goes to the provider of that tool. The access token is stored in plain text in the tool's configuration: treat it like a password and renew it under "MCP-Verbindung …" if it may have fallen into the wrong hands. If you do not need the server, switch it off there.
