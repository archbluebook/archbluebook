# ADR 0004: UI without a framework, built with Vite

- Status: accepted
- Date: 2026-12-19

## Context

At its core, the user interface consists of an SVG canvas with its own pointer logic (dragging, connecting, resizing, zooming) and a few forms. The prototype was a single HTML file in plain JavaScript and showed that this holds up. The project should stay runnable for years with little maintenance effort.

## Decision

Plain JavaScript in ES modules, no UI framework, no TypeScript. Vite bundles, Vitest tests. Views produce HTML and SVG as text and react to `data-` attributes through delegated events. The domain logic in `src/core/` works without the DOM.

At runtime there is no dependency apart from the fonts.

## Consequences

- Little that can go out of date: updates concern build tools, not the application.
- Getting started only requires knowledge of JavaScript and SVG.
- Without types, the compiler catches no errors. In their place there are tests for the domain logic and the smoke test of the desktop app.
- Every change redraws the visible view. For very large models this would have to become more fine-grained.
- Whoever puts text from the model into HTML has to use `esc()`. That is a rule, not an automatism.

## Rejected alternatives

- **React, Vue or Svelte.** Solve a problem (many nested, stateful forms) that is small here, and bring an update cadence with them.
- **A diagramming library.** Would not have covered the routing through firewalls and lanes, and would have dictated the look.
- **TypeScript.** Makes sense as soon as several people work on the core. A later move via JSDoc types is possible.
