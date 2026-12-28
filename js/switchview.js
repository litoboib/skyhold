// Changing the champion you play with the right thumb: small portraits at the right end of the bottom
// row, of everyone but the one you play. A tap makes that one yours (as a tap on their portrait at the
// top left does: raidSelect in js/raidcontrol.js), and the one you played takes their place there, so
// nobody else moves under the thumb.
import { t } from './text.js';
import { byId } from './dom.js';
import { portrait } from './hero.js';
import { figSoon } from './fig3d.js';
import { R } from './raid.js';
import { raidToast } from './raidfight.js';
import { raidHud } from './raidscreen.js';
import { raidPickAlly, raidSelect, raidWheelUnit } from './raidcontrol.js';

/** Whose place is whose in the row (numbers in R.units), who is played, and in which battle.
 * @type {{ of: any, mine: number, at: number[] }} */
let seats = { of: null, mine: -1, at: [] };
/** @param {any[]} units @param {number} mine */
function seated(units, mine) {
  if (seats.of !== units || seats.at.length !== units.length - 1)
    seats = { of: units, mine, at: units.map((_, i) => i).filter(i => i !== mine) };
  else if (seats.mine !== mine) {
    seats.at[seats.at.indexOf(mine)] = seats.mine;
    seats.mine = mine;
  }
  return seats.at;
}
/** The row of portraits (part of raidHud). */
export function switchHud() {
  const row = byId('rswitch'),
    wheel = byId('rwheel');
  if (!R) return;
  const live = R.units.filter(u => !u.dead),
    mine = R.units.indexOf(raidWheelUnit()),
    // (Only where the wheel is: while the player has a champion's skills under the thumb.)
    // (Not in a town's defense: its many defenders are chosen on the field.)
    shown =
      !wheel.hidden &&
      !R.over &&
      R.ex &&
      !R.auto &&
      R.mode !== 'street' &&
      live.length > 1 &&
      mine >= 0,
    order = shown ? seated(R.units, mine) : [],
    sig = order.map(i => i + R.units[i].name + +!!R.units[i].dead).join();
  if (row.hidden !== !shown) row.hidden = !shown;
  if (row.dataset.sig !== sig) {
    row.dataset.sig = sig;
    row.dataset.faces = '';
    row.innerHTML = order
      .map(i => {
        const u = R.units[i];
        return u.dead
          ? '<i></i>' // (the fallen leave a gap: the others keep their places under the thumb)
          : `<button type="button" data-rsw="${i}" aria-label="${t('raid.play', { name: u.name })}">${portrait(u.c, true)}</button>`;
      })
      .join('');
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
}
document.addEventListener('click', e => {
  const b = e.target instanceof Element ? e.target.closest('[data-rsw]') : null;
  if (!(b instanceof HTMLElement) || !R || R.over) return;
  const u = R.units[Number(b.dataset.rsw)];
  if (!u || u.dead) return;
  // Picking an ally for a Shield Bubble: their small portrait picks them, as the one at the top
  // left does (js/raidscreen.js).
  if (R.pv?.pick) {
    const m = raidPickAlly(u);
    if (m) raidToast(m);
    return raidHud();
  }
  if (u !== raidWheelUnit()) raidSelect(u);
});
