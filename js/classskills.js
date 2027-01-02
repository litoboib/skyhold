// The skills each class has of its own, part of the game's rules (docs/PORTING.md): the damage
// dealers' (CLASS_SKILLS in js/classtables.js), what only one element of mage does, the
// necromancer's dead, and Cleanse. js/raidskills.js casts them; classStep() carries on what lasts:
// whirling, running at a monster, being pushed, held or weakened, and what lies on the ground.
import { RAID } from './dungeons.js';
import { AILMENTS } from './monsters.js';
import { dangerSpots, onMap, skillBlow, spotOn } from './fightkit.js';
import { famOf, kindOf } from './combat.js';
import { rand } from './core.js';
import { emit } from './hooks.js';
import { t } from './text.js';
import { R, RELEM, rdist } from './raid.js';
import { raidAggro, wider } from './raidfight.js';
import { raidMoveTo, raidWake } from './raidmove.js';
import { raidShotLands } from './raidhits.js';
import { leapt, walkOver } from './delve.js';
import { dClear, dWalk } from './delvewalk.js';
import { heldFast } from './goblintricks.js';
import { aimedAt } from './aim.js';
import { monstersNear as near, takes } from './classpick.js';
import { rushLands } from './pathskills.js';

const SHOVE = 0.22, // seconds a push takes
  RUN_SPEED = 390, // Shoulder Charge, in level units a second
  HAND = RAID.hand;
const sound = (/** @type {string} */ s) => !R.auto && emit('sound', s);
const say = (/** @type {any} */ o, /** @type {string} */ id, col = '#ffe9a8') =>
  R.txt.push({ x: o.x, y: o.y - 34, s: t('skill.' + id), col, big: true, t: 1 });
const mark = (/** @type {any} */ at, /** @type {string} */ as, r = 20, secs = 0.5, more = {}) =>
  R.fx.push({
    ...{ k: 'ring', x: at.x, y: at.y, r, t: secs, full: secs, col: '#ffe9a8', as },
    ...more,
  });

// ---------- what skills do to a monster ----------
/** Whether monster g is a big one, which a push moves half as far. @param {any} g */
export const heavy = g => (famOf(g.family || R.mon).size || 1) * (kindOf(g).size || 1) >= 1.15;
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
export function daze(/** @type {any} */ g, /** @type {number} */ secs) {
  if (g.boss || g.dead || g.cast) return;
  g.daze = Math.max(g.daze || 0, secs);
  if (!g.fuse) g.windup = null;
}
/** The share of its speed monster or champion o walks at: none if pinned, half among grave hands, less where a
 * guardian's path slows it (js/pathfight.js). */
export const pace = (/** @type {any} */ o) =>
  o.pin > 0 ? 0 : Math.min(o.mire > 0 ? o.mirePace : 1, o.drag > 0 ? o.dragPace : 1);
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
    if (z.k === 'burn') skillBlow(z.u, g, z.pow, 'bleed');
    else if (raidShotLands(z.u, g)) skillBlow(z.u, g, z.pow, '');
}

// ---------- the necromancer's dead ----------
export const risen = () => R.clones.filter((/** @type {any} */ k) => k.minion && !k.dead);
export const corpse = (/** @type {any} */ g) => g.dead && !g.breach && !g.risen && !g.boss;
// One of the dead who was left far behind: they cross a whole level to the next fight.
const strayed = (/** @type {any} */ u) =>
  risen().find((/** @type {any} */ k) => rdist(k, u) > RAID.risen.stray);
/** Whether there is room for another of the dead beside necromancer u. */
export const mayRaise = (/** @type {any} */ u) => risen().length < RAID.risen.most || !!strayed(u);
/** Fallen monster g gets up to fight for necromancer u, unless there are enough near them (one
 * left far behind crumbles for it). */
