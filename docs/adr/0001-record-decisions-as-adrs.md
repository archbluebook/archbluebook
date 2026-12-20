# ADR 0001: Record decisions as ADRs

- Status: accepted
- Date: 2026-12-19

## Context

ArchBluebook is meant to become an open-source project. Whoever joins later, human or AI agent, sees the code but not the reasons behind it. Without the reasons, decisions are either overturned by accident or never touched again out of caution.

## Decision

Decisions about technology, file format, security model and license are recorded as Architecture Decision Records in `docs/adr/`, one file per decision, numbered consecutively, following `template.md`. An accepted decision is not rewritten. Whoever changes it writes a new ADR and sets the old one to "superseded".

## Consequences

- A pull request that touches such a decision contains the ADR for it.
- The list in `docs/adr/README.md` is the starting point for new contributors.
- Small decisions in the code stay comments. An ADR is only worth it when reversing the decision would be expensive.

## Rejected alternatives

- **The README only.** Grows into a document nobody maintains and loses the history.
- **Wiki or issues.** Live outside the repository and do not travel along with a fork.
