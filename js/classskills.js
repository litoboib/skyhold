// The skills each class has of its own, part of the game's rules (docs/PORTING.md): the damage
// dealers' (CLASS_SKILLS in js/classtables.js), what only one element of mage does, the
// necromancer's dead, and Cleanse. js/raidskills.js casts them; classStep() carries on what lasts:
// whirling, running at a monster, being pushed, held or weakened, and what lies on the ground.
import { RAID } from './dungeons.js';
import { AILMENTS } from './monsters.js';
import { elMul, famOf, kindOf } from './combat.js';
import { rand } from './core.js';
import { emit } from './hooks.js';
import { t } from './text.js';
import { R, RELEM, rdist } from './raid.js';
import {
  armorOf,
  dangerZones,
  raidAggro,
  raidBuffMul,
  raidHurtGob,
  raidMoveTo,
  raidNearestGob,
  raidShotLands,
  wider,
} from './raidfight.js';
import { dClear, dWalk, leapt, walkOver } from './delve.js';
import { aimedAt } from './aim.js';

const MINIONS = 3, // of the necromancer's dead at once
  SHOVE = 0.22, // seconds a push takes
  RUN_SPEED = 390, // Shoulder Charge, in level units a second
  STRAY = 600, // further off than this, one of them is of no use to the necromancer
  HAND = 34; // how far a champion reaches hand to hand
const sound = (/** @type {string} */ s) => !R.auto && emit('sound', s);
const say = (/** @type {any} */ o, /** @type {string} */ id, col = '#ffe9a8') =>
  R.txt.push({ x: o.x, y: o.y - 34, s: t('skill.' + id), col, big: true, t: 1 });
const mark = (/** @type {any} */ at, /** @type {string} */ as, r = 20, secs = 0.5, more = {}) =>
  R.fx.push({
    ...{ k: 'ring', x: at.x, y: at.y, r, t: secs, full: secs, col: '#ffe9a8', as },
    ...more,
  });
/** One blow of a skill: p times champion u's attack on monster g. */
function blow(/** @type {any} */ u, /** @type {any} */ g, /** @type {number} */ p, kind = 'crit') {
  const el = u.c.el ? elMul(u.c.el, g.family || R.mon) : 1;
  raidHurtGob(g, Math.max(1, u.atk * p * el * raidBuffMul() * RAID.heroDmg - armorOf(g)), u, kind);
}

// ---------- what skills do to a monster ----------
const heavy = (/** @type {any} */ g) =>
  (famOf(g.family || R.mon).size || 1) * (kindOf(g).size || 1) >= 1.15;
/** Pushes monster g `far` away from a spot (drawn to it: a minus). Big ones half as far, bosses not. */
export function shove(/** @type {any} */ g, /** @type {any} */ from, /** @type {number} */ far) {
  if (g.boss || g.dead || !far) return;
  const d = Math.hypot(g.x - from.x, g.y - from.y),
    // (Drawn together, they stop side by side.)
    go = (heavy(g) ? 0.5 : 1) * (far < 0 ? -Math.min(-far, Math.max(0, d - 14)) : far),
    a = d > 0.5 ? Math.atan2(g.y - from.y, g.x - from.x) : 0;
  g.shove = { x: (Math.cos(a) * go) / SHOVE, y: (Math.sin(a) * go) / SHOVE, left: SHOVE };
}
/** Dazes monster g, which loses the heavy blow it was winding up. One that casts, casts on. */
function daze(/** @type {any} */ g, /** @type {number} */ secs) {
  if (g.boss || g.dead || g.cast) return;
  g.daze = Math.max(g.daze || 0, secs);
  if (!g.fuse) g.windup = null;
}
/** The share of its speed monster or champion o walks at: none if pinned, half among grave hands. */
export const pace = (/** @type {any} */ o) => (o.pin > 0 ? 0 : o.mire > 0 ? o.mirePace : 1);
/** The share of its damage a monster deals under a Wither Touch. */
export const feeble = (/** @type {any} */ g) => (g.feeble > 0 ? 1 - g.feebleBy : 1);
/** The share of a blow a champion under Grit takes. */
export const gritted = (/** @type {any} */ u) => (u.grit > 0 ? 1 - u.gritBy : 1);
/** Whether u's blow on g is a sure critical: their own Bleed is still open. Once for each Bleed. */
export function openWound(/** @type {any} */ u, /** @type {any} */ g) {
  if (g.gash !== u) return false;
  g.gash = null;
  return (g.dots || []).some((/** @type {any} */ d) => d.id === 'bleed' && d.from === u);
}
/** What only one element does to a monster its spell has hit. at: where the spell struck. */
export function spellTouch(
  /** @type {any} */ u,
  /** @type {any} */ sp,
  /** @type {any} */ g,
  /** @type {any} */ at,
) {
  if (sp.daze) daze(g, sp.daze);
  if (sp.push) shove(g, u, sp.push);
  if (sp.pull) shove(g, at, -sp.pull);
}
/** The ground a spell leaves behind: Fireball's burns on. */
export function spellGround(
  /** @type {any} */ u,
  /** @type {any} */ sp,
  /** @type {any} */ at,
  col = RELEM.fire,
) {
  if (sp.ground) lay('burn', u, at, { ...sp.ground, range: sp.range }, { col });
}

