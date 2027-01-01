// The side paths of the goblin road (docs/proposals/FIRST_ZONE.md, step 1): the bank path in the Old Furrow Fields
// and the Briar Walk in Briarhook Wood, their two named monsters and five small events. Where each stands is in
// js/roadtable.js (`side`), every number in ROAD_NAMED and ROAD_SIDE there. All of it is built from what goblins could
// do before: the kobold's snare, the shaman's chant, the warchief's horn, a sleeping band.
//   Sackfingers        a kobold thief: hurt, he runs to his friends, and they are up when he gets there;
//   Mother Bramble     a shaman whose chant's fury lasts longer;
//   the scarecrow      one of them is a goblin: strike it first, or it has the first blow, a hard one;
//   the lookout        blows his horn unless he is felled or his horn is broken, and a band on the road is on its guard;
//   the warning line   whoever crosses it finds the band beyond on its guard, as it is today; who goes round does not;
//   the thorn arch     holds whoever walks under it, and goblins drop from the trees.
// (The tipped harvest cart is a find with a band at it, as the looted farm is.)
import { t } from './text.js';
import { emit } from './hooks.js';
import { kindOf } from './combat.js';
import { RAID } from './dungeons.js';
import { ROAD_NAMED, ROAD_SIDE } from './roadtable.js';
import { R, rdist } from './raid.js';
import { raidAlive, raidToast } from './raidfight.js';
import { raidMoveTo, raidWake } from './raidmove.js';
import { raidHurtUnit } from './raidhits.js';
import { monsterBlow } from './fightkit.js';
import { bashes, teach } from './raidcasts.js';
import { hold } from './goblintricks.js';

/** What monster g is called: its own name if it has one, else its kind's. @param {any} g */
export const gobName = g => (g.named ? t('field.road.named.' + g.named) : kindOf(g).n);
/** How many times its kind's size monster g is drawn. @param {any} g */
export const gobSize = g => (g.named ? ROAD_NAMED[g.named].size : 1);
/** How many times as long the fury of monster g's chant lasts. @param {any} g */
export const chantLasts = g => (g.named && ROAD_NAMED[g.named].chant) || 1;
/** How many times the usual distance monster g notices the party from. @param {any} g */
export const sightOf = g =>
  g.ready ? ROAD_SIDE.ready : g.role === 'lookout' ? ROAD_SIDE.horn.sight : 1;
/** Monster g has just noticed the party: off its guard, it needs a moment. @param {any} g */
export function caughtOut(g) {
  if (!g.unready) return;
  g.unready = false;
  g.daze = Math.max(g.daze || 0, ROAD_SIDE.unready);
}
/** Whether monster g stands where it is until something of its own wakes it (never by seeing the party). */
export const standsStill = (/** @type {any} */ g) => g.role === 'scarecrow' && !g.sprung;

const FAR = 1e9; // (a time that never comes, and that a save can hold)
const band = i => R.gobs.filter(g => g.camp === i && !g.dead);

/** A road area has just begun: the side path's monsters are made what they are. */
export function sideStart() {
  const z = R.map.zone;
  if (!z) return;
  R.side = {};
  for (const g of R.gobs) {
    const N = g.named && ROAD_NAMED[g.named];
    if (N) {
      g.hp = g.max = g.max * N.hp;
      g.atk *= N.atk;
    }
    if (g.role === 'drop') g.spawnAt = FAR;
  }
  if (z.line) for (const g of band(z.line.readies)) g.unready = true;
}

// A fight has begun that the party walked into: the march stops, as for any ambush (js/delve.js), and this is said
// in place of that word.
function ambushed(text) {
  if (R.dest && !R.auto) {
    R.dest = null;
    R.lead.home = null;
  }
  R.fightWas = true;
  raidToast(text);
}

