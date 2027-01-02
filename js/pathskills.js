// The skills of a path that have a button (a Guardian's, a Mage's, a healer's), part of the game's rules
// (docs/PORTING.md): what each does when it is used, by the player (js/raidorders.js) or by the champion's own sense
// (js/raidskills.js), and what the button says of itself. Tables: js/pathtables.js.
import { PATH_CLASSES, PATH_SKILLS } from './pathtables.js';
import { masteryOf, pathOf, pathRank, pathSlots, ultimateOf } from './guardpath.js';
import { TANK_SKILLS } from './skills.js';
import { RAID } from './dungeons.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { R, rdist } from './raid.js';
import { raidAggro, raidAlive, wider } from './raidfight.js';
import { raidNearestGob, unblocked } from './raidmove.js';
import { windRing } from './supportpick.js';
import { delveShown, walkOver } from './delve.js';
import { angle, counted, skillBlow, turn } from './fightkit.js';
import { drawOn, inEarshot } from './aggro.js';
import { daze, shove } from './classskills.js';
import { takes } from './classpick.js';
import { heldFast } from './goblintricks.js';
import { aimedAt } from './aim.js';
import { breakCast, castingNear, hasShield } from './raidcasts.js';
import { raidAimDir } from './raidorders.js';
import { raidMage, raidTaunt } from './raidskills.js';
import { raidWind, windBlows, worthIt } from './selfheal.js';
import { castSpell, reachOfRow, spellTakes, walled } from './pathspells.js';
import { calledFor, drawing } from './reddoctor.js';
import { castMend, mendRing } from './pathheals.js';
import { barrier, clearDebt, debtOf, drag, ring } from './pathfight.js';

const SPIN = Math.PI * 2;
const sound = (/** @type {string} */ s) => !R.auto && emit('sound', s);
const circle = (/** @type {any} */ at, /** @type {number} */ r, /** @type {string} */ col) =>
  R.fx.push({ k: 'ring', x: at.x, y: at.y, r, t: 0.5, col });
const COLOR = /** @type {Record<string, string>} */ ({
  vanguard: '#ffd98a',
  revenant: '#ff6b6b',
  gravewarden: '#b9a8ff',
  veilweaver: '#c9d2dc',
  hellbinder: '#ff7a3c',
  storm_thief: '#8fe3ff',
  rainwright: '#a9d08a',
  gatekite: '#8fd0c4',
  stillstring: '#e6d9b0',
  stitchknife: '#e0566a',
  hushsteel: '#ffe08a',
  gloamstep: '#9a8cff',
  sun_cantor: '#ffe08a',
  briarsage: '#8fdc7a',
  red_doctor: '#ff5a6e',
});
const colorOf = (/** @type {any} */ u) => COLOR[u.c.path.id] || '#ffd98a';

// ---------- whom a skill takes ----------
const live = () =>
  R.gobs.filter((/** @type {any} */ g) => !g.dead && R.t >= g.spawnAt && delveShown(g));
const within = (/** @type {any} */ u, /** @type {number} */ r) =>
  live().filter((/** @type {any} */ g) => rdist(g, u) <= r + wider(g));
// In a swing `arc` wide the way dir; with no arc, all round.
const swung = (/** @type {any} */ u, /** @type {any} */ K, /** @type {number} */ dir) =>
  within(u, K.r + 6).filter(
    (/** @type {any} */ g) => Math.abs(turn(dir, angle(u, g))) <= (K.arc || SPIN) / 2,
  );
// The one a single blow is for: one that casts, then the one they were told to attack, then the
// nearest. By themselves only one that casts.
function mark(/** @type {any} */ u, /** @type {any} */ K, /** @type {boolean} */ force) {
  const near = unblocked(u, within(u, K.r)),
    told = u.order?.k === 'attack' && near.includes(u.order.g) ? u.order.g : null;
  return castingNear(u, near, Infinity, !force) || (force && (told || raidNearestGob(u, near)));
}
// (Bosses too lose a cast; only the daze passes them by.)
function broken(/** @type {any} */ g, /** @type {any} */ K) {
  if (K.breaks) breakCast(g);
  if (K.daze) daze(g, K.daze);
}

// (Only a tank's blow that breaks a cast draws the monster onto them.)
const angers = (/** @type {any} */ u, /** @type {any[]} */ hit) =>
  u.beh === 'tank' && drawOn(u, RAID.tankDraw.bash, hit);

