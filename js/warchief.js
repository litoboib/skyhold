// The goblin warchief, the boss of the goblin town, part of the game's rules (docs/PORTING.md). To
// the heavy chop every boss has (the red circle, js/raidmonsters.js) he adds three things, each with
// one clear answer:
//   the wide sweep fills a red half circle before him: get behind him;
//   his war horn, lifted twice as he is hurt, calls a few goblins: break it as any cast;
//   in a rage, near his end, he glows red, walks and strikes faster: finish him.
// Champions nobody steers find the answers by themselves, a little late (js/raidcasts.js). His kind
// is goblin_warchief in js/monsters.js, his looks js/warchiefview.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { RAID } from './dungeons.js';
import { rand } from './core.js';
import { agiOf, kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidAlive, raidToast, reachOf } from './raidfight.js';
import { raidHurtUnit } from './raidhits.js';
import { bashes, teach } from './raidcasts.js';
import { angle, inZone, monsterBlow } from './fightkit.js';
import { silenced } from './supportskills.js';
import { dClear } from './delvewalk.js';
import { fellUp } from './raidnews.js';
import { seatAt } from './townwalls.js';

// Distances are in level units, times in seconds; blow: times his attack, as a boss's chop
// (RAID.bossBlow).
export const CHIEF = {
  // In place of a chop: the half circle is r wide and fills for `time`.
  sweep: { first: 5, every: 9, time: 1.5, r: 70, blow: 2 },
  // At each of these shares of his health he lifts the horn, for `time`; then `n` goblins of the
  // kind `call` come, at `hp` of a plain one's health.
  horn: { at: [2 / 3, 1 / 3], time: 3, n: 2, call: 'goblin', hp: 0.5 },
  rage: { below: 1 / 3, haste: 1.3 }, // how much faster he walks, and strikes again
};
export const isChief = (/** @type {any} */ g) => kindOf(g).trick === 'chief';
/** How much faster than usual monster g moves and strikes. */
export const haste = (/** @type {any} */ g) => (g.rage ? CHIEF.rage.haste : 1);

/** The warchief's turn; false: he walks and chops as bosses do. @param {any} g @param {number} dt */
export function chiefStep(g, dt) {
  if (!R.ex) return false;
  if (g.cast) {
    if (R.t >= g.cast.end) horn(g);
    return true;
  }
  if (g.windup) {
    if (g.windup.half == null) return false;
    if (R.t >= g.windup.end) swept(g);
    return true;
  }
  g.sweepAt ??= R.t + CHIEF.sweep.first;
  const left = g.hp / g.max;
  if (left < (CHIEF.horn.at[g.horns || 0] ?? 0) && !silenced()) return lift(g);
  if (!g.rage && left < CHIEF.rage.below) {
    g.rage = true;
    if (!R.auto) emit('sound', 'warn');
    if (!fellUp(R)) raidToast(t('raid.chief.rage'));
  }
  const foe = g.tgt;
  if (!foe || foe.dead || foe.clone || R.t < g.sweepAt || g.cd > 0) return false;
  if (rdist(g, foe) > reachOf(g)) return false;
  g.sweepAt = R.t + CHIEF.sweep.every;
  const { r, time } = CHIEF.sweep;
  g.windup = {
    ...{ target: null, x: g.x, y: g.y, radius: r, half: angle(g, foe) },
    ...{ from: R.t, end: R.t + time },
  };
  if (R.auto) return true;
  if (!fellUp(R)) raidToast(t('raid.chief.sweep'));
  emit('sound', 'warn');
  return true;
}
// The half circle is full: the cleaver goes through whoever stands in it.
function swept(/** @type {any} */ g) {
  const z = g.windup;
  g.windup = null;
  g.sweptAt = R.t;
  g.cd = (g.mcd || R.mcd) / haste(g);
  if (R.msg === t('raid.chief.sweep')) R.msgT = 0;
  emit('fx', 'shake', 3);
  if (!R.auto) emit('sound', 'burst');
  // (Whoever is dashing: where they are going to, as with a circle in js/raidmonsters.js.)
  for (const u of [...raidAlive(), ...R.clones]) {
    const at = u.dash || u;
    if (!u.dead && inZone(at, z) && dClear(z, at))
      raidHurtUnit(u, monsterBlow(g, CHIEF.sweep.blow * RAID.bossBlow), g, 'slam');
  }
}
// The horn goes up. Broken (breakCast in js/raidcasts.js), this one is lost to him.
function lift(/** @type {any} */ g) {
  g.horns = (g.horns || 0) + 1;
  g.cast = { from: R.t, end: R.t + CHIEF.horn.time, horn: true };
  if (!R.auto) emit('sound', 'chant');
  // (Without a tank who holds a shield there is no Shield Bash to break it with.)
  const bash = R.units.some(u => !u.dead && bashes(u));
  teach(bash ? 'raid.teach.horn' : 'raid.teach.hornKill');
  return true;
}
function horn(/** @type {any} */ g) {
  const { n } = CHIEF.horn;
  g.cast = null;
  g.calledAt = R.t;
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 120, t: 0.6, col: '#ff5a4a' });
  if (!R.auto) emit('sound', 'warn');
  if (!fellUp(R)) raidToast(t('raid.chief.called'));
  // They come from behind him, away from the party.
  const from = g.tgt ? angle(g.tgt, g) : rand() * Math.PI * 2;
  for (let i = 0; i < n; i++)
    R.gobs.push(called(g, seatAt(R.map, g, from + (i - (n - 1) / 2) * 0.9, 90)));
}
/** One goblin the horn called, awake at once. @param {any} g @param {{ x: number, y: number }} at */
function called(g, at) {
  const k = CHIEF.horn.call,
    K = kindOf({ k }),
    // One like the others here; alone, he tells what they would be.
    o = R.gobs.find(m => !m.boss && !m.called && m.camp === g.camp),
    O = o && kindOf(o),
    hp = (o ? o.max / (O.hp || 1) : g.max / RAID.bossHp) * (K.hp || 1) * CHIEF.horn.hp,
    near = g.tgt || raidAlive()[0];
  return {
    ...{ k, x: at.x, y: at.y, hx: at.x, hy: at.y, pack: -1, wing: 0, captain: false },
    ...{ agi: agiOf(k, R.mon), hp, max: hp },
    atk: (o ? o.atk / (O.atk || 1) : g.atk / RAID.bossAtk) * (K.atk || 1),
    def: Math.round((o ? o.def / (O.def || 1) : g.def) * (K.def || 1)),
    spd: ((o ? o.spd / (O.spd || 1) : g.spd / 0.8) || 1) * (K.spd || 1),
    ...{ mcd: R.mcd * (K.cd || 1), rng: 0, camp: g.camp, spawnAt: 0, boss: false },
    ...{ called: true, crystals: 0, family: g.family, aggro: true, tgt: null, taunt: 0 },
    threat: new Map(near ? [[near, 5]] : []),
    ...{ cd: rand(), dead: false, hitT: 0, slow: 0, wob: rand() * 6 },
  };
}