// ---------- what lies on the ground ----------
// R.zones: { k: 'rain' | 'burn' | 'hands', u, x, y, r, pow, pace, left, next }
function lay(
  /** @type {string} */ k,
  /** @type {any} */ u,
  /** @type {any} */ at,
  /** @type {any} */ d,
  more = {},
) {
  R.zones = (R.zones || []).concat({
    ...{ k, u, x: at.x, y: at.y, r: d.range, pow: d.pow || 0, pace: d.pace || 1 },
    ...{ left: d.dur, next: k === 'rain' ? 0.35 : 1 },
  });
  mark(at, k, d.range, d.dur, more);
}
function zoneStep(/** @type {any} */ z, /** @type {number} */ dt) {
  z.left -= dt;
  z.next -= dt;
  const inside = R.gobs.filter(
    (/** @type {any} */ g) => !g.dead && R.t >= g.spawnAt && rdist(g, z) < z.r + wider(g),
  );
  if (z.k === 'hands')
    for (const g of inside) {
      // (Bosses too: they walk like anyone.)
      g.mire = 0.2;
      g.mirePace = z.pace;
    }
  if (!z.pow || z.next > 0) return;
  z.next += 1;
  for (const g of inside)
    if (z.k === 'burn') blow(z.u, g, z.pow, 'bleed');
    else if (raidShotLands(z.u, g)) blow(z.u, g, z.pow, '');
}

// ---------- the necromancer's dead ----------
const risen = () => R.clones.filter((/** @type {any} */ k) => k.minion && !k.dead);
const corpse = (/** @type {any} */ g) => g.dead && !g.breach && !g.risen && !g.boss;
// One of the dead who was left far behind: they cross a whole level to the next fight.
const strayed = (/** @type {any} */ u) =>
  risen().find((/** @type {any} */ k) => rdist(k, u) > STRAY);
/** Fallen monster g gets up to fight for necromancer u, unless there are enough near them (one
 * left far behind crumbles for it). */
export function raiseDead(/** @type {any} */ u, /** @type {any} */ g) {
  if (risen().length >= MINIONS) {
    const k = strayed(u);
    if (!k) return false;
    k.dead = true;
  }
  g.risen = true;
  R.clones.push({
    clone: true,
    minion: true,
    c: u.c,
    name: t('raid.risen', { name: (kindOf(g).n || 'monster').toLowerCase() }),
    beh: 'melee',
    x: g.x,
    y: g.y,
    hp: g.max * 0.6,
    max: g.max * 0.6,
    atk: Math.max(2, u.atk * 0.35),
    def: 0,
    life: 1e9,
    cd: 0.5,
    face: 0,
    hitT: 0,
    dead: false,
  });
  return true;
}
/** Some of those a necromancer kills get up by themselves. */
export function raiseByChance(/** @type {any} */ u, /** @type {any} */ g) {
  if (u?.c?.cls !== 'Necromancer' || u.clone || risen().length >= MINIONS) return;
  if (rand() < 0.3) raiseDead(u, g);
}