// ---------- the skills, by job ----------
/** @typedef {(u: any, K: any, id: string, o: { force: boolean, dir?: number }) => boolean} Cast */
/** @type {Record<string, Cast>} */
const JOB = {
  taunt(u, K, id, { force }) {
    const aggro = raidAggro();
    if (!raidTaunt(u, aggro, force)) return false;
    const near = aggro.filter((/** @type {any} */ g) => rdist(g, u) < RAID.tauntR);
    for (const g of near) {
      if (K.cow) Object.assign(g, { cowed: K.last, cowedBy: u, cowedTo: K.cow });
      if (K.slow) drag(g, K.slow, K.last);
    }
    if (K.pulls)
      near
        .filter((/** @type {any} */ g) => !g.boss && rdist(g, u) > 40)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, u) - rdist(b, u))
        .slice(0, K.pulls)
        .forEach((/** @type {any} */ g) => shove(g, u, -rdist(g, u)));
    if (K.pact) u.pact = { id, left: K.last, share: K.pact, room: u.max * K.most, r: K.r };
    return true;
  },
  break(u, K, id, { force, dir }) {
    if (K.dash) {
      if (heldFast(u)) return false; // (caught in a snare nobody runs)
      const row = { type: 'rush', reach: K.dash },
        foes = live(),
        g =
          castingNear(u, unblocked(u, foes), K.dash, !force) ||
          (force && takes(u, row, foes, aimedAt(u), true)?.g);
      if (!g) return false;
      if (u === R.lead) walkOver();
      // (js/classskills.js runs them there; what lands with the blow: rushLands.)
      u.rush = { g, pow: K.pow, push: 0, from: { x: u.x, y: u.y }, end: R.t + 0.8, as: id };
      sound('rush');
      return true;
    }
    if (K.arc) {
      const at = force ? null : mark(u, K, false);
      if (!force && !at) return false;
      const way = dir ?? (at ? angle(u, at) : raidAimDir(u)),
        hit = swung(u, K, way);
      if (!hit.length) return false;
      u.face = way;
      for (const g of hit) {
        broken(g, K);
        skillBlow(u, g, K.pow);
      }
      angers(u, hit);
      swing(u, K, way);
      return true;
    }
    const g = mark(u, K, force);
    if (!g) return false;
    u.face = angle(u, g);
    emit('fx', 'lunge', u, g);
    if (K.marks) Object.assign(g, { marked: K.last, markedBy: u, markedFor: K.marks });
    broken(g, K);
    if (K.pull) shove(g, u, -rdist(g, u));
    skillBlow(u, g, K.pow);
    angers(u, [g]);
    circle(g, 20, colorOf(u));
    return true;
  },
  area(u, K, id, { force, dir }) {
    // (As Sweeping Slash: the player's alone.)
    if (!force) return false;
    const way = dir ?? raidAimDir(u),
      hit = swung(u, K, way),
      more = hit.length > 0 && !((u.hcd['+' + id] || 0) > 0) ? K.also : null;
    u.face = way;
    for (const g of hit) {
      skillBlow(u, g, K.pow, '');
      g.threat.set(u, (g.threat.get(u) || 0) + RAID.sweep.threat);
      g.tgt = u;
      if (K.always?.push) shove(g, u, K.always.push);
      if (more?.slow) drag(g, more.slow, more.last);
      if (more?.root && !g.boss) g.pin = Math.max(g.pin || 0, more.root);
      emit('fx', 'burst', g.x, g.y - 6, colorOf(u), 8, 190, angle(u, g));
    }
    if (hit.length) {
      emit('fx', 'shake', 1.5);
      emit('fx', 'freeze', 0.05);
    }
    if (more) {
      u.hcd['+' + id] = K.rest;
      if (more.clear) clearDebt(u, u.max * more.clear * Math.min(more.most, hit.length));
      if (more.barrier) barrier(u, more.barrier, more.last, id);
      if (more.bells) ring(u, more.bells);
    }
    swing(u, K, way);
    return true;
  },
  guard(u, K, id, { force }) {
    if (!force && u.hp / u.max >= RAID.wallAt) return false;
    const M = masteryOf(u.c);
    if (K.takes) {
      const wide = M?.id === 'vanguard_bulwark' ? M : K;
      u.fort = { id, left: K.last, takes: K.takes, ally: K.ally ? wide.ally : 0, r: wide.r || 0 };
      if (u.fort.ally) circle(u, u.fort.r, colorOf(u));
    }
    if (K.undo) clearDebt(u, debtOf(u) * K.undo);
    if (K.barrier) {
      const n = u.bells || 0,
        each = pathOf(u.c).passive.each[pathRank(u.c) - 1];
      u.bells = 0;
      barrier(u, K.barrier + n * each, K.last, id);
      if (M?.id === 'gravewarden_shelter' && n >= M.bells)
        for (const o of raidAlive())
          if (o !== u && rdist(o, u) <= M.r) barrier(o, M.barrier, M.last, id);
    }
    drawOn(u, RAID.tankDraw.wall, inEarshot(u, raidAggro()));
    circle(u, 24, '#9fc4ff');
    sound('grit');
    return true;
  },
  last(u, K, id, { force }) {
    const W = TANK_SKILLS.wind;
    if (!force && (u.hp / u.max >= W.at || !worthIt(u, raidAggro()))) return false;
    // (Second Wind once, as it is for every Guardian: its wait is this skill's.)
    windBlows(u, W, raidAggro());
    if (K.takes) u.firm = { id, left: K.last, takes: K.takes };
    if (K.undo) clearDebt(u, debtOf(u) * K.undo);
    if (K.saves) u.refuse = { id, left: K.saves };
    if (K.pow) {
      const n = u.bells || 0,
        M = masteryOf(u.c);
      u.bells = 0;
      for (const g of within(u, K.r)) skillBlow(u, g, K.pow + n * K.bell);
      circle(u, K.r, colorOf(u));
      if (M?.id === 'gravewarden_last_toll' && n >= M.bells)
        (R.tolls ||= []).push({ u, x: u.x, y: u.y, r: K.r, at: R.t + M.after, pow: M.pow });
    }
    return true;
  },
};
function swing(/** @type {any} */ u, /** @type {any} */ K, /** @type {number} */ dir) {
  emit('fx', 'lunge', u, { x: u.x + Math.cos(dir) * 30, y: u.y + Math.sin(dir) * 30 });
  R.fx.push({ k: 'sweep', x: u.x, y: u.y, a: dir, r: K.r, arc: K.arc || SPIN, t: 0.35 });
}
/** A run at monster g (Shield Rush, Grave Step) has reached it; the blow itself follows.
 * @param {any} u @param {any} g @param {string} id */
