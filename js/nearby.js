// What is near you, as in Diablo Immortal: when your champion (or, exploring a dungeon, the
// party's leader) comes close to a person, a building, a piece of furniture, a chest or a door,
// it is lit up with its name over it (nearMark, in the 3D views' overlays), and a round button
// shows at the bottom right to talk, enter, open or look (nearHud). Tapping the thing itself
// still works too. The keyboard's Enter uses the same search (keys.js).
import { t } from './text.js';
import { R, rdist } from './raid.js';
import { delveLead, delveSeen, delveTap } from './delve.js';
import { propUse } from './interiorroom.js';
import { IN, inTap } from './interior.js';
import { TW } from './townwalk.js';
import { keyScene } from './keys.js';
import { SQ, sqGo, sqMeet } from './square3d.js';
import { keeperOf } from './square3dkeepers.js';
import { SBP } from './square3dplaces.js';
import { sbDoorName } from './square3dnames.js';
import { tfxOn } from './townfx.js';

export const NEAR = {
  reach: 70, // how near (in the view's units) something must be for its button to show
  keyReach: 110, // the keyboard's Enter reaches a little further
  delve: 80, // a chest or a door near the party's leader
  every: 150, // ms between looks
  sq: 2.6, // in Stonebridge (in its units, metres and a half): how near a place's front must be
  sqKey: 4, // and for the keyboard's Enter
};
/**
 * Something near: where to tap it (x, y), where it stands (fx, fy) and how big its mark is (r),
 * its name and icon, what the button says, the key that tells it apart, and whether it is someone
 * to talk to (person).
 * @typedef {{ x: number, y: number, fx: number, fy: number, r: number, name: string,
 *   icon: string, verb: string, key: any, person?: boolean }} Near
 */
/** @param {string} sc @param {number} [reach] @returns {Near | null} */
export function nearOf(sc, reach = NEAR.reach) {
  if (sc === 'raid') return nearDelve();
  if (sc === 'square') return nearSquare(reach === NEAR.keyReach ? NEAR.sqKey : NEAR.sq);
  const G = sc === 'inside' ? IN : null;
  if (!G || !G.you) return null;
  const you = G.you;
  /** @type {Near | null} */
  let best = null,
    bd = reach;
  G.men.forEach((/** @type {any} */ m) => {
    const d = Math.hypot(m.x - you.x, m.y - you.y);
    if (m === you || d >= bd) return;
    bd = d;
    const name = m.c ? m.c.name : t('near.someone');
    best = {
      x: m.x,
      y: m.y,
      fx: m.x,
      fy: m.y,
      r: 16,
      name,
      icon: '💬',
      verb: t('near.talk'),
      key: m,
      person: true,
    };
  });
  G.room.props.forEach((/** @type {any} */ q) => {
    if (!propUse(q)) return;
    const nx = Math.max(q.x, Math.min(you.x, q.x + q.w)),
      ny = Math.max(q.y, Math.min(you.y, q.y + q.h)),
      d = Math.hypot(nx - you.x, ny - you.y);
    if (d >= bd) return;
    bd = d;
    best = {
      x: q.x + q.w / 2,
      y: q.y + q.h / 2,
      fx: q.x + q.w / 2,
      fy: q.y + q.h / 2,
      r: Math.max(14, Math.min(60, Math.max(q.w, q.h) / 2)),
      name: q.n || '',
      icon: q.e || q.icon || '🔎',
      verb: t('near.look'),
      key: q,
    };
  });
  return best;
}
// In Stonebridge: whoever or whichever place's front is nearest your champion.
function nearSquare(/** @type {number} */ reach) {
  /** @type {Near | null} */
  let best = null,
    bd = reach;
  for (const p of SBP.list) {
    // (a shopkeeper answers for their shop, also where they stand out of doors, away from its door)
    const keeper = keeperOf(p.q),
      far = (/** @type {number[]} */ at) => Math.hypot(at[0] - SQ.x, at[1] - SQ.z),
      out = keeper?.k.stand,
      [x, y] = out && far(out) < far(p.door) ? out : p.door,
      d = far([x, y]);
    if (d >= bd) continue;
    bd = d;
    const q = p.q,
      pr = p.pr,
      person = !!keeper;
    best = {
      x,
      y,
      fx: x,
      fy: y,
      r: 1,
      name: q ? q.n : pr.n,
      icon: person ? '💬' : q ? (q.empty ? '🔨' : q.portal ? '🌀' : '🚪') : pr.e,
      verb: t(person ? 'near.talk' : q ? (q.empty ? 'near.build' : 'near.enter') : 'near.look'),
      key: p,
      person,
    };
  }
  for (const m of TW.men) {
    const d = Math.hypot(m.x - SQ.x, m.z - SQ.z);
    if (m === TW.you || d >= bd) continue;
    bd = d;
    best = {
      x: m.x,
      y: m.z,
      fx: m.x,
      fy: m.z,
      r: 0.5,
      name: m.c.name,
      icon: '💬',
      verb: t('near.talk'),
      key: m,
      person: true,
    };
  }
  return best;
}
// Exploring a dungeon: a closed chest or door the party can see, near its leader.
function nearDelve() {
  if (!R || !R.ex || R.over || R.auto || !R.map) return null;
  delveLead(); // (someone living leads, and the fall of the last is told)
  const lead = R.lead;
  if (!lead) return null;
  /** @type {Near | null} */
  let best = null,
    bd = NEAR.delve;
  (R.map.chests || []).forEach((/** @type {any} */ c) => {
    const d = rdist(c, lead);
    if (c.open || d >= bd || !delveSeen(c)) return;
    bd = d;
    best = {
      x: c.x,
      y: c.y,
      fx: c.x,
      fy: c.y,
      r: 16,
      name: t(c.find ? 'near.road.' + c.find : 'near.chest'),
      icon: '🧰',
      verb: t('near.open'),
      key: c,
    };
  });
  (R.map.doors || []).forEach((/** @type {any} */ dr) => {
    const d = rdist(dr, lead);
    if (dr.open || d >= bd || !delveSeen(dr)) return;
    bd = d;
    best = {
      x: dr.x,
      y: dr.y,
      fx: dr.x,
      fy: dr.y,
      r: 20,
      name: t('near.door'),
      icon: '🚪',
      verb: t('near.open'),
      key: dr,
    };
  });
  return best;
}
// Uses the thing: the same as tapping it.
export function nearUse(/** @type {string} */ sc, /** @type {Near} */ n) {
  if (sc === 'square') n.key.c ? sqMeet(n.key) : sqGo(n.key);
  else if (sc === 'inside') inTap(n.x, n.y);
  else if (sc === 'raid') delveTap(n.x, n.y, 'use');
}
// Whether the thing's own panel is already open (then its button steps aside).
function nearOpen(/** @type {string} */ sc, /** @type {Near} */ n) {
  const sel = sc === 'square' ? TW && TW.sel : sc === 'inside' ? IN && IN.sel : null;
  if (sc === 'square')
    return (
      !!sel &&
      (sel.m === n.key || (!!sel.q && sel.q === n.key.q) || (!!sel.pr && sel.pr === n.key.pr))
    );
  return !!sel && (sel.m === n.key || sel.q === n.key || sel.pr === n.key);
}

