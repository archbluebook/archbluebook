# ADR 0008: The name ArchBluebook

- Status: accepted
- Date: 2026-12-19

## Context

In the prototype the project was called "ArchDoc". Before the first release, an English name that is not yet taken should be settled, so that nothing has to be renamed later: package name, file extension, app identifier and documentation depend on it.

## Decision

The project is called **ArchBluebook**: the "Blue Book" as the authoritative reference work, here for the architecture.

- Display name `ArchBluebook`, identifier and package name `archbluebook`, file extension `.archbluebook`, app identifier `org.archbluebook.app`.
- The name appears in the code in four places: `src/core/brand.js`, `package.json`, `electron/main.cjs` and in the page title of `index.html`. `tests/brand.test.js` checks that they match.

On 2026-12-19 the name was free on npm, as a GitHub account, on PyPI and crates.io, and as a domain under .com, .dev, .io, .app, .org and .de. A web search found no product of the same name.

## Consequences

- The file extension is long, but unambiguous. It is in every saved file and can only be changed with effort after the first release.
- **The trademark registers have not been checked** (DPMA, EUIPO, USPTO). "Bluebook" and "Blue Book" are known as part of several trademarks in other fields, for example for a legal citation manual and for vehicle valuations. A trademark search is required before any commercial use.
- Nothing has been reserved yet. Package name, GitHub organization and domains should be secured soon.

## Rejected alternatives

- **ArchDoc.** Descriptive and taken several times over.
- From the research with around 130 candidates: Zonograph, Borderwright, Zonecarta, Tierarch (all free, but not chosen) as well as German names such as Spurplan, Riegelwerk and Plankammer (the name was supposed to be English).
