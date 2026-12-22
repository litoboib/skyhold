// Who is out in Stonebridge, and where they go: idle champions stroll the Great Square and its
// streets and run errands by the time of day, workers keep their shifts at their building, guards
// patrol or stand by the portal, and everyone heads to the Budget Inn for the night. Looks only:
// real work and meals are counted elsewhere (js/town.js, js/lodge.js). Drawing them is in
// js/square3dfolk.js, talking to them in js/townwalk.js. Positions are Stonebridge's (x, z).
import { t } from './text.js';
import { S, allC, have } from './core.js';
import { emit } from './hooks.js';
import { wxNow } from './weather.js';
import { wanderers } from './wander.js';
import { SB, at, blocked, placeDoor, placeSpots, route } from './stonebridge.js';
import { TW } from './townwalk.js';

export const FOLK = {
  speed: 1.65, // units a second (your champion runs at 4.5)
  wander: 12, // the most strollers out at once
  near: 2.5, // your champion hears voices this near someone
};
/**
 * Someone in town. r: why they are out; path: corners still to walk; duty: what they are doing
 * now (a 'duty.' key in js/text.js); pose: how they stand (townMotion, js/town3dfig.js).
 * @typedef {{ c: Champion, x: number, z: number, path: [number, number][], wait: number,
 *   r?: string, mine?: boolean, mv?: boolean, pose?: string | null, duty?: string,
 *   work?: [number, number] | null, shift?: string | null, off?: boolean, phase?: string,
 *   errand?: boolean, stop?: number, step?: number, face?: [number, number] | null,
 *   say?: { s: string, t: number } | null }} Folk
 */

// On free walks some champions return to a favourite corner of the square: a bearing and a
// distance from the fountain.
export const HAUNTS = /** @type {Record<string, [number, number]>} */ ({
  Cheerful: [40, 8.5],
  Kind: [80, 8.5],
  Curious: [110, 9],
  Calm: [330, 8],
  Loner: [250, 17.5],
  Shy: [225, 17],
  Proud: [0, 10],
  Brave: [290, 10],
  Stubborn: [180, 10],
  'Hot-headed': [150, 9],
});
// Where a place's front is, a little to one side of it (in units).
export function folkDoor(/** @type {string | number} */ key, side = 0) {
  const spot = placeSpots(S.plots)[key];
  if (!spot) return /** @type {[number, number]} */ ([0, 11]);
  const d = placeDoor(spot),
    x = d.x + d.fz * side,
    z = d.z - d.fx * side;
  return /** @type {[number, number]} */ (side && blocked(x, z) ? [d.x, d.z] : [x, z]);
}
// Somewhere open to stroll to: the square, or out along one of its streets.
function randomSpot() {
  for (let i = 0; i < 40; i++) {
    const street = SB.streets[1 + Math.floor(Math.random() * (SB.streets.length - 1))],
      [x, z] =
        Math.random() < 0.7
          ? at(Math.random() * 360, 5 + Math.random() * 13.5)
          : at(street.deg, SB.square + Math.random() * 14);
    if (!blocked(x, z)) return /** @type {[number, number]} */ ([x, z]);
  }
  return /** @type {[number, number]} */ ([0, 11]);
}
// At most one way is worked out per step: a new hour sends everyone somewhere at once, and all
// their ways in one frame would be a stutter.
let planned = false;
// Sends m to a spot; false when they must ask again next step.
function send(/** @type {Folk} */ m, /** @type {[number, number]} */ to) {
  if (planned) return false;
  planned = true;
  m.path = route(m.x, m.z, to[0], to[1]);
  return true;
}

/** Puts everyone who is out in town, beside whoever is there already (your champion). */
export function folkPeople() {
  const here = new Set(TW.men.map((/** @type {Folk} */ m) => m.c)),
    add = (
      /** @type {Champion | undefined} */ c,
      /** @type {[number, number]} */ [x, z],
      /** @type {string} */ r,
    ) => {
      if (!c || here.has(c)) return;
      here.add(c);
      TW.men.push({
        c,
        x,
        z,
        r,
        work: r === 'work' ? [x, z] : null,
        path: [],
        wait: Math.random() * 3,
      });
    },
    named = (/** @type {string} */ n) => allC().find(c => c.name === n);
  wanderers()
    .slice(0, FOLK.wander)
    .forEach(c => add(c, randomSpot(), 'wander'));
  S.plots.forEach((p, i) => {
    if (!p || p.hp <= 0) return;
    (p.w || []).forEach((n, j) => add(named(n), folkDoor(i, 0.9 * (j % 2 ? -1 : 1)), 'work'));
  });
  have(S.def);
  S.def.guards.forEach((g, i) => {
    if (g.pat) return add(named(g.n), randomSpot(), 'patrol');
    // On watch: either side of the dungeon portal.
    add(named(g.n), folkDoor('portal', (i % 2 ? -1 : 1) * (2 + Math.floor(i / 2) * 0.9)), 'post');
  });
}
/** Someone's name, and what they are doing. */
export const folkName = (/** @type {Folk} */ m) =>
  (m.c.hero ? m.c.crest + ' ' : '') +
  m.c.name +
  (!m.mine && m.duty ? ' · ' + t('duty.' + m.duty) : '');

