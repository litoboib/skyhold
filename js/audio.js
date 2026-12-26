// Settings dialog and sound effects.
import { R } from './raid.js';
import { CLASS_SOUNDS } from './classskillsound.js';
import { t } from './text.js';
import { on } from './hooks.js';
import { copyText, errClear, errLog } from './crash.js';
import { buildName } from './core.js';
import { SET, saveSet } from './settings.js';
import { UI, byId } from './dom.js';
import { applyAnimSetting } from './anim.js';
import { T3, t3Broken, t3Why } from './town3d.js';
import { GFX, gfxApply, gfxAuto } from './town3dgfx.js';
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
let nextHeal = 0;
on('fx', (kind, target, from, colour, heavy) => {
  if (!R || R.auto || document.hidden) return;
  const now = performance.now();
  if (kind === 'slam') return sfx('slam');
  if (kind === 'restore') {
    if (now < nextHeal) return;
    nextHeal = now + 350;
    return sfx('heal');
  }
  if (kind !== 'hit' || now < nextImpact) return;
  nextImpact = now + 110;
  sfx(impactOf(target, from, heavy));
});
// What a blow sounds like: by who takes it, what struck it, and whether it kills.
function impactOf(target, from, heavy) {
  if (target.c) return heavy ? 'crush' : 'struck';
  if (target.hp <= 0) return target.boss ? 'slam' : 'slain';
  if (from?.rw) return heavy ? 'pierce' : 'arrow';
  if (from?.beh === 'ranged' || from?.beh === 'healer') return heavy ? 'spell' : 'magic';
  return heavy ? 'crush' : 'clash';
}
// The same sound is never quite the same twice running: each a little higher or lower.
const TUNE = [1, 0.93, 1.06, 0.97, 1.1, 0.9, 1.03];
let tune = 0;
// Each blow is two short sweeps: [from, to, seconds, level, delay, wave].
/** @type {Record<string, [number, number, number, number, number?, OscillatorType?][]>} */
const BLOWS = {
  // A shaman's chant begins, one is broken, a fuse is lit, a keg bursts.
  chant: [
    [147, 220, 1.2, 0.09, 0, 'triangle'],
    [220, 330, 1.1, 0.06, 0.2],
  ],
  broken: [
    [1180, 420, 0.22, 0.13, 0, 'triangle'],
    [590, 180, 0.3, 0.1, 0.04, 'square'],
  ],
  fuse: [
    [2400, 3100, 0.35, 0.03, 0, 'square'],
    [2900, 2200, 0.4, 0.025, 0.2, 'square'],
  ],
  burst: [
    [160, 38, 0.6, 0.24, 0, 'triangle'],
    [420, 60, 0.32, 0.12, 0, 'square'],
  ],
  // A blow stopped by a shield, an archer drawing, a hard shot, a snare snapping shut, and Gather.
  blocked: [
    [900, 760, 0.16, 0.08, 0, 'triangle'],
    [1900, 1700, 0.12, 0.03],
  ],
  draw: [[240, 410, 0.7, 0.05, 0, 'triangle']],
  loosed: [
    [1500, 300, 0.16, 0.1, 0, 'triangle'],
    [210, 90, 0.18, 0.1, 0.02],
  ],
  snap: [
    [1400, 500, 0.08, 0.1, 0, 'square'],
    [260, 120, 0.2, 0.12, 0.03, 'triangle'],
  ],
  gather: [
    [392, 392, 0.18, 0.09, 0, 'triangle'],
    [587, 587, 0.34, 0.1, 0.16, 'triangle'],
  ],
  // The enhancers' skills, bright and rising; the sabotagers', dark and falling.
  's:Vigor': [
    [262, 392, 0.4, 0.09, 0, 'triangle'],
    [523, 784, 0.45, 0.05, 0.1],
  ],
  's:Fury': [
    [110, 330, 0.35, 0.1, 0, 'sawtooth'],
    [220, 440, 0.4, 0.07, 0.08, 'triangle'],
  ],
  's:Haste': [
    [660, 1320, 0.12, 0.06, 0, 'triangle'],
    [880, 1760, 0.12, 0.05, 0.09, 'triangle'],
    [1100, 2200, 0.14, 0.04, 0.18, 'triangle'],
  ],
  's:Ward': [
    [392, 390, 0.6, 0.08, 0, 'triangle'],
    [588, 586, 0.6, 0.05, 0.05],
  ],
  's:Focus': [
    [1318, 1320, 0.5, 0.05],
    [988, 990, 0.35, 0.05, 0.12],
  ],
  's:Edge': [
    [2100, 2700, 0.25, 0.05, 0, 'triangle'],
    [3150, 3500, 0.3, 0.025, 0.05],
  ],
  's:Pierce': [
    [1700, 340, 0.12, 0.07, 0, 'triangle'],
    [440, 660, 0.3, 0.06, 0.1, 'triangle'],
  ],
  // (the pole driven into the ground, then a horn)
  's:War Banner': [
    [150, 52, 0.16, 0.2, 0, 'triangle'],
    [294, 296, 0.3, 0.06, 0.12, 'sawtooth'],
    [440, 442, 0.45, 0.06, 0.3, 'sawtooth'],
  ],
  's:Slow': [
    [520, 130, 0.7, 0.09, 0, 'triangle'],
    [390, 98, 0.75, 0.05, 0.1],
  ],
  's:Hex': [
    [311, 220, 0.5, 0.07, 0, 'sawtooth'],
    [330, 207, 0.55, 0.06, 0.04, 'triangle'],
  ],
  's:Silence': [
    [880, 60, 0.28, 0.1, 0, 'triangle'],
    [70, 48, 0.35, 0.12, 0.22],
  ],
  's:Wither': [
    [247, 165, 0.6, 0.08, 0, 'triangle'],
    [175, 87, 0.7, 0.06, 0.12, 'sawtooth'],
  ],
  // (the cord thrown, then pulled tight)
  's:Snare': [
    [240, 900, 0.14, 0.06, 0, 'triangle'],
    [1300, 200, 0.08, 0.1, 0.16, 'square'],
    [140, 60, 0.18, 0.14, 0.18, 'triangle'],
  ],
  // A blade through empty air.
  swing: [[520, 170, 0.14, 0.045, 0, 'triangle']],
  clash: [
    [300, 90, 0.13, 0.095, 0, 'triangle'],
    [1620, 1260, 0.09, 0.04],
  ],
  crush: [
    [180, 45, 0.24, 0.18, 0, 'triangle'],
    [840, 580, 0.09, 0.04],
  ],
  struck: [
    [170, 62, 0.14, 0.12, 0, 'triangle'],
    [520, 210, 0.06, 0.03, 0.004, 'triangle'],
  ],
  arrow: [
    [1250, 320, 0.05, 0.04, 0, 'triangle'],
    [210, 80, 0.09, 0.1, 0.03, 'triangle'],
  ],
  pierce: [
    [1500, 260, 0.07, 0.06, 0, 'triangle'],
    [150, 48, 0.2, 0.16, 0.03, 'triangle'],
  ],
  magic: [
    [1046, 523, 0.16, 0.052],
    [1568, 784, 0.11, 0.024],
  ],
  spell: [
    [620, 96, 0.3, 0.09],
    [120, 42, 0.32, 0.15, 0.04, 'triangle'],
  ],
  // The last breath of a monster over the thud of its fall.
  slain: [
    [260, 74, 0.26, 0.06, 0, 'sawtooth'],
    [120, 38, 0.24, 0.17, 0.05, 'triangle'],
  ],
  slam: [
    [96, 28, 0.55, 0.3, 0, 'triangle'],
    [260, 50, 0.2, 0.09, 0.01, 'sawtooth'],
  ],
  // A low growl that rises: something heavy is coming.
  warn: [
    [70, 128, 0.5, 0.15, 0, 'sawtooth'],
    [140, 262, 0.5, 0.05, 0.04, 'triangle'],
  ],
  dodge: [
    [260, 760, 0.14, 0.035, 0, 'triangle'],
    [520, 180, 0.16, 0.03, 0.08, 'triangle'],
  ],
  heal: [
    [523, 528, 0.38, 0.045],
    [784, 790, 0.46, 0.035, 0.09],
  ],
  // A deep breath in, and the strength it brings (Second Wind).
  wind: [
    [240, 520, 0.4, 0.05],
    [392, 588, 0.5, 0.045, 0.16, 'triangle'],
    [784, 792, 0.45, 0.03, 0.34],
  ],
  // Two dull heartbeats under a low hiss (Blood Thirst).
  leech: [
    [92, 58, 0.16, 0.16, 0, 'triangle'],
    [92, 54, 0.2, 0.18, 0.2, 'triangle'],
    [330, 196, 0.42, 0.035, 0.04, 'sawtooth'],
  ],
  linked: [
    [392, 396, 0.22, 0.07, 0, 'triangle'],
    [587, 592, 0.3, 0.06, 0.07, 'triangle'],
  ],
  fallen: [
    [196, 98, 0.9, 0.16, 0, 'triangle'],
    [147, 73, 1.1, 0.13, 0.22, 'triangle'],
  ],
};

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
  if (key === 'birds' || key === 'crickets') {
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
  } else if (key === 'bells') {
    // The town's bells, all at once and none in time with another.
    for (const [f, gap, from] of [
      [196, 1.5, 0],
      [261.6, 1.15, 0.35],
      [329.6, 0.9, 0.7],
    ])
      for (let at = from; at < 7; at += gap) {
        const l = 0.09 * (1 - at / 8);
        note(f, f * 0.998, 1.6, l, at);
        note(f * 2.4, f * 2.39, 0.9, l * 0.4, at);
        note(f * 5.4, f * 5.38, 0.25, l * 0.16, at);
      }
  } else if (key === 'cheer') {
    // Many voices: each slides up and holds, a little apart from the others.
    for (let i = 0; i < 16; i++) {
      const f = 210 + ((i * 47) % 260),
        at = ((i * 0.37) % 1) * 0.9;
      note(f, f * 1.45, 0.45 + (i % 4) * 0.2, 0.016, at, 'sawtooth');
      note(f * 2.6, f * 3.1, 0.4, 0.008, at + 0.05, 'triangle');
    }
  } else if (BLOWS[key] || CLASS_SOUNDS[key]) {
    const k = TUNE[tune++ % TUNE.length];
    for (const [from, to, ...rest] of BLOWS[key] || CLASS_SOUNDS[key])
      note(from * k, to * k, ...rest);
  } else return false;
  return true;
}
export function sfx(k) {
  const v = SET.muted ? 0 : ((SET.master / 100) * SET.sfx) / 100;
  if (v <= 0) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    // Paused before the first tap, or (on an iPhone: 'interrupted') by a call or another app. Phones
    // without userActivation are asked anyway: a refusal is harmless.
    if (AC.state !== 'running' && (navigator.userActivation?.isActive ?? true))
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
  byId('slead').value = SET.lead === 'self' ? 'self' : 'tap';
  byId('sts').value = String(TEXT_SIZES.includes(SET.ts) ? SET.ts : 1);
  // Whether 3D is running on this device, and if not, why: handy when something looks wrong.
  byId('s3dwhy').textContent =
    SET.t3d === false
      ? ''
      : t3Broken || t3Why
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
byId('slead').onchange = e => {
  SET.lead = e.target.value === 'self' ? 'self' : undefined;
  saveSet();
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
