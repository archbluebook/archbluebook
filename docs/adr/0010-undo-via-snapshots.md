# ADR 0010: Undo via snapshots

- Status: accepted
- Date: 2026-12-19

## Context

Every change to the model should be reversible, including compound ones: moving a zone moves components, reassigns them to segments and can change clearances. Writing the inverse for every action would be error-prone.

## Decision

`commit()` in `src/core/actions.js` stores the whole model as JSON text after every action, 100 steps at most. Undo and redo rebuild the model from such a text. Whether there are unsaved changes is decided by comparing the current text with the last saved one.

## Consequences

- New actions can be undone automatically as long as they end with `commit()`.
- Whoever goes back to the saved state has an unmodified document again.
- Selection and zoom are not part of the snapshot and stay in place on undo.
- Memory use: model size times steps. For a model of 100 KB that is 10 MB at most.
- During a drag no step is created, only on release.

## Rejected alternatives

- **Inverse actions per command.** More economical, but every new action would need its counterpart and tests for it.
- **Immutable data structures.** Elegant, but would have required a library or a rebuild of the model.