export function raiseDead(/** @type {any} */ u, /** @type {any} */ g) {
  if (risen().length >= RAID.risen.most) {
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
    hp: g.max * RAID.risen.hp,
    max: g.max * RAID.risen.hp,
    atk: Math.max(2, u.atk * RAID.risen.atk),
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
  if (u?.c?.cls !== 'Necromancer' || u.clone || risen().length >= RAID.risen.most) return;
  if (rand() < RAID.risen.chance) raiseDead(u, g);
}

// ---------- casting ----------
// Each gets the champion, the skill, the awake monsters and whether the player asked for it; by
// themselves champions wait for a moment that is worth it. True if it was used.
/** @typedef {(u: any, k: any, foes: any[], force: boolean) => boolean} Cast */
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
    // By themselves: only while healthy.
    if (!force && u.hp / u.max < 0.5) return false;
    if (heldFast(u)) return false; // (caught in a snare nobody runs)
    const g = takes(u, k, foes, aimedAt(u), force)?.g;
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
    const g = takes(u, k, foes, null, force)?.g;
    if (!g) return false;
    emit('fx', 'lunge', u, g);
    const sure = g.hp / g.max < k.below;
    skillBlow(u, g, sure ? k.big : k.pow);
    mark(g, 'finish', 24, 0.45, { sure });
    if (sure && g.dead) say(g, 'finished', '#ff8a6a');
    sound('finish');
    return true;
  },
  pin(u, k, foes, force) {
    const g = takes(u, k, foes, aimedAt(u), force)?.g;
    if (!g) return false;
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: 1 });
    sound('pin');
    if (!raidShotLands(u, g)) return true;
    skillBlow(u, g, k.pow);
    if (g.boss || g.dead) return true;
    g.pin = k.dur;
    mark(g, 'pin', 20, k.dur, { on: g });
    say(g, 'pinned');
    return true;
  },
  line(u, k, foes, force) {
    const p = takes(u, k, foes, aimedAt(u), force);
    if (!p || p.hit.length < (force || p.hit.some(g => g.boss) ? 1 : 2)) return false;
    u.face = p.a;
    mark(u, 'line', k.wide, 0.45, { x2: p.at.x, y2: p.at.y });
    sound('line');
    for (const g of p.hit) if (raidShotLands(u, g)) skillBlow(u, g, k.pow);
    return true;
  },
  rain(u, k, foes, force) {
    const p = takes(u, k, foes, aimedAt(u), force);
    if (!p || (!force && p.hit.length < 3)) return false;
    lay('rain', u, p.at, k);
    sound('rain');
    return true;
  },
  blink(u, k, foes, force) {
    // By themselves: from a monster that has reached them, or out of a blow about to land.
    const close = near(u, foes, 48).some(g => after(g, u) && !g.rng),
      under = !!spotOn(u, dangerSpots());
    if (!force && !close && !under) return false;
    const to = takes(u, k, foes, aimedAt(u), force)?.at;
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
      skillBlow(u, g, k.pow);
      shove(g, u, k.push);
    }
    return true;
  },
  raise(u, k) {
    const g = takes(u, k, [], null, true)?.g;
    if (!g || !raiseDead(u, g)) return false;
    mark(g, 'raise', 26, 0.8);
    say(g, 'raised', '#9dff9a');
    sound('raise');
    return true;
  },
  bones(u, k, foes, force) {
    const best = takes(u, k, foes, null, force);
    if (!best || best.hit.length < (force ? 1 : 2)) return false;
    best.g.dead = true;
    mark(best.g, 'bones', k.range, 0.6);
    sound('bones');
    for (const g of best.hit) skillBlow(u, g, k.pow);
    return true;
  },
  hands(u, k, foes, force) {
    const p = takes(u, k, foes, aimedAt(u), force),
      // By themselves: for a crowd that still has a way to go to someone.
      come = p?.hit.some(o => !o.rng && o.tgt && rdist(o, o.tgt) > 50);
    if (!p || (!force && (p.hit.length < 2 || !come))) return false;
    lay('hands', u, p.at, k);
    sound('hands');
    return true;
  },
  touch(u, k, foes, force) {
    const g = takes(u, k, foes, aimedAt(u), force)?.g;
    if (!g) return false;
    if (!g.aggro) raidWake(g);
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
export function dangerless(
  /** @type {any} */ u,
  /** @type {number} */ far,
  /** @type {any[]} */ foes,
) {
  const zones = dangerSpots();
  let best = /** @type {any} */ (null),
    most = -1;
  for (const d of [far, far * 0.6])
    for (let i = 0; i < 12; i++) {
      const a = (u.face || 0) + (i * Math.PI) / 6,
        p = { x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d };
      if (!onMap(p, 20)) continue;
      if (!dWalk(p.x, p.y, true) || !dClear(u, p)) continue;
      if (spotOn(p, zones, 4)) continue;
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
    for (const g of near(u, raidAggro(), s.r)) skillBlow(u, g, s.pow, '');
  }
  if (s.left <= 0.001) u.spin = null;
}
// Shoulder Charge: after the monster until it is met. It is no dash (js/dash.js): blows land on
// them all the way, and a dash the player steers calls it off.
function run(/** @type {any} */ u, /** @type {number} */ dt) {
  const { g, pow, push, from, end, as } = u.rush;
  if (g.dead || u.dash || R.t >= end) return void (u.rush = null);
  raidMoveTo(u, g.x, g.y, RUN_SPEED, dt);
  if (rdist(u, g) >= HAND + wider(g)) return;
  u.rush = null;
  u.home = { x: u.x, y: u.y };
  emit('fx', 'lunge', u, g);
  mark(g, 'rush', 26, 0.5, { x2: from.x, y2: from.y });
  if (as) rushLands(u, g, as);
  skillBlow(u, g, pow);
  shove(g, u, push);
  sound('crash');
}

// ---------- on the wheel ----------
/** The reach shown on the ground while the player holds a skill's button. `look(at)` is what it would
 * take there and then (js/classpick.js); `ripe` and `idle`: it is worth most, or nothing, just now. */
export function classRing(/** @type {any} */ u, /** @type {any} */ k) {
  const far = RAID.shootRange,
    dark = '#a6c47a',
    ring = /** @type {Record<string, any>} */ ({
      spin: { r: k.range, col: '#ff8a5a' },
      rush: { r: k.reach, col: '#ff8a5a' },
      finish: { r: HAND, col: '#ff8a5a' },
      bleed: { r: u.beh === 'melee' ? HAND : far, col: '#ff8a5a' },
      step: { r: k.reach, col: '#b69cff' },
      pin: { r: far, col: '#ffe9a8' },
      line: { r: far, col: '#ffe9a8', wide: k.wide },
      rain: { r: far, area: k.range, col: '#ffe9a8' },
      blink: { r: k.reach, col: '#cfd8ff' },
      repel: { r: k.range, col: '#cfd8ff' },
      raise: { r: k.reach, col: dark },
      bones: { r: 0, area: k.range, col: dark },
      hands: { r: far, area: k.range, col: dark },
      touch: { r: far, col: dark },
    })[k.type];
  if (!ring) return null;
  const look = (/** @type {any} */ at) => takes(u, k, raidAggro(), at, true);
  return {
    ...ring,
    look,
    ripe: () => k.type === 'finish' && !!look(null)?.hit.some(g => g.hp / g.max < k.below),
    idle: () => 'raise bones'.includes(k.type) && !look(null),
  };
}
/** Why a skill of the necromancer or a healer's Cleanse found nothing to do ('' for any other). */
export const classWhy = (/** @type {string} */ id) =>
  ({
    'd:raise': t(risen().length >= RAID.risen.most ? 'skill.no.more' : 'skill.no.fallen'),
    'd:boneburst': t('skill.no.risen'),
    'h:cleanse': t('skill.no.ailing'),
    'p:sun_cantor_clear_voice': t('skill.no.ailing'),
    'p:briarsage_bitter_sap': t('skill.no.ailing'),
    'r:wind': t('skill.no.unhurt'),
    'd:blink': t('skill.no.room'),
    'd:charge': t('skill.no.way'),
    'd:pin': t('skill.no.sight'),
    'd:longshot': t('skill.no.sight'),
    'd:withertouch': t('skill.no.strong'),
  })[id] || '';
