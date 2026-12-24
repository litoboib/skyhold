// A TRIAL that players never see: a land about nine times today's Mist, to find out whether a phone
// can carry one (docs/proposals/BIG_LAND.md). It opens only when the game runs from source, with
// ?land=big in the address (js/dev.js); the built game leaves this file out, and nothing done in
// it is ever saved.
//
// This is the land itself, made by rules from a seed: where the roads go, what stands in the way,
// what there is to find. Finding a way across it is js/biglandway.js, how it is drawn
// js/bigland3d.js. Only a plan of the whole land is kept, one byte for each square; what stands on
// it (every tree and stone) is worked out piece by piece as the party comes near (landPiece).
// Its wording is for developers, so it stays here rather than in js/text.js.
import { DCELL } from './delve.js';
import { raidRng, rclamp } from './raid.js';

export const LAND = {
  w: 5400,
  h: 6900,
  piece: 8, // squares along each side of a piece
  // Places lie on a loose grid of this many, each moved about by up to `stray` of its share.
  across: 7,
  down: 9,
  stray: 0.27,
  apart: 800, // two places this near each other are never of one kind
  loops: 0.4, // the chance that two neighbours not yet joined get a path of their own
};
// What a square is. Up to BLOCK one can walk on it.
export const K = {
  grass: 0,
  road: 1,
  trail: 2,
  bare: 3,
  paved: 4,
  field: 5,
  wood: 6,
  rock: 7,
  ruin: 8,
  stake: 9,
  stone: 10,
};
export const BLOCK = K.wood;
/**
 * The kinds of place, chosen so that no two side by side are alike (settle). want: how common each is
 * beside the others. r: how far round it the ground is clear. n: how many monsters it needs at most
 * (js/biglandplaces.js says which, and what they do). calm: may lie near the gate. chest: where its
 * chest stands. last: how such places are named.
 * @type {Record<string, { want: number, r: number, n?: number, calm?: boolean,
 *   chest?: [number, number], last: string }>}
 */
export const LANDPLACES = {
  camp: { want: 6, r: 205, n: 7, chest: [0, 65], last: 'Post Camp Watch' },
  store: { want: 4, r: 190, n: 6, chest: [40, 55], last: 'Kegs Store Stock' },
  ambush: { want: 6, r: 110, n: 6, chest: [0, 40], last: 'Bend Copse Turn' },
  gap: { want: 5, r: 240, n: 6, chest: [0, -100], last: 'Gate Gap Wall' },
  chant: { want: 5, r: 205, n: 7, chest: [0, -95], last: 'Pen Drums Yard' },
  sleeper: { want: 4, r: 170, n: 1, chest: [0, -100], last: 'Snore Rest Hollow' },
  cart: { want: 5, r: 160, n: 5, chest: [0, 45], last: 'Crossing Halt Mile' },
  den: { want: 5, r: 165, n: 6, chest: [0, -55], last: 'Den Lair Howl' },
  shrine: { want: 4, r: 165, n: 4, calm: true, chest: [-75, 50], last: 'Stones Shrine Altar' },
  stag: { want: 3, r: 160, n: 1, calm: true, last: 'Glade Meadow Lea' },
  ruin: { want: 3, r: 200, chest: [0, 0], last: 'Hall Tower Rise' },
  farm: { want: 3, r: 190, calm: true, last: 'Farm Acre Croft' },
  glade: { want: 2, r: 165, calm: true, last: 'Rest Seat Clearing' },
  nook: { want: 5, r: 120, calm: true, chest: [0, 0], last: 'End Corner Nook' },
};
// The four countries of the land: how readily woods (wood) and rocks (rock) grow there; less is more.
export const COUNTRY = [
  { n: 'The Near Fields', wood: 0.63, rock: 0.76 },
  { n: 'Deepwood', wood: 0.49, rock: 0.78 },
  { n: 'The Stone Barrens', wood: 0.7, rock: 0.55 },
  { n: 'The Ash Heath', wood: 0.66, rock: 0.64 },
];
const FIRST = 'Briar Crow Ember Moss Wolf Thistle Split Grey Fallow Bramble Rook Cinder'.split(' ');

/** @typedef {{ x: number, y: number }} Spot */
/**
 * A place worth stopping for. r: how far round it the ground is clear.
 * @typedef {{ x: number, y: number, k: string, name: string, r: number, i: number, links: number[],
 *   far?: boolean, across?: boolean, goal?: Spot }} Site
 */

