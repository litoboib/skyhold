// Step 1 of docs/proposals/FIRST_ZONE.md as a layout (docs/proposals/FIRST_ZONE_STEP1.md): the bank path in the Fields and
// the Briar Walk in the Wood, tried against the road's own rule for what is open. It changes nothing in the game.
//   node tools/godot-check/design/step1layout.mjs [file.json]     (the json is for step1layout.py, which draws it)
import { writeFileSync } from 'node:fs';
import { ROAD_LAYOUTS } from '../../../js/roadtable.js';
const sq = k => ({ x: (k.charCodeAt(0) - 65) * 100 + 50, y: Number(k.slice(1)) * 100 - 50 });
const F = structuredClone(ROAD_LAYOUTS.furrow2),
  W = structuredClone(ROAD_LAYOUTS.briarhook);
export const STEP1 = {
  furrow2: {
    road: 'J24 G22 E20 E17 D14 C11 C9 E9 G9',
    groups: [
      [
        ['kobold', 'E20', 'named:sackfingers'],
        ['goblin', 'F19'],
      ],
      [['goblin', 'D16', 'hide:scarecrow']],
      [
        ['goblin', 'E13'],
        ['goblin', 'E11'],
      ],
      [['goblin_archer', 'D9', 'lookout']],
    ],
    finds: [['cartGoods', 'F13']],
  },
  briarhook: {
    road: 'I28 G27 F26 E25 D24 D22 D21 E19 F18 G17',
    open: 'G28 H28 F27 G27 H27 E26 F26 G26 D25 E25 F25 C24 D24 E24 C23 D23 E23 C22 D22 E22 C21 D21 E21 F21 C20 D20 E20 F20 D19 E19 F19 E18 F18'.split(
      ' ',
    ),
    drop: [
      ['thicket', 'A26', 'H30'],
      ['thicket', 'A21', 'G25'],
      ['thicket', 'A20', 'H20'],
      ['thicket', 'A19', 'G19'],
      ['thicket', 'A18', 'F18'],
    ],
    add: [],
    groups: [
      [
        ['goblin', 'G26', 'hide:trees'],
        ['goblin', 'F27', 'hide:trees'],
        ['goblin_archer', 'E25', 'hide:trees'],
      ],
      [
        ['goblin_shaman', 'C21', 'named:bramble'],
        ['goblin', 'C20'],
        ['goblin', 'C22'],
      ],
    ],
  },
};
// The thicket that is left of the five dropped pieces, cut into as few pieces as rows allow.
{
  const S = STEP1.briarhook,
    cell = (x, y) => String.fromCharCode(65 + x) + (y + 1),
    shut = new Set();
  for (const [, a, b] of S.drop)
    for (let y = +a.slice(1) - 1; y < +b.slice(1); y++)
      for (let x = a.charCodeAt(0) - 65; x <= b.charCodeAt(0) - 65; x++)
        if (!S.open.includes(cell(x, y))) shut.add(cell(x, y));
  const runs = [];
  for (let y = 0; y < 30; y++)
    for (let x = 0; x < 20; x++)
      if (shut.has(cell(x, y))) {
        let e = x;
        while (shut.has(cell(e + 1, y))) e++;
        runs.push([x, e, y, y]);
        x = e;
      }
  for (const r of runs) {
    const up = S.add.find(q => q[0] === r[0] && q[1] === r[1] && q[3] === r[2] - 1);
    if (up) up[3] = r[2];
    else S.add.push(r);
  }
  S.add = S.add.map(([x0, x1, y0, y1]) => ['thicket', cell(x0, y0), cell(x1, y1)]);
  console.log('thicket now: ' + S.add.map(b => b[1] + '-' + b[2]).join(' '));
}
W.blocks = W.blocks
  .filter(b => !STEP1.briarhook.drop.some(d => d.join() === b.join()))
  .concat(STEP1.briarhook.add);
