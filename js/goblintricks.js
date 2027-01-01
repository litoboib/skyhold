// Three goblins with a trick of their own, part of the game's rules (docs/PORTING.md; the plan is
// docs/proposals/FIGHTS_NEXT.md, section 4). Each has one clear answer:
//   the knight's shield stops most of a blow from the front: go round behind it;
//   the kobold lays a snare on the ground, which holds whoever steps in: walk round it;
//   the archers aim along a red line, then shoot hard down it: step off the line.
// Champions nobody steers find the answer by themselves, a little late. The powder goblin and the
// shaman are in js/raidcasts.js, which asks here first (ownTrick). Looks: js/trickmarks.js.
import { RAID } from './dungeons.js';
import { rand } from './core.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidAlive, wider } from './raidfight.js';
import { raidMoveTo, raidNearestGob } from './raidmove.js';
import { raidHurtUnit, raidStrike } from './raidhits.js';
import { angle, monsterBlow, onStrip, turn } from './fightkit.js';
import { byHand, teach } from './raidcasts.js';
import { dClear, dWalk } from './delvewalk.js';
import { paceOf } from './pathfight.js';
import { trollStep } from './troll.js';
import { chiefStep } from './warchief.js';
import { sideTrick } from './roadside.js';

// Distances are in level units, times in seconds, angles in radians.
export const TRICK = {
  late: [0.4, 0.65], // a champion nobody steers sees a trick this late [least, up to this much more]
  // stops: this share of a blow from within `arc` before it (150 degrees). It turns to whoever it is
  // after at `turn` a second, slower than one on foot goes round it.
  shield: { stops: 0.7, arc: 2.6, turn: 1.4, give: 4 }, // give: seconds before they give up going round
  // With its foe within `from`, a kobold stops for `lay` seconds and leaves a ring of `r`. It snaps
  // shut on the first champion to step in from `arm` later, and holds them for `hold`. The kobold
  // waits behind it for `lurk`; the snare is gone after `lasts`, and the next comes `every` later.
  snare: {
    from: 120,
    lay: 0.7,
    arm: 0.4,
    r: 24,
    hold: 2,
    lurk: 2.5,
    lasts: 12,
    every: 10,
    most: 4,
  },
  // The line shows for `time`, then the shot hits everyone within `wide` of it, as far as `far`, with
  // `blow` times the archer's attack. The first comes `first` after waking; two aim at once at most.
  aim: { time: 1.2, first: 1.2, every: 6, far: 270, wide: 12, blow: 3, most: 2 },
};
const late = () => R.t + TRICK.late[0] + rand() * TRICK.late[1];

/** Monster g's turn when it is up to one of these tricks; false: it fights as usual. */
export function ownTrick(g, dt, dazed) {
  const trick = kindOf(g).trick;
  if ((g.named || g.role) && sideTrick(g, dt, dazed)) return true;
  if (trick === 'shield') guard(g, dt, dazed);
  else if (trick === 'snare') return kobold(g, dt, dazed);
  else if (trick === 'aim') return archer(g, dazed);
  else if (trick === 'troll') return trollStep(g, dt, dazed);
  else if (trick === 'chief') return chiefStep(g, dt);
  return false;
}
/** Once in every step of a battle: the snares on the ground. */
export function snaresStep(fighting) {
  if (!R.snares?.length) return;
  R.snares = R.snares.filter(s => fighting && R.t < s.end && !snap(s));
}

// ---------- the knight's shield ----------
function guard(g, dt, dazed) {
  g.guard ??= g.tgt ? angle(g, g.tgt) : g.face || 0;
  if (dazed || !g.tgt) return;
  const by = turn(g.guard, angle(g, g.tgt)),
    most = TRICK.shield.turn * dt;
  g.guard += Math.max(-most, Math.min(most, by));
}
/** Whether monster g's shield is between it and o. (Asleep or dazed, it is down.) */
export const shielded = (g, o) =>
  g.guard != null &&
  !g.dead &&
  !(g.daze > 0) &&
  Math.abs(turn(g.guard, angle(g, o))) < TRICK.shield.arc / 2;
/** What is left of a blow of d from o on monster g. */
export function pastShield(g, d, o) {
  if (!o || !shielded(g, o)) return d;
  if (!(R.t < g.rangAt + 0.7)) {
    g.rangAt = R.t;
    R.txt.push({ x: g.x, y: g.y - 30, s: t('raid.blocked'), col: '#b9d4ea', t: 0.8 });
    if (!R.auto) emit('sound', 'blocked');
    teach('raid.teach.shield');
  }
  return d * (1 - TRICK.shield.stops);
}
/**
 * Champion u, whom nobody steers, against a knight that holds its shield up to them: a melee fighter
 * goes round behind it; one who shoots takes another monster, or walks to where there is no shield.
 * Returns true while that is all they do.
 */
