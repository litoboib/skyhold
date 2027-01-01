import { legendAfter, reportTown } from './hold.js';
import { bury, gearFoundLine, worn } from './burial.js';
// Dungeon combat: monsters, elemental matchups, battle results, relics and level climbs.
// The battles themselves run in raid.js.
import { t } from './text.js';
import { MAX_LV, PARTY_MAX } from './champions.js';
import { DEPTHS, FAMILY, MONSTER } from './monsters.js';
import { RUN, S, allC, rand, save } from './core.js';
import { fearful, floorOf, setFloor } from './units.js';
import { freeReserve, isOut } from './wildgate.js';
import { leaveJobs } from './posts.js';
import { remember, bondPairs, griefFor, relV } from './relationships.js';
import { R, startDungeon } from './raid.js';
import { RAID } from './dungeons.js';
import { hurtLine, woke } from './hurt.js';
import { NORMAL, isNormal, tm } from './mode.js';

export function mon(L) {
  const g = Math.pow(1.1, L - 1),
    bn = L % 5 === 0;
  return {
    bn,
    name: famAt(L),
    count: 30 + 2 * (L - 1) + (bn ? 10 : 0),
    hp: Math.round(18 * g * (bn ? 1.7 : 1)),
    atk: 3.2 * g * (bn ? 1.45 : 1),
  };
}
// The depth band (DEPTHS in js/monsters.js) dungeon level L lies in, and the family holding it.
const depthAt = L => DEPTHS.filter(d => L >= d.from).pop() || DEPTHS[0];
const famAt = L => depthAt(L).fam;
export const famOf = name => FAMILY[name] || FAMILY.Goblins;
// One monster's kind (MONSTER in js/monsters.js); g.k is set when the battle starts.
/** @type {(g: any) => Partial<Monster>} */
export const kindOf = g => MONSTER[g && g.k] || {};
// A monster kind's agility (its own, else its family's): points of ranged accuracy it dodges.
/** @type {(kind: string, fam: string) => number} */
export const agiOf = (kind, fam) => {
  const K = MONSTER[kind];
  return K && K.agi !== undefined ? K.agi : famOf(fam).agi;
};
// A champion's accuracy, in percent: a ranged shot hits with accuracy - the monster's agility.
/** @type {(c: { cls?: string }) => number} */
export const accOf = c => RAID.acc + (c.cls === 'Archer' ? RAID.accArcher : 0);
// The chance, in percent, that a shot with accuracy acc hits a monster with agility agi.
/** @type {(acc: number, agi: number) => number} */
export const hitChance = (acc, agi) => Math.max(RAID.hitMin, acc - agi);
/** What of a monster's blow gets past a champion's armor: all but the armor, and at least its
 * RAID.through share; never under 1. @param {number} blow @param {number} armor */
export const pastArmor = (blow, armor, through = RAID.through) =>
  Math.max(1, blow * through, blow - armor);
