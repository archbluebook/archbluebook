# ADR 0005: Electron as desktop shell

- Status: accepted
- Date: 2026-12-19

## Context

ArchBluebook should be available as a simple app for Windows, macOS and Linux. The user interface is a web application with an elaborate SVG drawing whose rendering and image export should look the same on all platforms. The circle of contributors should not shrink because of a second programming language.

## Decision

The desktop app is an Electron shell around the built user interface. electron-builder produces the packages: DMG and ZIP for macOS, NSIS installer and portable EXE for Windows, AppImage and tar.gz for Linux. The user interface still runs in the browser without changes. The difference lives in `src/platform/io.js`.

## Consequences

- The same Chromium version everywhere: the drawing, the fonts and the PNG export behave the same.
- One language and one toolbox for user interface and shell.
- The packages are large, around 100 MB, and need more memory than a native shell.
- Electron has to be updated regularly because of security fixes in Chromium.
- Signing and notarizing costs money and setup. Until then, macOS and Windows warn on first launch.

## Rejected alternatives

- **Tauri.** Considerably smaller packages, but the rendering depends on the system's WebView (WebKit on macOS and Linux, WebView2 on Windows), and the shell needs Rust. A later evaluation is worthwhile if the package size becomes an obstacle. The separation through `io.js` keeps that path open.
- **Web application only.** No installation, but file access without a dialog exists only in Chromium browsers, and many companies want a tool that verifiably runs locally.
- **Native user interfaces per platform.** Three times the effort.