// ---------- casting ----------
// Each gets the champion, the skill, the awake monsters and whether the player asked for it; by
// themselves champions wait for a moment that is worth the mana. True if it was used.
/** @typedef {(u: any, k: any, foes: any[], force: boolean) => boolean} Cast */
const near = (/** @type {any} */ o, /** @type {any[]} */ list, /** @type {number} */ r) =>
  list.filter(g => !g.dead && rdist(g, o) < r);
// The spot, on a monster within reach, with the most others round it.
function thickest(
  /** @type {any} */ u,
  /** @type {any[]} */ foes,
  /** @type {number} */ r,
  /** @type {(g: any) => number} */ worth = () => 1,
) {
  let best = /** @type {any} */ (null),
    most = 0;
  for (const g of near(u, foes, RAID.shootRange)) {
    const n = near(g, foes, r).reduce((a, o) => a + worth(o), 0);
    if (n > most) [best, most] = [g, n];
  }
  return { g: best, n: best ? near(best, foes, r).length : 0 };
}
const after = (/** @type {any} */ g, /** @type {any} */ u) => g.tgt === u;
/** @type {Record<string, Cast>} */
const CAST = {
  spin(u, k, foes, force) {
    if (near(u, foes, k.range).length < (force ? 1 : 2)) return false;
    u.spin = { left: k.dur, next: 0.15, pow: k.pow, r: k.range };
    mark(u, 'spin', k.range, k.dur, { on: u, col: '#ff6b5a' });
    sound('spin');
    return true;
  },
  rush(u, k, foes, force) {
    // By themselves: only while healthy, and not into a crowd or a red circle.
    if (!force && u.hp / u.max < 0.5) return false;
    const wise = (/** @type {any} */ g) =>
        near(g, foes, 60).length <= 3 &&
        !dangerZones().some((/** @type {any} */ z) => rdist(g, z.windup) < z.windup.radius + 20),
      open = near(u, foes, k.reach).filter(g => dClear(u, g) && (force || wise(g))),
      far = open.filter(g => rdist(g, u) > 60),
      // First whoever is after a friend who should not be hit.
      g =
        far.find(g => g.tgt && !g.tgt.dead && !g.tgt.clone && !'tank melee'.includes(g.tgt.beh)) ||
        raidNearestGob(u, force ? open : far);
    if (!g) return false;
    u.rush = { g, pow: k.pow, push: k.push, from: { x: u.x, y: u.y }, end: R.t + 0.8 };
    if (u === R.lead) walkOver();
    sound('rush');
    return true;
  },
  grit(u, k, foes, force) {
    const on = foes.filter(g => after(g, u) && rdist(g, u) < 60 + (g.rng || 0)),
      hurt = u.hp / u.max;
    if (!force && !(on.length && hurt < 0.65) && on.length < 3) return false;
    u.grit = k.dur;
    u.gritBy = k.less;
    mark(u, 'grit', 26, 0.6);
    sound('grit');
    return true;
  },
  finish(u, k, foes, force) {
    const reach = foes.filter(g => !g.dead && rdist(g, u) < HAND + wider(g)),
      weak = (/** @type {any} */ g) => g.hp / g.max < k.below,
      // (Not wasted on one that the next blow fells anyway.)
      ripe = reach.filter(g => weak(g) && (force || g.hp > u.atk)).sort((a, b) => b.hp - a.hp)[0],
      g = ripe || (force && raidNearestGob(u, reach));
    if (!g) return false;
    emit('fx', 'lunge', u, g);
    const sure = weak(g);
    blow(u, g, sure ? k.big : k.pow);
    mark(g, 'finish', 24, 0.45, { sure });
    if (sure && g.dead) say(g, 'finished', '#ff8a6a');
    sound('finish');
    return true;
  },
  pin(u, k, foes, force) {
    const free = near(u, foes, RAID.shootRange).filter(g => force || (!g.boss && !(g.pin > 0))),
      // A lit powder goblin bursts where it is held; else whoever runs at the ones at the back.
      g =
        free.find(g => g.fuse && !g.windup) ||
        free.find(g => !g.rng && g.tgt && g.tgt.beh !== 'tank' && rdist(g, g.tgt) > 40) ||
        (force && raidNearestGob(u, free));
    if (!g) return false;
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: 1 });
    sound('pin');
    if (!raidShotLands(u, g)) return true;
    blow(u, g, k.pow);
    if (g.boss || g.dead) return true;
    g.pin = k.dur;
    mark(g, 'pin', 20, k.dur, { on: g });
    say(g, 'pinned');
    return true;
  },
  line(u, k, foes, force) {
    const reach = near(u, foes, RAID.shootRange),
      along = (/** @type {number} */ a) =>
        reach.filter(g => {
          const dx = g.x - u.x,
            dy = g.y - u.y;
          return (
            dx * Math.cos(a) + dy * Math.sin(a) > 0 &&
            Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < k.wide + wider(g)
          );
        });
    let a = 0,
      /** @type {any[]} */
      hit = [];
    for (const g of reach) {
      const b = Math.atan2(g.y - u.y, g.x - u.x),
        row = along(b);
      if (row.length > hit.length) [a, hit] = [b, row];
    }
    if (hit.length < (force || hit.some(g => g.boss) ? 1 : 2)) return false;
    const far = RAID.shootRange;
    u.face = a;
    mark(u, 'line', k.wide, 0.45, { x2: u.x + Math.cos(a) * far, y2: u.y + Math.sin(a) * far });
    sound('line');
    for (const g of hit) if (raidShotLands(u, g)) blow(u, g, k.pow);
    return true;
  },
  rain(u, k, foes, force) {
    const { g, n } = thickest(u, foes, k.range, o => (o.slow > 0 || o.pin > 0 ? 1.5 : 1));
    const at = aimedAt(u);
    if (!at && (!g || n < (force ? 1 : 3))) return false;
    lay('rain', u, at || g, k);
    sound('rain');
    return true;
  },
  blink(u, k, foes, force) {
    // By themselves: from a monster that has reached them, or out of a blow about to land.
    const close = near(u, foes, 48).some(g => after(g, u) && !g.rng),
      under = dangerZones().some((/** @type {any} */ g) => rdist(u, g.windup) < g.windup.radius);
    if (!force && !close && !under) return false;
    const to = wayOff(u, k.reach, foes);
    if (!to) return false;
    const from = { x: u.x, y: u.y };
    R.fx.push({ k: 'puff', ...from, t: 0.5 });
    if (u === R.lead) leapt(u, from);
    // (Out of a snare too, js/goblintricks.js.)
    Object.assign(u, to, { home: to, cast: null, dash: null, rush: null, held: 0 });
    // (Told to stand where the trouble is, they would walk right back.)
    if (u.order && u.order.k !== 'attack') u.order = null;
    mark(from, 'blink', 24, 0.5, { x2: to.x, y2: to.y });
    sound('blink');
    return true;
  },
  repel(u, k, foes, force) {
    const hit = near(u, foes, k.range),
      pressed = hit.filter(g => rdist(g, u) < 45 && after(g, u)).length;
    if (!hit.length || (!force && !pressed && hit.length < 3)) return false;
    mark(u, 'repel', k.range, 0.5, { col: RELEM[u.c.el] || '#cfd8ff' });
    sound('repel');
    for (const g of hit) {
      blow(u, g, k.pow);
      shove(g, u, k.push);
    }
    return true;
  },
  raise(u, k) {
    const g =
      (risen().length < MINIONS || strayed(u)) &&
      R.gobs
        .filter((/** @type {any} */ g) => corpse(g) && rdist(g, u) < k.reach)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, u) - rdist(b, u))[0];
    if (!g || !raiseDead(u, g)) return false;
    mark(g, 'raise', 26, 0.8);
    say(g, 'raised', '#9dff9a');
    sound('raise');
    return true;
  },
  bones(u, k, foes, force) {
    const [best] = risen()
      .map((/** @type {any} */ o) => ({ o, hit: near(o, foes, k.range) }))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => b.hit.length - a.hit.length);
    if (!best || best.hit.length < (force ? 1 : 2)) return false;
    best.o.dead = true;
    mark(best.o, 'bones', k.range, 0.6);
    sound('bones');
    for (const g of best.hit) blow(u, g, k.pow);
    return true;
  },
  hands(u, k, foes, force) {
    const { g, n } = thickest(u, foes, k.range, o => (o.rng ? 0.3 : 1)),
      // By themselves: for a crowd that still has a way to go to someone.
      come = g && near(g, foes, k.range).some(o => !o.rng && o.tgt && rdist(o, o.tgt) > 50);
    const at = aimedAt(u);
    if (!at && (!g || (!force && (n < 2 || !come)))) return false;
    lay('hands', u, at || g, k);
    sound('hands');
    return true;
  },
  touch(u, k, foes, force) {
    const worth = (/** @type {any} */ g) => g.atk * (g.boss ? 3 : 1),
      g = near(u, foes, RAID.shootRange)
        .filter(g => !(g.feeble > 0) && (force || g.boss || g.hp > u.atk * 3))
        .sort((a, b) => worth(b) - worth(a))[0];
    if (!g) return false;
    g.feeble = k.dur;
    g.feebleBy = k.less;
    u.calm = 0;
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col: '#9aa84a' });
    mark(g, 'touch', 22, 0.6, { col: '#9aa84a', on: g });
    say(g, 'withered', '#c3d06a');
    sound('touch');
    return true;
  },
};
/** Champion u uses skill k (one of those above). force: the player asked for it. */
export const classSkill = (
  /** @type {any} */ u,
  /** @type {any} */ k,
  /** @type {any[]} */ foes,
  /** @type {boolean} */ force,
) => !!CAST[k.type]?.(u, k, foes, force);