// ---------- noise ----------
// Smooth hills and hollows from 0 to 1: dice on a grid `size` apart, and in between what lies
// between them; a second, finer layer over it.
/** @param {number} seed @param {number} size */
function hills(seed, size) {
  const at = (/** @type {number} */ x, /** @type {number} */ y) => {
      let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
      h = Math.imul(h ^ (h >>> 13), 1103515245);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
    layer = (/** @type {number} */ x, /** @type {number} */ y) => {
      const c = Math.floor(x),
        r = Math.floor(y),
        ease = (/** @type {number} */ t) => t * t * (3 - 2 * t),
        fx = ease(x - c),
        fy = ease(y - r),
        top = at(c, r) + (at(c + 1, r) - at(c, r)) * fx,
        low = at(c, r + 1) + (at(c + 1, r + 1) - at(c, r + 1)) * fx;
      return top + (low - top) * fy;
    };
  return (/** @type {number} */ x, /** @type {number} */ y) =>
    layer(x / size, y / size) * 0.68 + layer(x / size / 0.37 + 71, y / size / 0.37 + 13) * 0.32;
}

// ---------- the plan ----------
/** The whole land for this seed, as a battle's map (js/raid.js). @param {number} seed */
export function makeLand(seed) {
  const rnd = raidRng(seed * 7919 + 11),
    { w, h } = LAND,
    cols = w / DCELL,
    rows = h / DCELL,
    kind = new Uint8Array(cols * rows),
    country = new Uint8Array(cols * rows),
    wander = hills(seed + 1, 1500),
    woods = hills(seed + 2, 420),
    crags = hills(seed + 3, 340),
    verge = hills(seed + 4, 260),
    fixed = new Uint8Array(cols * rows), // squares a place has made its own
    set = (/** @type {number} */ c, /** @type {number} */ r, /** @type {number} */ k, own = 0) => {
      if (c < 1 || r < 1 || c >= cols - 1 || r >= rows - 1) return;
      const i = r * cols + c;
      if (fixed[i] && !own) return;
      kind[i] = k;
      if (own) fixed[i] = 1;
    },
    // Everything whose middle is within far of (x, y).
    round = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ far,
      /** @type {(c: number, r: number, d: number) => void} */ fn,
    ) => {
      for (let r = Math.floor((y - far) / DCELL); r <= (y + far) / DCELL; r++)
        for (let c = Math.floor((x - far) / DCELL); c <= (x + far) / DCELL; c++) {
          const d = Math.hypot((c + 0.5) * DCELL - x, (r + 0.5) * DCELL - y);
          if (d <= far && c >= 0 && r >= 0 && c < cols && r < rows) fn(c, r, d);
        }
    };

  // 1. The countries, and what grows wild in them.
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c,
        x = (c + 0.5) * DCELL,
        y = (r + 0.5) * DCELL,
        bend = (wander(x, y) - 0.5) * 2600,
        up = y + bend,
        k = up > h * 0.7 ? 0 : up < h * 0.27 ? 3 : x + bend * 0.8 < w * 0.5 ? 1 : 2,
        edge = Math.min(x, w - x, y, h - y + 400);
      country[i] = k;
      // (thicker towards the edges of the land, so that it closes by itself)
      const shut = Math.max(0, 1 - edge / 330) * 0.45;
      if (crags(x, y) + shut * (k === 2 || k === 3 ? 1 : 0.4) > COUNTRY[k].rock) kind[i] = K.rock;
      if (woods(x, y) + shut > COUNTRY[k].wood) kind[i] = K.wood;
      if (edge < 75 && kind[i] < BLOCK) kind[i] = k > 1 ? K.rock : K.wood;
    }

  // 2. The places: the gate, three to be known from far off, and the rest on their loose grid.
  /** @type {Site[]} */
  const sites = [
      { x: w / 2, y: h - 110, k: 'gate', name: 'Stonebridge gate', r: 210, i: 0, links: [] },
    ],
    cw = w / LAND.across,
    ch = (h - 300) / LAND.down,
    marks = /** @type {Record<string, [string, string, number]>} */ ({
      '3,1': ['keep', 'The Broken Keep', 430],
      '1,4': ['ring', "Giants' Ring", 270],
      '5,5': ['village', 'Ashford, the burnt village', 350],
    });
  for (let r = 0; r < LAND.down; r++)
    for (let c = 0; c < LAND.across; c++) {
      const m = marks[c + ',' + r],
        stray = m ? 0.08 : LAND.stray,
        x = (c + 0.5 + (rnd() - 0.5) * 2 * stray) * cw,
        y = (r + 0.5 + (rnd() - 0.5) * 2 * stray) * ch;
      if (!m && (rnd() < 0.06 || sites.some(s => Math.hypot(s.x - x, s.y - y) < s.r + 230)))
        continue;
      sites.push({
        x: rclamp(x, 330, w - 330),
        y: rclamp(y, 330, h - 330),
        k: m ? m[0] : '',
        name: m ? m[1] : '',
        r: m ? m[2] : 0,
        i: sites.length,
        links: [],
        ...(m ? { far: true } : {}),
      });
    }
  const paths = join(sites, rnd);
  settle(sites, rnd, country, cols);

  // 3. The ground at each place, the roads between them, and grass beside the roads.
  for (const s of sites) {
    const ground = LIVED.has(s.k)
      ? K.bare
      : s.k === 'keep' || s.k === 'village'
        ? K.paved
        : K.grass;
    round(s.x, s.y, s.r + 40, (c, r, d) => {
      const rim = s.r - 45 + verge(c * DCELL * 3, r * DCELL * 3) * 90;
      if (d < rim) set(c, r, d < rim * (LIVED.has(s.k) ? 0.62 : 0.8) ? ground : K.grass);
    });
  }
  for (const p of paths) {
    const half = p.main ? 44 : 30;
    walkAlong(p.pts, 14, (x, y) => {
      const side = half + 12 + verge(x, y) ** 2 * 190;
      round(x, y, side, (c, r) => {
        if (kind[r * cols + c] >= BLOCK) set(c, r, K.grass);
      });
    });
  }
  for (const main of [false, true])
    for (const p of paths)
      if (p.main === main)
        walkAlong(p.pts, 14, (x, y) =>
          round(x, y, main ? 40 : 26, (c, r) => set(c, r, main ? K.road : K.trail)),
        );

  // 4. What people built, and what is left of it.
  /** @type {Prop[]} */
  const props = [];
  for (const s of sites) build(s, { rnd, set, props });

  // 5. Pockets nobody can walk to are filled in.
  const start = { x: w / 2, y: h - 90 },
    grid = new Uint8Array(cols * rows);
  for (let i = 0; i < kind.length; i++) grid[i] = kind[i] < BLOCK ? 1 : 0;
  const met = flood(grid, cols, Math.floor(start.y / DCELL) * cols + Math.floor(start.x / DCELL));
  for (let i = 0; i < kind.length; i++)
    if (grid[i] && !met[i]) {
      grid[i] = 0;
      kind[i] = country[i] > 1 ? K.rock : K.wood;
    }

  // 6. Where each stag leads: grass 18 to 30 squares' walk off, at no other place.
  for (const s of sites) {
    if (s.k !== 'stag') continue;
    const at = Math.floor(s.y / DCELL) * cols + Math.floor(s.x / DCELL),
      far = new Map([[at, 0]]),
      list = /** @type {Spot[]} */ ([]);
    for (const [i, d] of far) {
      const p = { x: ((i % cols) + 0.5) * DCELL, y: (Math.floor(i / cols) + 0.5) * DCELL };
      if (d >= 18 && kind[i] === K.grass)
        if (sites.every(o => Math.hypot(o.x - p.x, o.y - p.y) > o.r + 40)) list.push(p);
      if (d < 30)
        for (const j of [i - 1, i + 1, i - cols, i + cols])
          if (grid[j] && met[j] && !far.has(j)) far.set(j, d + 1);
    }
    // (the further of a few, so that it is a walk)
    s.goal = [0, 1, 2]
      .map(() => list[Math.floor(rnd() * list.length)])
      .filter(Boolean)
      .sort((p, q) => Math.hypot(q.x - s.x, q.y - s.y) - Math.hypot(p.x - s.x, p.y - s.y))[0];
  }

  // 7. As a battle's map.
  const camps = sites
      .filter(s => s.far || LANDPLACES[s.k]?.n)
      .map((s, i) => ({
        name: s.name,
        x: s.x,
        // (the chief walks a round of 600 to the south of his post: js/mistfoes.js)
        y: s.k === 'keep' ? s.y - 300 : s.y,
        // (twice what stays: a battle halves them for a party of three, and js/biglandplaces.js
        // then takes those the place needs)
        n: s.k === 'keep' ? 14 : s.far ? 16 : 2 * /** @type {number} */ (LANDPLACES[s.k].n) + 2,
        i,
        site: s.i,
        bare: !s.far && !FIRE[s.k], // no flag there
        freed: false,
        cheer: 0,
        ...(s.k === 'keep' ? { boss: 1 } : {}),
        ...(s.far ? { far: true } : {}),
      })),
    pieces = { cols: Math.ceil(cols / LAND.piece), rows: Math.ceil(rows / LAND.piece) };
  return {
    w,
    h,
    theme: 'town',
    camps,
    road: [],
    houses: [],
    rubble: [],
    patches: [],
    trees: [],
    // A fire burns in every camp.
    // A fire only where someone keeps one: it would give an ambush away.
    fires: camps.flatMap(k => {
      const s = sites[k.site],
        at = s.far ? [8, -26] : FIRE[s.k];
      if (!at) return [];
      const [x, y] = s.k === 'gap' && s.across ? [at[1], at[0]] : at;
      return [{ x: k.x + x, y: k.y + y, camp: k.i, p: rnd() * 6 }];
    }),
    chests: /** @type {any[]} */ ([]),
    grid,
    dcell: new Int16Array(cols * rows).fill(-1),
    cols,
    rows,
    start,
    gates: [start],
    // What only this land has.
    land: {
      names: camps.map(k => k.name),
      seed,
      kind,
      country,
      sites,
      paths,
      props: byPiece(props, pieces.cols),
      pieces,
    },
  };
}

