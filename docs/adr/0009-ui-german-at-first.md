# ADR 0009: UI German at first

- Status: superseded by [ADR 0015](0015-documentation-and-comments-in-english.md)
- Date: 2026-12-19

## Context

The prototype and the first users are German-speaking. The name and the license aim at an international open-source project. A translation layer from the start would have slowed down every view while the texts are still changing.

## Decision

The user interface, the comments in the code and the documentation are German for the time being. The README begins with an English summary. Texts are written directly in the views.

## Consequences

- Fast work on texts and messages while the tool is finding its shape.
- English-speaking users and contributors face a hurdle.
- A later translation means: pulling texts out of the views into tables and adding a language selection. That is legwork across all views and should happen before a broad release. This decision will then be superseded by a new ADR.

## Rejected alternatives

- **English from the start.** Fits the name, but not the first users and their domain terms (Freigabe, Übergang, Objektgruppe).
- **Bilingual from the start.** Double maintenance of all texts in a phase in which they change daily.
