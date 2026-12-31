// Whom, or which spot, a class's own skill would take right now, part of the game's rules
// (docs/PORTING.md). The skill itself asks this as it is used (js/classskills.js), and so does the
// screen while the player holds its button (js/aimview.js): what is shown is what is struck.
//
// at: the spot the player aims at (js/aim.js), or null: then the skill finds its own target.
// force: the player asked for it. By themselves champions wait for a moment worth the mana.
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { wider } from './raidfight.js';
import { raidNearestGob, unblocked } from './raidmove.js';
import { angle, dangerSpots, onMap, onStrip, spotOn } from './fightkit.js';
import { dClear, dWalk } from './delvewalk.js';
import { inArea } from './aim.js';
import { castingNear } from './raidcasts.js';
import { corpse, dangerless, mayRaise, risen } from './classskills.js';

const HAND = RAID.hand;
export const SNAP = 45; // how near the thumb's spot a monster must stand to be the one meant

/** @typedef {{x: number, y: number}} Spot */
/** `at`: where it lands. `hit`: who it takes. `g`: the one it is for. `a`: which way it flies.
 * @typedef {{at: any, hit: any[], g?: any, a?: number}} Pick */
/** @typedef {(u: any, k: any, foes: any[], at: Spot | null, force: boolean) => Pick | null} Picker */
export const monstersNear = (
  /** @type {any} */ o,
  /** @type {any[]} */ list,
  /** @type {number} */ r,
) => list.filter(g => !g.dead && rdist(g, o) < r);
const one = (/** @type {any} */ g) => (g ? { at: g, g, hit: [g] } : null);
const nearest = (/** @type {Spot} */ at, /** @type {any[]} */ list) =>
  [...list].sort((a, b) => rdist(a, at) - rdist(b, at));
// Of equals, a player means the boss, then whoever is nearest.
const boss = (/** @type {any} */ g, /** @type {boolean} */ force) => (force && g.boss ? 2 : 1);
const inTurn = (
  /** @type {any} */ u,
  /** @type {any[]} */ foes,
  /** @type {number} */ r,
  /** @type {boolean} */ force,
) => (force ? nearest(u, monstersNear(u, foes, r)) : monstersNear(u, foes, r));
// The area, on a monster within reach, with the most in it.
/** @type {(worth: (g: any) => number) => Picker} */
const thickest = worth => (u, k, foes, at, force) => {
  if (at) return { at, hit: inArea(at, k.range) };
  let best = /** @type {any} */ (null),
    most = 0;
  for (const g of inTurn(u, unblocked(u, foes), RAID.shootRange, force)) {
    const n = monstersNear(g, foes, k.range).reduce((a, o) => a + worth(o) * boss(o, force), 0);
    if (n > most) [best, most] = [g, n];
  }
  return best && { at: best, g: best, hit: monstersNear(best, foes, k.range) };
};
// Those near the thumb's spot, the nearest to it first.
const meant = (/** @type {any} */ u, /** @type {Spot} */ at, /** @type {number} */ r) =>
  nearest(at, inArea(at, SNAP)).filter(g => rdist(g, u) < r + SNAP);

