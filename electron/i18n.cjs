// Texts of the main process: native menu, file dialogs, message boxes, replies of the MCP server.
// The main process cannot load the dictionaries of the UI (src/i18n/), so its few texts live here.
// The texts of the menu say the same as those of the menu in the UI (namespace "app" there).
'use strict';

const TEXTS = {
  de: {
    // Menu
    about: 'Über {name}', services: 'Dienste', hide: '{name} ausblenden', hideOthers: 'Andere ausblenden', unhide: 'Alle einblenden', quitApp: '{name} beenden',
    file: 'Datei', new: 'Neues Projekt …', open: 'Öffnen …', sample: 'Beispiel laden', save: 'Speichern', saveAs: 'Speichern unter …',
    export: 'Exportieren', exportSvg: 'Ansicht als SVG', exportPng: 'Ansicht als PNG', exportCsv: 'Firewall-Regeln als CSV', exportMd: 'Dokumentation als Markdown',
    exportIfc: 'Schnittstellen als Markdown', exportConfluence: 'Confluence-Paket …', exportArchimate: 'ArchiMate-Austauschdatei',
    print: 'Drucken, PDF …', project: 'Projektangaben …', mcp: 'MCP-Verbindung …', quit: 'Beenden',
    edit: 'Bearbeiten', undo: 'Rückgängig', redo: 'Wiederholen', cut: 'Ausschneiden', copy: 'Kopieren', paste: 'Einfügen', selectAll: 'Alles auswählen',
    view: 'Ansicht', viewCanvas: 'Canvas', viewInterfaces: 'Schnittstellen', viewDeployment: 'Deployment View', viewFirewall: 'Firewall-Freigaben', viewComponents: 'Komponenten', view3d: '3D-Ansicht',
    fit: 'Zeichnung einpassen', theme: 'Hell oder dunkel', lang: 'Sprache', fullscreen: 'Vollbild', reload: 'Neu laden', devTools: 'Entwicklerwerkzeuge',
    window: 'Fenster', help: 'Hilfe',
    // File dialogs
    fileBase: 'projekt', filter: '{name}-Projekt', dlgOpen: 'Projekt öffnen', dlgSave: 'Projekt speichern', dlgExport: 'Exportieren',
    notAFile: 'Das ist keine Datei.', tooLarge: 'Die Datei ist größer als 64 MB.', openFailed: 'Die Datei ließ sich nicht öffnen',
    // MCP
    mcpOpen: 'Öffnen', mcpDecline: 'Ablehnen', mcpOpenTitle: 'Projektdatei öffnen?', mcpOpenDetail: 'Ein über MCP verbundenes Werkzeug möchte diese Datei öffnen:\n{file}'
  },
  en: {
    // Menu
    about: 'About {name}', services: 'Services', hide: 'Hide {name}', hideOthers: 'Hide others', unhide: 'Show all', quitApp: 'Quit {name}',
    file: 'File', new: 'New project …', open: 'Open …', sample: 'Load sample', save: 'Save', saveAs: 'Save as …',
    export: 'Export', exportSvg: 'View as SVG', exportPng: 'View as PNG', exportCsv: 'Firewall rules as CSV', exportMd: 'Documentation as Markdown',
    exportIfc: 'Interfaces as Markdown', exportConfluence: 'Confluence package …', exportArchimate: 'ArchiMate exchange file',
    print: 'Print, PDF …', project: 'Project details …', mcp: 'MCP connection …', quit: 'Quit',
    edit: 'Edit', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select all',
    view: 'View', viewCanvas: 'Canvas', viewInterfaces: 'Interfaces', viewDeployment: 'Deployment view', viewFirewall: 'Firewall clearances', viewComponents: 'Components', view3d: '3D view',
    fit: 'Fit drawing', theme: 'Light or dark', lang: 'Language', fullscreen: 'Full screen', reload: 'Reload', devTools: 'Developer tools',
    window: 'Window', help: 'Help',
    // File dialogs
    fileBase: 'project', filter: '{name} project', dlgOpen: 'Open project', dlgSave: 'Save project', dlgExport: 'Export',
    notAFile: 'That is not a file.', tooLarge: 'The file is larger than 64 MB.', openFailed: 'The file could not be opened',
    // MCP
    mcpOpen: 'Open', mcpDecline: 'Decline', mcpOpenTitle: 'Open project file?', mcpOpenDetail: 'A tool connected through MCP wants to open this file:\n{file}',
    // Replies of the MCP server: English only, they are read by AI tools (ADR 0016)
    mcpWindowClosed: 'The window of {name} was closed.', mcpTimeout: '{name} did not answer in time.',
    mcpUnauthorized: 'Unauthorized: The access token is missing or wrong. It is shown in {name} under "MCP connection".'
  }
};

/** Languages of the UI: code → name in that language. Same as LANGS in src/core/i18n.js. */
const LANGS = {de: 'Deutsch', en: 'English'};
/** Language for a locale such as "de-AT": German if it starts with "de", otherwise English. */
const langOf = locale => (String(locale || '').toLowerCase().startsWith('de') ? 'de' : 'en');
/** Text for a key in the given language. Placeholders {name} are filled from vars. */
function text(lang, key, vars) {
  const s = (TEXTS[lang] || TEXTS.en)[key] ?? TEXTS.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

module.exports = { TEXTS, LANGS, langOf, text };
