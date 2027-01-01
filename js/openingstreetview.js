// The opening's street fight on screen (rules: js/openingstreet.js; the street in 3D:
// js/openingstreet3d.js): the lesson of the moment, the last words, and the street on the flat map
// where there is no 3D. The battle screen (js/raidscreen.js) and the flat map (js/raiddraw.js) call
// these where they show any other battle.
import { shoots } from './freeshot.js';
import { t } from './text.js';
import { tm } from './mode.js';
import { byId, qs } from './dom.js';
import { RUN, S } from './core.js';
import { openingOn, playedBefore } from './opening.js';
import { STREET } from './openingdata.js';
import { fxOffset } from './fx.js';
import { hitFlash } from './hitfx.js';
import { R, raidClose, raidRng } from './raid.js';

/** Whether the player walks with a thumb (else with the arrow keys). */
const thumb = () => matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
/** The line of the lesson now. */
function lesson() {
  const k = R.street.k;
  if (k === 'walk') return t(thumb() ? 'open.lesson.walk' : 'open.lesson.keys');
  // (The button never walks them there: js/freeshot.js.)
  if (k === 'strike' && shoots(R.units[0])) return t('open.lesson.shoot');
  return t('open.lesson.' + k, { name: R.units[0].name });
}
/** What the top bar says of it: the goblins left, as in every other battle. */
export const streetTop = () =>
  `<b>${t('open.streetName')}</b><span>👺 ${R.gobs.length - R.killed}/${R.gobs.length}</span>`;

/** Shows the lesson, or puts it away when another battle is on (from raidHud, js/raidscreen.js). */
export function streetHud(/** @type {boolean} */ full) {
  const raid = byId('raid'),
    here = R.mode === 'street' && !!R.street; // (not yet while the battle opens)
  if (!here) {
    delete raid.dataset.lesson;
    return;
  }
  // (Whoever has played before has every button from the start.)
  raid.dataset.lesson = playedBefore() ? 'all' : R.street.k;
  let el = document.getElementById('rlesson');
  if (!el) {
    el = document.createElement('p');
    el.id = 'rlesson';
    el.setAttribute('role', 'status');
    qs(raid, '.rwrap').append(el);
  }
  const say = R.over ? '' : lesson();
  if (el.textContent !== say) {
    el.textContent = say;
    el.classList.remove('in');
    void el.offsetWidth;
    el.classList.add('in');
  }
  el.hidden = !say;
  // Leaving is for those who know the way; the first time there is nowhere to go but on.
  byId('rret').hidden = R.over || !playedBefore();
  if (!R.over || !full) return;
  const name = R.units[0].name,
    box = byId('rres');
  box.hidden = false;
  box.innerHTML = `<h2>${R.won ? t('open.held') : tm('open.fell', { name })}</h2><p>${R.won ? t('open.heldSay', { name }) : tm('open.fellSay', { name })}</p><button class="pb" id="rdone">${t('open.next')}</button>`;
  byId('rdone').onclick = raidClose;
}
/** Past the fight, for whoever has played before: nobody is hurt by it, and nothing is won. */
export function streetSkip() {
  if (R?.mode !== 'street' || R.over || !S.opening) return;
  openingOn(true);
  RUN.busy = false;
  raidClose();
}

// ---------- the flat map ----------
/** The street from above, instead of a dungeon's halls. @param {CanvasRenderingContext2D} x */
export function streetFloor(x, ox = 0, oy = 0, w = 0, h = 0) {
  const { road, square } = STREET,
    rnd = raidRng(41);
  x.fillStyle = '#2c2a33';
  x.fillRect(ox, oy, w, h);
  // The cobbles, over the whole of it: the houses stand on them.
  x.fillStyle = '#5b5661';
  for (const f of R.map.floors) x.fillRect(f.x - 6, f.y - 6, f.w + 12, f.h + 12);
  x.fillRect(road.x - 6, -200, road.w + 12, 400);
  x.fillStyle = '#6a6470';
  for (let i = 0; i < 420; i++) {
    const px = 30 + rnd() * (R.map.w - 60),
      py = rnd() * R.map.h,
      f = R.map.floors.find(
        (/** @type {any} */ f) => px > f.x && px < f.x + f.w - 14 && py > f.y && py < f.y + f.h - 8,
      );
    if (f) x.fillRect(px, py, 9 + rnd() * 7, 5 + rnd() * 3);
  }
  // Houses: a roof of two slopes towards the road, with a lit window under it.
  const rows = [
    [-40, 145],
    [150, 145],
    [364, 112],
    [544, 172],
    [724, 196],
  ];
  rows.forEach(([y, tall], i) => {
    for (const side of [0, 1]) {
      const edge =
          i === 4 ? (side ? square.x + square.w : square.x) : side ? road.x + road.w : road.x,
        wide = 170,
        left = side ? edge + 4 : edge - wide - 4,
        roof = (i + side) % 2 ? '#7d4438' : '#4d5a78';
      x.fillStyle = 'rgba(0,0,0,.35)';
      x.fillRect(left + 5, y + 8, wide, tall);
      x.fillStyle = roof;
      x.fillRect(left, y, wide, tall);
      x.fillStyle = 'rgba(255,255,255,.1)';
      x.fillRect(side ? left : left + wide / 2, y, wide / 2, tall);
      x.fillStyle = '#ffcf7d';
      const door = side ? left - 3 : left + wide - 3;
      x.fillRect(door, y + tall * 0.3, 6, 14);
      x.fillRect(door, y + tall * 0.66, 6, 14);
    }
  });
  // The barricade.
  for (let i = 0; i < 12; i++) {
    x.save();
    x.translate(road.x + 10 + i * 20, road.y - 12 + (i % 3) * 5);
    x.rotate(i * 0.9);
    x.fillStyle = i % 2 ? '#7a5636' : '#5a3d28';
    x.fillRect(-11, -8, 22, 16);
    x.restore();
  }
}
/** A guard on the flat map. @param {CanvasRenderingContext2D} x @param {any} k */
export function guardDot(x, k) {
  const o = fxOffset(k),
    px = k.x + o.x,
    py = k.y + o.y;
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.beginPath();
  x.ellipse(px, py + 9, 11, 4.5, 0, 0, 7);
  x.fill();
  x.fillStyle = hitFlash(k) > 0.18 ? '#fff' : '#5b7fb8';
  x.strokeStyle = '#d6dee8';
  x.lineWidth = 2;
  x.beginPath();
  x.arc(px, py, 11, 0, 7);
  x.fill();
  x.stroke();
  x.fillStyle = '#d6dee8';
  x.fillRect(px - 6, py - 2, 12, 3);
  if (k.foe) return;
  x.fillStyle = '#123';
  x.fillRect(px - 11, py - 19, 22, 3);
  x.fillStyle = '#6fa8e8';
  x.fillRect(px - 11, py - 19, (22 * k.hp) / k.max, 3);
}
/** Those who fight on beyond the barricade. @param {CanvasRenderingContext2D} x */
export function beyondDots(x) {
  for (const o of R.beyond || []) {
    if (o.guard) {
      guardDot(x, o);
      continue;
    }
    const at = fxOffset(o);
    x.fillStyle = '#6fa04a';
    x.beginPath();
    x.arc(o.x + at.x, o.y + at.y, 9, 0, 7);
    x.fill();
  }
}