// Joins every place to its neighbours: first so that each can be reached at all, then a few paths
// more so that one can walk round. The ways from the gate to the three far places are roads.
/** @param {Site[]} sites @param {() => number} rnd */
function join(sites, rnd) {
  /** @type {{ a: Site, b: Site, d: number }[]} */
  const near = [];
  for (const a of sites)
    for (const b of sites) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (a.i < b.i && d < 1500) near.push({ a, b, d: d * (0.8 + rnd() * 0.5) });
    }
  near.sort((p, q) => p.d - q.d);
  const group = sites.map(s => s.i),
    root = (/** @type {number} */ i) => {
      while (group[i] !== i) i = group[i];
      return i;
    },
    links = near.filter(({ a, b, d }) => {
      const x = root(a.i),
        y = root(b.i);
      if (x === y && !(d < 900 && rnd() < LAND.loops)) return false;
      group[x] = y;
      a.links.push(b.i);
      b.links.push(a.i);
      return true;
    });
  // The shortest way from the gate to every place.
  const far = sites.map(() => Infinity),
    from = sites.map(() => -1),
    todo = new Set(sites.map(s => s.i));
  far[0] = 0;
  while (todo.size) {
    let i = -1;
    for (const j of todo) if (i < 0 || far[j] < far[i]) i = j;
    todo.delete(i);
    for (const j of sites[i].links) {
      const d = far[i] + Math.hypot(sites[i].x - sites[j].x, sites[i].y - sites[j].y);
      if (d < far[j]) [far[j], from[j]] = [d, i];
    }
  }
  const main = new Set();
  for (const s of sites)
    if (s.far) for (let i = s.i; from[i] >= 0; i = from[i]) main.add(pair(i, from[i]));
  // (into the keep only by its gate, on the south side)
  const at = (/** @type {Site} */ s) => (s.k === 'keep' ? { x: s.x + 15, y: s.y + 470 } : s);
  return links.map(({ a, b }) => ({
    main: main.has(pair(a.i, b.i)),
    pts: winding(at(a), at(b), rnd),
  }));
}
const pair = (/** @type {number} */ a, /** @type {number} */ b) =>
  Math.min(a, b) * 1000 + Math.max(a, b);
