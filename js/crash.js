// The crash screen (its wording is in js/text.js): if the game hits an error it did not expect, it says so instead of freezing
// on a blank or stuck screen, with a short report to copy (what failed and where, the screen
// size and the browser; nothing personal). Loaded first, so it also catches errors while the
// other scripts load.
import { t } from './text.js';
import { SAVE_V, buildName, halfStarted } from './core.js';
import { UI } from './dom.js';

/** @type {{ shown: boolean, list: string[], at: string }} */
const CRASH = { shown: false, list: [], at: new Date().toISOString() };
// The last few crash reports stay on the device (one per time the game was opened), so a tester
// can copy them later from Settings, even after reloading.
const ERR_KEY = 'skyhold-errors',
  ERR_KEEP = 5;
export function errLog() {
  try {
    const l = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    return Array.isArray(l) ? l : [];
  } catch (e) {
    return [];
  }
}
function errKeep() {
  try {
    const l = errLog().filter(r => r.at !== CRASH.at);
    l.push({ at: CRASH.at, text: crashText() });
    localStorage.setItem(ERR_KEY, JSON.stringify(l.slice(-ERR_KEEP)));
  } catch (e) {
    // Storage full or blocked: the report still shows on screen.
  }
}
export function errClear() {
  localStorage.removeItem(ERR_KEY);
}
// Copies text, then shows doneText on the button that was pressed.
export function copyText(text, btn, area, doneText) {
  const done = () => (btn.textContent = doneText);
  const fallback = () => {
    area.value = text;
    area.select();
    document.execCommand('copy') && done();
  };
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}
function crashText() {
  const g = (f, d) => {
    try {
      return f();
    } catch (e) {
      return d;
    }
  };
  return [
    'Skyhold crash report',
    'Time: ' + new Date().toISOString(),
    'Version: ' + g(() => buildName(), '?'),
    'Save version: ' + g(() => SAVE_V, '?') + ' · view: ' + g(() => UI.view + '/' + UI.tab, '?'),
    'Screen: ' + innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1),
    'Browser: ' + navigator.userAgent,
    '',
    ...CRASH.list.slice(0, 3),
  ].join('\n');
}
function crashShow(err) {
  const msg = (err && (err.stack || err.message)) || String(err);
  CRASH.list.push(msg.split('\n').slice(0, 8).join('\n'));
  errKeep();
  if (CRASH.shown) return;
  CRASH.shown = true;
  const d = document.createElement('div');
  d.className = 'sdlg crash';
  d.innerHTML = `<div class="sbox" role="alertdialog" aria-modal="true" aria-labelledby="crt">
    <h3 id="crt">${t('crash.title')}</h3>
    <p>${t('crash.what')}</p>
    <p>${t('crash.help')}</p>
    <textarea id="crtxt" readonly rows="5" aria-label="${t('crash.report')}"></textarea>
    <div class="crow">
      <button class="pb" id="crcopy">${t('crash.copy')}</button>
      <button class="pb" id="crload">${t('crash.reload')}</button>
    </div>
    <button class="crkeep" id="crkeep">${t('crash.keep')}</button>
  </div>`;
  document.body.appendChild(d);
  const box = /** @type {HTMLTextAreaElement} */ (d.querySelector('#crtxt')),
    btn = /** @param {string} s */ s => /** @type {HTMLElement} */ (d.querySelector(s));
  box.value = crashText();
  btn('#crcopy').onclick = e => {
    box.value = crashText();
    copyText(box.value, e.target, box, t('crash.copied'));
  };
  btn('#crload').onclick = () => location.reload();
  btn('#crkeep').onclick = () => {
    d.remove();
    halfStarted();
  };
}
window.addEventListener('error', e => {
  // Only script errors: a picture that fails to load also fires 'error', with no error object.
  if (e.error) crashShow(e.error);
});
window.addEventListener('unhandledrejection', e => {
  // The browser refusing sound before the first tap, or a cancelled load, is not a crash.
  const n = e.reason && e.reason.name;
  if (n !== 'NotAllowedError' && n !== 'AbortError') crashShow(e.reason);
});