export function roundShield(u, foes, dt) {
  const melee = u.beh === 'melee';
  if (byHand(u) || u.retreat || !(melee || u.beh === 'ranged')) return false;
  if (melee && u.hp / u.max < RAID.retreatAt) return false;
  const g = raidNearestGob(u, foes, melee ? 150 : RAID.shootRange);
  if (!g || g.guard == null || g.tgt === u) {
    u.flank = null;
    return false;
  }
  if (u.flank?.g !== g) {
    if (!shielded(g, u)) return false;
    u.flank = { g, from: late() };
  }
  const F = u.flank,
    gone = R.t - F.from;
  if (gone < 0 || gone > TRICK.shield.give) return false;
  // (Not past the monsters, as a way round a house may lead: from one that is close they give
  // ground first, until they are clear of it: js/fightstand.js.)
  if (!melee && (u.pressed || foes.some(o => rdist(u, o) < RAID.kiteAt))) return false;
  const near = melee ? 24 + wider(g) : 130;
  if (!shielded(g, u)) {
    if (melee) return false;
    F.from = R.t; // (there: they stay, and shoot)
    if (rdist(u, g) < RAID.kiteAt || !dClear(u, g)) return false;
  } else {
    const other =
      !melee &&
      raidNearestGob(
        u,
        foes.filter(o => !shielded(o, u) && dClear(u, o)),
        RAID.shootRange,
      );
    if (other) {
      if (u.cd > 0) return false;
      raidStrike(u, other);
      u.cd = paceOf(u);
      return true;
    }
    const at = angle(g, u),
      by = turn(at, g.guard + Math.PI),
      a = at + Math.max(-0.8, Math.min(0.8, by)),
      r = melee ? near + 8 : near;
    u.state = 'fight';
    raidMoveTo(u, g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, u.spd, dt);
    return true;
  }
  if (u.cd <= 0) {
    raidStrike(u, g);
    u.cd = melee ? RAID.atkCd.ranged : paceOf(u);
  }
  return true;
}

// ---------- the kobold's snare ----------
function kobold(g, dt, dazed) {
  const S = TRICK.snare,
    foe = g.tgt;
  if (dazed) return ((g.lay = null), false);
  if (g.lay) {
    if (R.t >= g.lay.end) {
      const see = late();
      (R.snares ||= []).push({
        ...{ x: g.x, y: g.y, r: S.r, from: R.t, arm: R.t + S.arm, end: R.t + S.lasts, see },
      });
      Object.assign(g, { lay: null, layAt: R.t + S.every, lurk: R.t + S.lurk });
      teach('raid.teach.snare');
    }
    return true;
  }
  if (g.windup || !foe || foe.dead) return false;
  const d = rdist(g, foe);
  if (R.t < g.lurk) {
    // Behind its snare, waiting for someone to come through it.
    if (d < 34) return ((g.lurk = 0), false);
    const s = R.snares?.at(-1),
      a = angle(foe, g);
    if (s && rdist(g, s) < S.r + 20) {
      const p = { x: g.x + Math.cos(a) * 20, y: g.y + Math.sin(a) * 20 };
      if (dWalk(p.x, p.y)) raidMoveTo(g, p.x, p.y, g.spd, dt);
    }
    return true;
  }
  if (d > S.from || d < 45 || R.t < g.layAt || (R.snares?.length || 0) >= S.most) return false;
  if (!dClear(g, foe) || R.snares?.some(s => rdist(s, g) < S.r * 2)) return false;
  g.lay = { from: R.t, end: R.t + S.lay };
  return true;
}
// Snaps shut on a champion standing in it. Returns true if it did.
function snap(s) {
  if (R.t < s.arm) return false;
  const u = raidAlive().find(u => !u.dash && rdist(u, s) < s.r);
  if (!u) return false;
  hold(u, s, TRICK.snare.hold);
  return true;
}
/** A snare at s shuts on champion u, for so many seconds. (The thorn arch is one too: js/roadside.js.) */
export function hold(u, s, secs) {
  u.held = R.t + secs;
  u.calm = 0;
  u.tag = t('raid.held.tag');
  u.tagT = secs;
  R.fx.push({ k: 'ring', x: s.x, y: s.y, r: s.r, t: 0.4, col: '#ffb060' });
  if (!R.auto) emit('sound', 'snap');
}
/** Whether champion u stands caught in a snare. They can strike and cast, not walk; a dash tears
 * them loose. */
