// The trial of a much bigger land (js/bigland.js): who waits at each kind of place, and what they
// do there. An ambush springs, a chanter sits behind stakes, a thief runs with the crystals, wolves
// come home at night. Only what is near the party is thought about. No monster here is stronger
// than the strongest of today's Mist. Its wording is for developers, so it stays here.
import { DCELL, dMoveTo, dSnap } from './delve.js';
import { TRIP } from './dungeons.js';
import { emit } from './hooks.js';
import { band, nightAt, note } from './mist.js';
import { FAMILY, MONSTER } from './monsters.js';
import { rdist } from './raid.js';

export const PLAY = {
  spring: 125, // an ambush springs once a champion is this near its middle
  sleepy: 92, // how near one must come to wake the sleeper (less 20)
  again: 7, // seconds between the sleeper's heavy blows
  thief: 84, // how fast the thief runs, and how far off is away
  gone: 620,
  stag: 135, // how fast the stag runs, from how near, and how far on it waits (still in view)
  shy: 95,
  ahead: 170,
  see: 1000, // how far round a shrine shows the land
  lurk: 440, // from here on an ambush is there, though not to be seen: its figures are made ready
  quiet: 700, // nobody hides or comes out with the party nearer than this
};
/** Who is at each kind of place, and where they stand (from its middle).
 * @type {Record<string, [string, number, number][]>} */
const CAST = {
  camp: [
    ['hobgoblin', 0, 20],
    ['goblin', -40, 50],
    ['goblin', 45, 40],
    ['goblin', -70, -20],
    ['kobold', 75, -25],
    ['goblin_archer', -20, -60],
    ['goblin_archer', 30, -65],
  ],
  store: [
    ['powder_goblin', -55, 20],
    ['powder_goblin', 60, 25],
    ['goblin', 0, 30],
    ['goblin', 15, -35],
    ['kobold', -30, -45],
    ['kobold', 45, -50],
  ],
  ambush: [
    ['goblin', -100, -40],
    ['goblin', -96, 40],
    ['goblin', 100, -40],
    ['kobold', 96, 40],
    ['goblin_archer', -112, 0],
    ['goblin_archer', 112, 0],
  ],
  gap: [
    ['goblin_knight', -16, 6],
    ['hobgoblin', 18, 6],
    ['goblin', 0, 34],
    ['goblin_archer', -44, -52],
    ['goblin_archer', 44, -52],
    ['goblin_archer', 0, -80],
  ],
  chant: [
    ['goblin_shaman', -32, -75],
    ['goblin_shaman', 32, -75],
    ['goblin_knight', 0, 55],
    ['goblin', -50, 62],
    ['goblin', 50, 62],
    ['goblin', -20, 90],
    ['kobold', 24, 92],
  ],
  sleeper: [['moss_guard', 0, -20]],
  cart: [
    ['kobold', 0, -40],
    ['goblin', -60, 6],
    ['goblin', 62, 20],
    ['goblin', -30, 52],
    ['goblin_archer', 40, -46],
  ],
  den: [
    ['briar_hound', 0, -20],
    ['briar_hound', -45, 0],
    ['briar_hound', 45, 0],
    ['briar_hound', -20, 45],
    ['briar_hound', 25, 45],
    ['briar_hound', 0, -70],
  ],
  shrine: [
    ['mire_wisp', -60, -40],
    ['mire_wisp', 60, -40],
    ['mire_wisp', -45, 40],
    ['mire_wisp', 45, 40],
  ],
  stag: [['thornhart', 0, -10]],
};
// Of a goblin warband at the great places, by turns.
const BAND =
  'goblin goblin_archer goblin goblin_shaman hobgoblin goblin kobold goblin_knight'.split(' ');
/** The kind of the place camp i belongs to. @param {any} m @param {number} i @returns {string} */
export const placeOf = (m, i) => m.land.sites[m.camps[i].site].k;

/** Makes monster g one of kind k, as js/mistfoes.js does, but never beyond `top`.
 * @param {any} g @param {string} k @param {string} family @param {any} top */
