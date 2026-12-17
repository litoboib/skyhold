// The crash screen (its wording is in js/text.js): if the game hits an error it did not expect, it says so instead of freezing
// on a blank or stuck screen, with a short report to copy (what failed and where, the screen
// size and the browser; nothing personal). Loaded first, so it also catches errors while the
// other scripts load.
const CRASH = { shown: false, list: [] };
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
    'Save version: ' + g(() => SAVE_V, '?') + ' · view: ' + g(() => view + '/' + tab, '?'),
    'Screen: ' + innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1),
    'Browser: ' + navigator.userAgent,
    '',
    ...CRASH.list.slice(0, 3),
  ].join('\n');
}
function crashShow(err) {
  const msg = (err && (err.stack || err.message)) || String(err);
  CRASH.list.push(msg.split('\n').slice(0, 8).join('\n'));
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
  const box = d.querySelector('#crtxt');
  box.value = crashText();
  d.querySelector('#crcopy').onclick = e => {
    box.value = crashText();
    const done = () => (e.target.textContent = t('crash.copied'));
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(box.value).then(done, () => {
        box.select();
        document.execCommand('copy') && done();
      });
    else {
      box.select();
      document.execCommand('copy') && done();
    }
  };
  d.querySelector('#crload').onclick = () => location.reload();
  d.querySelector('#crkeep').onclick = () => d.remove();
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
