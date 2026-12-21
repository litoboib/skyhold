// Settings dialog and sound effects.
import { R } from './raid.js';
import { t } from './text.js';
import { on } from './hooks.js';
import { copyText, errClear, errLog } from './crash.js';
import { buildName } from './core.js';
import { SET, saveSet } from './settings.js';
import { UI, byId } from './dom.js';
import { applyAnimSetting } from './anim.js';
import { GFX, T3, gfxApply, gfxAuto, t3Broken, t3Why } from './town3d.js';
import { draw } from './ui.js';

// Text size: every font size in css/ is multiplied by --ts.
const TEXT_SIZES = [1, 1.15, 1.3];
export function applyTextSize() {
  const t = TEXT_SIZES.includes(SET.ts) ? SET.ts : 1;
  document.documentElement.style.setProperty('--ts', t);
}
applyTextSize();
/** @type {AudioContext | null} */
let AC = null;
// The rules ask for sounds with a signal (js/hooks.js).
on('sound', k => sfx(k));
// One impact per short real-time window, even on multi-target spells at 4x.
let nextImpact = 0;
on('fx', (kind, target, from, colour, heavy) => {
  if (kind !== 'hit' || !R || R.mode !== 'raid' || R.auto || document.hidden) return;
  const now = performance.now();
  if (now < nextImpact) return;
  nextImpact = now + 110;
  sfx(
    heavy ? 'crush' : from && (from.beh === 'ranged' || from.beh === 'healer') ? 'magic' : 'clash',
  );
});

// Short pitch sweeps give sword strikes a low body and metallic edge.
// Bell partials overlap as each district is reclaimed.
function battleSound(ac, key, volume) {
  const note = (start, end, duration, level, delay = 0, type = 'sine') => {
    const at = ac.currentTime + delay;
    const oscillator = ac.createOscillator(),
      gain = ac.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * volume, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    oscillator.connect(gain).connect(ac.destination);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.01);
  };
  if (
    key === 'stoneStep' ||
    key === 'grassStep' ||
    key === 'wetStep' ||
    key === 'woodStep' ||
    key === 'snowStep'
  ) {
    const pitch = { stoneStep: 470, grassStep: 135, wetStep: 710, woodStep: 255, snowStep: 340 }[
      key
    ];
    note(pitch, 58, 0.086, 0.045, 0, 'triangle');
    if (key === 'wetStep') note(380, 810, 0.065, 0.013, 0.037);
    if (key === 'snowStep') note(810, 145, 0.092, 0.012, 0.022, 'triangle');
  } else if (key === 'birds' || key === 'crickets') {
    const f = key === 'birds' ? 1850 : 3600;
    note(f, f * 1.35, 0.116, 0.016);
    note(f * 1.18, f, 0.16, 0.012, 0.155);
  } else if (key === 'murmur') {
    [165, 204, 182, 258, 230].forEach((p, i) =>
      note(p, p * 0.91, 0.143, 0.018, i * 0.15 + (i > 2 ? 0.23 : 0), 'triangle'),
    );
  } else if (key === 'liberate') {
    [392, 587.33, 784].forEach((f, i) => {
      note(f, f, 0.8, 0.12, i * 0.115);
      note(f * 2.01, f * 2, 0.38, 0.036, i * 0.115);
    });
  } else if (key === 'magic') {
    note(1046, 523, 0.16, 0.052);
    note(1568, 784, 0.11, 0.024);
  } else if (key === 'clash' || key === 'crush') {
    const heavy = key === 'crush';
    note(
      heavy ? 180 : 300,
      heavy ? 45 : 90,
      heavy ? 0.24 : 0.13,
      heavy ? 0.18 : 0.095,
      0,
      'triangle',
    );
    note(heavy ? 840 : 1620, heavy ? 580 : 1260, 0.09, 0.04);
  } else return false;
  return true;
}
export function sfx(k) {
  const v = SET.muted ? 0 : ((SET.master / 100) * SET.sfx) / 100;
  if (v <= 0) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended' && navigator.userActivation?.isActive)
      void AC.resume().catch(() => {});
    if (battleSound(AC, k, v)) return;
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
  byId('ssq').checked = SET.sq === true;
  byId('ssq').disabled = SET.t3d === false;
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
// The Stonebridge preview (js/square3d.js): a button for it in the Town's streets.
byId('ssq').onchange = e => {
  SET.sq = e.target.checked;
  saveSet();
  if (UI.tab === 'town') draw();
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