function become(g, k, family, top) {
  const [F, K, was] = [FAMILY[family], MONSTER[k], MONSTER[g.k]];
  g.hp = g.max = Math.min(top.max, Math.ceil((g.max * (K.hp || 1)) / (was.hp || 1)));
  g.atk = Math.min(top.atk, (g.atk * (K.atk || 1)) / (was.atk || 1));
  g.def = Math.min(top.def, Math.round((g.def * (K.def || 1)) / (was.def || 1)));
  Object.assign(g, { k, family, spd: F.spd * (K.spd || 1), mcd: F.cd * (K.cd || 1) });
  g.rng = K.rng || 0;
  g.agi = K.agi ?? F.agi;
}
/** Everyone to their place, once, as the trial opens. @param {any} r */
export function castPlaces(r) {
  const m = r.map,
    plain = r.gobs.filter((/** @type {any} */ g) => !g.boss),
    chief = r.gobs.find((/** @type {any} */ g) => g.boss),
    hidden = (m.land.hidden = new Map()),
    // The strongest of the Mist at each depth: nobody here is stronger.
    tops = [0, 1, 2, 3].map(b => {
      const list = plain.filter((/** @type {any} */ g) => band(m, m.camps[g.camp]) === b),
        most = (/** @type {string} */ d) => Math.max(...list.map((/** @type {any} */ g) => g[d]));
      return { max: most('max'), atk: most('atk'), def: most('def') };
    });
  m.land.live = {};
  r.gobs = m.camps.flatMap((/** @type {any} */ camp) => {
    const s = m.land.sites[camp.site],
      list = r.gobs.filter((/** @type {any} */ g) => g.camp === camp.i),
      top = tops[band(m, camp)],
      cast = CAST[s.k];
    if (!cast) {
      // The great places: a warband, but wisps among the giants' stones.
      list.forEach((/** @type {any} */ g, /** @type {number} */ i) => {
        if (!g.boss)
          become(
            g,
            s.k === 'ring' && i % 2 ? 'mire_wisp' : BAND[i % 8],
            s.k === 'ring' && i % 2 ? 'Thornbound' : 'Goblins',
            top,
          );
      });
      return list;
    }
    const here = list.slice(0, cast.length);
    here.forEach((/** @type {any} */ g, /** @type {number} */ i) => {
      const [k, dx, dy] = cast[i],
        [x, y] = s.k === 'gap' && s.across ? [dy, dx] : [dx, dy],
        at = dSnap(s.x + x, s.y + y, false) || s,
        wild = !FAMILY.Goblins.roster.some(([n]) => n === k);
      become(g, k, wild ? 'Thornbound' : 'Goblins', top);
      Object.assign(g, { x: at.x, y: at.y, hx: at.x, hy: at.y, pack: 0, captain: false });
      g.post = s.k !== 'camp' && s.k !== 'store';
      if (s.k === 'chant' && i < 2) g.spd = 0; // (they never leave their pen)
      if (s.k === 'cart' && !i) g.thief = true;
      if (s.k === 'stag') Object.assign(g, { ear: 0, spd: 0, crystals: 0, elite: 'White stag' });
      if (s.k === 'sleeper') {
        // Two thirds of a chief's health and an ordinary blow, but a heavy one again and again.
        Object.assign(g, { ear: PLAY.sleepy, elite: 'Old moss guard', captain: true });
        g.hp = g.max = Math.round(chief.max * 0.4 * [0.45, 0.6, 0.8, 1][band(m, camp)]);
        g.crystals = TRIP.crystals.each * (2 + band(m, camp));
      }
      if (g.thief) g.crystals = TRIP.crystals.each * (1 + band(m, camp));
    });
    if (s.k === 'ambush' || s.k === 'shrine' || s.k === 'den') {
      const stay = s.k === 'den' ? 1 : 0;
      hidden.set(camp.i, here.slice(stay));
      return here.slice(0, stay);
    }
    return here;
  });
}