// What someone does at this hour.
function schedule(/** @type {Folk} */ m) {
  const phase = TW.phase,
    off = phase === 'night' || phase === 'dusk';
  if (m.r === 'work' && m.work && m.shift !== phase) {
    const move = m.shift === undefined ? off : m.off !== off,
      lane = ((m.c.name.charCodeAt(0) % 7) - 3) * 0.6;
    if (!move || send(m, off ? folkDoor('lodge', lane) : m.work)) {
      m.off = off;
      m.shift = phase;
    }
  }
  const going = m.path.length > 0,
    inn = going ? 'toInn' : phase === 'night' ? 'resting' : 'supper';
  if (m.r === 'work') m.duty = off ? inn : going ? 'toWork' : 'working';
  else if (m.r === 'patrol') m.duty = 'patrol';
  else if (m.r === 'post') m.duty = 'watch';
  else if (m.errand) m.duty = off ? inn : phase === 'dawn' ? 'muster' : 'training';
  else m.duty = phase === 'day' ? 'market' : 'strolling';
  m.pose = going
    ? null
    : m.duty === 'working' || m.duty === 'training'
      ? 'Work'
      : m.duty === 'supper'
        ? 'Eat'
        : m.duty === 'resting'
          ? 'Sit'
          : null;
}
// Someone with nowhere to be picks where to go next.
function next(/** @type {Folk} */ m) {
  if (planned) return;
  if (m.r === 'patrol') {
    // Guards loop from the Town Hall across the square to the Explorers' Guild and back.
    const beat = [folkDoor('guard'), at(200, 8), folkDoor('wild')],
      stop = ((m.stop ?? -1) + 1) % beat.length;
    m.stop = stop;
    send(m, beat[stop]);
    m.wait = 2;
    return;
  }
  // They stay at the inn until the morning muster.
  if (TW.phase === 'night' && m.errand) {
    m.wait = 30;
    return;
  }
  m.errand = !m.errand;
  if (m.errand) {
    const to = TW.phase === 'day' ? 'chamber' : TW.phase === 'dawn' ? 'guard' : 'lodge';
    send(m, folkDoor(to, Math.round(Math.random() * 4 - 2) * 0.7));
    m.wait = 4;
  } else {
    const haunt = TW.phase === 'day' ? HAUNTS[m.c.pers || ''] : undefined,
      to = haunt ? at(...haunt) : randomSpot();
    send(m, blocked(to[0], to[1]) ? randomSpot() : to);
    m.wait = 1;
  }
}
// Walks m along their way; true on the step they get there.
function stride(/** @type {Folk} */ m, /** @type {number} */ dt) {
  const [tx, tz] = m.path[0],
    dx = tx - m.x,
    dz = tz - m.z,
    d = Math.hypot(dx, dz),
    s = FOLK.speed * dt;
  m.mv = true;
  if (d > s) {
    m.x += (dx / d) * s;
    m.z += (dz / d) * s;
    return false;
  }
  m.x = tx;
  m.z = tz;
  m.path.shift();
  return !m.path.length;
}
// Footsteps, voices nearby, birds by day and crickets by night.
function sounds(/** @type {number} */ dt) {
  const you = TW.you,
    w = wxNow();
  if (you.mv && (you.step = (you.step || 0) - dt) <= 0) {
    const wet = ['rain', 'storm'].includes(w.k);
    emit('sound', (wet ? 'wet' : w.k === 'snow' ? 'snow' : 'stone') + 'Step');
    you.step = 0.26;
  }
  if ((TW.ambient = (TW.ambient ?? 3) - dt) > 0) return;
  const near = TW.men.some(
    (/** @type {Folk} */ m) => m !== you && Math.hypot(m.x - you.x, m.z - you.z) < FOLK.near,
  );
  if (near) emit('sound', 'murmur');
  else if (!['storm', 'rain', 'snow'].includes(w.k))
    emit('sound', w.phase === 'night' ? 'crickets' : 'birds');
  TW.ambient = 7 + 3 * Math.sin(TW.t);
}
/** One step of everyone's day (your own champion is moved by js/square3d.js). */
export function folkStep(/** @type {number} */ dt) {
  TW.t += dt;
  planned = false;
  // The hour is read once a second, also after coming back from a hidden tab.
  const second = Math.floor(Date.now() / 1000);
  if (second !== TW.second) {
    TW.second = second;
    TW.phase = wxNow().phase;
  }
  for (const m of /** @type {Folk[]} */ (TW.men)) {
    if (m.say && (m.say.t -= dt) <= 0) m.say = null;
    if (m.mine) continue;
    m.face = null;
    // Talking with you: they stand and face you, and pick up where they were after goodbye.
    if (TW.sel?.m === m) {
      m.mv = false;
      m.pose = null;
      m.face = [TW.you.x, TW.you.z];
      continue;
    }
    // A new part of the day: strollers change their plans.
    if (m.r === 'wander' && m.phase !== TW.phase) {
      if (m.phase) {
        m.path = [];
        m.wait = 0;
        m.errand = false;
      }
      m.phase = TW.phase;
    }
    schedule(m);
    if (m.path.length) {
      if (stride(m, dt)) m.wait = m.errand && TW.phase === 'night' ? 45 : 2 + Math.random() * 6;
      continue;
    }
    m.mv = false;
    if ((m.r === 'wander' || m.r === 'patrol') && (m.wait -= dt) <= 0) next(m);
  }
  sounds(dt);
}
