// The settings dialog, and the text's size. What is set is kept by js/settings.js.
import { t } from './text.js';
import { copyText, errClear, errLog } from './crash.js';
import { buildName } from './core.js';
import { SET, saveSet } from './settings.js';
import { UI, byId } from './dom.js';
import { applyAnimSetting } from './anim.js';
import { T3, t3Broken, t3Why } from './town3d.js';
import { GFX, gfxApply, gfxAuto } from './town3dgfx.js';
import { draw } from './ui.js';
import { sfx } from './audio.js';

// Text size: every font size in css/ is multiplied by --ts.
const TEXT_SIZES = [1, 1.15, 1.3];
export function applyTextSize() {
  const t = TEXT_SIZES.includes(SET.ts) ? SET.ts : 1;
  document.documentElement.style.setProperty('--ts', t);
}
applyTextSize();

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
