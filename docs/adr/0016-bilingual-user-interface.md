# ADR 0016: User interface in German and English

- Status: accepted
- Date: 2026-12-20

## Context

[ADR 0015](0015-documentation-and-comments-in-english.md) moved documentation and comments to English and left the user interface German, with the texts written directly into the views. A public project needs an interface that people outside the German-speaking countries can use. The existing users work in German and must not notice the change.

The constraints: no framework and no runtime dependency for this, nothing loaded at runtime ([ADR 0004](0004-ui-without-a-framework.md), rule 7 in `AGENTS.md`), `src/core/` stays free of the DOM, and the project file must not depend on the language it was edited in.

## Decision

The user interface is available in German and English and can be switched at runtime.

- **One small language layer of our own**, `src/core/i18n.js`: `tr(key, vars)` looks a text up in the current language, `trn(key, n)` picks singular or plural. The texts live in `src/i18n/<language>/<area>.js`, one table per area, with keys of the form `area.name`. A test checks that both languages have the same keys and the same placeholders.
- **The language is chosen at startup**: the stored choice if there is one, otherwise the language of the system, with English for everything that is not German. The menu offers the switch; the choice is stored locally next to the color scheme. The desktop shell learns the language over the existing state channel and rebuilds its native menu.
- **Texts are looked up when they are needed**, never at module load, so a switch takes effect without a reload. Tables that other modules read (`TYPES[x].label`, `ST[s].l`, `IFC_SECTIONS`) keep their shape and read the current language through getters.
- **The project file stays language-neutral.** Stored values that happen to be German words (`crit: 'hoch'`, the label positions, the ticket state `Abgelaufen`, the validity `unbefristet`) remain what they are: ids. Only their display is translated. No version bump, no conversion.
- **What a person typed is not translated.** Names, descriptions and contracts stay as entered. Default names of new objects are created in the language current at that moment.
- **Exports follow the language of the user interface**: CSV, Markdown, images, the ArchiMate file and the Confluence package, which records its language in the manifest. The upload script inside the package speaks both languages on its own.
- **Two sample projects**, one per language: `src/data/sample.json` and `src/data/sample.en.json`.
- **The MCP server speaks English only**, whatever the language of the user interface: tool descriptions, replies and the skill are read by AI tools, not by people. The skill is now called `architecture-documentation`, the prompts `create-architecture` and `update-architecture`. The AI tool still answers its user in their language and writes names into the model in the language of the code base.

This ADR supersedes the part of ADR 0015 that kept the user interface, the MCP texts, the skill and the sample German.

## Consequences

- Every new text needs a key and an entry in both languages; the test fails otherwise. A text written directly into a view is a bug.
- Sentences are never assembled from fragments, because the word order differs. Values go into placeholders.
- A third language is one more folder under `src/i18n/` and one more entry in `LANGS`, plus a table in `electron/i18n.cjs` and in the upload script.
- German stays character for character what it was; this was checked against a recording of all views and exports before the change.
- The same model exported to Confluence once in German and once in English yields section pages with different titles (Architektur / Architecture, Komponenten / Components, …). The upload creates the new ones and moves the pages with unchanged titles below them; the old section pages stay and have to be removed by hand. One language per page tree is the rule.
- Whoever saved the skill under its old name has to save it again; the old prompt names are gone. No version had been published at that point.
- Dates in the English interface use the ISO form; German keeps `dd.mm.yyyy`.

## Rejected alternatives

- **A library such as i18next or the ICU message format.** Capable, but a runtime dependency for two languages and a few hundred texts, and more than the plural rule of `one`/`other` is not needed.
- **English only.** Half the work, but it takes the tool away from the people who use it today.
- **German texts as keys** (`tr('Speichern')`). No table for the first language, but every correction of a German text breaks the English one, and identical words with different meanings share a translation.
- **Translate stored values** (`crit: 'high'`). Reads better in an English file, but changes the file format for no gain and makes files depend on the language they were written in.
- **MCP texts in the language of the user interface.** Consistent on the surface, but doubles the maintenance of every tool description and makes the behavior of AI tools depend on a display setting.
