// The Hellbinder's pact, a Mage's path (js/pathtables.js), part of the game's rules (docs/PORTING.md):
// Chain Pact binds a monster and those near it, a plain shot at one of them echoes on all the others
// (Fine Print), and Foreclose snaps the chains. An echo never echoes, and chains hold nobody in place.
//
// On a champion: chains { left, on, echoes }: for how long, the monsters bound, and how many shots have
// echoed during this pact.
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { wider } from './raidfight.js';
import { raidHurtGob } from './raidhits.js';
import { inArea } from './aim.js';
import { dClear } from './delvewalk.js';
import { spellDmg } from './pathspells.js';
import { glimmer } from './crumble.js';

const FIRE = '#ff7a3c';
const mastery = (/** @type {any} */ u, /** @type {string} */ id) => {
  const M = masteryOf(u.c);
  return M?.id === id ? M : null;
};
/** The living monsters champion u has in chains. @param {any} u @returns {any[]} */
export const bound = u => (u.chains?.on || []).filter((/** @type {any} */ g) => !g.dead);

/** Champion u binds monster g and those nearest to it; a pact they had before is over.
 * @param {any} u @param {any} g @param {{ most: number, r: number, secs: number }} B */
export function bind(u, g, B) {
  const others = inArea(g, B.r)
    .filter(o => o !== g && o.aggro)
    .sort((a, b) => rdist(a, g) - rdist(b, g))
    .slice(0, B.most - 1);
  const secs = mastery(u, 'hellbinder_blood_ink')?.secs ?? B.secs;
  u.chains = { left: secs, on: [g, ...others].filter(o => !o.dead), echoes: 0 };
  for (const o of others)
    R.fx.push({ k: 'bolt', x: g.x, y: g.y, x2: o.x, y2: o.y, t: 0.3, col: FIRE });
}
/** Champion u's plain shot has landed on monster g (and may have slain it). @param {any} u @param {any} g */
export function echo(u, g) {
  const P = pathOf(u.c)?.passive;
  if (P?.type !== 'echo' || !u.chains?.on.includes(g)) return;
  const others = bound(u).filter(o => o !== g),
    // (One left alone answers for itself.)
    on = others.length || g.dead ? others : [g],
    more = others.length ? 0 : (mastery(u, 'hellbinder_blood_ink')?.pow ?? 0);
  if (!on.length) return;
  u.chains.echoes++;
  for (const o of on) {
    if (o !== g) R.fx.push({ k: 'bolt', x: g.x, y: g.y, x2: o.x, y2: o.y, t: 0.2, col: FIRE });
    raidHurtGob(o, spellDmg(u, o, P.pow[pathRank(u.c) - 1] + more), u, '');
  }
}
/** Whether champion u by themselves would snap the chains now: three echoes had, or nearly over.
 * @param {any} u */
export const ripe = u => u.chains?.echoes >= 3 || u.chains?.left < 1;
/** What Foreclose does more for the echoes of this pact. @param {any} u */
export function sealsBroken(u) {
  const M = mastery(u, 'hellbinder_broken_seals');
  return M ? M.pow * Math.min(M.most, u.chains?.echoes || 0) : 0;
}
/** Once in every step of a battle: chains fall from the slain and from whoever is out of reach or sight.
 * @param {any} u @param {number} dt */
export function chainStep(u, dt) {
  const C = u.chains;
  if (!C) return;
  C.left -= dt;
  C.on = C.on.filter(
    (/** @type {any} */ g) =>
      !g.dead &&
      g.aggro &&
      R.gobs.includes(g) &&
      rdist(g, u) <= RAID.shootRange + wider(g) &&
      dClear(u, g),
  );
  if (C.left <= 1e-6 || !C.on.length) return void (u.chains = null);
  if (glimmer(dt))
    for (const g of C.on) R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.5, col: FIRE });
}