// A way from a to b as feet would make it: bent in the middle, and the halves bent again.
/** @param {Spot} a @param {Spot} b @param {() => number} rnd @returns {Spot[]} */
function winding(a, b, rnd) {
  let pts = [
    { x: a.x, y: a.y },
    { x: b.x, y: b.y },
  ];
  for (const bend of [0.3, 0.22, 0.14])
    pts = pts.flatMap((p, i) => {
      const q = pts[i + 1];
      if (!q) return [p];
      const k = (rnd() - 0.5) * bend;
      return [p, { x: (p.x + q.x) / 2 - (q.y - p.y) * k, y: (p.y + q.y) / 2 + (q.x - p.x) * k }];
    });
  // Corners cut twice, which rounds them.
  for (let n = 0; n < 2; n++)
    pts = pts.flatMap((p, i) => {
      const q = pts[i + 1];
      if (!q) return [p];
      const at = (/** @type {number} */ k) => ({
        x: p.x + (q.x - p.x) * k,
        y: p.y + (q.y - p.y) * k,
      });
      return i ? [at(0.25), at(0.75)] : [p, at(0.75)];
    });
  return pts;
}
/** @param {Spot[]} pts @param {number} step @param {(x: number, y: number) => void} fn */
function walkAlong(pts, step, fn) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) fn(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n);
  }
}

// Where the fire burns at the places that keep one (from the middle).
const FIRE = /** @type {Record<string, [number, number]>} */ ({
  camp: [8, -26],
  store: [8, -26],
  gap: [-75, -70],
  chant: [70, 30],
});
// Where monsters live the ground is trodden bare.
const LIVED = new Set(['camp', 'store', 'chant', 'gap']);
/** Whether places a and b lie side by side: a path joins them, or it is not far.
 * @param {Site} a @param {Site} b */
export const sideBySide = (a, b) =>
  a !== b && (a.links.includes(b.i) || Math.hypot(a.x - b.x, a.y - b.y) < LAND.apart);
