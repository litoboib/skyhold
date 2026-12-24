// Who is out in Stonebridge, and where they go: idle champions stroll the Great Square and its
// streets and run errands by the time of day, workers keep their shifts at their building, guards
// patrol or stand by the portal, and residents head home or to the inn for the night. Looks only:
// real work and meals are counted elsewhere (js/town.js, js/lodge.js). Drawing them is in
// js/square3dfolk.js, talking to them in js/townwalk.js. Positions are Stonebridge's (x, z).
import { S, allC, have } from './core.js';
import { emit } from './hooks.js';
import { wxNow } from './weather.js';
import { freeChamps, strollers } from './wander.js';
import { isOut } from './wildgate.js';
import { homeOf, isHome } from './homes.js';
import { ROWS, SB, at } from './stonebridge.js';
import { blocked } from './stonebridgeblock.js';
import { placeDoor, placeSpots } from './stonebridgespots.js';
import { routeSearch } from './stonebridgeroute.js';
import { SBP } from './square3dplaces.js';
import { TW } from './townwalk.js';

export const FOLK = {
  speed: 1.65, // units a second (your champion runs at 4.5)
  wander: 12, // the most strollers out at once
  near: 2.5, // your champion hears voices this near someone
  look: 120000, // points of the town looked at in a second to find someone's way
};
/**
 * Someone in town. r: why they are out; path: corners still to walk; duty: what they are doing
 * now (a 'duty.' key in js/text.js); pose: how they stand (townMotion, js/town3dfig.js).
 * @typedef {{ c: Champion, x: number, z: number, path: [number, number][], wait: number,
 *   r?: string, mine?: boolean, mv?: boolean, pose?: string | null, duty?: string,
 *   work?: [number, number] | null, shift?: string | null, off?: boolean, phase?: string,
 *   stall?: import('./square3dplaces.js').SbPlace, browsed?: boolean,
 *   home?: { i: number, side: number },
 *   errand?: boolean, stop?: number, step?: number, face?: [number, number] | null,
 *   retry?: number, say?: { s: string, t: number } | null }} Folk
 */