export function rushLands(u, g, id) {
  const K = PATH_SKILLS[id];
  broken(g, K);
  if (K.clear) clearDebt(u, u.max * K.clear);
  angers(u, [g]);
}

// ---------- using one ----------
/** Seconds until champion u can use skill id again (their taunt waits as every Taunt does).
 * @param {any} u @param {string} id */
export const pathWait = (u, id) =>
  Math.max(
    0,
    (PATH_SKILLS[id].job === 'taunt' ? u.scd : u.hcd[id]) || 0,
    PATH_SKILLS[id].spell ? u.scd : 0,
    PATH_SKILLS[id].mend ? u.hgcd || 0 : 0,
  );
// A spell's harm may heal a friend: one cast, one heal (js/reddoctor.js).
function castRed(
  /** @type {any} */ u,
  /** @type {string} */ id,
  /** @type {any} */ K,
  /** @type {boolean} */ force,
  /** @type {number | undefined} */ dir,
) {
  const landed = drawing(u, K),
    did = castSpell(u, id, force, colorOf(u), dir);
  landed();
  return did;
}
/** Champion u uses skill id of their path. force: the player asked for it; dir: the way they aimed a
 * swing. True if it was used. @param {any} u @param {string} id @param {boolean} force
 * @param {number} [dir] */
export function castPath(u, id, force, dir) {
  const K = PATH_SKILLS[id];
  if ((K.shield && !hasShield(u)) || pathWait(u, id) > 0.05) return false;
  if (!force && !calledFor(u, K)) return false;
  const did = K.mend
    ? castMend(u, id, K, force)
    : K.spell
      ? castRed(u, id, K, force, dir)
      : JOB[K.job](u, K, id, { force, dir });
  if (!did) return false;
  if (K.job !== 'taunt') u.hcd[id] = K.cd;
  if (K.job !== 'guard') u.calm = 0;
  u.tag = K.n;
  u.tagT = 1.2;
  counted('path:' + id);
  return true;
}
/** What one with a path does by themselves, in the order of their class (`turn` in PATH_CLASSES).
 * @param {any} u @param {any[]} aggro */
