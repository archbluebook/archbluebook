# ADR 0011: Confluence export as a package with an upload script

- Status: accepted
- Date: 2026-12-19

## Context

In many companies, architecture documentation is read in Confluence. What is wanted is an export that creates a page tree with diagrams and descriptions there and can be repeated after changes to the model.

Confluence accepts structured content with a page tree, links and attachments only through its REST interface. That requires an access token and network access. But the app does not go onto the network at runtime (ADR 0006, rule 7 in `AGENTS.md`), and the browser version would not be allowed to talk to a foreign Confluence anyway.

## Decision

1. **The app produces a package and uploads nothing.** "Confluence-Paket" (Confluence package) writes a ZIP archive with one file per page in the Confluence storage format, the diagrams as PNG, the project file, the rule set as CSV, a table of contents (`manifest.json`) and instructions.
2. **Uploading is done by a script outside the app.** `scripts/confluence-upload.mjs` is included in every package, needs only Node.js and talks to `/rest/api`, in the cloud under `/wiki`. The token comes from an environment variable or a hidden prompt and is not stored anywhere.
3. **Pages are found again by their title.** All titles carry a prefix, because titles are unique within a space. The prefix is stored as `meta.confluencePrefix` in the project file.
4. **Only the script's own pages are overwritten.** Every generated page carries the label `archbluebook` and, at the end, an invisible anchor with a checksum of its content. A page of the same name without both aborts the run before anything has been changed. If the checksum matches, the page is left untouched.
5. **Nothing is deleted.** Pages from an earlier export that are missing from the package are only listed by the script.
6. **The archive is created without a third-party library.** `src/core/zip.js` writes uncompressed. The images are already compressed, the rest is small.

## Consequences

- The app stays without network access, the Content Security Policy unchanged. Whoever uploads can see in the script what goes where.
- The path has two steps and needs Node.js on the machine. That is less convenient than a button in the app.
- Whatever someone changes on a generated page in Confluence is lost on the next upload as soon as its content has changed in the model.
- If a component is renamed, a new page is created. The old one stays until someone deletes it.
- The script is tested against a mock Confluence (`tests/confluence-upload.test.js`), not yet against a real one. The assumptions about the interface are in the test.

## Rejected alternatives

- **Publish directly from the desktop app.** More convenient, but requires network access and keeping a token in the main process, and with that an exception to the security model. Remains possible: the script is built so that its core could be reused. That would need its own ADR.
- **Word file for import into Confluence.** Needs no token, but loses links between pages, status badges and the ability to update selectively.
- **Export of a whole space in Confluence's XML format.** The format is undocumented, depends on the version and replaces a whole space on import.
- **Markdown only.** Already exists. Confluence takes neither page tree nor images from it.