export function heldFast(u) {
  if (!(u.held > R.t)) return false;
  if (u.dash) u.held = u.tagT = 0;
  return !!u.held;
}
/** Where champion u heads to get to (x, y): whom the player steers walks where the player sends them,
 * the others go round. */
export const roundSnares = (u, x, y) => (byHand(u) ? { x, y } : wayRound(u, x, y));
/** The way for u to (x, y) without treading in a snare they have seen. */
export function wayRound(u, x, y) {
  for (const s of R.snares) {
    const room = s.r + 8,
      to = { x, y },
      far = rdist(u, to),
      d = rdist(u, s);
    if (R.t < s.see || d < s.r) continue;
    if (rdist(to, s) < room) {
      // Going right to it: they stop at its edge.
      const a = angle(s, u);
      return { x: s.x + Math.cos(a) * room, y: s.y + Math.sin(a) * room };
    }
    const way = angle(u, to),
      off = turn(way, angle(u, s)),
      on = d * Math.cos(off);
    if (on <= 0 || on >= far || Math.abs(d * Math.sin(off)) >= room) continue;
    const side = way - (off < 0 ? -1 : 1) * (Math.PI / 2),
      p = { x: s.x + Math.cos(side) * (room + 6), y: s.y + Math.sin(side) * (room + 6) };
    if (dWalk(p.x, p.y, true)) return p;
  }
  return { x, y };
}

// ---------- the archers' line ----------
function archer(g, dazed) {
  const A = TRICK.aim,
    foe = g.tgt;
  if (dazed) return ((g.aim = null), false);
  if (g.aim) {
    if (R.t >= g.aim.end) loose(g);
    return true;
  }
  if (g.windup || !foe || foe.dead) return false;
  g.aimAt ??= R.t + A.first;
  if (R.t < g.aimAt || rdist(g, foe) > g.rng + 10 || !dClear(g, foe)) return false;
  if (R.gobs.filter(o => o.aim && !o.dead).length >= A.most) return false;
  g.aim = lineAlong(g, angle(g, foe), rdist(g, foe), A);
  g.face = g.aim.a;
  if (!R.auto) emit('sound', 'draw');
  teach('raid.teach.aimed');
  return true;
}
/** A red line from g at angle a, at least `from` long, on to the first wall or as far as by.far; it
 * shows for by.time and is by.wide to each side. @param {any} g @param {number} a @param {number} from
 * @param {{ far: number, wide: number, time: number }} by */
export function lineAlong(g, a, from, by) {
  let far = from;
  while (far < by.far && dWalk(g.x + Math.cos(a) * (far + 10), g.y + Math.sin(a) * (far + 10)))
    far += 10;
  // Those who keep clear of red circles (stepOut, the dash) see the line as a row of small ones.
  const start = R.t,
    end = R.t + by.time,
    line = {},
    zones = [];
  for (let d = 0; d < far + by.wide; d += by.wide * 0.8) {
    const at = { x: g.x + Math.cos(a) * d, y: g.y + Math.sin(a) * d };
    zones.push({ ...at, windup: { ...at, radius: by.wide, from: start, end, line } });
  }
  return { a, far, x: g.x, y: g.y, from: start, end, zones, wide: by.wide };
}
/** The lines being aimed along, as rows of circles to keep out of. */
export const lineZones = () => R.gobs.flatMap(g => (g.aim && !g.dead ? g.aim.zones : []));
/** Whether o stands on the line that is being aimed along (l: monster.aim). */
export function onLine(l, o) {
  return onStrip(o, l, l.a, l.wide, l.far + 6);
}
function loose(g) {
  const l = g.aim,
    A = TRICK.aim;
  g.aim = null;
  g.aimAt = R.t + A.every;
  g.cd = g.mcd || R.mcd;
  const to = { x2: l.x + Math.cos(l.a) * l.far, y2: l.y + Math.sin(l.a) * l.far };
  R.fx.push({ k: 'arrow', x: l.x, y: l.y, ...to, t: 0.18, n: 3 });
  emit('fx', 'lunge', g, { x: to.x2, y: to.y2 });
  if (!R.auto) emit('sound', 'loosed');
  // (Whoever is dashing: where they are going to, as with a circle in js/raidfight.js.)
  for (const u of [...raidAlive(), ...R.clones])
    if (!u.dead && onLine(l, u.dash || u)) raidHurtUnit(u, monsterBlow(g, A.blow), g, 'slam');
}
