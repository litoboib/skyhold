import { withDice, rand } from './core.js';
import { ROAD_LAYOUTS, ROADS } from './roadtable.js';
import { MONSTER } from './monsters.js';
import { DCELL } from './delvewalk.js';
import { t } from './text.js';

// Keep the designer's 100-step coordinates. Sample wall occupancy at the centre
// of each existing navigation cell, so sight, movement and dashes agree.
export function roadLand(
  seed,
  i,
  /** @type {any} */ layout = ROAD_LAYOUTS[ROADS.goblins.areas[i]],
) {
  return withDice(seed + i, () => {
    const w = 2000,
      h = 3000,
      cols = Math.ceil(w / DCELL),
      rows = Math.ceil(h / DCELL);
    if (layout.roads) return designedLand(layout, w, h);
    const { rows: lines, packs } = layout;
    if (lines.length !== 30 || lines.some(row => row.length !== 20)) throw Error('road.grid');
    const dots = {},
      camps = [],
      chests = [],
      tiles = [],
      walls = [],
      patches = [];
    const grid = new Uint8Array(cols * rows),
      dcell = new Int16Array(cols * rows).fill(-1);
    for (let n = 0; n < grid.length; n++) {
      const y = Math.floor(((Math.floor(n / cols) + 0.5) * DCELL) / 100);
      const x = Math.floor((((n % cols) + 0.5) * DCELL) / 100);
      grid[n] = lines[y]?.[x] && lines[y][x] !== '#' ? 1 : 0;
    }
    lines.forEach((line, y) =>
      [...line].forEach((k, x) => {
        const p = { x: x * 100 + 50, y: y * 100 + 50 };
        if (k === '#') return walls.push(p);
        if (k === '.') return;
        tiles.push(p);
        if (k === '+') return;
        if (k === '$') return chests.push({ ...p, open: false });
        if ('EXO'.includes(k) && !dots[k]) {
          dots[k] = p;
          return;
        }
        const foes = packs[k];
        if (
          !/^[a-z]$/.test(k) ||
          !Array.isArray(foes) ||
          !foes.length ||
          foes.some(id => !Object.hasOwn(MONSTER, id))
        )
          throw Error('road.pack:' + k);
        camps.push({
          ...p,
          i: camps.length,
          foes,
          n: foes.length,
          name: t('field.road.scout'),
          freed: false,
          cheer: 0,
        });
      }),
    );
    if (!dots.E || !dots.X || !dots.O) throw Error('road.points');
    for (let j = 0; j < 200; j++)
      patches.push({ x: rand() * w, y: rand() * h, r: 25 + rand() * 74, d: rand() });
    return {
      theme: 'road',
      w,
      h,
      cols,
      rows,
      grid,
      dcell,
      doors: [],
      start: dots.E,
      entrance: dots.E,
      exit: dots.X,
      circle: dots.O,
      camps,
      tiles,
      walls,
      road: [],
      patches,
      houses: [],
      fires: [],
      rubble: [],
      chests,
    };
  });
}

