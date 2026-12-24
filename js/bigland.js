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
  camps: 36,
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
// The four countries of the land: how readily woods (wood) and rocks (rock) grow there; less is more.
export const COUNTRY = [
  { n: 'The Near Fields', wood: 0.63, rock: 0.76 },
  { n: 'Deepwood', wood: 0.49, rock: 0.78 },
  { n: 'The Stone Barrens', wood: 0.7, rock: 0.55 },
  { n: 'The Ash Heath', wood: 0.66, rock: 0.64 },
];
const FIRST = 'Briar Crow Ember Moss Wolf Thistle Split Grey Fallow Bramble Rook Cinder'.split(' '),
  LAST = 'Post Hollow Watch Rise Stand Den Cross Bank'.split(' ');

/** @typedef {{ x: number, y: number }} Spot */
/**
 * A place worth stopping for. r: how far round it the ground is clear.
 * @typedef {{ x: number, y: number, k: string, name: string, r: number, i: number, links: number[],
 *   far?: boolean }} Site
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
    const ground =
      s.k === 'camp' ? K.bare : s.k === 'keep' || s.k === 'village' ? K.paved : K.grass;
    round(s.x, s.y, s.r + 40, (c, r, d) => {
      const rim = s.r - 45 + verge(c * DCELL * 3, r * DCELL * 3) * 90;
      if (d < rim) set(c, r, d < rim * (s.k === 'camp' ? 0.62 : 0.8) ? ground : K.grass);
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

  // 6. As a battle's map.
  const camps = sites
      .filter(s => s.k === 'camp' || s.far)
      .map((s, i) => ({
        name: s.name,
        x: s.x,
        // (the chief walks a round of 600 to the south of his post: js/mistfoes.js)
        y: s.k === 'keep' ? s.y - 300 : s.y,
        n: s.k === 'keep' ? 14 : s.far ? 16 : 8 + Math.floor(rnd() * 7),
        i,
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
    fires: camps.map(k => ({ x: k.x + 8, y: k.y - 26, camp: k.i, p: rnd() * 6 })),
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

// What each place is. A dead end is a nook with something in it; where several ways meet there may
// be a ruin, a farm or a quiet glade; the rest are camps, never right by the gate.
/** @param {Site[]} sites @param {() => number} rnd @param {Uint8Array} country @param {number} cols */
function settle(sites, rnd, country, cols) {
  const free = sites.filter(s => !s.k),
    names = FIRST.flatMap(a => LAST.map(b => a + ' ' + b));
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  const be = (
    /** @type {Site} */ s,
    /** @type {string} */ k,
    /** @type {number} */ r,
    name = '',
  ) => {
    s.k = k;
    s.r = r;
    s.name = name || /** @type {string} */ (names.pop());
  };
  const calm = (/** @type {Site} */ s) => Math.hypot(s.x - sites[0].x, s.y - sites[0].y) < 800;
  for (const s of free) {
    const home = country[Math.floor(s.y / DCELL) * cols + Math.floor(s.x / DCELL)];
    if (s.links.length === 1 && rnd() < 0.75) be(s, 'nook', 120);
    else if (calm(s)) be(s, home ? 'glade' : 'farm', 190);
  }
  const rest = free.filter(s => !s.k).sort((a, b) => dice(a) - dice(b));
  rest.forEach((s, i) => {
    const home = country[Math.floor(s.y / DCELL) * cols + Math.floor(s.x / DCELL)];
    if (i < LAND.camps - 3) be(s, 'camp', 205);
    else if (i % 3 === 0) be(s, home ? 'ruin' : 'farm', 200);
    else if (i % 3 === 1) be(s, 'ruin', 200);
    else be(s, 'glade', 165);
  });
}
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
  if (s.k === 'camp') {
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