// The open spot `far` from u, or on the way there, that is furthest from every monster.
function wayOff(/** @type {any} */ u, /** @type {number} */ far, /** @type {any[]} */ foes) {
  const zones = dangerZones().map((/** @type {any} */ g) => g.windup);
  let best = /** @type {any} */ (null),
    most = -1;
  for (const d of [far, far * 0.6])
    for (let i = 0; i < 12; i++) {
      const a = (u.face || 0) + (i * Math.PI) / 6,
        p = { x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d };
      if (p.x < 20 || p.y < 20 || p.x > R.map.w - 20 || p.y > R.map.h - 20) continue;
      if (!dWalk(p.x, p.y, true) || !dClear(u, p)) continue;
      if (zones.some((/** @type {any} */ z) => rdist(p, z) < z.radius + 4)) continue;
      const free = Math.min(400, ...foes.filter(g => !g.dead).map(g => rdist(g, p)));
      if (free > most + 1) [best, most] = [p, free];
    }
  return best;
}

// ---------- the healer ----------
/** Whether ally o has something Cleanse takes away. */
export const ailing = (/** @type {any} */ o) => !!o.ails?.length;
/** Takes the ailment with the longest to go off ally o. */
export function cleanse(/** @type {any} */ o) {
  const worst = [...o.ails].sort((a, b) => b.left - a.left)[0];
  o.ails = o.ails.filter((/** @type {any} */ a) => a !== worst);
  mark(o, 'cleanse', 24, 0.6, { col: '#d8fff0', on: o });
  R.txt.push({
    ...{ x: o.x, y: o.y - 34, col: '#d8fff0', big: true, t: 1 },
    s: t('skill.cleansed', { ail: AILMENTS[worst.id].n }),
  });
  sound('cleanse');
}

