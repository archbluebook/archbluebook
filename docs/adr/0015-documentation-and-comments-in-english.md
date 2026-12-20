# ADR 0015: Documentation and comments in English, UI German for now

- Status: accepted; the part about the user interface is superseded by [ADR 0016](0016-bilingual-user-interface.md)
- Date: 2026-12-20

## Context

[ADR 0009](0009-ui-german-at-first.md) kept the user interface, the code comments and the documentation in German while the repository was private. The repository is now public, and the name and the license aim at an international open-source project. Anyone who wants to read the code, follow a decision or contribute has to be able to do so without knowing German.

## Decision

Documentation, code comments, test titles, workflow labels and commit messages are in English from now on. This covers the README, `AGENTS.md`, the contribution, security and conduct documents, the changelog, the file format description and all ADRs. Existing texts were translated; file names of documents follow.

The user interface stays German for now, as decided in ADR 0009. The same holds for everything the product says to its users: the descriptions of the MCP tools, the skill `architekturdokumentation`, the output of the Confluence upload script and the sample project. This ADR supersedes ADR 0009.

## Consequences

- English-speaking contributors can read code, decisions and rules.
- Documentation that quotes the user interface names the German label and adds the English meaning where it is not obvious.
- The commit history up to this point is German and stays that way.
- Translating the user interface remains open work: move the texts out of the views into tables and add a language switch. That will be decided in a new ADR.

## Rejected alternatives

- **Keep everything German until the UI is translated.** One language throughout, but it keeps contributors out at the moment the project opens up.
- **Translate the user interface in the same step.** The right goal, but it touches every view and the MCP texts, and deserves its own change.
- **Two languages side by side for the documentation.** Double maintenance for every text.