// What each place is. The kinds take turns, the one furthest behind its share first, and none may
// lie beside another of its own. Dead ends are quiet; near the gate nothing waits for anyone.
/** @param {Site[]} sites @param {() => number} rnd @param {Uint8Array} country @param {number} cols */
function settle(sites, rnd, country, cols) {
  const free = sites.filter(s => !s.k).sort((a, b) => dice(a) - dice(b)),
    had = /** @type {Record<string, number>} */ ({}),
    named = new Set(),
    home = (/** @type {Site} */ s) =>
      country[Math.floor(s.y / DCELL) * cols + Math.floor(s.x / DCELL)],
    calm = (/** @type {Site} */ s) => Math.hypot(s.x - sites[0].x, s.y - sites[0].y) < 800,
    // Where a kind belongs: nooks at dead ends, farms in the fields, ambushes and gaps on a way
    // through, stags and dens where there are trees or rocks.
    fits = (/** @type {Site} */ s, /** @type {string} */ k) =>
      calm(s) && !LANDPLACES[k].calm
        ? false
        : k === 'nook'
          ? s.links.length === 1
          : k === 'ambush' || k === 'gap'
            ? s.links.length > 1
            : k === 'farm'
              ? home(s) === 0
              : k === 'stag'
                ? home(s) !== 3
                : true;
  for (const s of free) {
    const near = sites.filter(o => o.k && sideBySide(s, o)).map(o => o.k),
      list = Object.keys(LANDPLACES).filter(k => fits(s, k) && !near.includes(k)),
      due = (/** @type {string} */ k) => ((had[k] || 0) + rnd() * 0.9) / LANDPLACES[k].want,
      k = list.map(k => ({ k, d: due(k) })).sort((a, b) => a.d - b.d)[0]?.k || 'glade';
    had[k] = (had[k] || 0) + 1;
    s.k = k;
    s.r = LANDPLACES[k].r;
    const last = LANDPLACES[k].last.split(' ');
    do s.name = FIRST[Math.floor(rnd() * FIRST.length)] + ' ' + last[Math.floor(rnd() * 3)];
    while (named.has(s.name) && named.size < 400);
    named.add(s.name);
    // Whether its ways run more from side to side than up and down (a wall stands across them).
    const run = (/** @type {'x' | 'y'} */ d) =>
      s.links.reduce((n, i) => n + Math.abs(sites[i][d] - s[d]), 0);
    s.across = run('x') > run('y');
  }
}
/** Where the chest of place s stands. @param {Site} s @returns {Spot | null} */
export const chestAt = s => {
  if (s.k === 'stag') return s.goal || null;
  const [x, y] = LANDPLACES[s.k]?.chest || (s.far ? [0, 65] : [NaN, 0]);
  if (Number.isNaN(x)) return null;
  return s.k === 'gap' && s.across ? { x: s.x + y, y: s.y } : { x: s.x + x, y: s.y + y };
};
const dice = (/** @type {Site} */ s) => (Math.sin(s.x * 12.9898 + s.y * 78.233) * 43758.5453) % 1;

// ---------- what is built ----------
/** Something that stands at a place: what (js/bigland3d.js), where, how it is turned and sized.
 * @typedef {{ k: string, x: number, y: number, a: number, s: number }} Prop */
/** @typedef {{ rnd: () => number, props: Prop[],
 *   set: (c: number, r: number, k: number, own?: number) => void }} Builder */