// ---------- while the party is near ----------
/** One step of whatever goes on at the places round the party. @param {any} r @param {number} dt */
export function placesStep(r, dt) {
  const m = r.map,
    up = r.units.filter((/** @type {any} */ u) => !u.dead),
    L = r.lead || up[0];
  if (!up.length || !L) return;
  for (const camp of m.camps) {
    if (Math.abs(camp.x - L.x) > 1250 || Math.abs(camp.y - L.y) > 1250) continue;
    const s = m.land.sites[camp.site],
      play = PLAYS[s.k];
    if (!play || m.land.asleep?.has(camp.i)) continue;
    const near = Math.min(...up.map((/** @type {any} */ u) => rdist(u, s))),
      gobs = r.gobs.filter((/** @type {any} */ g) => g.camp === camp.i && !g.dead);
    play({ r, m, s, camp, up, near, gobs, dt, live: (m.land.live[camp.i] ||= {}) });
  }
}
/** @typedef {{ r: any, m: any, s: import('./bigland.js').Site, camp: any, up: any[], near: number,
 *   gobs: any[], dt: number, live: any }} Here */
// Whoever hides at camp i steps out; true if anyone did.
const show = (/** @type {Here} */ on) => {
  const list = on.m.land.hidden.get(on.camp.i);
  if (!list) return false;
  on.m.land.hidden.delete(on.camp.i);
  on.r.gobs.push(...list);
  on.gobs.push(...list);
  return true;
};
const LURKS = 1e9; // (there, but not yet: g.spawnAt)
// They go out of sight again, all but the first `stay`: only when the party is far and all is calm.
const hide = (/** @type {Here} */ on, stay = 0) => {
  if (on.near < PLAY.quiet || on.m.land.hidden.has(on.camp.i)) return;
  if (on.gobs.length <= stay || on.gobs.some(g => g.aggro || g.returning)) return;
  const list = on.gobs.slice(stay);
  for (const g of list) g.spawnAt = 0;
  on.m.land.hidden.set(on.camp.i, list);
  on.r.gobs = on.r.gobs.filter((/** @type {any} */ g) => !list.includes(g));
};
// One of them has noticed the party: so have the others.
const rouse = (/** @type {Here} */ on) => {
  if (!on.gobs.some(g => g.aggro)) return false;
  for (const g of on.gobs)
    if (!g.aggro && !g.returning && !g.thief) {
      g.aggro = true;
      g.threat.set(nearest(on, g), 5);
    }
  return true;
};
const nearest = (/** @type {Here} */ on, /** @type {any} */ g) =>
  on.up.reduce((a, u) => (rdist(u, g) < rdist(a, g) ? u : a));