/** The ground of squares a to b, both in it. @param {string[]} of */
const box = ([a, b]) => {
  const p = square(a),
    q = square(b);
  return { x0: p.x - 50, y0: p.y - 50, x1: q.x + 50, y1: q.y + 50 };
};
function square(k) {
  if (!/^[A-T]([1-9]|[12][0-9]|30)$/.test(k)) throw Error('road.square:' + k);
  return { x: (k.charCodeAt(0) - 65) * 100 + 50, y: Number(k.slice(1)) * 100 - 50 };
}
// V2 keeps exact diagonals and rectangular reservations separate from the art.
function designedLand(layout, w, h) {
  // Four walking cells per designer square keep every clearing edge exact.
  const walkCell = 25,
    cols = w / walkCell,
    rows = h / walkCell;
  const blocks = layout.blocks.map(([kind, a, b]) => {
    const l = square(a),
      r = square(b);
    return { kind, x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, w: r.x - l.x + 100, h: r.y - l.y + 100 };
  });
  const grid = new Uint8Array(cols * rows),
    dcell = new Int16Array(cols * rows).fill(-1);
  for (let j = 0; j < grid.length; j++) {
    const x = ((j % cols) + 0.5) * walkCell,
      y = (Math.floor(j / cols) + 0.5) * walkCell;
    grid[j] =
      x < w &&
      y < h &&
      !blocks.some(
        b => x >= b.x - b.w / 2 && x < b.x + b.w / 2 && y >= b.y - b.h / 2 && y < b.y + b.h / 2,
      )
        ? 1
        : 0;
  }
  const [road, eastRoad] = layout.roads.map(line => line.split(' ').map(square));
  // The side path's own bands come after the road's (js/roadtable.js, `side`).
  const side = layout.side,
    own = layout.groups.length;
  const camps = layout.groups.concat(side?.groups ?? []).map((group, i) => {
    const seats = group.map(([k, at, to]) => {
      if (!Object.hasOwn(MONSTER, k)) throw Error('road.pack:' + k);
      return {
        ...square(at),
        ...(typeof to === 'object'
          ? to
          : to === 'sleep'
            ? { denSleeper: true }
            : to && { patrol: square(to) }),
      };
    });
    return {
      x: seats[0].x,
      y: seats[0].y,
      i,
      seats,
      foes: group.map(o => o[0]),
      n: group.length,
      name: t(
        i >= own
          ? 'field.road.band.' + side.names[i - own]
          : layout.names
            ? 'field.road.' + layout.names[i]
            : layout.fork
              ? i === 2
                ? 'field.road.den'
                : 'field.road.scout'
              : i === 3
                ? 'field.road.looters'
                : 'field.road.scout',
      ),
      ...(i >= own && { side: true }),
      freed: false,
      cheer: 0,
    };
  });
  const chests = layout.finds.concat(side?.finds ?? []).map(([find, k, guard]) => ({
    ...square(k),
    find,
    guard,
    bag: find === 'purse' || find === 'stolenPouch' || find === 'travelSupplies',
    open: false,
  }));
  const start = square(layout.entrance);
  return {
    theme: 'road',
    walkCell,
    w,
    h,
    cols,
    rows,
    grid,
    dcell,
    doors: [],
    start,
    entrance: start,
    exit: square(layout.exit),
    circle: square(layout.circle),
    camps,
    chests,
    blocks,
    road,
    eastRoad,
    ...(side && {
      sideRoad: side.road.split(' ').map(square),
      sideWidth: side.width,
      // Where the side path's small events are (js/roadside.js).
      zone: {
        name: side.name,
        ...(side.flee && { flee: side.flee }),
        ...(side.horn && { horn: side.horn }),
        ...(side.arch && { arch: { ...box(side.arch.zone), drops: side.arch.drops } }),
        ...(side.line && {
          line: {
            readies: side.line.readies,
            zones: side.line.zones.map(box),
          },
        }),
      },
    }),
    width: layout.width,
    fork: layout.fork,
    words: layout.words,
    daylight: layout.daylight,
    finalCircle: layout.finalCircle,
    models: layout.models,
    dressing: layout.decor
      ? dress(layout, blocks, [road, eastRoad], side && side.road.split(' ').map(square))
      : [],
    tiles: [],
    walls: [],
    patches: Array.from({ length: 320 }, () => ({
      x: rand() * w,
      y: rand() * h,
      r: 25 + rand() * 74,
      d: rand(),
    })),
    houses: [],
    fires: [],
    rubble: [],
  };
}

// Scenery is separate from solids. Reserve each prop's bounding circle, including
// at diagonal bends, before drawing any of it. A fixed art seed never rolls combat dice.
import { seededRng } from './core.js';
function dress(layout, blocks, roads, sideRoad) {
  const roll = seededRng(310),
    out = [];
  const reserved = blocks.concat(
    layout.clearings.map(([a, b]) => {
      const p = square(a),
        q = square(b);
      return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, w: q.x - p.x + 100, h: q.y - p.y + 100 };
    }),
  );
  function place(kind, x, y, w, h) {
    const radius = Math.hypot(w, h) / 2;
    if (
      reserved.some(
        b =>
          Math.hypot(
            Math.max(0, Math.abs(x - b.x) - b.w / 2),
            Math.max(0, Math.abs(y - b.y) - b.h / 2),
          ) < radius,
      )
    )
      return;
    const near = (line, width) => {
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1],
          q = line[i],
          dx = q.x - p.x,
          dy = q.y - p.y;
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy)));
        if (Math.hypot(x - p.x - dx * t, y - p.y - dy * t) < width / 2 + radius + 5) return true;
      }
      return false;
    };
    if (roads.some(line => near(line, layout.width))) return;
    const prop = { kind, x, y, w, h };
    reserved.push(prop);
    // (What would stand on the side path is left out, and keeps its room: everything else stands where it did.)
    if (!sideRoad || !near(sideRoad, layout.side.width)) out.push(prop);
  }
  for (const [kind, at, w, h] of layout.decor) {
    const { x, y } = square(at);
    place(kind, x, y, w, h);
  }
  for (const [kind, a, b, density] of layout.clusters) {
    const p = square(a),
      q = square(b);
    for (let x = p.x; x <= q.x; x += 100)
      for (let y = p.y; y <= q.y; y += 100) {
        if (roll() > density) continue;
        const w = kind === 'trees' ? 90 : 55 + roll() * 25;
        place(kind, x + roll() * 20 - 10, y + roll() * 20 - 10, w, w);
      }
  }
  return out;
}