export function pathTurn(u, aggro) {
  const bar = pathSlots(u.c),
    last = ultimateOf(u.c);
  // (A path with an order of its own, skill by skill: js/pathtables2.js.)
  const own = pathOf(u.c).turn;
  if (own)
    return own.some(
      (/** @type {string} */ id) => (id === last || bar.includes(id)) && castPath(u, id, false),
    );
  return PATH_CLASSES[pathOf(u.c).of].turn.some(job =>
    // (Until the ultimate, what stood in its place: a Guardian's Second Wind, a Mage's great spell. A
    // healer's Choir of Dawn is cast with their heals: js/raidheals.js.)
    job === 'last'
      ? last
        ? castPath(u, last, false)
        : raidWind(u, aggro) || raidMage(u, aggro)
      : bar.some(id => PATH_SKILLS[id].job === job && castPath(u, id, false)),
  );
}
const reachOf = (/** @type {any} */ u, /** @type {any} */ K) =>
  K.dash || (K.reach ? reachOfRow(u, K) : K.r);
/** The player tapped a skill that breaks casts, and the monster casting is out of its reach: the
 * guardian goes up to it. @param {any} u @param {string} id */
export function runToBreak(u, id) {
  const K = PATH_SKILLS[id];
  if (K.job !== 'break' || (K.spell && !K.reach)) return false;
  const g = castingNear(u, live(), RAID.bash.seek);
  if (!g || rdist(g, u) <= reachOf(u, K) + wider(g)) return false;
  u.order = { k: 'attack', g, bash: id };
  return true;
}
/** Under such an order: uses it once there. @param {any} u @param {any} order */
export function breakOnArrival(u, order) {
  const K = PATH_SKILLS[order.bash];
  if (rdist(order.g, u) > reachOf(u, K) + wider(order.g)) return;
  if (castPath(u, order.bash, true, K.arc && angle(u, order.g))) order.bash = false;
}

// ---------- on the wheel ----------
const SIGN = /** @type {Record<string, string>} */ ({
  taunt: '📣',
  break: '💥',
  area: '🗡️',
  line: '🌫️',
  focus: '⏳',
  bind: '⛓️',
  name: '⚡',
  guard: '🛡️',
  last: '💚',
  heal: '💚',
  cleanse: '✨',
  circle: '🕯️',
  march: '👣',
  row: '💚',
  seed: '🌱',
  vein: '🎯',
  rescue: '💚',
});
/** The buttons of one with a path: its signature, the three they chose, the ultimate. (A Guardian's
 * Second Wind, until then, is js/raidorders.js's.) @param {any} u */
export const pathAbilities = u =>
  [...pathSlots(u.c).slice(1), ultimateOf(u.c)].filter(Boolean).map(id => {
    const K = PATH_SKILLS[id],
      r = { taunt: RAID.tauntR, guard: K.ally && K.r }[K.job] ?? (K.dash || K.r),
      spell = K.spell &&
        !'ward stance cone'.includes(K.spell) && {
          ...{
            r: 'self fan'.includes(K.spell) ? K.r : reachOfRow(u, K),
            col: colorOf(u),
          },
          ...('area friend'.includes(K.spell) && { area: K.r, spot: true, across: K.across }),
          ...(K.spell === 'line' && { wide: K.wide, spot: 'line' }),
          ...(K.spell === 'fan' && { cone: K.arc, spot: 'line' }),
          look: (/** @type {any} */ at) => spellTakes(u, K, true, at),
        },
      ring = K.mend
        ? mendRing(K, colorOf(u))
        : spell || (r ? { r, col: colorOf(u), ...(K.arc && { arc: K.arc }) } : null);
    return {
      ...{ id: 'p:' + id, e: SIGN[K.job], n: K.n, d: K.d, cd: K.cd, breaks: !!K.breaks },
      ring: ring || (K.job === 'last' && !K.mend ? windRing(u) : undefined),
      lacks: () =>
        K.shield && !hasShield(u)
          ? t('raid.ab.bare', { skill: K.n })
          : K.cuts && !u.seam
            ? t('raid.ab.unsewn')
            : K.spell === 'ward' && walled(u, K)
              ? t('raid.ab.walled')
              : '',
      wait: () => pathWait(u, id),
    };
  });