/** @param {Site} s @param {Builder} on */
function build(s, { rnd, set, props }) {
  const c0 = Math.floor(s.x / DCELL),
    r0 = Math.floor(s.y / DCELL),
    put = (
      /** @type {string} */ k,
      /** @type {number} */ dx,
      /** @type {number} */ dy,
      a = rnd() * 6.3,
      z = 1,
    ) => props.push({ k, x: s.x + dx, y: s.y + dy, a, s: z }),
    // Four walls, broken here and there, open in the middle of the south side.
    house = (
      /** @type {number} */ c,
      /** @type {number} */ r,
      /** @type {number} */ wide,
      /** @type {number} */ deep,
      broken = 0.25,
      door = 1,
    ) => {
      for (let y = 0; y < deep; y++)
        for (let x = 0; x < wide; x++) {
          const wall = !x || !y || x === wide - 1 || y === deep - 1,
            gap = y === deep - 1 && Math.abs(x - (wide - 1) / 2) <= door,
            corner = (!x || x === wide - 1) && (!y || y === deep - 1);
          set(c + x, r + y, wall && !gap && (corner || rnd() > broken) ? K.ruin : K.paved, 1);
        }
    };
  // Rocks (or whatever k is) in a bow round the north of the place.
  const bow = (/** @type {number} */ k, /** @type {number} */ far, /** @type {number} */ wide) => {
    for (let a = -wide; a <= wide; a += 0.12)
      set(
        Math.floor((s.x + Math.sin(a) * far) / DCELL),
        Math.floor((s.y - Math.cos(a) * far) / DCELL),
        k,
        1,
      );
  };
  // A cart that will go no further: its boards, a wheel, and what was on it.
  const cart = () => {
    put('beam', 0, 0, 0.25, 0.9);
    put('beam', 6, 16, 0.32, 0.9);
    put('log', 46, 12, 1.4, 0.7);
    put('crate', -34, -6, 0.5, 0.9);
    put('crate', 26, -20, 1.1, 0.75);
  };
  if (s.k === 'ambush') {
    cart();
    // Young trees on both sides: what waits there is not seen until it jumps.
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++)
        put(
          'tree',
          side * (72 + rnd() * 46),
          -95 + i * 30 + rnd() * 14,
          rnd() * 6,
          0.5 + rnd() * 0.3,
        );
  } else if (s.k === 'cart') {
    cart();
    put('crate', -70, 30, 0.2, 0.7);
    put('rubble', 60, 50, 1, 0.7);
  } else if (s.k === 'gap') {
    // A wall across the way, with one gap in it, thicker beside the gap and at its ends.
    for (let i = -7; i <= 7; i++)
      for (let j = -1; j <= 1; j++) {
        const at = Math.abs(i);
        if (at < 2 || (j && at !== 2 && at !== 7)) continue;
        if (s.across) set(c0 + j, r0 + i, K.ruin, 1);
        else set(c0 + i, r0 + j, K.ruin, 1);
      }
    const [x, y] = s.across ? [-150, 60] : [60, -150];
    put('hut', x, y, rnd() * 6, 1);
    put('crate', s.across ? -120 : -70, s.across ? -70 : -120);
  } else if (s.k === 'chant') {
    // A pen of stakes, open only at the back, with room to walk round it.
    for (let y = -8; y <= -1; y++)
      for (let x = -4; x <= 4; x++) {
        const pen = y >= -6 && Math.abs(x) <= 3,
          wall = pen && (Math.abs(x) === 3 || y === -1 || (y === -6 && Math.abs(x) > 1));
        set(c0 + x, r0 + y, wall ? K.stake : K.bare, 1);
      }
    put('hut', -150, -40, 1, 1);
    put('log', 60, 90, 0.4);
  } else if (s.k === 'sleeper') {
    bow(K.rock, 140, 1.5);
    for (let i = 0; i < 6; i++)
      put('rubble', (rnd() - 0.5) * 190, (rnd() - 0.3) * 150, rnd() * 6, 0.6 + rnd() * 0.5);
    put('beam', 70, -20, 1, 0.8);
  } else if (s.k === 'den') {
    bow(K.rock, 120, 1.25);
    for (let i = 0; i < 9; i++)
      put('pebble', (rnd() - 0.5) * 150, (rnd() - 0.6) * 130, rnd() * 6, 0.5 + rnd() * 0.5);
  } else if (s.k === 'shrine') {
    for (const a of [-1, -0.35, 0.35, 1])
      set(
        Math.floor((s.x + Math.sin(a) * 120) / DCELL),
        Math.floor((s.y - Math.cos(a) * 105) / DCELL),
        K.stone,
        1,
      );
    set(c0, r0 - 1, K.ruin, 1);
    put('broken', -90, -10, 0, 1.2);
    put('column', 95, -10, 0, 1.4);
    for (const x of [-34, 34]) put('glow', x, -14, 0, 1);
  } else if (s.k === 'stag') {
    for (let i = 0; i < 6; i++)
      put('tree', Math.cos(i * 1.1) * 125, Math.sin(i * 1.1) * 110, i, 0.4 + rnd() * 0.3);
    for (let i = 0; i < 5; i++) put('pebble', (rnd() - 0.5) * 160, (rnd() - 0.5) * 130, i, 0.6);
  } else if (s.k === 'camp' || s.k === 'store') {
    // A row of stakes behind them, a lean-to, and what they carried off.
    const turn = Math.PI * (1.15 + rnd() * 0.7);
    for (let a = -0.8; a <= 0.8; a += 0.13)
      if (rnd() < 0.88)
        set(
          Math.floor((s.x + Math.cos(turn + a) * (s.r - 12)) / DCELL),
          Math.floor((s.y + Math.sin(turn + a) * (s.r - 12)) / DCELL),
          K.stake,
          1,
        );
    for (const d of [-0.55, 0.5]) {
      const a = turn + d;
      put('hut', Math.cos(a) * 125, Math.sin(a) * 110, a, 0.9 + rnd() * 0.3);
    }
    put('crate', Math.cos(turn) * 120, Math.sin(turn) * 120);
    put('crate', Math.cos(turn) * 120 + 34, Math.sin(turn) * 120 + 10, rnd() * 6, 0.8);
    put('log', -34, 6, 0.3 + rnd());
    put('log', 44, -4, 1.9 + rnd());
    // (kegs and boxes piled high: whatever bursts here bursts among them)
    if (s.k === 'store')
      for (const [x, y] of [
        [-62, 44],
        [-34, 60],
        [70, 50],
        [84, 22],
        [-90, 18],
      ])
        put('crate', x, y, rnd() * 6, 0.65 + rnd() * 0.3);
  } else if (s.k === 'ruin') {
    house(c0 - 5, r0 - 5, 6 + Math.floor(rnd() * 3), 5, 0.35);
    if (rnd() < 0.7) house(c0 + 1, r0 + 2, 5, 4, 0.5);
    for (let i = 0; i < 6; i++)
      put('rubble', (rnd() - 0.5) * 260, (rnd() - 0.5) * 240, rnd() * 6, 0.8 + rnd());
    put('column', 80, -70, 0, 1.5);
    put('broken', 130, -60, 0, 1.3);
  } else if (s.k === 'farm') {
    // Two ploughed fields with a scarecrow, and a fence that no longer keeps anyone out.
    for (const [dx, dy] of [
      [-6, -5],
      [1, -4],
    ])
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 5; x++) set(c0 + dx + x, r0 + dy + y, K.field, 1);
    put('scarecrow', -100, -75, 0.4, 1.1);
    for (let x = -7; x <= 6; x += 1) if (rnd() < 0.8) put('fence', x * DCELL, -6 * DCELL, 0, 1);
    put('crate', 120, 60);
    put('log', 150, 20, 0.2);
  } else if (s.k === 'glade') {
    // A quiet place to rest: a ring of low stones and logs to sit on.
    for (let i = 0; i < 7; i++)
      put('pebble', Math.cos(i * 0.9) * 26, Math.sin(i * 0.9) * 20, i, 0.8);
    put('log', -58, 4, 1.5, 1.1);
    put('log', 56, 10, 1.7, 1.1);
    put('log', 4, -50, 0.1, 1.1);
  } else if (s.k === 'nook') {
    for (let i = 0; i < 4; i++)
      put('rubble', (rnd() - 0.5) * 160, (rnd() - 0.5) * 130, rnd() * 6, 0.7 + rnd() * 0.6);
    put('broken', 45, -50, 0, 1.4);
    put('column', -50, -55, 0, 1.2);
  } else if (s.k === 'ring') {
    // Tall stones in a ring, one of them down, and an altar in the middle.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      if (i === 3) put('pebble', Math.cos(a) * 185, Math.sin(a) * 165, 1, 2.6);
      else
        set(
          Math.floor((s.x + Math.cos(a) * 185) / DCELL),
          Math.floor((s.y + Math.sin(a) * 165) / DCELL),
          K.stone,
          1,
        );
    }
    for (const x of [-1, 0, 1]) set(c0 + x, r0 - 1, K.ruin, 1);
  } else if (s.k === 'village') {
    for (const [dx, dy, wide, deep] of [
      [-10, -9, 6, 5],
      [-2, -10, 7, 5],
      [6, -8, 5, 5],
      [-11, -1, 5, 5],
      [7, 0, 5, 5],
      [-8, 6, 6, 4],
      [3, 7, 6, 4],
    ])
      house(c0 + dx, r0 + dy, wide, deep, 0.3 + rnd() * 0.2);
    for (let i = 0; i < 9; i++)
      put('beam', (rnd() - 0.5) * 520, (rnd() - 0.5) * 480, rnd() * 6, 1 + rnd() * 0.5);
    for (let i = 0; i < 12; i++)
      put('rubble', (rnd() - 0.5) * 600, (rnd() - 0.5) * 560, rnd() * 6, 0.8 + rnd());
    put('crate', 60, 40);
    put('crate', -80, 70);
  } else if (s.k === 'keep') {
    // A long court between high walls, a tower at each corner, a colonnade up to the chief's seat.
    house(c0 - 9, r0 - 13, 19, 27, 0.08, 2);
    for (const [c, r] of [
      [-10, -14],
      [8, -14],
      [-10, 12],
      [8, 12],
    ])
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 3; x++) set(c0 + c + x, r0 + r + y, K.ruin, 1);
    for (let r = -10; r <= 10; r += 3) {
      put(rnd() < 0.7 ? 'column' : 'broken', -7 * DCELL + 15, r * DCELL, 0, 2);
      put(rnd() < 0.7 ? 'column' : 'broken', 7 * DCELL + 15, r * DCELL, 0, 2);
    }
    for (let i = 0; i < 10; i++)
      put('rubble', (rnd() - 0.5) * 460, (rnd() - 0.5) * 720, rnd() * 6, 0.8 + rnd());
  }
}
/** @param {Prop[]} props @param {number} across */
function byPiece(props, across) {
  /** @type {Map<number, Prop[]>} */
  const out = new Map(),
    size = LAND.piece * DCELL;
  for (const p of props) {
    const i = Math.floor(p.y / size) * across + Math.floor(p.x / size);
    out.set(i, [...(out.get(i) || []), p]);
  }
  return out;
}
// Every open square that can be walked to from square s, corners never cut.
/** @param {Uint8Array} grid @param {number} cols @param {number} s */
export function flood(grid, cols, s) {
  const met = new Uint8Array(grid.length),
    todo = [s];
  met[s] = 1;
  while (todo.length) {
    const i = /** @type {number} */ (todo.pop());
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      // (the land's rim is never open, so no row runs on into the next)
      if (j < 0 || j >= grid.length || met[j] || !grid[j]) continue;
      met[j] = 1;
      todo.push(j);
    }
  }
  return met;
}

