# ADR 0007: Apache License 2.0, open core

- Status: superseded by [ADR 0014](0014-mit-license-and-open-core.md)
- Date: 2026-12-19

## Context

ArchBluebook starts as an open-source project without a commercial purpose. Later there may be paid features for companies. The license should not hinder use in companies and should keep that possibility open.

## Decision

The code is under the Apache License 2.0. Contributions come in under the same license, without a separate agreement (CLA).

Everything that is in the repository today stays open. Whether there will be paid features, and which ones, has not been decided. If so, they will be built as a separate extension next to the open core and not by closing existing features after the fact.

## Consequences

- Companies can use, adapt and redistribute the tool without conditions. The license contains a patent clause.
- Anyone, including a competitor, may build a closed product on top of it.
- Without a CLA, the existing code cannot later be put under a different license without the consent of all contributors. For separate extensions that is not necessary.
- The bundled fonts (SIL Open Font License) and Electron (MIT) are compatible with this, see `THIRD-PARTY-NOTICES.md`.

## Rejected alternatives

- **MIT.** Similarly permissive, but without a patent clause.
- **AGPL or a source-available license.** Protects better against free riders, but deters the companies the tool is meant for.
- **CLA from the start.** Would keep relicensing open, but raises the bar for first contributions.