/** Once in every step of a road area: the events that are no monster's own turn. */
export function sideStep() {
  const z = R.map.zone,
    s = R.side;
  if (!z || !s) return;
  const alive = raidAlive();
  for (const g of R.gobs)
    if (g.role === 'scarecrow' && !g.sprung && !g.dead && R.t >= g.spawnAt) scarecrow(g, alive);
  const within = (u, q) => u.x >= q.x0 && u.x < q.x1 && u.y >= q.y0 && u.y < q.y1;
  if (z.line && !s.line) {
    if (alive.some(u => z.line.zones.some(q => within(u, q)))) {
      s.line = true;
      for (const g of band(z.line.readies)) g.unready = false;
      raidToast(t('field.road.line'));
    }
  }
  if (z.arch && !s.arch) {
    // (The first to step under it. As with a kobold's snare, nobody is caught in the middle of a dash.)
    const u = alive.find(u => !u.dash && within(u, z.arch));
    if (u) {
      s.arch = true;
      hold(u, { x: u.x, y: u.y, r: ROAD_SIDE.arch.r }, ROAD_SIDE.arch.hold);
      const drops = R.gobs.filter(g => g.camp === z.arch.drops && g.role === 'drop' && !g.dead);
      for (const g of drops) g.spawnAt = R.t;
      if (drops[0]) raidWake(drops[0]);
      ambushed(t('field.road.arch'));
    }
  }
}

// The goblin among the scarecrows. Struck, or told of, it is a goblin like any other.
function scarecrow(g, alive) {
  if (g.aggro) return void (g.sprung = true);
  const u = alive.reduce((a, o) => (!a || rdist(o, g) < rdist(a, g) ? o : a), null);
  if (!u || rdist(u, g) >= ROAD_SIDE.scarecrow.near) return;
  g.sprung = true;
  const spotted = g.hp < g.max || alive.some(o => o.order?.k === 'attack' && o.order.g === g);
  raidWake(g);
  if (spotted) return;
  raidHurtUnit(u, monsterBlow(g, ROAD_SIDE.scarecrow.blow), g);
  g.cd = g.mcd || R.mcd;
  ambushed(t('field.road.scarecrow'));
  if (!R.auto) emit('sound', 'warn');
}

/** Monster g's turn when it is up to something of the side path's; false: it fights as its kind does.
 * @param {any} g @param {number} dt @param {boolean} dazed */
export function sideTrick(g, dt, dazed) {
  const z = R.map.zone;
  if (!z || !R.side) return false;
  if (g.role === 'lookout') return lookout(g, z, dazed);
  if (z.flee && g.named === z.flee.named) return flees(g, z, dt, dazed);
  return false;
}

// The lookout: his horn first. Broken (breakCast in js/raidcasts.js) or blown, he fights as an archer does.
function lookout(g, z, dazed) {
  if (g.cast?.horn) {
    if (dazed) return ((g.cast = null), false);
    if (R.t < g.cast.end) return true;
    g.cast = null;
    R.side.horn = true;
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 120, t: 0.6, col: '#ff5a4a' });
    if (!R.auto) emit('sound', 'warn');
    const called = band(z.horn.readies).filter(o => !o.aggro);
    for (const o of called) o.ready = true;
    if (called.length) raidToast(t('field.road.' + (R.map.words?.horn ?? 'horn')));
    return true;
  }
  if (g.horned || dazed || !band(z.horn.readies).some(o => !o.aggro)) return false;
  g.horned = true;
  g.cast = { from: R.t, end: R.t + ROAD_SIDE.horn.time, horn: true };
  if (!R.auto) emit('sound', 'chant');
  teach(R.units.some(u => !u.dead && bashes(u)) ? 'raid.teach.lookout' : 'raid.teach.lookoutKill');
  return true;
}

// Sackfingers: hurt, he runs to his friends while any of them is still asleep to it.
function flees(g, z, dt, dazed) {
  const F = ROAD_SIDE.flee,
    friends = band(z.flee.to).filter(o => !o.aggro);
  if (!g.flee) {
    if (g.fled || dazed || g.lay || g.hp >= g.max * F.below || !friends.length) return false;
    g.flee = true;
    g.fled = true;
    raidToast(t('field.road.flees', { name: gobName(g) }));
  }
  if (!friends.length) return ((g.flee = false), false);
  if (dazed) return true;
  const to = friends.reduce((a, o) => (rdist(o, g) < rdist(a, g) ? o : a));
  if (rdist(g, to) < F.reach) {
    g.flee = false;
    raidWake(to);
    raidToast(t('field.road.fled', { name: gobName(g) }));
    return false;
  }
  raidMoveTo(g, to.x, to.y, g.spd * F.haste, dt);
  return true;
}
/** How far monsters notice the party from, RAID.aggroR for most. @param {any} g */
export const noticesFrom = g => RAID.aggroR * sightOf(g);
