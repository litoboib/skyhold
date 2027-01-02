// Health that comes back in a fight without a healer or a potion, part of the game's rules
// (docs/PORTING.md). The owner's rule: only what a champion's own class skill or worn gear gives,
// all of it in the tables. Three ways: the tank's Second Wind (TANK_SKILLS), a skill of type
// `leech` (DPS_SKILLS in js/skills.js), and gear with `regen` among its stats (js/gear.js).
import { DPS_SKILLS, TANK_SKILLS } from './skills.js';
import { RAID } from './dungeons.js';
import { drawOn, inEarshot } from './aggro.js';
import { GEAR_REGEN } from './gear.js';
import { eqBonus } from './inventory.js';
import { emit } from './hooks.js';
import { R, rdist } from './raid.js';
import { wider } from './raidfight.js';
import { raidNearestGob } from './raidmove.js';

// Never above full, and nothing for the fallen. It draws no monster's attention, as a healer's
// spells do. Returns what really came back.
function regain(u, amt) {
  const got = u.dead ? 0 : Math.min(u.max - u.hp, amt);
  if (!(got > 0)) return 0;
  u.hp += got;
  R.regained = (R.regained || 0) + got;
  return got;
}
const show = (u, got) => {
  if (got >= 0.5)
    R.txt.push({ x: u.x, y: u.y - 18, s: '+' + Math.round(got), col: '#7dffa8', t: 0.9 });
};

/** Champion u's own skill gives them this share of their health back, once. @param {any} u @param {number} share */
export const mendSelf = (u, share) => show(u, regain(u, u.max * share));

/** Once in every step of a battle, for each champion standing. */
export function selfHealStep(u, dt) {
  u.rcd = Math.max(0, (u.rcd || 0) - dt);
  if (u.wind) {
    const w = u.wind;
    w.left -= dt;
    w.next -= dt;
    if (w.next <= 1e-6) {
      w.next += 1;
      show(u, regain(u, u.max * w.pow));
    }
    if (w.left <= 1e-6) u.wind = null;
  }
  if (u.leech) {
    // What the blows of the last second took shows as one number.
    u.leech.left -= dt;
    u.leech.next -= dt;
    if (u.leech.next <= 0 || u.leech.left <= 0) {
      show(u, u.leech.got);
      Object.assign(u.leech, { got: 0, next: 1 });
    }
    if (u.leech.left <= 0) u.leech = null;
  }
  u.regenIn = (u.regenIn ?? GEAR_REGEN.every) - dt;
  if (u.regenIn <= 0) {
    u.regenIn += GEAR_REGEN.every;
    show(u, regain(u, eqBonus(u.c).regen));
  }
}

// ---------- the tank's Second Wind ----------
/** The id of the skill of their own a tank has learned that brings health back, or ''. */
export const windOf = c =>
  (c.role === 'tank' && (c.tskills || []).find(id => TANK_SKILLS[id]?.type === 'regen')) || '';
/** Tank: catches their breath. force: the player asked for it; by themselves they wait until they
 * are hurt and the fight is worth it. Returns true if used. */
export function raidWind(u, aggro, force) {
  const K = TANK_SKILLS[windOf(u.c)];
  if (!K || (u.rcd || 0) > 0.05) return false;
  if (!force && (u.hp / u.max >= K.at || !worthIt(u, aggro))) return false;
  u.rcd = K.cd;
  u.calm = 0;
  windBlows(u, K, aggro);
  u.tag = K.n;
  u.tagT = 1.2;
  return true;
}
/** Second Wind (its row K) begins on tank u: their own, or the ultimate's of a path (js/pathskills.js). */
export function windBlows(u, K, aggro) {
  u.wind = { left: K.dur, next: 1, pow: K.pow };
  drawOn(u, RAID.tankDraw.wind, inEarshot(u, aggro));
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#7dffa8' });
  if (!R.auto) emit('sound', 'wind');
}
// A real fight: a boss, or monsters close by with more health left than a few blows take.
export const worthIt = (u, aggro) => {
  const near = aggro.filter(g => !g.dead && rdist(g, u) < 150);
  return near.some(g => g.boss) || near.reduce((a, g) => a + g.hp, 0) > u.atk * 5;
};

// ---------- lifesteal ----------
/** Champion u begins to steal life (skill k of DPS_SKILLS), if there is a use for it. Returns the
 * monster the first blow is for, or null. */
export function startLeech(u, k, aggro, force) {
  const g = raidNearestGob(
    u,
    aggro.filter(g => rdist(g, u) < 40 + wider(g)),
  );
  if (!g || (!force && (u.hp / u.max >= k.at || !worthIt(u, aggro)))) return null;
  u.leech = { id: k.id, left: k.dur, next: 1, pow: k.pow, got: 0 };
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#ff5a6a' });
  if (!R.auto) emit('sound', 'leech');
  return g;
}
/** Champion u has struck monster g for d, before it is taken off: what it had left is all that
 * counts. (Blows only: wounds that go on bleeding, shadows and the risen bring nothing back.) */
export function leechHit(u, g, d, kind) {
  if (!u?.leech || kind === 'bleed') return;
  u.leech.got += regain(u, Math.min(d, Math.max(0, g.hp)) * u.leech.pow);
}

/** What works on champion u now, for the signs by their portrait: [name, seconds left, id]. */
export const selfHeals = u =>
  /** @type {[string, number, string][]} */ ([
    ...(u.wind ? [[TANK_SKILLS[windOf(u.c) || 'wind'].n, u.wind.left, 'wind']] : []),
    ...(u.leech ? [[DPS_SKILLS[u.leech.id].n, u.leech.left, 'leech']] : []),
  ]);