// ---------- on screen ----------
/** @type {{ sc: string, n: Near | null, el: HTMLButtonElement | null }} */
const ON = { sc: '', n: null, el: null };
// The thing lit up now in scene sc, for the overlays to draw its mark.
export const nearNow = (/** @type {string} */ sc) => (ON.sc === sc ? ON.n : null);
// The button, in the view's frame (the town streets, the room, the battle map).
function hud(/** @type {string} */ sc) {
  const host = document.querySelector(
    sc === 'square' ? '#townwalk' : sc === 'inside' ? '#inside' : '#raid .rwrap',
  );
  if (!host) return null;
  let b = /** @type {HTMLButtonElement | null} */ (host.querySelector(':scope > .nbub'));
  if (!b) {
    b = document.createElement('button');
    b.className = 'nbub';
    b.hidden = true;
    b.innerHTML = '<span></span><b></b>';
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (ON.n) nearUse(ON.sc, ON.n);
    });
    host.appendChild(b);
  }
  return b;
}
// Looks again: what is near now, and its button.
export function nearHud(/** @type {string} */ sc) {
  const n = sc ? nearOf(sc) : null,
    shown = n && !nearOpen(sc, n) ? n : null;
  if (ON.el && (ON.sc !== sc || !shown)) ON.el.hidden = true;
  ON.sc = sc;
  ON.n = shown;
  if (!shown) return;
  const b = hud(sc);
  if (!b) return;
  ON.el = b;
  // (It looks several times a second: what has not changed is left alone, or the phone works out
  // the town's screen anew each time for nothing.)
  if (b.hidden) b.hidden = false;
  b.classList.toggle('talk', !!shown.person);
  const says = shown.verb + ': ' + shown.name,
    [icon, verb] = /** @type {HTMLElement[]} */ ([...b.children]);
  if (b.title !== says) {
    b.title = says;
    b.setAttribute('aria-label', says);
  }
  const sign = shown.person ? '' : shown.icon;
  if (icon.textContent !== sign) icon.textContent = sign;
  if (verb.textContent !== shown.verb) verb.textContent = shown.verb;
}
/**
 * Draws the lit-up mark: a glowing ring where the thing stands and its name above it, on a view's
 * overlay canvas. scr turns a spot (x, height, y, in the view's units) into screen pixels.
 * @param {string} sc @param {CanvasRenderingContext2D} g
 * @param {(x: number, h: number, y: number) => { x: number, y: number }} scr @param {number} now
 */
export function nearMark(sc, g, scr, now) {
  const n = nearNow(sc);
  if (!n) return;
  const c = scr(n.fx, 0, n.fy),
    e = scr(n.fx + n.r, 0, n.fy),
    rx = Math.max(10, Math.hypot(e.x - c.x, e.y - c.y)),
    // (it holds still when Animations are off or the device asks for less motion)
    pulse = tfxOn() ? 0.75 + 0.25 * Math.sin(now / 220) : 1,
    top = scr(n.fx, 1.4, n.fy);
  g.save();
  g.shadowColor = '#6fb6ff';
  g.shadowBlur = 12;
  g.strokeStyle = `rgba(120,190,255,${pulse})`;
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(c.x, c.y, rx, rx * 0.55, 0, 0, 7);
  g.stroke();
  g.restore();
  // (People have their name over them all the time: js/square3dtalk.js, js/inside3dframe.js.)
  if ((sc === 'square' && n.key.c) || (sc === 'inside' && n.person)) return;
  // A visible roof sign already fits. Keep the ring and only add a name if the sign is hidden.
  if (sc === 'square' && n.key.tag?.visible && n.key.tag.parent) return;
  g.font = '600 12px system-ui, sans-serif';
  const w = g.measureText(n.name).width + 14;
  g.fillStyle = 'rgba(10,8,6,.75)';
  top.y -= 13;
  if (sc === 'square') {
    const { width, height } = g.canvas.getBoundingClientRect();
    [top.x, top.y] = sbDoorName(top.x, top.y, w, width, height);
  }
  g.fillRect(top.x - w / 2, top.y - 9, w, 18);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n.name, top.x, top.y);
}
// Looks every NEAR.every ms while a walkable view is open.
setInterval(() => nearHud(keyScene()), NEAR.every);