const night = (/** @type {Here} */ on, /** @type {string} */ words, stay = 0) => {
  if (!nightAt(on.r)) return hide(on, stay);
  // (they come home while nobody looks; from close by one only sees the empty place)
  if (on.near > 330 && show(on)) on.live.told = false;
  if (on.near < 420 && !on.live.told && on.gobs.length > stay) {
    on.live.told = true;
    note(on.r, words);
  }
};
/** @type {Record<string, (on: Here) => void>} */
const PLAYS = {
  // They wait among the young trees until someone comes to look at the cart.
  ambush(on) {
    if (on.near < PLAY.lurk && show(on)) for (const g of on.gobs) g.spawnAt = LURKS;
    const lurks = on.gobs.filter(g => g.spawnAt === LURKS);
    if (on.near < PLAY.spring && lurks.length) {
      for (const g of lurks) {
        g.spawnAt = 0;
        g.aggro = true;
        g.threat.set(nearest(on, g), 5);
        on.r.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
      }
      note(on.r, 'The cart was bait. Goblins on both sides!');
      emit('sound', 'warn');
    } else hide(on);
  },
  chant: on => void rouse(on),
  gap: on => void rouse(on),
  camp: () => {},
  store: () => {},
  // Asleep until somebody comes too near, strikes it, or opens the chest behind it.
  sleeper(on) {
    const g = on.gobs[0],
      { r, live } = on;
    if (!g) return;
    if (!live.up) {
      const chest = r.map.chests[on.camp.i];
      if (chest?.open && !live.robbed) {
        live.robbed = true;
        g.aggro = true;
        g.threat.set(nearest(on, g), 5);
      }
      if (g.aggro) {
        live.up = true;
        g.ear = 400;
        note(r, 'It is awake!');
        emit('sound', 'warn');
      } else if (on.near < 330 && r.t > (live.z || 0)) {
        live.z = r.t + 2.2;
        r.txt.push({ x: g.x + 6, y: g.y - 30, s: 'z z z', col: '#cfd8ff', t: 1.6 });
        if (!live.told) note(r, 'Something big is asleep there. Its chest lies behind it.');
        live.told = true;
      }
    } else if (g.aggro) {
      if (!(live.blow > r.t)) {
        live.blow = r.t + PLAY.again;
        g.warned = false;
      }
    } else if (!g.returning && rdist(g, { x: g.hx, y: g.hy }) < 60) {
      Object.assign(live, { up: false, told: true });
      g.ear = PLAY.sleepy;
    }
  },
  // The thief takes the crystals and runs as soon as there is a fight; the others hold you up.
  cart(on) {
    const { r, m, live, dt } = on,
      g = on.gobs.find(o => o.thief);
    if (!g || !rouse(on) || !(live.run || on.near < 260)) return;
    if (!live.run) {
      const away = m.land.sites
        .filter((/** @type {any} */ o) => o !== on.s && rdist(o, on.s) > 700)
        .sort(
          (/** @type {any} */ a, /** @type {any} */ b) =>
            rdist(a, on.s) - rdist(b, on.s) - (rdist(a, on.up[0]) - rdist(b, on.up[0])) * 1.5,
        )[0];
      live.run = { x: away.x, y: away.y };
      note(r, 'One of them is running off with the crystals!');
    }
    Object.assign(g, { aggro: true, hunting: true, cd: 9, spd: 0 });
    const slow = (g.slow > 0 ? 0.55 : 1) * (g.daze > 0 ? 0 : 1);
    dMoveTo(g, live.run.x, live.run.y, PLAY.thief * slow, dt);
    if (Math.min(...on.up.map(u => rdist(u, g))) > PLAY.gone || rdist(g, live.run) < 30) {
      r.gobs = r.gobs.filter((/** @type {any} */ o) => o !== g);
      note(r, 'The thief got away.');
    }
  },
  den: on => night(on, 'Wolves are home tonight.', 1),
  // Touched, the stones show the land around. At night they are not alone.
  shrine(on) {
    const { r, s, live } = on;
    if (!live.used && on.near < 62) {
      live.used = true;
      const F = r.fog,
        n = Math.ceil(PLAY.see / DCELL),
        [c0, r0] = [Math.floor(s.x / DCELL), Math.floor(s.y / DCELL)];
      for (let y = Math.max(0, r0 - n); y <= Math.min(F.rows - 1, r0 + n); y++)
        for (let x = Math.max(0, c0 - n); x <= Math.min(F.cols - 1, c0 + n); x++)
          if (Math.hypot(x - c0, y - r0) <= n) F.seen[y * F.cols + x] = 1;
      r.map.land.shown = (r.map.land.shown || 0) + 1; // (the map draws all of it afresh)
      r.fx.push({ k: 'ring', x: s.x, y: s.y, r: 90, t: 1, col: '#b4ffd6' });
      note(r, 'The old stones show you the land around. Look at the map.');
      emit('sound', 'win');
    }
    night(on, 'Lights move between the stones tonight.');
  },
  // It keeps ahead of whoever follows it, waits for them, and leads them to a hidden chest.
  stag(on) {
    const { r, s, live, dt } = on,
      g = on.gobs[0];
    if (!g) return;
    const near = Math.min(...on.up.map(u => rdist(u, g)));
    const leave = (/** @type {string} */ words) => {
      r.gobs = r.gobs.filter((/** @type {any} */ o) => o !== g);
      r.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.7 });
      note(r, words);
    };
    if (g.aggro || g.hp < g.max) return leave('The stag is gone. It will not trust you again.');
    if (!live.told && near < 230) {
      live.told = true;
      note(r, 'A white stag. It looks back, as if you should follow.');
    }
    if (!s.goal) return;
    if (near < PLAY.shy) live.go = true;
    else if (near > PLAY.ahead) live.go = false;
    if (!live.go) return;
    dMoveTo(g, s.goal.x, s.goal.y, PLAY.stag, dt);
    Object.assign(g, { hx: g.x, hy: g.y });
    if (rdist(g, s.goal) < 40)
      leave('The stag is gone. Something lies in the grass where it stood.');
  },
};