// ---------- step by step ----------
const less = (/** @type {any} */ o, /** @type {string} */ k, /** @type {number} */ dt) =>
  o[k] > 0 && (o[k] = Math.max(0, o[k] - dt));
/** Once in every step of a battle: what the skills above left going. */
export function classStep(/** @type {number} */ dt) {
  for (const g of R.gobs) {
    if (g.dead) continue;
    for (const k of ['pin', 'mire', 'feeble']) less(g, k, dt);
    if (g.shove) {
      const s = Math.min(dt, g.shove.left),
        x = g.x + g.shove.x * s,
        y = g.y + g.shove.y * s;
      g.shove.left -= dt;
      if (dWalk(x, y)) [g.x, g.y] = [x, y];
      if (g.shove.left <= 0 || !dWalk(x, y)) g.shove = null;
    }
  }
  for (const u of R.units) {
    if (u.dead) u.spin = u.rush = null;
    less(u, 'grit', dt);
    if (u.spin) whirl(u, dt);
    if (u.rush) run(u, dt);
  }
  for (const z of R.zones || []) zoneStep(z, dt);
  if (R.zones?.length) R.zones = R.zones.filter((/** @type {any} */ z) => z.left > 0.001);
}
function whirl(/** @type {any} */ u, /** @type {number} */ dt) {
  const s = u.spin;
  s.left -= dt;
  s.next -= dt;
  if (s.next <= 0) {
    s.next += 1;
    for (const g of near(u, raidAggro(), s.r)) blow(u, g, s.pow, '');
  }
  if (s.left <= 0.001) u.spin = null;
}
// Shoulder Charge: after the monster until it is met. It is no dash (js/dash.js): blows land on
// them all the way, and a dash the player steers calls it off.
function run(/** @type {any} */ u, /** @type {number} */ dt) {
  const { g, pow, push, from, end } = u.rush;
  if (g.dead || u.dash || R.t >= end) return void (u.rush = null);
  raidMoveTo(u, g.x, g.y, RUN_SPEED, dt);
  if (rdist(u, g) >= HAND + wider(g)) return;
  u.rush = null;
  u.home = { x: u.x, y: u.y };
  emit('fx', 'lunge', u, g);
  mark(g, 'rush', 26, 0.5, { x2: from.x, y2: from.y });
  blow(u, g, pow);
  shove(g, u, push);
  sound('crash');
}

