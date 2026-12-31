// Fights where watching pays, part of the game's rules (docs/PORTING.md): who the player leads
// and whose skills wait for them, and how the others step out of the red circles. Called by the
// battle step (js/raidfight.js). Then the monsters' casts and what breaks them, the tank's Shield
// Bash, and the goblins with a trick of their own (`trick` in js/monsters.js). Numbers: RAID.circle,
// bash, chant and fuse in js/dungeons.js.
import { RAID } from './dungeons.js';
import { drawOn } from './aggro.js';
import { rand } from './core.js';
import { SET, saveSet } from './settings.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidToast, wider } from './raidfight.js';
import { raidMoveTo, raidNearestGob } from './raidmove.js';
import { raidHurtGob, raidHurtUnit } from './raidhits.js';
import { ownTrick } from './goblintricks.js';
import { daze } from './classskills.js';
import {
  angle,
  aheadOf,
  dangerSpots,
  monsterBlow,
  onMap,
  skillBlow,
  slowed,
  spotOn,
} from './fightkit.js';
import { delveShown } from './delve.js';
import { dClear, dWalk } from './delvewalk.js';
import { inSnare, silenced } from './supportskills.js';
import { chantLasts } from './roadside.js';
import { breakOnArrival } from './pathskills.js';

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
  const zones = dangerSpots();
  if (!zones.length || byHand(u) || u.order?.k === 'move') {
    u.wary = u.out = null;
    return false;
  }
  const z = spotOn(u, zones);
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
  const a = rdist(u, z) > 1 ? angle(z, u) : u.face + Math.PI,
    far = z.radius + 6,
    free = (/** @type {{ x: number, y: number }} */ p) =>
      onMap(p) && dWalk(p.x, p.y, true) && dClear(u, p) && !spotOn(p, zones);
  // (Out of a half circle there is a second way: back past its straight side.)
  if (z.half != null) {
    const back = aheadOf(u, z) + 8,
      p = { x: u.x - Math.cos(z.half) * back, y: u.y - Math.sin(z.half) * back };
    if (back < far - rdist(u, z) && free(p)) return p;
  }
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
    const p = { x: z.x + Math.cos(a + turn) * far, y: z.y + Math.sin(a + turn) * far };
    if (free(p)) return p;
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
/** Whether u can use Shield Bash: a tank who holds a shield (the owner, 31 December 2026). */
export const bashes = u => u.beh === 'tank' && hasShield(u);
export const hasShield = u => u.c?.eq?.off?.k === 'shield';
/**
 * Tank: Shield Bash, struck with the shield. It goes for a casting monster in reach first, then the one they are told to
 * attack, then the nearest. force: the player asked for it; by themselves they keep it for casts.
 * Returns true if it landed.
 */
export function raidBash(u, force) {
  const B = RAID.bash;
  if (!bashes(u) || (u.kcd || 0) > 0.05 || u.mp < B.mp) return false;
  const near = R.gobs.filter(g => !g.dead && R.t >= g.spawnAt && delveShown(g) && inBash(u, g)),
    told = u.order?.k === 'attack' && near.includes(u.order.g) ? u.order.g : null,
    g = castingNear(u, near, Infinity, !force) || (force && (told || raidNearestGob(u, near)));
  if (!g) return false;
  u.mp -= B.mp;
  u.kcd = B.cd;
  u.calm = 0;
  u.face = angle(u, g);
  emit('fx', 'lunge', u, g);
  breakCast(g);
  daze(g, B.daze);
  skillBlow(u, g, B.pow);
  drawOn(u, RAID.tankDraw.bash, [g]);
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 20, t: 0.4, col: '#ffe9a8' });
  u.tag = t('raid.ab.bash');
  u.tagT = 0.8;
  return true;
}
const inBash = (u, g) => rdist(g, u) <= RAID.bash.r + wider(g);
/** The player tapped Shield Bash and the monster casting is out of reach: the tank runs up to it. */
export function runToBash(u) {
  const g = castingNear(u, R.gobs.filter(delveShown), RAID.bash.seek);
  if (!g || !bashes(u) || inBash(u, g) || u.kcd > 0.05) return false;
  u.order = { k: 'attack', g, bash: true };
  return true;
}
/** Under such an order: bashes once there. */
export function bashOnArrival(u, order) {
  // (A skill of their path: js/pathskills.js.)
  if (typeof order.bash === 'string') return breakOnArrival(u, order);
  if (inBash(u, order.g) && raidBash(u, true)) order.bash = false;
}

// ---------- monsters with a trick ----------
/** Monster g's turn when it is dazed, casting or up to its trick; false: it fights as usual. */
export function trickStep(g, alive, dt) {
  g.fury = Math.max(0, (g.fury || 0) - dt);
  const dazed = g.daze > 0;
  g.daze = Math.max(0, (g.daze || 0) - dt);
  if (g.fuse) return burn(g, alive, dt, dazed);
  // (Held in a sabotager's Snare it begins no trick; one it was at already goes on.)
  if (inSnare(g) && !(g.cast || g.aim || g.lay) && kindOf(g).trick !== 'shield') return true;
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
    // (Without a tank who holds a shield there is no Shield Bash to break it with.)
    const bash = R.units.some(u => !u.dead && bashes(u));
    teach(bash ? 'raid.teach.chant' : 'raid.teach.chantKill');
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
  for (const o of choir(g).concat(g)) o.fury = RAID.chant.lasts * chantLasts(g);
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
    if (g.tgt && rdist(g, g.tgt) > 16)
      raidMoveTo(g, g.tgt.x, g.tgt.y, g.spd * F.haste * slowed(g), dt);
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
  for (const u of [...alive, ...R.clones].filter(hit))
    raidHurtUnit(u, monsterBlow(g, F.blow), g, 'slam');
  const own = (g.max / (kindOf(g).hp || 1)) * F.own;
  for (const o of R.gobs.filter(o => o !== g && R.t >= o.spawnAt && hit(o)))
    raidHurtGob(o, own, null, 'crit');
  raidHurtGob(g, g.hp, null, 'burst');
}
