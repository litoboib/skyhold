// The enhancers' and sabotagers' skills in a battle, part of the game's rules (docs/PORTING.md):
// when they use one by themselves, what each does, and the two that are laid on the ground (the War
// Banner and the Snare). None of them heals or gives mana back. Numbers: SUPPORT and SUPPORT_USE in
// js/skills.js; what is seen of them: js/supportmarks.js.
import { SUPPORT, SUPPORT_USE } from './skills.js';
import { RAID } from './dungeons.js';
import { emit } from './hooks.js';
import { t } from './text.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidAlive, raidNearestGob } from './raidfight.js';
import { breakCast, castingNear } from './raidcasts.js';
import { dWalk } from './delve.js';
import { aimedAt } from './aim.js';

const GOLD = '#ffd34d',
  VIOLET = '#a77be0',
  ALLIES = 260; // how far off friends still count when choosing where a banner goes
/** The skills champion c knows, those the game still has. */
export const supportOf = c => (c.sskills || []).filter(k => SUPPORT_USE[k]);
/** A fight worth spending mana on: three monsters, or a captain or a boss. */
export const realFight = aggro => aggro.length >= RAID.real || aggro.some(g => g.captain || g.boss);

/**
 * Uses one of u's skills. only: the one the player tapped, used whatever the fight; by themselves
 * they take the first that is ready and has a use now. Returns true if one was used.
 */
export function raidSupportCast(u, aggro, only) {
  if (u.scd > 0 || !aggro.length) return false;
  for (const k of supportOf(u.c)) {
    const use = SUPPORT_USE[k];
    if ((only && k !== only) || (u.hcd[k] || 0) > 0 || u.mp < use.mp) continue;
    if (!only && !hasUse(u, aggro, k)) continue;
    if (!(LAID[k] ? lay(u, aggro, k) : works(u, aggro, k))) continue;
    u.mp -= use.mp;
    u.hcd[k] = use.cd;
    u.scd = 1;
    u.tag = k;
    u.tagT = 1;
    R.casts = R.casts || {};
    R.casts['s:' + k] = (R.casts['s:' + k] || 0) + 1;
    if (!R.auto) emit('sound', 's:' + k);
    return true;
  }
  return false;
}
// Whether one who acts by themselves would spend their mana on skill k now.
function hasUse(u, aggro, k) {
  if (k === 'Silence') {
    if (castingNear(u, aggro, Infinity, true)) return true;
    // (Kept for the chant, while a shaman stands among them.)
    if (aggro.some(g => kindOf(g).trick === 'chant')) return false;
  }
  if (!realFight(aggro)) return false;
  // (Someone under attack has no shield left.)
  if (k === 'Vigor') return aggro.some(g => g.tgt && !g.tgt.clone && !(g.tgt.sh > 0));
  if (k === 'War Banner') return !R.laid.some(l => l.k === k);
  if (k === 'Snare') {
    const at = snareSpot(u, aggro);
    return !!at && (at.n > 1 || !!at.g.captain || !!at.g.boss);
  }
  // (Nor what still works on them, from another who knows the same.)
  return !(R.buff[k] > 0 || R.debuff[k] > 0);
}
// On the whole party, or on every monster.
function works(u, aggro, k) {
  if (u.c.role === 'enhancer') {
    if (k === 'Vigor')
      raidAlive().forEach(o => {
        o.sh = Math.max(o.sh || 0, Math.ceil(o.max * SUPPORT.Vigor));
        R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 18, t: 0.6, col: '#9fc4ff' });
      });
    else R.buff[k] = SUPPORT_USE[k].time;
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 120, t: 0.6, col: GOLD, as: k });
    return true;
  }
  R.debuff[k] = SUPPORT_USE[k].time;
  if (k === 'Silence') {
    R.mute = R.t + SUPPORT.Silence;
    aggro.forEach(breakCast);
  }
  const g = raidNearestGob(u, aggro) || u;
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 140, t: 0.6, col: VIOLET, as: k, foe: true });
  return true;
}
/** Whether a Silence keeps monsters from casting now. */
export const silenced = () => R.t < (R.mute || 0);

// ---------- laid on the ground ----------
/** Where each goes. @type {Record<string, (u: any, aggro: any[]) => any>} */
const LAID = { 'War Banner': bannerSpot, Snare: snareSpot };
function lay(u, aggro, k) {
  const at = LAID[k](u, aggro),
    { r = 0, time, most } = SUPPORT_USE[k];
  if (!at) return false;
  R.laid.push({ k, x: at.x, y: at.y, r, left: most, from: R.t, end: R.t + time });
  R.fx.push({
    k: 'ring',
    x: at.x,
    y: at.y,
    r,
    t: 0.6,
    col: k === 'Snare' ? VIOLET : GOLD,
    as: k,
    foe: k === 'Snare',
  });
  return true;
}
/** In the middle of the friends close by, so that as many as can be stand beside it. */
export function bannerSpot(u) {
  const near = raidAlive().filter(o => rdist(o, u) < ALLIES),
    mean = (/** @type {'x' | 'y'} */ c) => near.reduce((a, o) => a + o[c], 0) / near.length,
    p = { x: mean('x'), y: mean('y') };
  return dWalk(p.x, p.y) ? p : { x: u.x, y: u.y };
}
// Under whichever monster in reach has the most others round it (n: how many it would hold).
function snareSpot(u, aggro) {
  const { r = 0, most = 1 } = SUPPORT_USE.Snare,
    free = aggro.filter(g => !g.dead && !(g.snared > 0));
  // (Where the player put it: js/aim.js.)
  if (aimedAt(u)) return aimedAt(u);
  let best = /** @type {any} */ (null);
  for (const g of free) {
    const d = rdist(g, u);
    if (d > RAID.shootRange) continue;
    const n = Math.min(most, free.filter(o => rdist(o, g) <= r).length);
    if (!best || n > best.n || (n === best.n && d < best.d)) best = { x: g.x, y: g.y, g, n, d };
  }
  return best;
}
/** Once in every step of a battle. */
export function supportStep(dt) {
  for (const g of R.gobs) if (g.snared > 0) g.snared -= dt;
  if (!R.laid.length) return;
  for (const l of R.laid) {
    if (l.k !== 'Snare') continue;
    for (const g of R.gobs) {
      if (!l.left) break;
      if (g.dead || !g.aggro || g.snared > 0 || rdist(g, l) > l.r) continue;
      // (Each once: whoever gets loose while it still lies there is not caught again.)
      if (l.had?.includes(g)) continue;
      (l.had ||= []).push(g);
      g.snared = SUPPORT.Snare;
      l.left--;
      R.held = (R.held || 0) + 1;
      R.txt.push({ x: g.x, y: g.y - 30, s: t('raid.snared'), col: '#d9b3ff', t: 0.9 });
    }
  }
  R.laid = R.laid.filter(l => R.t < l.end && l.left !== 0);
}
/** Held fast in a snare: it does nothing. (A boss is only kept from walking: raidMoveTo. A heavy
 * blow already begun still lands.) */
export const inSnare = g => g.snared > 0 && !g.boss && !g.windup;
/** Whether champion u stands beside a War Banner: the one that lasts longest. */
export const bannerBy = u =>
  R.laid
    .filter(l => l.k === 'War Banner' && rdist(l, u) <= l.r)
    .reduce((a, l) => (a && a.end > l.end ? a : l), /** @type {any} */ (null));
/** How many times as fast u attacks for it. */
export const bannerPace = u => (R.laid.length && bannerBy(u) ? SUPPORT['War Banner'] : 1);
