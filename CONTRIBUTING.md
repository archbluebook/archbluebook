# Contributing

Thank you for your interest in ArchBluebook. Bug reports, ideas and pull requests are welcome. The [code of conduct](CODE_OF_CONDUCT.md) applies to all interaction.

## Setup

Node.js 22.12 or later, then:

```bash
npm ci
```

```bash
npm run dev
```

The UI then runs at <http://localhost:5173>. The desktop app starts with `npm run desktop:dev`.

## Before you open a pull request

- `npm test` and `npm run build` pass.
- For changes to `electron/` or to file access, `npm run smoke` passes as well.
- New domain logic in `src/core/` has a test in `tests/`.
- Visible changes have a line under "Unreleased" in `CHANGELOG.md`.
- The commit subject follows Conventional Commits, for example `fix: reject crossing without a firewall`.

The structure of the code and the rules for changes are in [AGENTS.md](AGENTS.md). They apply to people just as they do to AI agents.

## Language

Documentation, code comments and commit messages are in English. The user interface is German and English: every text needs an entry in both languages under `src/i18n/`, see the section "Language" in [AGENTS.md](AGENTS.md) and [ADR 0016](docs/adr/0016-bilingual-user-interface.md).

## Larger changes

If you touch the technology, the file format, the security model or the license, open an issue first and then write an ADR based on [docs/adr/template.md](docs/adr/template.md). That keeps it traceable why something is the way it is.

## Reporting bugs

The easiest way is the [bug report template](https://github.com/archbluebook/archbluebook/issues/new/choose). Helpful details: operating system, version of ArchBluebook (menu, "Über ArchBluebook"), the steps that lead to the bug and, if possible, a project file that shows it. Please remove real addresses, names and ticket numbers first.

Please do not report security vulnerabilities as a public issue, see [SECURITY.md](SECURITY.md).

## License of contributions

Contributions are under the same license as the project, the [MIT license](LICENSE). There is no separate agreement (CLA). By opening a pull request you confirm that you are allowed to submit the contribution under this license.
