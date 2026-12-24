// Fights where watching pays, part of the game's rules (docs/PORTING.md): who the player leads
// and whose skills wait for them, and how the others step out of the red circles. Called by the
// battle step (js/raidfight.js). Then the monsters' casts and what breaks them, the tank's Shield
// Bash, and the goblins with a trick of their own (`trick` in js/monsters.js). Numbers: RAID.circle,
// bash, chant and fuse in js/dungeons.js.
import { RAID } from './dungeons.js';
import { SUPPORT } from './skills.js';
import { rand } from './core.js';
import { SET, saveSet } from './settings.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import {
  armorOf,
  dangerZones,
  raidBuffMul,
  raidHurtGob,
  raidHurtUnit,
  raidMoveTo,
  raidNearestGob,
  raidToast,
  wider,
} from './raidfight.js';
import { ownTrick } from './goblintricks.js';
import { feeble } from './classskills.js';
import { dClear, delveShown, dWalk } from './delve.js';
import { silenced } from './supportskills.js';

// ---------- who the player leads ----------
/** Whether the player steers champion u: the one picked, else (exploring) the party's leader. Nobody,
 * in a battle on auto and on a trip whose party is left to itself. */
export const byHand = u =>
  !R.auto && !R.mist?.auto && (R.sel && !R.sel.dead ? u === R.sel : !!R.ex && u === R.lead);
/** Whether u casts by themselves. The one the player leads waits for a tap, unless Settings say
 * otherwise (SET.lead). */
export const castsAlone = u => !u.manual && (SET.lead === 'self' || !byHand(u));
/** Tells the player something new, once ever on this phone: id: its line in text.js. */
export function teach(id) {
  // (The opening's street has its own lessons, one at a time: js/openingstreet.js.)
  if (R.mode === 'street') return;
  if (R.auto || R.mist?.auto || SET.taught?.[id]) return;
  // (One lesson at a time, and none over a red circle's warning or the news that the leader fell:
  // it waits for its next chance.)
  if (R.msgT > 0 && [R.lesson, R.fellMsg, t('raid.circle')].includes(R.msg)) return;
  SET.taught = { ...SET.taught, [id]: 1 };
  saveSet();
  raidToast((R.lesson = t(id)));
  R.msgT = 6;
  R.telling = { id, read: R.t + READ };
}
// A lesson another message wiped away before it could be read (game seconds) is told again.
const READ = 3.5;
function lessonStep() {
  const l = R.telling;
  if (!l) return;
  if (R.t < l.read && R.msg === R.lesson) return;
  R.telling = null;
  if (R.t >= l.read) return;
  SET.taught = { ...SET.taught, [l.id]: undefined };
  saveSet();
}
/** The player has just learned this another way: teach() need not say it. */
export function taught(id) {
  if (SET.taught?.[id]) return;
  SET.taught = { ...SET.taught, [id]: 1 };
  saveSet();
}
/** Once in every step of a battle. */
export function castsStep(fighting) {
  lessonStep();
  // (Not over other news, such as who fell: it can wait.)
  if (fighting && !(R.msgT > 0) && SET.lead !== 'self' && R.units.some(u => !u.dead && byHand(u)))
    teach('raid.teach.lead');
}