// ---------- on the wheel ----------
/** The reach shown on the ground while the player holds a skill's button. */
export function classRing(/** @type {any} */ u, /** @type {any} */ k) {
  const far = RAID.shootRange,
    dark = '#a6c47a';
  return (
    /** @type {Record<string, any>} */ ({
      spin: { r: k.range, col: '#ff8a5a' },
      rush: { r: k.reach, col: '#ff8a5a' },
      finish: { r: HAND, col: '#ff8a5a' },
      pin: { r: far, col: '#ffe9a8' },
      line: { r: far, col: '#ffe9a8' },
      rain: { r: far, area: k.range, col: '#ffe9a8' },
      blink: { r: k.reach, col: '#cfd8ff' },
      repel: { r: k.range, col: '#cfd8ff' },
      raise: { r: k.reach, col: dark },
      hands: { r: far, area: k.range, col: dark },
      touch: { r: far, col: dark },
    })[k.type] || null
  );
}
/** Why a skill of the necromancer or a healer's Cleanse found nothing to do ('' for any other). */
export const classWhy = (/** @type {string} */ id) =>
  ({
    'd:raise': t(risen().length >= MINIONS ? 'skill.no.more' : 'skill.no.fallen'),
    'd:boneburst': t('skill.no.risen'),
    'h:cleanse': t('skill.no.ailing'),
    'd:blink': t('skill.no.room'),
  })[id] || '';
