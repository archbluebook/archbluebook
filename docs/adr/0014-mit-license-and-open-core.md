# ADR 0014: MIT License, open core

- Status: accepted
- Date: 2026-12-20

## Context

[ADR 0007](0007-apache-license-and-open-core.md) had set the Apache License 2.0 while the repository was private. Before the release, the license was up for choice once more. What is wanted is the license that everyone knows and that can be read in a minute.

Up to this day, all contributions come from a single author. The change therefore needs no consent from third parties.

## Decision

The code is under the MIT License. Contributions come in under the same license, without a separate agreement (CLA). This ADR supersedes ADR 0007.

The open core from ADR 0007 continues to apply: everything that is in the repository stays open. Whether there will be paid features, and which ones, has not been decided. If so, they will be built as a separate extension next to the open core and not by closing existing features after the fact.

## Consequences

- Companies can use, adapt and redistribute the tool without conditions. The only obligation: copyright notice and license text are retained.
- The license is short and widely used. The `NOTICE` file that Apache requires is dropped.
- The explicit patent clause of the Apache License is missing. For a tool without patents of its own, that carries little weight.
- Anyone, including a competitor, may build a closed product on top of it.
- Without a CLA, the code cannot later be put under a stricter license without the consent of all contributors. For separate extensions that is not necessary.
- The bundled fonts (SIL Open Font License) and Electron (MIT) are compatible with this, see `THIRD-PARTY-NOTICES.md`.

## Rejected alternatives

- **Stay with Apache 2.0.** Brings the patent clause, but is longer and requires the `NOTICE` file.
- **AGPL or a source-available license.** Protects better against free riders, but deters the companies the tool is meant for.
- **CLA from the start.** Would keep relicensing open, but raises the bar for first contributions.
