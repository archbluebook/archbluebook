# Third-party components

ArchBluebook itself is under the [MIT license](LICENSE). The packages also contain:

| Component | Used for | License |
| --- | --- | --- |
| IBM Plex Sans, IBM Plex Sans Condensed, IBM Plex Mono (via `@fontsource`) | fonts of the UI and of the exported images | SIL Open Font License 1.1, Copyright IBM Corp. |
| Electron, including Chromium and Node.js | runtime of the desktop app | MIT, Chromium and Node.js under their own licenses |

The license texts of the fonts are in `node_modules/@fontsource/*/LICENSE` after `npm ci`. The license texts of Electron and Chromium are included in every package as `LICENSE.electron.txt` and `LICENSES.chromium.html`.

For building and testing only, not part of the packages: Vite, Vitest, electron-builder (all MIT).
