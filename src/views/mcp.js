// Dialog „MCP-Verbindung“: die Angaben, mit denen sich Claude Code, Codex und andere KI-Werkzeuge mit dem MCP-Server
// der Desktop-App verbinden, dazu Ein- und Ausschalten, neuer Zugangsschlüssel und der Skill als Datei.
import { BRAND } from '../core/brand.js';
import { esc } from '../core/util.js';

const ENV = `${BRAND.id.toUpperCase()}_MCP_TOKEN`;

/** Einrichtung je Werkzeug als Text zum Kopieren. info: {url, token}, win: läuft unter Windows */
export function mcpSetup(info, win = false) {
  return {
    claude: `claude mcp add --transport http --scope user ${BRAND.id} ${info.url} --header "Authorization: Bearer ${info.token}"`,
    codex: `${win ? `setx ${ENV} "${info.token}"` : `export ${ENV}="${info.token}"   # dauerhaft in ~/.zshrc oder ~/.bashrc`}\ncodex mcp add ${BRAND.id} --url ${info.url} --bearer-token-env-var ${ENV}`,
    json: JSON.stringify({mcpServers: {[BRAND.id]: {type: 'http', url: info.url, headers: {Authorization: `Bearer ${info.token}`}}}}, null, 2)
  };
}

/**
 * Öffnet den Dialog.
 * @param {{desktop: object, saveSkill: () => void, toast: (msg: string) => void}} o
 */
export async function mcpDialog({desktop, saveSkill, toast}) {
  let info = await desktop.mcpInfo(), tool = 'claude';
  const d = document.createElement('dialog');
  d.className = 'dlg mcp';
  const draw = () => {
    const setup = info.running ? mcpSetup(info, desktop.platform === 'win32') : null;
    const state = info.running ? `KI-Werkzeuge auf diesem Rechner bearbeiten das offene Projekt über <span class="mono">${esc(info.url)}</span>.`
      : info.enabled ? `Der Server ließ sich nicht starten: ${esc(info.error || 'unbekannter Fehler')}` : 'Der Server ist ausgeschaltet.';
    d.innerHTML = `<form method="dialog"><h2>MCP-Verbindung</h2><p>${state}</p>${setup ? `
      <div class="fld"><label for="mcp-tool">Einrichten in</label><select id="mcp-tool">${[['claude', 'Claude Code'], ['codex', 'Codex'], ['json', 'Anderes Werkzeug (JSON)']].map(([k, l]) => `<option value="${k}"${k === tool ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><label for="mcp-text">${tool === 'json' ? 'Eintrag für die MCP-Einstellungen' : 'Im Terminal ausführen'}</label><textarea id="mcp-text" class="mono" rows="${tool === 'json' ? 9 : 5}" readonly spellcheck="false">${esc(setup[tool])}</textarea></div>` : ''}
      <div class="dlg-b"><span class="mcp-more">${info.running ? `<button class="btn" type="button" data-mcp="skill" title="Der Skill „Architekturdokumentation“ als Datei, für Werkzeuge, die ihn nicht über MCP beziehen">Skill speichern …</button><button class="btn" type="button" data-mcp="renew" title="Macht den bisherigen Zugangsschlüssel ungültig. Verbundene Werkzeuge müssen neu eingerichtet werden.">Schlüssel erneuern</button>` : ''}
      <button class="btn" type="button" data-mcp="toggle">${info.enabled ? 'Ausschalten' : 'Einschalten'}</button></span>
      <button class="btn${setup ? '' : ' pri'}" value="cancel">Schließen</button>${setup ? '<button class="btn pri" type="button" data-mcp="copy">Kopieren</button>' : ''}</div></form>`;
  };
  draw();
  d.addEventListener('change', e => { if (e.target.id === 'mcp-tool') { tool = e.target.value; draw(); d.querySelector('#mcp-tool').focus(); } });
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-mcp]');
    if (!b) return;
    const a = b.dataset.mcp;
    if (a === 'copy') { const t = d.querySelector('#mcp-text'); t.focus(); t.select(); document.execCommand('copy'); toast('Kopiert. Der Text enthält den Zugangsschlüssel.'); }
    else if (a === 'skill') saveSkill();
    else { info = await desktop.mcpSet(a === 'renew' ? {renew: true} : {enabled: !info.enabled}); draw(); if (a === 'renew') toast('Neuer Zugangsschlüssel. Verbundene Werkzeuge neu einrichten.'); }
  });
  document.body.appendChild(d);
  d.showModal();
  (d.querySelector('[data-mcp="copy"]') || d.querySelector('.btn.pri')).focus();
  return new Promise(res => d.addEventListener('close', () => { d.remove(); res(); }, {once: true}));
}
