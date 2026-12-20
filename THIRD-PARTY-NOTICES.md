# Bestandteile Dritter

ArchBluebook selbst steht unter der [MIT-Lizenz](LICENSE). Die Pakete enthalten außerdem:

| Bestandteil | Wofür | Lizenz |
| --- | --- | --- |
| IBM Plex Sans, IBM Plex Sans Condensed, IBM Plex Mono (über `@fontsource`) | Schriften der Oberfläche und der exportierten Bilder | SIL Open Font License 1.1, Copyright IBM Corp. |
| Electron, darin Chromium und Node.js | Laufzeit der Desktop-App | MIT, Chromium und Node.js unter ihren eigenen Lizenzen |

Die Lizenztexte der Schriften liegen nach `npm ci` unter `node_modules/@fontsource/*/LICENSE`. Die Lizenztexte von Electron und Chromium liegen jedem Paket als `LICENSE.electron.txt` und `LICENSES.chromium.html` bei.

Nur zum Bauen und Testen, nicht Teil der Pakete: Vite, Vitest, electron-builder (alle MIT).
