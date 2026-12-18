// Settings dialog and sound effects.
import { t } from './text.js';
import { copyText, errClear, errLog } from './crash.js';
import { UI, buildName, byId } from './core.js';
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
    const ac = AC;
    N.forEach(([f, d]) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25 * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ac.destination);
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
    byId('v-' + k).textContent = SET[k] + '%';
    i.disabled = SET.muted;
  });
  byId('smute').checked = SET.muted;
  byId('sanim').checked = SET.anim !== false;
  byId('s3d').checked = SET.t3d !== false;
  const sg = byId('sgfx');
  sg.value = GFX[SET.gfx] ? SET.gfx : 'auto';
  sg.options[0].textContent = t('set.gfx.autoHere', { level: GFX[gfxAuto()].n });
  // Crash reports kept on this device (js/crash.js), for a tester to copy.
  const errs = errLog();
  byId('sver').textContent = t('set.version', { v: buildName() });
  byId('serr').hidden = !errs.length;
  byId('serrn').textContent = String(errs.length);
  byId('serrcopy').textContent = t('set.errors.copy');
  sg.disabled = SET.t3d === false;
  byId('sts').value = String(TEXT_SIZES.includes(SET.ts) ? SET.ts : 1);
  // Whether 3D is running on this device, and if not, why: handy when something looks wrong.
  byId('s3dwhy').textContent =
    SET.t3d === false
      ? ''
      : t3Broken
        ? t('set.3d.off', { why: t3Why || 'no WebGL' })
        : !window.THREE
          ? t('set.3d.none')
          : T3 && T3.ok
            ? t('set.3d.on')
            : T3
              ? t('set.3d.starting')
              : t('set.3d.later');
}
export function openSet(o) {
  byId('settings').hidden = !o;
  if (o) {
    setUI();
    byId('sclose').focus();
  } else byId('lset').focus();
}
byId('lset').onclick = () => openSet(true);
byId('serrcopy').onclick = e =>
  copyText(
    errLog()
      .map(r => r.text)
      .join('\n\n----------\n\n'),
    e.target,
    byId('serrtxt'),
    t('crash.copied'),
  );
byId('serrclear').onclick = () => {
  errClear();
  setUI();
};
byId('sclose').onclick = byId('sdone').onclick = () => openSet(false);
byId('settings').onclick = e => {
  if (e.target.id === 'settings') openSet(false);
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !byId('settings').hidden) openSet(false);
});
document.querySelectorAll('[data-vol]').forEach(i => {
  i.oninput = () => {
    SET[i.dataset.vol] = +i.value;
    byId('v-' + i.dataset.vol).textContent = i.value + '%';
    saveSet();
  };
  i.onchange = () => sfx('tap');
});
byId('smute').onchange = e => {
  SET.muted = e.target.checked;
  saveSet();
  setUI();
};
byId('sanim').onchange = e => {
  SET.anim = e.target.checked;
  saveSet();
  applyAnimSetting();
};
byId('sgfx').onchange = e => {
  SET.gfx = e.target.value === 'auto' ? undefined : e.target.value;
  saveSet();
  gfxApply();
};
byId('sts').onchange = e => {
  SET.ts = Number(e.target.value);
  saveSet();
  applyTextSize();
};
byId('s3d').onchange = e => {
  SET.t3d = e.target.checked;
  saveSet();
  setUI();
  if (UI.tab === 'town') draw();
};
document.addEventListener('click', e => {
  if (/** @type {Element} */ (e.target).closest('button')) sfx('tap');
});
