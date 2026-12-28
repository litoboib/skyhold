import { withDice, rand } from './core.js';
import { ROAD_LAYOUTS, ROADS } from './roadtable.js';
import { MONSTER } from './monsters.js';
import { DCELL } from './delvewalk.js';
import { t } from './text.js';

// Keep the designer's 100-step coordinates. Sample wall occupancy at the centre
// of each existing navigation cell, so sight, movement and dashes agree.
export function roadLand(seed, i, layout = ROAD_LAYOUTS[ROADS.goblins.areas[i]]) {
  return withDice(seed + i, () => {
    const w = 2000,
      h = 3000,
      cols = Math.ceil(w / DCELL),
      rows = Math.ceil(h / DCELL);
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
          name: t('road.scout'),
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
