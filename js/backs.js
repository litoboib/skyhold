// A Gloamstep's craft (js/pathtables4.js), part of the game's rules (docs/PORTING.md): a monster's back, which is
// the side away from whom it hunts, hiding for a moment, a step behind a monster, and, for one who
// acts by themselves, the walk round behind. Hiding ends nothing: the monsters stay awake, and
// remember everyone they remembered (the owner, 2 January 2027).
//
// On a monster: looks, the way it looks while it hunts nobody. On a champion: veil (true while this path
// hides them; the time is u.hid), nape (when a blow from behind last did more), hook { g, left }, lurk (how long
// they have been walking round, hidden).
import { masteryOf, pathOf } from './guardpath.js';
import { R, rdist } from './raid.js';
import { raidMoveTo } from './raidmove.js';
import { raidStrike } from './raidhits.js';
import { wider } from './raidfight.js';
import { dClear, dWalk } from './delvewalk.js';
import { angle, onMap, turn } from './fightkit.js';
import { byHand } from './raidcasts.js';
import { heldFast } from './goblintricks.js';
import { leapt } from './delve.js';
import { paceOf } from './pathfight.js';
import { quarry } from './tightline.js';
import { glimmer } from './crumble.js';

// (A hair more, for what is lost in reckoning angles.)
const SIDE = Math.PI / 3 + 1e-6;
const napes = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'nape' ? P : null;
};
/** The way monster g looks: at whom it hunts, else where it last did; null if it never hunted anyone.
 * @param {any} g */
export function looksTo(g) {
  if (quarry(g) && rdist(g, g.tgt) > 0.5) g.looks = angle(g, g.tgt);
  return g.looks ?? null;
}
/** Whether champion u stands behind monster g: within 60 degrees of straight behind. @param {any} u @param {any} g */
export function behindIt(u, g) {
  const l = looksTo(g);
  return l != null && rdist(u, g) > 0.5 && Math.abs(turn(l + Math.PI, angle(g, u))) <= SIDE;
}
/** Whether their next plain blow on it counts as one from behind (a Crooked Hook makes it so).
 * @param {any} u @param {any} g */
export const fromBehind = (u, g) => behindIt(u, g) || (u.hook?.g === g && u.hook.left > 0);
/** Whether a blow from behind does more again. @param {any} u */
export const napeReady = u => !!napes(u) && R.t - (u.nape ?? -99) >= napes(u).rest - 1e-6;

// ---------- hiding ----------
export const veiled = (/** @type {any} */ u) => !!u.veil && u.hid > 0;
/** Champion u hides for `secs` seconds. @param {any} u @param {number} secs */
export function veil(u, secs) {
  // (Each keeps looking where it looked as they went.)
  for (const g of R.gobs) if (!g.dead && g.aggro) looksTo(g);
  u.hid = secs;
  u.veil = true;
  u.lurk = 0;
  R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.6 });
}
/** They have struck: seen again. @param {any} u */
export function unveil(u) {
  if (!u.veil) return;
  u.veil = false;
  u.hid = 0;
}

// ---------- a step behind a monster ----------
/** The spot right behind monster g, or null: a wall, the map's edge, or it looks at nobody. @param {any} g */
export function spotBehind(g) {
  const l = looksTo(g);
  if (l == null) return null;
  const p = { x: g.x - Math.cos(l) * 18, y: g.y - Math.sin(l) * 18 };
  return onMap(p, 20) && dWalk(p.x, p.y, true) && dClear(g, p) ? p : null;
}
/** Whether champion u can step behind monster g now: it hunts one of the others, near enough. @param {any} u
 * @param {any} K @param {any} g */
export const canCross = (u, K, g) =>
  !heldFast(u) && !!quarry(g) && quarry(g) !== u && rdist(g, u) <= K.reach && !!spotBehind(g);
/** They are there. @param {any} u @param {any} g */
export function stepBehind(u, g) {
  const to = spotBehind(g),
    from = { x: u.x, y: u.y };
  if (!to) return;
  R.fx.push({ k: 'puff', ...from, t: 0.4 });
  Object.assign(u, to, { face: angle(to, g), dash: null, rush: null });
  if (u === R.lead) leapt(u, from);
  if (u.order && u.order.k !== 'attack') u.order = null;
  R.fx.push({ k: 'puff', ...to, t: 0.4 });
}

// ---------- by themselves ----------
/** One who acts by themselves goes round behind monster foe, which hunts somebody else, striking as they go;
 * hidden, they keep the blow until they are there, for a second and a half at most. True while
 * that is what they do. @param {any} u @param {any} foe @param {number} dt */
export function stalk(u, foe, dt) {
  const P = napes(u);
  if (!P || byHand(u) || !foe || foe.dead || quarry(foe) === u || behindIt(u, foe)) return false;
  const l = looksTo(foe),
    near = 24 + wider(foe),
    d = rdist(u, foe),
    hides = veiled(u);
  if (l == null || d > near + 50) return false;
  if (hides && (u.lurk = (u.lurk || 0) + dt) > P.lurk) return false;
  const at = angle(foe, u),
    a = at + Math.max(-0.8, Math.min(0.8, turn(at, l + Math.PI))),
    p = { x: foe.x + Math.cos(a) * (near + 4), y: foe.y + Math.sin(a) * (near + 4) };
  if (!onMap(p, 20) || !dWalk(p.x, p.y, true) || !dClear(foe, p)) return false;
  u.fights = foe;
  u.state = 'fight';
  raidMoveTo(u, p.x, p.y, u.spd, dt);
  if (!hides && u.cd <= 0 && d <= near) {
    raidStrike(u, foe);
    u.cd = paceOf(u);
  }
  return true;
}
/** Once in every step of a battle. @param {any} u @param {number} dt */
export function backStep(u, dt) {
  if (!napes(u)) return;
  if (!(u.hid > 0)) u.veil = false;
  if (u.hook && (u.hook.left -= dt) <= 1e-6) u.hook = null;
  for (const g of R.gobs) if (!g.dead && g.aggro) looksTo(g);
  if (veiled(u) && glimmer(dt))
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 18, t: 0.5, col: '#9a8cff' });
}
/** Whether Quay Crossing leaves champion u hidden (a mastery). @param {any} u */
export const staysHid = u => !!masteryOf(u.c)?.hides;