/** @type {Record<string, Picker>} */
const PICK = {
  spin: (u, k, foes) => ({ at: u, hit: monstersNear(u, foes, k.range) }),
  repel: (u, k, foes) => ({ at: u, hit: monstersNear(u, foes, k.range) }),
  rush(u, k, foes, at, force) {
    if (at) return one(meant(u, at, k.reach).find(g => dClear(u, g)));
    // By themselves: not into a crowd or a red circle.
    const wise = (/** @type {any} */ g) =>
        monstersNear(g, foes, 60).length <= 3 && !spotOn(g, dangerSpots(), 20),
      open = monstersNear(u, foes, k.reach).filter(g => dClear(u, g) && (force || wise(g))),
      far = open.filter(g => rdist(g, u) > 60);
    // First whoever is after a friend who should not be hit.
    return one(
      far.find(g => g.tgt && !g.tgt.dead && !g.tgt.clone && !'tank melee'.includes(g.tgt.beh)) ||
        raidNearestGob(u, force ? open : far),
    );
  },
  finish(u, k, foes, at, force) {
    const reach = foes.filter(g => !g.dead && rdist(g, u) < HAND + wider(g)),
      // (Not wasted on one that the next blow fells anyway.)
      ripe = reach
        .filter(g => g.hp / g.max < k.below && (force || g.hp > u.atk))
        .sort((a, b) => b.hp - a.hp)[0];
    return one(ripe || (force && raidNearestGob(u, reach)));
  },
  bleed(u, k, foes, at, force) {
    const reach = u.beh === 'melee' ? HAND : RAID.shootRange,
      open = (/** @type {any} */ g) => (g.dots || []).some((/** @type {any} */ d) => d.id === k.id);
    return one(
      foes
        .filter(g => rdist(g, u) < reach && (force || (!open(g) && g.hp > u.atk * 2)))
        .sort((a, b) => b.hp - a.hp)[0],
    );
  },
  step(u, k, foes, at, force) {
    if (at) return one(meant(u, at, k.reach).find(g => dClear(u, g)));
    foes = unblocked(u, foes);
    const chanter = k.breaks && castingNear(u, foes, k.reach, !force);
    return one(
      chanter ||
        foes.find(o => o.tgt && o.tgt !== u && o.tgt.beh !== 'tank' && rdist(o, u) < k.reach) ||
        foes.filter(o => rdist(o, u) < k.any).sort((a, b) => rdist(b, u) - rdist(a, u))[0],
    );
  },
  pin(u, k, foes, at, force) {
    // (No arrow goes through a wall.)
    if (at) return one(meant(u, at, RAID.shootRange).find(g => dClear(u, g)));
    const free = monstersNear(u, foes, RAID.shootRange).filter(
      g => dClear(u, g) && (force || (!g.boss && !(g.pin > 0))),
    );
    // A lit powder goblin bursts where it is held; else whoever runs at the ones at the back.
    return one(
      free.find(g => g.fuse && !g.windup) ||
        free.find(g => !g.rng && g.tgt && g.tgt.beh !== 'tank' && rdist(g, g.tgt) > 40) ||
        (force && raidNearestGob(u, free)),
    );
  },
  line(u, k, foes, at, force) {
    const reach = at ? inArea(u, RAID.shootRange) : inTurn(u, foes, RAID.shootRange, force),
      // The arrow flies as far as it reaches, or to the first wall in its way.
      end = (/** @type {number} */ a) => {
        let far = 0;
        while (
          far < RAID.shootRange &&
          dWalk(u.x + Math.cos(a) * (far + 6), u.y + Math.sin(a) * (far + 6))
        )
          far += 6;
        return Math.min(far, RAID.shootRange);
      },
      // (One standing right at the wall, its middle a step past the arrow's end, is still hit.)
      way = (/** @type {number} */ a) => {
        const far = end(a);
        return {
          at: { x: u.x + Math.cos(a) * far, y: u.y + Math.sin(a) * far },
          ...{ a, hit: reach.filter(g => onStrip(g, u, a, k.wide + wider(g), far + 12)) },
        };
      };
    if (at) {
      const a = angle(u, at);
      return way(a);
    }
    let best = /** @type {Pick | null} */ (null),
      most = 0;
    for (const g of reach) {
      const p = way(angle(u, g)),
        n = p.hit.reduce((s, o) => s + boss(o, force), 0);
      if (n > most) [best, most] = [p, n];
    }
    return best;
  },
  // (Where the slowed and the pinned stand, more arrows of the rain find them.)
  rain: thickest(o => (o.slow > 0 || o.pin > 0 ? 1.5 : 1)),
  hands: thickest(o => (o.rng ? 0.3 : 1)),
  blink(u, k, foes, at) {
    const to = at ? towards(u, at) : dangerless(u, k.reach, foes);
    return to && { at: to, hit: [] };
  },
  raise: (u, k) =>
    mayRaise(u)
      ? one(
          nearest(
            u,
            R.gobs.filter(g => corpse(g) && rdist(g, u) < k.reach),
          )[0],
        )
      : null,
  bones(u, k, foes) {
    const [best] = risen()
      .map((/** @type {any} */ o) => ({ at: o, g: o, hit: monstersNear(o, foes, k.range) }))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => b.hit.length - a.hit.length);
    return best?.hit.length ? best : null;
  },
  touch(u, k, foes, at, force) {
    if (at) return one(meant(u, at, RAID.shootRange).find(g => dClear(u, g)));
    const worth = (/** @type {any} */ g) => g.atk * (g.boss ? 3 : 1);
    return one(
      monstersNear(u, unblocked(u, foes), RAID.shootRange)
        .filter(g => !(g.feeble > 0) && (force || g.boss || g.hp > u.atk * 3))
        .sort((a, b) => worth(b) - worth(a))[0],
    );
  },
};
/** What champion u's skill k would take, or null: nobody.
 * @type {Picker} */
export const takes = (u, k, foes, at, force) => PICK[k.type]?.(u, k, foes, at, force) || null;

/** The spot `far` behind monster g, as `from` sees it; where a house stands, beside or before it.
 * @param {any} g @param {Spot} from @param {number} far @returns {Spot} */
export function landBy(g, from, far) {
  const a = angle(from, g);
  for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
    const p = { x: g.x + Math.cos(a + turn) * far, y: g.y + Math.sin(a + turn) * far };
    if (dWalk(p.x, p.y, true) && dClear(g, p)) return p;
  }
  return { x: g.x, y: g.y };
}
// As far towards a spot as there is open ground all the way. (A short hop is no jump.)
function towards(/** @type {any} */ u, /** @type {Spot} */ at) {
  const d = rdist(u, at);
  for (let far = d; far >= 24; far -= 6) {
    const p = { x: u.x + ((at.x - u.x) * far) / d, y: u.y + ((at.y - u.y) * far) / d };
    if (!onMap(p, 20)) continue;
    if (dWalk(p.x, p.y, true) && dClear(u, p)) return p;
  }
  return null;
}