// ---------- a piece of it, close up ----------
/**
 * What stands on piece (pc, pr): always the same for the same land, whenever it is asked for.
 * @returns {Prop[]}
 */
export function landPiece(
  /** @type {any} */ m,
  /** @type {number} */ pc,
  /** @type {number} */ pr,
) {
  const { land, cols, rows } = m,
    rnd = raidRng(land.seed * 1000003 + pr * 4099 + pc),
    /** @type {Prop[]} */
    out = [...(land.props.get(pr * land.pieces.cols + pc) || [])],
    at = (/** @type {number} */ c, /** @type {number} */ r) =>
      c < 0 || r < 0 || c >= cols || r >= rows ? K.wood : land.kind[r * cols + c];
  for (let r = pr * LAND.piece; r < Math.min(rows, (pr + 1) * LAND.piece); r++)
    for (let c = pc * LAND.piece; c < Math.min(cols, (pc + 1) * LAND.piece); c++) {
      const k = at(c, r),
        // (the same dice for every square, whatever is on it)
        [a, b, d, e] = [rnd(), rnd(), rnd(), rnd()],
        x = (c + 0.5) * DCELL,
        y = (r + 0.5) * DCELL,
        inside = [at(c - 1, r), at(c + 1, r), at(c, r - 1), at(c, r + 1)].filter(
          q => q === k,
        ).length;
      if (k === K.wood) {
        if (a < (inside < 4 ? 0.8 : 0.42))
          out.push({
            k: 'tree',
            x: x + (b - 0.5) * 20,
            y: y + (d - 0.5) * 20,
            a: e * 6.3,
            s: 0.85 + b * 0.65 + (inside === 4 ? 0.25 : 0),
          });
      } else if (k === K.rock) {
        if (a < 0.85)
          out.push({
            k: 'rock',
            x: x + (b - 0.5) * 12,
            y: y + (d - 0.5) * 12,
            a: e * 6.3,
            s: 0.8 + b * 0.5 + inside * 0.22,
          });
        // Something green between the stones.
        else if (land.country[r * cols + c] < 3)
          out.push({ k: 'tree', x, y, a: e * 6.3, s: 0.6 + b * 0.3 });
      } else if (k === K.ruin) {
        const beside = at(c - 1, r) === k || at(c + 1, r) === k,
          behind = at(c, r - 1) === k || at(c, r + 1) === k,
          tower = inside === 4 || (inside >= 2 && at(c - 1, r - 1) === k && at(c + 1, r + 1) === k);
        if (tower) out.push({ k: 'block', x, y, a: 0, s: 1.9 + (c % 3 === r % 2 ? 0.25 : 0) });
        else {
          if (beside || !behind) out.push({ k: 'wall', x, y, a: 0, s: 0.45 + b * 0.75 });
          if (behind) out.push({ k: 'wall', x, y, a: Math.PI / 2, s: 0.45 + d * 0.75 });
        }
      } else if (k === K.stake)
        for (const i of [-1, 0, 1])
          out.push({
            k: 'stake',
            x: x + i * 10,
            y: y + (i ? 0 : 4),
            a: b * 0.5 + i,
            s: 0.85 + ((a * 7 + i) % 1) * 0.3,
          });
      else if (k === K.stone) out.push({ k: 'menhir', x, y, a: b * 0.6, s: 0.9 + d * 0.35 });
      else if (k === K.grass && a < 0.022)
        out.push({ k: 'pebble', x: x + b * 10, y: y + d * 10, a: e * 6, s: 0.5 + b * 0.9 });
      // Young trees out in the open: low enough to step through.
      else if (k === K.grass && a > 0.965)
        out.push({ k: 'tree', x: x + b * 10, y: y + d * 10, a: e * 6, s: 0.22 + b * 0.24 });
    }
  return out;
}