// ---------- stepping out of a red circle ----------
// Whoever the player does not lead sees a circle a little late, differently late each time, then
// steps out and waits there until the blow has landed. Returns true while that is all they do.
export function stepOut(u, dt) {
  const zones = dangerZones().map(g => g.windup);
  if (!zones.length || byHand(u) || u.order?.k === 'move') {
    u.wary = u.out = null;
    return false;
  }
  const z = zones.find(z => rdist(u, z) < z.radius);
  if (!z) return !!u.out && zones.includes(u.out);
  // (An archer's line is a row of circles, seen once: js/goblintricks.js.)
  const C = RAID.circle,
    seen = z.line || z;
  if (u.wary?.z !== seen) u.wary = { z: seen, at: R.t + C.late[0] + rand() * C.late[1] };
  if (R.t < u.wary.at) return false;
  const p = wayOut(u, z, zones);
  if (!p) return false;
  u.out = z;
  u.cast = null;
  raidMoveTo(u, p.x, p.y, u.spd, dt);
  u.state = 'move';
  return true;
}
// The nearest spot just outside circle z that is in no other circle and can be walked to.
function wayOut(u, z, zones) {
  const a = rdist(u, z) > 1 ? Math.atan2(u.y - z.y, u.x - z.x) : u.face + Math.PI,
    far = z.radius + 6;
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
    const p = { x: z.x + Math.cos(a + turn) * far, y: z.y + Math.sin(a + turn) * far };
    if (
      p.x > 18 &&
      p.x < R.map.w - 18 &&
      p.y > 18 &&
      p.y < R.map.h - 18 &&
      dWalk(p.x, p.y, true) &&
      dClear(u, p) &&
      !zones.some(o => rdist(p, o) < o.radius)
    )
      return p;
  }
  return null;
}

// ---------- casts, and breaking them ----------
/** The nearest of these monsters within r of u that is casting. late: seen by one who acts by
 * themselves, so only once it has gone on for a while. */
export const castingNear = (u, list, r, late = false) =>
  raidNearestGob(
    u,
    list.filter(g => g.cast && (!late || R.t - g.cast.from >= RAID.breakLate)),
    r,
  );
/** A skill that breaks casts has landed on monster g. */
export function breakCast(g) {
  if (!g.cast || g.dead) return;
  g.cast = null;
  g.chantAt = R.t + RAID.chant.every;
  R.broken = (R.broken || 0) + 1;
  R.txt.push({ x: g.x, y: g.y - 34, s: t('raid.broken'), col: '#d9b3ff', big: true, t: 1 });
  if (!R.auto) emit('sound', 'broken');
}
/**
 * Tank: Shield Bash. It goes for a casting monster in reach first, then the one they are told to
 * attack, then the nearest. force: the player asked for it; by themselves they keep it for casts.
 * Returns true if it landed.
 */
export function raidBash(u, force) {
  const B = RAID.bash;
  if ((u.kcd || 0) > 0.05 || u.mp < B.mp) return false;
  const near = R.gobs.filter(g => !g.dead && R.t >= g.spawnAt && delveShown(g) && inBash(u, g)),
    told = u.order?.k === 'attack' && near.includes(u.order.g) ? u.order.g : null,
    g = castingNear(u, near, Infinity, !force) || (force && (told || raidNearestGob(u, near)));
  if (!g) return false;
  u.mp -= B.mp;
  u.kcd = B.cd;
  u.calm = 0;
  u.face = Math.atan2(g.y - u.y, g.x - u.x);
  emit('fx', 'lunge', u, g);
  breakCast(g);
  if (!g.boss) {
    g.daze = B.daze;
    // (A captain loses the heavy blow it was winding up. A lit fuse burns on.)
    if (!g.fuse) g.windup = null;
  }
  raidHurtGob(g, Math.max(1, u.atk * B.pow * raidBuffMul() * RAID.heroDmg - armorOf(g)), u, 'crit');
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 20, t: 0.4, col: '#ffe9a8' });
  u.tag = t('raid.ab.bash');
  u.tagT = 0.8;
  return true;
}
const inBash = (u, g) => rdist(g, u) <= RAID.bash.r + wider(g);
/** The player tapped Shield Bash and the monster casting is out of reach: the tank runs up to it. */
export function runToBash(u) {
  const g = castingNear(u, R.gobs.filter(delveShown), RAID.bash.seek);
  if (!g || inBash(u, g) || u.kcd > 0.05) return false;
  u.order = { k: 'attack', g, bash: true };
  return true;
}
/** Under such an order: bashes once there. */
export function bashOnArrival(u, order) {
  if (inBash(u, order.g) && raidBash(u, true)) order.bash = false;
}

