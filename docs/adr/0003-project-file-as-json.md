# ADR 0003: Project file as JSON, one entry per line

- Status: accepted
- Date: 2026-12-19

## Context

Architecture documentation belongs under version control and in reviews. For that, the format has to be comparable line by line, stay readable without a tool and be able to evolve over years.

## Decision

A project is a single JSON file with the extension `.archbluebook`. It carries `format` and `version`. Every list is written with one entry per line, and the order of the keys is fixed. On load, `normalize()` checks the file, fills in missing fields and skips entries with dead references instead of aborting. The app rejects a file with a higher format version with a message.

The structure is described in `docs/file-format.md`.

## Consequences

- A diff shows exactly the component or connection that changed.
- Other tools and scripts can read and write the file.
- Positions are in the same file as the domain data. Whoever only moves something still produces a diff.
- Images or attachments do not fit in. The file refers to them by link.

## Rejected alternatives

- **YAML.** More pleasant to write, but ambiguous to read and without a built-in parser in the browser.
- **A folder with one file per component.** Even finer diffs, but not straightforward to open and save in the browser.
- **SQLite or a binary format.** Not comparable, not repairable by hand.
