// Writes down pages of everything a battle can show at once, stood in rows on dungeon level 1's ground: every
// skill's mark, every sign on champions and monsters, every kind of monster, standing and fallen
// (godot/assets/made/battle/marks.json, never committed), and how today's game draws each page:
//   node tools/godot-check/scenes/marks.js <pictures' folder>
const { fightPage, keep, run } = require('./writer.js'),
  [pictures] = process.argv.slice(2);
if (!pictures) throw new Error('Say which folder the pictures go to.');
run(async () => {
  const page = await fightPage();
  const got = await page.evaluate(async () => {
    const mid = { x: 450, y: 1640 },
      like = { ...R.gobs[0] },
      shots = [],
      frames = [],
      L = R.units[0],
      T = 10,
      // The i-th place of a page with n in a row.
      at = (i, n = 8, w = 62, h = 66) => ({
        x: mid.x + ((i % n) - (n - 1) / 2) * w,
        y: mid.y - 45 + Math.floor(i / n) * h,
      }),
      ring = (as, i, more) => ({
        k: 'ring',
        as,
        ...at(i),
        r: 26,
        t: 0.5,
        full: 0.9,
        col: '#ffe9a8',
        ...more,
      }),
      famOfKind = k => Object.keys(FAMILY).find(f => JSON.stringify(FAMILY[f]).includes(`"${k}"`)),
      mon = (k, i, more = {}, n = 10) => {
        const boss = !!more.boss;
        return {
          ...like,
          k,
          family: famOfKind(k),
          hp: 60,
          max: 100,
          aggro: true,
          dead: false,
          boss,
          spawnAt: 0,
          captain: false,
          tgt: L,
          wob: i,
          lgAt: null,
          kbAt: null,
          ...at(i, n, 50, 70),
          ...more,
        };
      },
      kinds = Object.keys(MONSTER);
    R.t = T;
    R.over = false;
    R.fog.seen.fill(1);
    R.fog.vis.fill(1);
    R.units.forEach((u, i) =>
      Object.assign(u, {
        x: mid.x - 30 + i * 30,
        y: mid.y + 125,
        state: 'idle',
        order: null,
        tag: '',
        hitT: 0,
      }),
    );
    R.lead = L;
    const clear = () => {
      for (const k of ['fx', 'txt', 'laid', 'clones', 'gobs', 'snares']) R[k] = [];
      R.sel = null;
      R.buff = {};
      R.debuff = {};
      R.units.forEach(u =>
        Object.assign(u, {
          ails: [],
          hots: [],
          dots: [],
          grit: 0,
          bubT: 0,
          sh: 0,
          wind: null,
          leech: null,
          cast: null,
          spin: 0,
          hid: 0,
          slow: 0,
        }),
      );
    };
    const pages = [
      // 0: the class skills' marks
      () => {
        const far = i => ({ x2: at(i).x + 45, y2: at(i).y - 20 });
        R.fx = [
          'spin',
          'rush',
          'grit',
          'finish',
          'finish',
          'pin',
          'line',
          'rain',
          'burn',
          'hands',
          'blink',
          'repel',
          'raise',
          'bones',
          'touch',
          'cleanse',
        ].map((as, i) =>
          ring(as, i, {
            ...(['rush', 'line', 'blink'].includes(as) ? far(i) : {}),
            sure: i === 4,
            ...(as === 'line' ? { r: 9 } : {}),
          }),
        );
      },
      // 1: every other skill's mark, and what flies
      () => {
        const all = ['cleave', 'volley', 'taunt', 'rend', ''].map(as => ({ as }));
        for (const el of ['fire', 'water', 'earth', 'wind', 'lightning'])
          all.push({ as: 'spell', el, col: '#ff8a3a' });
        for (const as of ['Vigor', 'Fury', 'Haste', 'War Banner']) all.push({ as });
        for (const as of ['Slow', 'Hex', 'Wither', 'Snare']) all.push({ as, foe: true });
        R.fx = all.map((f, i) => ring(f.as, i, { full: undefined, t: 0.25, ...f }));
        const p = i => ({ ...at(i), x2: at(i).x + 40, y2: at(i).y - 20 });
        R.fx.push(
          { k: 'arrow', t: 0.06, ...p(18) },
          { k: 'bolt', t: 0.1, col: '#ff7b22', ...p(19) },
          { k: 'bolt', t: 0.1, col: '#9ab8ff', ...p(20) },
          { k: 'beam', t: 0.1, ...p(21) },
          { k: 'slash', t: 0.1, a: 0.5, ...at(22) },
          { k: 'claw', t: 0.08, a: 0.5, ...at(23) },
          { k: 'heal', t: 0.4, ...at(24) },
          { k: 'puff', t: 0.4, ...at(25) },
          { k: 'sweep', t: 0.2, a: 0, arc: 3, r: 40, ...at(27) },
        );
      },
      // 2: what shows on champions and on the ground round them
      () => {
        const [a, b, c] = R.units;
        Object.assign(a, {
          x: mid.x - 90,
          y: mid.y,
          grit: 2,
          sh: 200,
          wind: { left: 3, next: 1, pow: 1 },
          ails: [{ id: 'bleed', left: 3 }],
        });
        Object.assign(b, {
          x: mid.x,
          y: mid.y,
          bubT: 4,
          cast: { left: 0.6, full: 1.5 },
          hots: [{ left: 5 }],
          ails: [{ id: 'chill', left: 3 }],
        });
        Object.assign(c, {
          x: mid.x + 90,
          y: mid.y,
          hid: 3,
          leech: { left: 3, next: 1, pow: 1 },
          ails: [{ id: 'poison', left: 3 }],
        });
        R.sel = b;
        R.buff = { Fury: 5, Haste: 4, Focus: 0.5 };
        R.laid = [
          {
            k: 'War Banner',
            x: mid.x - 170,
            y: mid.y - 20,
            r: 70,
            left: 0,
            from: T - 2,
            end: T + 5,
          },
          { k: 'Snare', x: mid.x + 180, y: mid.y - 20, r: 60, left: 2, from: T - 2, end: T + 5 },
        ];
        R.snares = [{ x: mid.x, y: mid.y - 80, r: 26, from: T - 3, arm: T - 1, end: T + 9 }];
        R.txt = [
          { x: mid.x, y: mid.y, s: '128', col: '#fff', big: true, t: 0.6 },
          { x: mid.x, y: mid.y, s: '31', col: '#fff', t: 0.8 },
          { x: mid.x + 90, y: mid.y, s: '-12', col: '#ff4d5e', t: 0.8 },
        ];
      },
      // 3: the monsters' tricks
      () => {
        const A = TRICK.aim;
        R.debuff = { Slow: 3 };
        R.gobs = [
          mon('goblin_shaman', 0, { cast: { from: T - 1, end: T + 1 } }, 6),
          mon('powder_goblin', 1, { fuse: { stop: T + 0.3 } }, 6),
          mon('goblin_knight', 2, { guard: 1.2 }, 6),
          mon(
            'goblin_archer',
            3,
            {
              aim: {
                a: 1.4,
                far: 150,
                ...at(3, 6, 50, 70),
                from: T - 0.5,
                end: T + 0.5,
                zones: [],
              },
            },
            6,
          ),
          mon('kobold', 4, { lay: { from: T - 0.4, end: T + 0.6 } }, 6),
          mon('goblin_warchief', 5, { boss: true }, 6),
          mon('goblin', 6, { daze: 2, taunt: 2 }, 6),
          mon('goblin', 7, { fury: 3, dots: [{ id: 'x', left: 3 }] }, 6),
          mon('goblin', 8, { snared: 2, feeble: 2 }, 6),
          mon(
            'hobgoblin',
            9,
            { windup: { x: mid.x + 20, y: mid.y + 20, radius: 40, end: T + 0.5 } },
            6,
          ),
          mon('goblin_knight', 10, { guard: 1.2, daze: 2 }, 6),
        ];
        if (!A) throw new Error('No aim');
      },
      // 4 to 7: every kind of monster, standing; 8: some as chiefs; 9: some fallen
      ...[0, 1, 2, 3].map(n => () => {
        R.gobs = kinds.slice(n * 17, n * 17 + 17).map((k, i) => mon(k, i, { lgAt: null }, 9));
      }),
      () => {
        R.gobs = kinds
          .filter(k => /wolf|hyena|hound|king|lord|queen|chieftain/.test(k))
          .map((k, i) => mon(k, i, { boss: true }, 7));
      },
      () => {
        R.gobs = kinds
          .filter((_, i) => i % 4 === 1)
          .map((k, i) => mon(k, i, { dead: true, hp: 0, kbAt: T - 9, kbA: 0 }, 9));
      },
    ];
    clear();
    const book = writeDown();
    for (const [n, set] of pages.entries()) {
      clear();
      set();
      R.fog.t = n + 1;
      // (the fallen come to rest)
      for (let i = 0; i < (n === 9 ? 60 : 12); i++) photo(0.05);
      // (skins and small pictures load once they are first drawn)
      await new Promise(done => setTimeout(done, 400));
      const lists = [R.units, R.gobs, R.clones, R.fx, R.txt, R.laid];
      frames.push([book.now([R, R.fog, ...lists.flat()]), []]);
      shots.push([n, ...photo(0, true)]);
    }
    return { root: book.root, whole: book.whole, all: book.count(), frames, shots, every: 0.6 };
  });
  keep('marks', got, pictures);
});
