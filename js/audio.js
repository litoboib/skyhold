// Settings dialog and sound effects.
import { t } from './text.js';
import { copyText, errClear, errLog } from './crash.js';
import { UI, buildName } from './core.js';
import { applyAnimSetting } from './anim.js';
import { GFX, T3, gfxApply, gfxAuto, t3Broken, t3Why } from './town3d.js';
import { draw } from './ui.js';

export let SET = { master: 80, music: 60, sfx: 80, muted: false };
try {
  const r = localStorage.getItem('skyhold-settings');
  if (r) SET = { ...SET, ...JSON.parse(r) };
} catch (e) {}
// Text size: every font size in css/style.css is multiplied by --ts.
const TEXT_SIZES = [1, 1.15, 1.3];
export function applyTextSize() {
  const t = TEXT_SIZES.includes(SET.ts) ? SET.ts : 1;
  document.documentElement.style.setProperty('--ts', t);
}
applyTextSize();
export function saveSet() {
  try {
    localStorage.setItem('skyhold-settings', JSON.stringify(SET));
  } catch (e) {}
}
/** @type {AudioContext | null} */
let AC = null;
export function sfx(k) {
  const v = SET.muted ? 0 : ((SET.master / 100) * SET.sfx) / 100;
  if (v <= 0) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const N =
      {
        tap: [[660, 0.06]],
        win: [
          [523, 0.12],
          [659, 0.12],
          [784, 0.22],
        ],
        lose: [
          [392, 0.16],
          [311, 0.28],
        ],
      }[k] || [];
    let t = AC.currentTime;
    N.forEach(([f, d]) => {
      const o = AC.createOscillator(),
        g = AC.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25 * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(AC.destination);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d * 0.9;
    });
  } catch (e) {}
}
function setUI() {
  document.querySelectorAll('[data-vol]').forEach(i => {
    const k = i.dataset.vol;
    i.value = SET[k];
    document.getElementById('v-' + k).textContent = SET[k] + '%';
    i.disabled = SET.muted;
  });
  document.getElementById('smute').checked = SET.muted;
  document.getElementById('sanim').checked = SET.anim !== false;
  document.getElementById('s3d').checked = SET.t3d !== false;
  const sg = document.getElementById('sgfx');
  sg.value = GFX[SET.gfx] ? SET.gfx : 'auto';
  sg.options[0].textContent = t('set.gfx.autoHere', { level: GFX[gfxAuto()].n });
  // Crash reports kept on this device (js/crash.js), for a tester to copy.
  const errs = errLog();
  document.getElementById('sver').textContent = t('set.version', { v: buildName() });
  document.getElementById('serr').hidden = !errs.length;
  document.getElementById('serrn').textContent = String(errs.length);
  document.getElementById('serrcopy').textContent = t('set.errors.copy');
  sg.disabled = SET.t3d === false;
  document.getElementById('sts').value = String(TEXT_SIZES.includes(SET.ts) ? SET.ts : 1);
  // Whether 3D is running on this device, and if not, why: handy when something looks wrong.
  document.getElementById('s3dwhy').textContent =
    SET.t3d === false
      ? ''
      : t3Broken
        ? '3D is off on this device: ' + (t3Why || 'no WebGL') + '. Using 2D.'
        : !window.THREE
          ? '3D is not available. Using 2D.'
          : T3 && T3.ok
            ? '3D is running.'
            : T3
              ? '3D is starting…'
              : '3D starts when you walk the town.';
}
export function openSet(o) {
  document.getElementById('settings').hidden = !o;
  if (o) {
    setUI();
    document.getElementById('sclose').focus();
  } else document.getElementById('lset').focus();
}
document.getElementById('lset').onclick = () => openSet(true);
document.getElementById('serrcopy').onclick = e =>
  copyText(
    errLog()
      .map(r => r.text)
      .join('\n\n----------\n\n'),
    e.target,
    document.getElementById('serrtxt'),
    t('crash.copied'),
  );
document.getElementById('serrclear').onclick = () => {
  errClear();
  setUI();
};
document.getElementById('sclose').onclick = document.getElementById('sdone').onclick = () =>
  openSet(false);
document.getElementById('settings').onclick = e => {
  if (e.target.id === 'settings') openSet(false);
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !document.getElementById('settings').hidden) openSet(false);
});
document.querySelectorAll('[data-vol]').forEach(i => {
  i.oninput = () => {
    SET[i.dataset.vol] = +i.value;
    document.getElementById('v-' + i.dataset.vol).textContent = i.value + '%';
    saveSet();
  };
  i.onchange = () => sfx('tap');
});
document.getElementById('smute').onchange = e => {
  SET.muted = e.target.checked;
  saveSet();
  setUI();
};
document.getElementById('sanim').onchange = e => {
  SET.anim = e.target.checked;
  saveSet();
  applyAnimSetting();
};
document.getElementById('sgfx').onchange = e => {
  SET.gfx = e.target.value === 'auto' ? undefined : e.target.value;
  saveSet();
  gfxApply();
};
document.getElementById('sts').onchange = e => {
  SET.ts = Number(e.target.value);
  saveSet();
  applyTextSize();
};
document.getElementById('s3d').onchange = e => {
  SET.t3d = e.target.checked;
  saveSet();
  setUI();
  if (UI.tab === 'town') draw();
};
document.addEventListener('click', e => {
  if (e.target.closest('button')) sfx('tap');
});