// ---------- monsters with a trick ----------
/** How much harder monster g hits while a shaman's chant works on it (or softer, withered). */
export const chanted = g => (g.fury > 0 ? 1 + RAID.chant.more : 1) * feeble(g);
/** Monster g's turn when it is dazed, casting or up to its trick; false: it fights as usual. */
export function trickStep(g, alive, dt) {
  g.fury = Math.max(0, (g.fury || 0) - dt);
  const dazed = g.daze > 0;
  g.daze = Math.max(0, (g.daze || 0) - dt);
  if (g.fuse) return burn(g, alive, dt, dazed);
  if (ownTrick(g, dt, dazed) || dazed) return true;
  if (g.cast) {
    if (R.t >= g.cast.end) sung(g);
    return true;
  }
  const trick = !g.windup && kindOf(g).trick,
    foe = g.tgt;
  if (!trick || !foe || foe.dead) return false;
  if (trick === 'fuse' && rdist(g, foe) < RAID.fuse.from && dClear(g, foe)) {
    g.fuse = { stop: R.t + RAID.fuse.run };
    if (!R.auto) emit('sound', 'fuse');
    teach('raid.teach.fuse');
    return true;
  }
  if (trick === 'chant') {
    g.chantAt ??= R.t + RAID.chant.first;
    if (R.t < g.chantAt || silenced() || !choir(g).length) return false;
    g.cast = { from: R.t, end: R.t + RAID.chant.time };
    if (!R.auto) emit('sound', 'chant');
    // (A party without a tank has no Shield Bash to break it with.)
    const tank = R.units.some(u => !u.dead && u.beh === 'tank');
    teach(tank ? 'raid.teach.chant' : 'raid.teach.chantKill');
    return true;
  }
  return false;
}
// The other awake goblins a shaman's chant reaches.
const choir = g =>
  R.gobs.filter(o => o !== g && !o.dead && !o.boss && o.aggro && rdist(o, g) < RAID.chant.r);
function sung(g) {
  g.cast = null;
  g.chantAt = R.t + RAID.chant.every;
  R.sung = (R.sung || 0) + 1;
  for (const o of choir(g).concat(g)) o.fury = RAID.chant.lasts;
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: RAID.chant.r, t: 0.6, col: '#ff5a4a' });
  if (!R.auto) emit('sound', 'warn');
}
// A lit powder goblin: runs, then stands on its circle, then bursts.
function burn(g, alive, dt, dazed) {
  const F = RAID.fuse;
  if (g.windup) {
    if (R.t >= g.windup.end) burst(g, alive);
  } else if (R.t >= g.fuse.stop)
    g.windup = {
      target: null,
      x: g.x,
      y: g.y,
      radius: F.r,
      from: R.t,
      end: R.t + RAID.circle.time,
    };
  else if (!dazed) {
    if (!g.tgt || g.tgt.dead || g.tgt.hid > 0)
      g.tgt = raidNearestGob(
        g,
        alive.filter(u => !(u.hid > 0)),
      );
    const slow = g.slow > 0 || R.debuff.Slow > 0 ? SUPPORT.Slow : 1;
    if (g.tgt && rdist(g, g.tgt) > 16) raidMoveTo(g, g.tgt.x, g.tgt.y, g.spd * F.haste * slow, dt);
  }
  return true;
}
function burst(g, alive) {
  const F = RAID.fuse,
    z = g.windup,
    // (Whoever is dashing: where they are going to, as in js/raidfight.js.)
    hit = o => !o.dead && rdist(o.dash || o, z) < z.radius && dClear(z, o.dash || o);
  g.windup = g.fuse = null;
  emit('fx', 'slam', z.x, z.y, z.radius);
  emit('fx', 'burst', z.x, z.y, '#ff9a3c', 22, 150);
  if (!R.auto) emit('sound', 'burst');
  const weak = g.weak > 0 || R.debuff.Hex > 0 ? SUPPORT.Hex : 1;
  for (const u of [...alive, ...R.clones].filter(hit))
    raidHurtUnit(u, g.atk * F.blow * weak * chanted(g), g, 'slam');
  const own = (g.max / (kindOf(g).hp || 1)) * F.own;
  for (const o of R.gobs.filter(o => o !== g && R.t >= o.spawnAt && hit(o)))
    raidHurtGob(o, own, null, 'crit');
  raidHurtGob(g, g.hp, null, 'burst');
}