function land(L) {
  const cell = 25,
    cols = 80,
    rows = 120,
    g = new Uint8Array(cols * rows);
  const blocks = L.blocks.map(([k, a, b]) => {
    const l = sq(a),
      r = sq(b);
    return { x0: l.x - 50, y0: l.y - 50, x1: r.x + 50, y1: r.y + 50 };
  });
  for (let j = 0; j < g.length; j++) {
    const x = ((j % cols) + 0.5) * cell,
      y = (Math.floor(j / cols) + 0.5) * cell;
    g[j] = blocks.some(b => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) ? 0 : 1;
  }
  const open = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < 2000 &&
    y < 3000 &&
    g[Math.floor(y / cell) * cols + Math.floor(x / cell)] === 1;
  return { g, cols, rows, cell, open };
}
function reach(m, from) {
  // by steps to the four sides only, as a careful walker
  const seen = new Uint8Array(m.g.length),
    q = [Math.floor(from.y / m.cell) * m.cols + Math.floor(from.x / m.cell)];
  seen[q[0]] = 1;
  while (q.length) {
    const j = q.pop(),
      x = j % m.cols,
      y = Math.floor(j / m.cols);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const X = x + dx,
        Y = y + dy,
        k = Y * m.cols + X;
      if (X >= 0 && Y >= 0 && X < m.cols && Y < m.rows && m.g[k] && !seen[k]) {
        seen[k] = 1;
        q.push(k);
      }
    }
  }
  return p => seen[Math.floor(p.y / m.cell) * m.cols + Math.floor(p.x / m.cell)] === 1;
}
const out = {};
let wrong = 0;
const say = (ok, what) => {
  if (!ok) wrong++;
  console.log((ok ? 'ok    ' : 'WRONG ') + what);
};
for (const [name, L, S] of [
  ['furrow2', F, STEP1.furrow2],
  ['briarhook', W, STEP1.briarhook],
]) {
  const m = land(L),
    at = reach(m, sq(L.entrance));
  say(at(sq(L.exit)), name + ': the way out is reached from the way in');
  const line = S.road.split(' ').map(sq);
  let tight = 99,
    len = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5);
    len += Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= n; t++) {
      const x = a.x + ((b.x - a.x) * t) / n,
        y = a.y + ((b.y - a.y) * t) / n;
      let r = 0;
      while (
        r < 100 &&
        [0, 1, 2, 3, 4, 5, 6, 7].every(k =>
          m.open(
            x + Math.cos((k * Math.PI) / 4) * (r + 5),
            y + Math.sin((k * Math.PI) / 4) * (r + 5),
          ),
        )
      )
        r += 5;
      tight = Math.min(tight, r);
      if (!m.open(x, y)) {
        say(
          false,
          name + ': the path crosses closed ground at ' + Math.round(x) + ',' + Math.round(y),
        );
        t = n;
      }
    }
  }
  say(
    tight >= 35,
    name +
      ': the path keeps ' +
      tight +
      ' steps clear on every side at its tightest, and is ' +
      Math.round(len) +
      ' steps long',
  );
  say(at(line[0]) && at(line.at(-1)), name + ': both ends of the path are reached');
  const old = L.groups.flat().map(s => sq(s[1]));
  for (const gr of S.groups)
    for (const [k, a, flag] of gr) {
      const p = sq(a),
        near = Math.min(...old.map(o => Math.hypot(o.x - p.x, o.y - p.y)));
      say(
        m.open(p.x, p.y) && at(p),
        name +
          ': ' +
          k +
          ' ' +
          a +
          (flag ? ' (' + flag + ')' : '') +
          ' stands on open ground that is reached',
      );
      say(
        near > 260,
        name +
          ': ' +
          k +
          ' ' +
          a +
          ' is ' +
          Math.round(near) +
          ' steps from the nearest monster of today (notice at 130)',
      );
    }
  for (const [f, a] of S.finds || [])
    say(m.open(sq(a).x, sq(a).y) && at(sq(a)), name + ': the find ' + f + ' ' + a + ' is reached');
  // the picture
  const pic = Array.from({ length: 30 }, (_, y) =>
    Array.from({ length: 20 }, (_, x) => (m.open(x * 100 + 50, y * 100 + 50) ? '.' : '#')),
  );
  const put = (k, c) => {
    const p = sq(k);
    pic[(p.y - 50) / 100][(p.x - 50) / 100] = c;
  };
  L.roads.forEach((r, n) => {
    const p = r.split(' ').map(sq);
    for (let i = 1; i < p.length; i++) {
      const d = Math.max(Math.abs(p[i].x - p[i - 1].x), Math.abs(p[i].y - p[i - 1].y)) / 100;
      for (let t = 0; t <= d; t++)
        pic[Math.round((p[i - 1].y + ((p[i].y - p[i - 1].y) * t) / d - 50) / 100)][
          Math.round((p[i - 1].x + ((p[i].x - p[i - 1].x) * t) / d - 50) / 100)
        ] = n ? '=' : '+';
    }
  });
  for (let i = 1; i < line.length; i++) {
    const d =
      Math.max(Math.abs(line[i].x - line[i - 1].x), Math.abs(line[i].y - line[i - 1].y)) / 100;
    for (let t = 0; t <= d; t++)
      pic[Math.round((line[i - 1].y + ((line[i].y - line[i - 1].y) * t) / d - 50) / 100)][
        Math.round((line[i - 1].x + ((line[i].x - line[i - 1].x) * t) / d - 50) / 100)
      ] = '*';
  }
  L.groups.forEach((gr, i) => gr.forEach(s => put(s[1], String(i + 1))));
  S.groups.forEach((gr, i) => gr.forEach(s => put(s[1], 'abcdef'[i])));
  for (const f of L.finds) put(f[1], '$');
  for (const f of S.finds || []) put(f[1], '%');
  put(L.entrance, 'E');
  put(L.circle, 'O');
  put(L.exit, 'X');
  out[name] = {
    shut: pic.map((r, y) => r.map((_, x) => (m.open(x * 100 + 50, y * 100 + 50) ? 0 : 1))),
    layout: L,
    step1: S,
  };
  console.log(name + '\n   ABCDEFGHIJKLMNOPQRST');
  pic.forEach((r, y) => console.log(String(y + 1).padStart(2) + ' ' + r.join('')));
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out));
console.log(wrong + ' wrong');
process.exitCode = wrong ? 1 : 0;
