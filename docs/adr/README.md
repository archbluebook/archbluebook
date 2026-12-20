# Architecture decisions

This is where it says why ArchBluebook is built the way it is. Every decision is a short file: context, decision, consequences, rejected alternatives. A decision is not rewritten but superseded by a new one.

| No. | Decision | Status |
| --- | --- | --- |
| [0001](0001-record-decisions-as-adrs.md) | Record decisions as ADRs | accepted |
| [0002](0002-one-model-derived-views.md) | One model, derived views | accepted |
| [0003](0003-project-file-as-json.md) | Project file as JSON, one entry per line | accepted |
| [0004](0004-ui-without-a-framework.md) | UI without a framework, built with Vite | accepted |
| [0005](0005-electron-as-desktop-shell.md) | Electron as desktop shell | accepted |
| [0006](0006-security-model-of-the-desktop-app.md) | Security model of the desktop app | accepted |
| [0007](0007-apache-license-and-open-core.md) | Apache License 2.0, open core | superseded by 0014 |
| [0008](0008-the-name-archbluebook.md) | The name ArchBluebook | accepted |
| [0009](0009-ui-german-at-first.md) | UI German at first | superseded by 0015 |
| [0010](0010-undo-via-snapshots.md) | Undo via snapshots | accepted |
| [0011](0011-confluence-export-as-a-package.md) | Confluence export as a package with an upload script | accepted |
| [0012](0012-mcp-server-in-the-desktop-app.md) | MCP server in the desktop app | accepted |
| [0013](0013-interfaces-as-connections-across-the-system-boundary.md) | Interfaces as connections across the system boundary | accepted |
| [0014](0014-mit-license-and-open-core.md) | MIT License, open core | accepted |
| [0015](0015-documentation-and-comments-in-english.md) | Documentation and comments in English, UI German for now | accepted, UI part superseded by 0016 |
| [0016](0016-bilingual-user-interface.md) | User interface in German and English | accepted |

A new decision starts as a copy of [template.md](template.md) with the next number and gets a row in this table.
