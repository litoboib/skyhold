// The doorstop (js/doorstop.js) on screen. In the streets Orrin the baker stands on the Great
// Square, drawn as a townsperson, and speaks as your champion comes up to him; on the town's map a
// card over it says the same, until the player goes on.
import { t } from './text.js';
import { doorstopLines, doorstopTold } from './doorstop.js';
import { SQ, sqStand } from './square3d.js';
import { keeperStand } from './square3dkeepers.js';
import { at } from './stonebridge.js';
import { blocked } from './stonebridgeblock.js';
import { T3 } from './town3d.js';
import { t3Free } from './town3dfree.js';
import { TW } from './townwalk.js';
import { twPanel, twTalking } from './townwalkpanel.js';

// Orrin: how he looks, where on the square he may stand (bearing and distance from the fountain;
// the first that is free), how near you come before he speaks, and how far off he is let go.
const BAKER = {
    look: { role: 'tank', col: '#d9c9a3', look: { frame: 1, cut: 1, hair: 5, skin: 0 } },
    name: 'sq.name.baker',
    title: 'sq.title.baker',
    greet: 3,
  },
  SPOTS = [
    [150, 7.5],
    [210, 7.5],
    [120, 9],
    [240, 9],
  ],
  NEAR = 3,
  FAR = 12;
/** @type {any} */
let orrin = null,
  heard = false, // (he has spoken to you this time you came up to him)
  line = 0; // (which line the card on the map shows)

function leave() {
  const i = SQ.keepers.indexOf(orrin);
  if (i >= 0) SQ.keepers.splice(i, 1);
  orrin.holder.removeFromParent();
  t3Free(orrin.holder);
  orrin = null;
}
/** Each frame of the streets (js/townwalk.js): Orrin comes, speaks when you are near, and goes. */
export function doorstopNow() {
  if (!SQ.scene || !T3?.ready || !TW) return;
  if (orrin && orrin.holder.parent !== SQ.scene) orrin = null; // (the town was built anew)
  const lines = doorstopLines();
  if (!orrin) {
    if (!lines) return;
    const [x, z] = SPOTS.map(([deg, r]) => at(deg, r)).find(([x, z]) => !blocked(x, z)) || [0, 8];
    orrin = keeperStand(BAKER, x, z, Math.atan2(SQ.x - x, SQ.z - z));
  }
  const { x, z } = orrin.holder.position,
    d = Math.hypot(x - SQ.x, z - SQ.z);
  // (Once there is nothing left to say he is gone as soon as nobody looks, or you are far off.)
  if (!lines) return void ((!twTalking() && !orrin.seen) || d > FAR ? leave() : 0);
  if (d > NEAR + 1) heard = false;
  if (d > NEAR || heard || twTalking() || TW.guide || TW.pickWho) return;
  heard = true;
  sqStand(SQ.x, SQ.z);
  orrin.holder.children[0].rotation.y = Math.atan2(SQ.x - x, SQ.z - z);
  TW.sel = null;
  TW.msg = `<b>${t(BAKER.name)}</b>`;
  TW.talk = {
    ...{ msg: TW.msg, keeper: orrin, line: lines[0], note: '', acts: '' },
    ...{ more: lines.slice(1), told: doorstopTold },
  };
  twPanel();
}
/** The same on the town's map: a card over it, a line at a time; nothing when there is nothing to say. */
export function doorstopHtml() {
  const lines = doorstopLines();
  return lines
    ? `<section class="hcard" id="sbloaf"><h3>${t('sq.baker')}</h3><p class="pd">“${lines[Math.min(line, lines.length - 1)]}”</p><button class="chip" id="sbloafok">${t('open.next')}</button></section>`
    : '';
}
/** Its button, in page el: the next line, or heard; `then` draws the page again. */
export function doorstopBind(/** @type {HTMLElement} */ el, /** @type {() => void} */ then) {
  const ok = /** @type {HTMLElement | null} */ (el.querySelector('#sbloafok'));
  if (ok)
    ok.onclick = () => {
      if (++line >= (doorstopLines()?.length || 0)) {
        line = 0;
        doorstopTold();
      }
      then();
    };
}