// How a monster looks in 3D: its family's look with its kind's changes.
export const monLook = g => ({
  ...famOf(g.family || (R && R.mon)).look,
  ...(kindOf(g).look || {}),
});
// Picks a kind from a family's roster, by weight.
export function rollKind(fam) {
  const ro = fam.roster,
    tot = ro.reduce((a, r) => a + r[1], 0);
  let x = rand() * tot;
  for (const [k, w] of ro) if ((x -= w) < 0) return k;
  return ro[0][0];
}
export const seenL = L => !!(S.seen && S.seen[L]);
export const elMul = (el, mn) => (famOf(mn).weak === el ? 1.5 : famOf(mn).resist === el ? 0.6 : 1);
export const elInfo = el => ({
  good: Object.keys(FAMILY).filter(m => FAMILY[m].weak === el),
  bad: Object.keys(FAMILY).filter(m => FAMILY[m].resist === el),
});
// A name for champion c's weapon that no other weapon in town has, while there are any left.
function sagaTitle(/** @type {Champion} */ c) {
  const taken = new Set(
      allC()
        .flatMap(worn)
        .concat(S.stash || [])
        .map(it => it?.saga?.title),
    ),
    names = [0, 1, 2, 3].map(i => t('inv.saga.' + ((c.name.length + i) % 4)));
  return names.find(n => !taken.has(n)) || names[0];
}
// What a battle leaves behind for those who went (team: copies, hp 0 for the dead), wherever they
// are now: a trip's party may have been moved to the reserve meanwhile. buried: the dead have
// already left the town's books (buryFallen in js/trip.js).
export function runResult(w, team, L, buried = false) {
  const down = team.filter(t => t.hp <= 0),
    cl = v => Math.max(0, Math.min(100, v));
  if (team.length)
    reportTown(
      t(buried ? 'raid.news.mist' : w ? 'raid.news.won' : 'raid.news.back', {
        level: L,
        left: tm(team.length - down.length === 1 ? 'raid.news.leftOne' : 'raid.news.left', {
          n: team.length - down.length,
        }),
      }),
    );
  const buriedNow = buried ? null : bury(down, { L, by: 'fight' }),
    // (In a Normal town whoever fell lives, hurt: they are none of the dead, js/hurt.js.)
    hurt = woke(down),
    // (Nor is someone who was well again, and has left the town since.)
    dead = isNormal() ? [] : down,
    k = NORMAL.fear ? down.length : dead.length,
    fell = buriedNow || dead,
    names = new Set(team.map(t => t.name)),
    went = allC().filter(
      c => names.has(c.name) && ((w && NORMAL.credit) || !hurt.some(t => t.name === c.name)),
    );
  const gear = gearFoundLine(fell);
  // Only count available reserves. A job is already a posting.
  for (const c of freeReserve()) {
    if (fearful(c) || names.has(c.name)) continue;
    c.missedRuns = Math.min(3, (c.missedRuns || 0) + 1);
    if (c.missedRuns === 3) remember(c, { kind: 'wait' });
  }
  for (const c of went) {
    const weapon = c.eq?.main;
    if (weapon && w) {
      const saga = (weapon.saga ||= { victories: 0, bearers: [] });
      saga.victories++;
      if (!saga.bearers.includes(c.name)) saga.bearers = [...saga.bearers, c.name].slice(-8);
      if (!saga.title && (saga.victories >= 5 || weapon.g === 'legendary')) {
        saga.title = sagaTitle(c);
        weapon.n = saga.title + ' · ' + weapon.n;
      }
    }
    legendAfter(c, w);
    delete c.missedRuns;
    remember(c, { kind: w ? 'win' : 'loss', floor: L });
  }
  const grief = buried ? [] : [].concat(...fell.map(t => griefFor(t.name, 1)));
  bondPairs(went, w ? 6 : 3);
  went.forEach(c => {
    if (w) c.wins = (c.wins || 0) + 1;
    c.hap = cl((c.hap ?? 50) + (w ? 5 : -8) - 4 * k);
    c.rs = cl((c.rs ?? 50) + (w ? (k ? 2 : 6) : -4) - 5 * k);
  });
  allC().forEach(c => {
    if (names.has(c.name)) return;
    const f = k * 8 * Math.max(0.4, 1 - 0.1 * (c.star - 1) - 0.01 * ((c.lv || 1) - 1));
    c.rs = cl((c.rs ?? 50) - f + (w && !k ? 2 : 0));
  });
  allC().forEach(c => {
    if (c.legend === 'emberlyn') c.rs = Math.max(40, c.rs ?? 50);
  });
  // Those who will not go again, or not together, step back from the party.
  const together = S.champs.filter(c => names.has(c.name));
  const sc = together.filter(fearful);
  if (sc.length) {
    S.champs = S.champs.filter(c => !sc.includes(c));
    S.bench = (S.bench || []).concat(sc);
  }
  const lv = [],
    left = together.filter(c => !sc.includes(c));
  left.forEach(a =>
    left.forEach(b => {
      if (a.name < b.name && relV(a.name, b.name) <= -30) {
        const l = (a.wins || 0) <= (b.wins || 0) ? a : b;
        if (!lv.some(x => x[0] === l)) lv.push([l, l === a ? b : a]);
      }
    }),
  );
  if (lv.length) {
    const ls = new Set(lv.map(x => x[0]));
    S.champs = S.champs.filter(c => !ls.has(c));
    S.bench = (S.bench || []).concat([...ls]);
  }
  let m = '';
  if (hurt.length) m += hurtLine(hurt, buried);
  if (dead.length)
    m += t('raid.fallen', {
      names: dead.map(c => c.name).join(', '),
      gear,
    });
  if (sc.length)
    m +=
      ' ' +
      t(sc.length > 1 ? 'raid.afraidMany' : 'raid.afraidOne', {
        names: sc.map(c => c.name).join(', '),
      });
  if (grief.length) m += ' ' + grief.slice(0, 3).join(' ');
  if (lv.length) m += ' ' + lv.map(x => t('raid.rival', { a: x[0].name, b: x[1].name })).join(' ');
  return m.trim();
}
export const relicOf = L => depthAt(L).relic,
  relicAmt = L => (L % 10 === 0 ? 2 : 1);
export function claimRelic(L) {
  S.relics = S.relics || {};
  S.firstDone = S.firstDone || [];
  if (S.firstDone.includes(L)) return '';
  S.firstDone.push(L);
  const r = relicOf(L),
    n = relicAmt(L);
  S.relics[r[0]] = (S.relics[r[0]] || 0) + n;
  return t('raid.firstClear', { relic: r[1] + ' ' + r[2], n });
}
// Highest dungeon level the party can enter: one past what its least-climbed member has cleared.
export function partyCap() {
  if (!S.champs.length) return S.unlocked || 1;
  return Math.min(S.unlocked || 1, Math.min(...S.champs.map(floorOf)) + 1);
}
// After a victory on level L, members for whom L was their next level climb to it: those who stood,
// and in a Normal town those who fell as well.
export function climbFloor(team, L) {
  const up = [],
    all = NORMAL.credit && isNormal();
  team.forEach(t => {
    const c = (all || t.hp > 0) && allC().find(x => x.name === t.name);
    if (c && floorOf(c) === L - 1 && (c.lv || 1) < MAX_LV) {
      setFloor(c, L);
      up.push(c);
    }
  });
  return up.length
    ? '⬆️ ' + up.map(c => t('raid.reached', { name: c.name, lv: c.lv })).join(', ') + '.'
    : '';
}
// Every dungeon level is fought in real time on the battle map (raid.js).
/** @param {number} L @param {boolean | import('./raid.js').MistPack} [mist] */
export function fight(L, mist = false) {
  if (RUN.busy || !S.champs.length || S.champs.length > PARTY_MAX || L > partyCap()) return;
  // Someone out in the Mist cannot be in two places.
  if (S.champs.some(c => isOut(c.name))) return;
  S.last = '';
  startDungeon(L, mist);
  // They are on their way (a trip can be refused): whatever work they had waits for them.
  if (RUN.busy) leaveJobs(S.champs.map(c => c.name));
  if (RUN.busy && mist) save(); // (the trip is in the save already: their work must be too)
}
