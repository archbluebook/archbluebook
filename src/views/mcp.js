// Dialog "MCP connection": the details that Claude Code, Codex and other AI tools use to connect to the MCP server
// of the desktop app, plus switching on and off, a new access token and the skill as a file.
import { BRAND } from '../core/brand.js';
import { esc } from '../core/util.js';
import { tr } from '../core/i18n.js';

const ENV = `${BRAND.id.toUpperCase()}_MCP_TOKEN`;

/** Setup per tool as text to copy. info: {url, token}, win: running on Windows */
export function mcpSetup(info, win = false) {
  return {
    claude: `claude mcp add --transport http --scope user ${BRAND.id} ${info.url} --header "Authorization: Bearer ${info.token}"`,
    codex: `${win ? `setx ${ENV} "${info.token}"` : `export ${ENV}="${info.token}"   # ${tr('mcpdlg.persist')}`}\ncodex mcp add ${BRAND.id} --url ${info.url} --bearer-token-env-var ${ENV}`,
    json: JSON.stringify({mcpServers: {[BRAND.id]: {type: 'http', url: info.url, headers: {Authorization: `Bearer ${info.token}`}}}}, null, 2)
  };
}

/**
 * Opens the dialog.
 * @param {{desktop: object, saveSkill: () => void, toast: (msg: string) => void}} o
 */
export async function mcpDialog({desktop, saveSkill, toast}) {
  let info = await desktop.mcpInfo(), tool = 'claude';
  const d = document.createElement('dialog');
  d.className = 'dlg mcp';
  const draw = () => {
    const setup = info.running ? mcpSetup(info, desktop.platform === 'win32') : null;
    const state = info.running ? tr('mcpdlg.running', {url: esc(info.url)})
      : info.enabled ? tr('mcpdlg.failed', {error: esc(info.error || tr('mcpdlg.unknownError'))}) : tr('mcpdlg.off');
    d.innerHTML = `<form method="dialog"><h2>${tr('mcpdlg.title')}</h2><p>${state}</p>${setup ? `
      <div class="fld"><label for="mcp-tool">${tr('mcpdlg.setupIn')}</label><select id="mcp-tool">${[['claude', 'Claude Code'], ['codex', 'Codex'], ['json', tr('mcpdlg.otherTool')]].map(([k, l]) => `<option value="${k}"${k === tool ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><label for="mcp-text">${tr(tool === 'json' ? 'mcpdlg.jsonLabel' : 'mcpdlg.terminalLabel')}</label><textarea id="mcp-text" class="mono" rows="${tool === 'json' ? 9 : 5}" readonly spellcheck="false">${esc(setup[tool])}</textarea></div>` : ''}
      <div class="dlg-b"><span class="mcp-more">${info.running ? `<button class="btn" type="button" data-mcp="skill" title="${esc(tr('mcpdlg.saveSkillTitle'))}">${tr('mcpdlg.saveSkill')}</button><button class="btn" type="button" data-mcp="renew" title="${esc(tr('mcpdlg.renewTitle'))}">${tr('mcpdlg.renew')}</button>` : ''}
      <button class="btn" type="button" data-mcp="toggle">${tr(info.enabled ? 'mcpdlg.switchOff' : 'mcpdlg.switchOn')}</button></span>
      <button class="btn${setup ? '' : ' pri'}" value="cancel">${tr('mcpdlg.close')}</button>${setup ? `<button class="btn pri" type="button" data-mcp="copy">${tr('mcpdlg.copy')}</button>` : ''}</div></form>`;
  };
  draw();
  d.addEventListener('change', e => { if (e.target.id === 'mcp-tool') { tool = e.target.value; draw(); d.querySelector('#mcp-tool').focus(); } });
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-mcp]');
    if (!b) return;
    const a = b.dataset.mcp;
    if (a === 'copy') { const t = d.querySelector('#mcp-text'); t.focus(); t.select(); document.execCommand('copy'); toast(tr('mcpdlg.copied')); }
    else if (a === 'skill') saveSkill();
    else { info = await desktop.mcpSet(a === 'renew' ? {renew: true} : {enabled: !info.enabled}); draw(); if (a === 'renew') toast(tr('mcpdlg.renewed')); }
  });
  document.body.appendChild(d);
  d.showModal();
  (d.querySelector('[data-mcp="copy"]') || d.querySelector('.btn.pri')).focus();
  return new Promise(res => d.addEventListener('close', () => { d.remove(); res(); }, {once: true}));
}
