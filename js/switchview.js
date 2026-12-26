// Changing the champion you play with the right thumb: a small portrait for each of the party at the
// right end of the bottom row, under the big attack button. A tap makes that one yours (as a tap on
// their portrait at the top left does: raidSelect in js/raidcontrol.js). Each keeps its place, and
// the one you play is lit, so a second tap in the same spot changes nothing.
import { t } from './text.js';
import { byId } from './dom.js';
import { portrait } from './hero.js';
import { figSoon } from './fig3d.js';
import { R } from './raid.js';
import { raidToast } from './raidfight.js';
import { raidHud } from './raidscreen.js';
import { raidPickAlly, raidSelect, raidWheelUnit } from './raidcontrol.js';

/** The row of portraits (part of raidHud). */
export function switchHud() {
  const row = byId('rswitch'),
    wheel = byId('rwheel');
  if (!R) return;
  const live = R.units.filter(u => !u.dead),
    // (Only where the wheel is: while the player has a champion's skills under the thumb.)
    // (Not in a town's defense: its many defenders are chosen on the field.)
    shown = !wheel.hidden && !R.over && R.ex && !R.auto && R.mode !== 'street' && live.length > 1,
    sig = shown ? R.units.map(u => u.name + +!!u.dead).join() : '';
  if (row.hidden !== !shown) row.hidden = !shown;
  if (row.dataset.sig !== sig) {
    row.dataset.sig = sig;
    row.dataset.faces = '';
    row.innerHTML = shown
      ? R.units
          .map((u, i) =>
            u.dead
              ? '<i></i>' // (the fallen leave a gap: the others keep their places under the thumb)
              : `<button type="button" data-rsw="${i}" aria-label="${t('raid.play', { name: u.name })}" aria-pressed="false">${portrait(u.c, true)}</button>`,
          )
          .join('')
      : '';
  }
  // Their faces, once the portraits at the top left have drawn everyone's (js/raidparty.js): the
  // pictures are made by then, and are only put here.
  if (
    shown &&
    row.dataset.faces !== sig &&
    Number(byId('rparty').dataset.nextFace) >= R.units.length
  ) {
    row.dataset.faces = sig;
    for (const b of row.querySelectorAll('button')) {
      const por = b.querySelector('.por'),
        url = por?.querySelector('img, .pfc') ? '' : figSoon(R.units[Number(b.dataset.rsw)].c);
      if (!por || !url) continue;
      const face = document.createElement('i');
      face.className = 'pfc';
      face.style.backgroundImage = 'url(' + url + ')';
      por.prepend(face);
    }
  }
  const mine = raidWheelUnit();
  for (const b of row.querySelectorAll('button')) {
    const on = String(R.units[Number(b.dataset.rsw)] === mine);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
  }
}
document.addEventListener('click', e => {
  const b = e.target instanceof Element ? e.target.closest('[data-rsw]') : null;
  if (!(b instanceof HTMLElement) || !R || R.over) return;
  const u = R.units[Number(b.dataset.rsw)];
  if (!u || u.dead) return;
  // Picking an ally for a Shield Bubble: their small portrait picks them, as the one at the top
  // left does (js/raidscreen.js), the healer's own too.
  if (R.pv?.pick) {
    const m = raidPickAlly(u);
    if (m) raidToast(m);
    return raidHud();
  }
  if (u !== raidWheelUnit()) raidSelect(u);
});