// On free walks some champions return to a favourite corner of the square: a bearing and a
// distance from the fountain.
export const HAUNTS = /** @type {Record<string, [number, number]>} */ ({
  Cheerful: [40, 8.5],
  Kind: [80, 8.5],
  Curious: [112, 13.4],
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
// One way is worked out at a time, a little each step: a new hour sends everyone somewhere at once,
// and even one long way in a single picture would be a stutter. A second's looking is the same
// however many steps it takes, so they set off as soon at any pace.
/** @type {{ m: Folk, to: [number, number], from: Folk['path'], then: (ok: boolean) => void,
 *   search: ReturnType<typeof routeSearch> } | null} */
let looking = null;
let looks = 0; // points this step may still look at
const busy = () => !!looking || looks <= 0;
// Sends m to a spot (while someone else is looking, not yet: they ask again next step). They stand
// until their way is found; then(ok) tells whether there is one from where they stand (if not, they
// ask again after a while: retry).
function send(
  /** @type {Folk} */ m,
  /** @type {[number, number]} */ to,
  /** @type {(ok: boolean) => void} */ then = () => {},
) {
  if (busy()) return;
  m.path = [];
  looking = { m, to, from: m.path, then, search: routeSearch(m.x, m.z, to[0], to[1]) };
  look();
}
// Looks on for as long as this step may.
function look() {
  while (looking && looks > 0) {
    const { m, to, search, then } = looking,
      r = search.next();
    if (!r.done) {
      looks -= r.value;
      continue;
    }
    looking = null;
    m.path = r.value;
    const ok = m.path.length > 0 || Math.hypot(to[0] - m.x, to[1] - m.z) < 1;
    if (!ok) m.retry = TW.t + 5;
    then(ok);
  }
}

// The i-th of several who keep to one spot: from units to its left or right, the next pair further
// out, so no two stand in each other.
const beside = (/** @type {number} */ i, /** @type {number} */ from) =>
  (i % 2 ? -1 : 1) * (from + Math.floor(i / 2) * 0.9);
/**
 * What a champion does in town: why they are out (r), and the spot they keep to (work): workers at
 * their building, guards on watch at either side of the dungeon portal.
 * @returns {{ r: string, work: [number, number] | null }}
 */
function folkRole(/** @type {Champion} */ c) {
  for (const [i, p] of S.plots.entries()) {
    const j = p && p.hp > 0 ? (p.w || []).indexOf(c.name) : -1;
    if (j >= 0) return { r: 'work', work: folkDoor(i, beside(j, 0.9)) };
  }
  have(S.def);
  const i = S.def.guards.findIndex(g => g.n === c.name);
  if (i < 0) return { r: 'wander', work: null };
  if (S.def.guards[i].pat) return { r: 'patrol', work: null };
  return { r: 'post', work: folkDoor('portal', beside(i, 2)) };
}
/** Sets someone already standing in town to what they do there: they walk to it from where they are. */
export function folkBack(/** @type {Folk} */ m) {
  Object.assign(m, folkRole(m.c), {
    mine: false,
    mv: false,
    path: [],
    shift: null,
    home: undefined,
    stall: undefined,
    browsed: undefined,
    off: undefined,
  });
}
/**
 * Puts everyone who is out in town beside your champion. Whoever is there already stays where they
 * are, and whoever has died or left town is gone.
 */
export function folkPeople() {
  // At supper the usual stroller list sends diners indoors. Residents who
  // have their own home can instead meet their household at the doorstep.
  const here = new Map(TW.men.map((/** @type {Folk} */ m) => [m.c, m])),
    hour = wxNow().h,
    supper = S.quarter && hour >= 18 && hour < 22,
    walkers = strollers(),
    out = supper ? [...new Set([...freeChamps().filter(isHome), ...walkers])] : walkers,
    indoors = (/** @type {Champion} */ c) =>
      isHome(c) && ['Sleeping', 'Resting'].includes(c.life?.activity || ''),
    visible = new Set(out.filter(c => !indoors(c)).slice(0, FOLK.wander));
  for (const c of allC()) {
    const role = folkRole(c).r;
    if (role === 'wander' || isOut(c.name)) continue;
    if (role === 'work' && indoors(c)) continue;
    visible.add(c);
  }
  visible.delete(TW.you.c);
  TW.men = [TW.you];
  for (const c of visible) {
    const role = folkRole(c),
      m = here.get(c);
    if (!m) {
      const [x, z] = role.work || randomSpot();
      TW.men.push({ c, x, z, ...role, path: [], wait: Math.random() * 3 });
      continue;
    }
    if (m.r !== role.r || String(m.work) !== String(role.work)) folkBack(m);
    TW.men.push(m);
  }
}
// A home's two supper spots sit just outside the doorway, facing one another.
// This is a visual destination only. The quarter itself accounts for meals.
function homeward(/** @type {Folk} */ m) {
  const evening = TW.phase === 'dusk' || TW.phase === 'night',
    i = evening && (m.r === 'work' || m.r === 'wander') ? homeOf(m.c.name) : -1,
    row = ROWS[i];
  if (!row) {
    // Morning, or a change of address. Pick up the ordinary routine again.
    if (m.home) folkBack(m);
    return false;
  }
  m.phase = TW.phase;
  const side = S.quarter?.homes[i]?.who[0] === m.c.name ? -0.48 : 0.48;
  if (m.home?.i !== i || m.home.side !== side) {
    m.stall = undefined;
    m.path = [];
    m.home = undefined;
    m.mv = false;
    m.pose = null;
    m.duty = 'toHome';
    // Stay close enough to the door to leave the lane clear.
    if (busy() || TW.t < (m.retry || 0)) return true;
    const [x, z, turn, scale] = row,
      s = Math.sin(turn),
      c = Math.cos(turn),
      front = 0.401 * scale + 0.6;
    send(m, [x + s * front + c * side, z + c * front - s * side], ok => {
      if (ok) m.home = { i, side };
    });
    if (!m.home) return true;
  }
  if (!m.path.length) {
    m.mv = false;
    m.duty = TW.phase === 'night' ? 'resting' : 'supper';
    m.pose = TW.phase === 'night' ? 'Sit' : 'Eat';
    const partner = TW.men.find(
      (/** @type {Folk} */ o) => o !== m && o.home?.i === i && !o.path.length && !o.mine,
    );
    if (partner) m.face = [partner.x, partner.z];
  }
  return true;
}

// What someone does at this hour.
function schedule(/** @type {Folk} */ m) {
  const phase = TW.phase,
    // (Guards on watch keep it all night.)
    off = m.r !== 'post' && (phase === 'night' || phase === 'dusk');
  if (m.work && m.shift !== phase && TW.t >= (m.retry || 0)) {
    const move = m.shift === undefined ? off : m.off !== off,
      lane = ((m.c.name.charCodeAt(0) % 7) - 3) * 0.6;
    const set = () => {
      m.off = off;
      m.shift = phase;
    };
    if (!move) set();
    else send(m, off ? folkDoor('lodge', lane) : m.work, ok => ok && set());
  }
  // (Not there yet either while there is no way.)
  const going = m.path.length > 0 || (!!m.work && m.shift !== phase),
    inn = going ? 'toInn' : phase === 'night' ? 'resting' : 'supper';
  if (m.r === 'work') m.duty = off ? inn : going ? 'toWork' : 'working';
  else if (m.r === 'patrol') m.duty = 'patrol';
  else if (m.r === 'post') m.duty = 'watch';
  else if (m.errand) m.duty = off ? inn : phase === 'dawn' ? 'muster' : 'training';
  else if (m.stall) {
    const { box, pr } = m.stall;
    m.duty = going
      ? 'market'
      : pr.n === 'Herb stall'
        ? 'herbs'
        : pr.n === 'Cloth stall'
          ? 'cloth'
          : 'fruit';
    if (!going) m.face = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
  } else m.duty = 'strolling';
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
  if (busy()) return;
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
  m.stall = undefined;
  // Start the day with a market visit, then resume training.
  m.errand = TW.phase === 'day' && m.browsed === undefined ? false : !m.errand;
  if (m.errand) {
    const to = TW.phase === 'day' ? 'chamber' : TW.phase === 'dawn' ? 'guard' : 'lodge';
    send(m, folkDoor(to, Math.random() * 2.8 - 1.4));
    m.wait = 4;
  } else {
    // Alternate daytime visits to the counters with walks near a favourite haunt.
    // Reserve the approach while walking, even if the scene rebuilds its list.
    if (TW.phase === 'day' && !m.browsed) {
      const stalls = SBP.list.filter(
        p =>
          p.pr?.n.endsWith('stall') &&
          !blocked(...p.door) &&
          !TW.men.some(
            (/** @type {Folk} */ other) =>
              !other.mine &&
              other.stall &&
              Math.hypot(other.stall.door[0] - p.door[0], other.stall.door[1] - p.door[1]) < 1,
          ),
      );
      if (stalls.length) {
        const stall = stalls[Math.floor(Math.random() * stalls.length)];
        send(m, stall.door, ok => {
          if (!ok) return;
          m.stall = stall;
          m.browsed = true;
        });
        m.wait = 4;
        return;
      }
    }
    m.browsed = false;
    // (Somewhere round their haunt: others may share it.)
    const haunt = TW.phase === 'day' ? HAUNTS[m.c.pers || ''] : undefined,
      to = haunt
        ? at(haunt[0] + Math.random() * 16 - 8, haunt[1] + Math.random() * 2 - 1)
        : randomSpot();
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
  looks = Math.min(looks, 0) + FOLK.look * dt;
  // (Whoever was looking may have been called away, or left: then the next one looks.)
  if (looking && (looking.m.mine || looking.m.path !== looking.from || !TW.men.includes(looking.m)))
    looking = null;
  look();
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
    // Looking for their way: they stand till they have it.
    if (looking?.m === m) {
      m.mv = false;
      continue;
    }
    if (homeward(m)) {
      if (m.path.length) stride(m, dt);
      continue;
    }
    // A new part of the day: strollers change their plans.
    if (m.r === 'wander' && m.phase !== TW.phase) {
      if (m.phase) {
        m.path = [];
        m.wait = 0;
      }
      m.stall = undefined;
      m.browsed = undefined;
      m.errand = false;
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
