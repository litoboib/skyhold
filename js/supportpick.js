// Whom a healer's, an enhancer's, a sabotager's or a tank's own skill would take right now, part of
// the game's rules (docs/PORTING.md), as js/classpick.js is for the fighters. The screen asks this
// while the player holds the skill's button (`look` on its ring: js/aimview.js), so that what is
// shown is who gets it; `idle` says there is nothing for it to do, and its button rests.
import { BANNER, SUPPORT_USE } from './skills.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { raidAggro, raidAlive } from './raidfight.js';
import { healReach } from './raidskills.js';
import { ailing } from './classskills.js';
import { bannerSpot, snareSpot } from './supportskills.js';
import { aimRing } from './aim.js';
import { t } from './text.js';

const part = (/** @type {any} */ o) => o.hp / o.max;
/** The friends within r of spot o, the most hurt first (as a healer chooses: js/raidskills.js). */
export const friendsNear = (/** @type {any} */ o, /** @type {number} */ r) =>
  raidAlive()
    .filter(a => rdist(a, o) < r)
    .sort((a, b) => part(a) - part(b));

// ---------- the healer ----------
/** Who healer u's spell k (a row of HEAL_SKILLS) would go to, tapped now: `g` the one, `hit`
 * everyone it works on. Null: nobody. */
export function healTakes(/** @type {any} */ u, /** @type {any} */ k) {
  const near = friendsNear(u, healReach(k));
  if (k.type === 'group') return { at: u, hit: friendsNear(u, k.range) };
  const g = k.type === 'cleanse' ? near.find(ailing) : near[0];
  return g ? { at: g, g, hit: [g] } : null;
}
/** The ring a heal's button shows. (Nothing to cleanse: its button rests.) */
export const healRing = (/** @type {any} */ u, /** @type {any} */ k) => ({
  r: healReach(k),
  col: '#7dffa8',
  heal: 1,
  look: () => healTakes(u, k),
  idle: () => k.type === 'cleanse' && !healTakes(u, k),
});

// ---------- enhancers and sabotagers ----------
/** Whom skill k (a name in SUPPORT_USE) of enhancer or sabotager u would work on, used now: the
 * whole party, every monster that fights, or what is laid on the ground and those by it. */
export function supportTakes(/** @type {any} */ u, /** @type {string} */ k) {
  const foes = raidAggro(),
    { r = 0, most = 0 } = SUPPORT_USE[k];
  if (!foes.length) return null;
  if (k === BANNER) {
    const at = bannerSpot(u);
    return { at, hit: raidAlive().filter(o => rdist(o, at) <= r) };
  }
  if (k === 'Snare') {
    const at = snareSpot(u, foes);
    // (The first of them, as the snare takes them: supportStep.)
    return at && { at, hit: R.gobs.filter(g => caught(g, at, r)).slice(0, most) };
  }
  return { at: u, hit: u.c.role === 'enhancer' ? raidAlive() : foes };
}
const caught = (/** @type {any} */ g, /** @type {any} */ at, /** @type {number} */ r) =>
  !g.dead && g.aggro && !(g.snared > 0) && rdist(g, at) <= r;
/** The ring a support skill's button shows. With no monster awake none of them can be used. */
export function supportRing(/** @type {any} */ u, /** @type {string} */ k) {
  const use = SUPPORT_USE[k],
    col = u.c.role === 'enhancer' ? '#ffd34d' : '#c79bff',
    ring =
      k === 'Snare'
        ? { r: RAID.shootRange, area: use.r, ...aimRing(use) }
        : k === BANNER
          ? { r: use.r, at: bannerSpot(u) }
          : { r: 0 };
  return { ...ring, col, look: () => supportTakes(u, k), idle: () => !supportTakes(u, k) };
}
/** Why a support skill (button id) could not be used with no monster awake ('' for any other). */
export const restWhy = (/** @type {string} */ id) =>
  id[0] === 's' && !raidAggro().length ? t('skill.no.fight') : '';

// ---------- the tank's Second Wind ----------
/** Whether tank u has health to win back. */
export const winded = (/** @type {any} */ u) => u.hp < u.max;
/** The ring Second Wind's button shows: it is the tank's own, and rests while they are unhurt. */
export const windRing = (/** @type {any} */ u) => ({
  r: 0,
  col: '#7dffa8',
  heal: 1,
  look: () => (winded(u) ? { at: u, hit: [u] } : null),
  idle: () => !winded(u),
});
