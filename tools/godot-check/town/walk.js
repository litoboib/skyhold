// Walking in Stonebridge, its shopkeepers and the things in the square: the same questions put to today's game
// and to godot/rules/town/ (stonebridge*.gd, keepers.gd, townplaces.gd). The numbers may part by a billionth.
//   GODOT=... node tools/godot-check/town/walk.js [how many times over] [first seed]
const fs = require('fs'),
  path = require('path');
const { ROOT, project, godot, atOnce, put, get, parted } = require('./lib');
const { openGame } = require('../../../tests/rules/lib');

const src = name => fs.readFileSync(path.join(ROOT, 'js', name + '.js'), 'utf8');
/** A piece of a file that draws, taken out by its first and last words. */
function piece(name, from, to) {
  const s = src(name),
    a = s.indexOf(from),
    b = s.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`js/${name}.js has changed: no "${a < 0 ? from : to}"`);
  return s.slice(a, b).replace(/^export /gm, '');
}
const lifted = () => `
  ${piece('square3dplaces', 'const PROP_OF', '/**')}
  ${piece('doorstopview', 'const BAKER', 'NEAR = 3').replace(/,\s*$/, ';')}
  ${piece('square3dkeepers', 'const byCart', '// The people who keep')}
  ${piece('square3dkeepers', 'export const KEEPERS', '/** Where shopkeeper k')}
  ${piece('square3dkeepers', 'export const keeperCalled', '/** As a champion')}
  ${piece('square3dkeepers', 'export function keeperWords', '/** The shopkeeper who speaks')}
  return { PROP_OF, BAKER, SPOTS, KEEPERS, keeperCalled, keeperWords };`;

// Runs in the game: makes up the questions and answers them.
const ask = `async ({ seed, data, root, lifted }) => {
  const from = name => import('file://' + root + '/js/' + name + '.js'),
    [sb, gr, bl, tr, wa, ro, bu, sp, tp] = await Promise.all(['stonebridge', 'stonebridgeground', 'stonebridgeblock',
      'stonebridgetrim', 'stonebridgewalk', 'stonebridgeroute', 'stonebridgebuilt', 'stonebridgespots', 'townplaces'].map(from)),
    { PLACES } = await from('stonebridgeplaces'), { SOLIDS } = await from('stonebridgesolids'),
    L = new Function('t', 'BLD', 'WORKS', 'CARTS', 'S', lifted)(t, BLD, WORKS, sb.CARTS, { get b() { return S.b; } }),
    dice = seededRng(seed + 1), num = (a, b) => a + dice() * (b - a), any = l => l[Math.floor(dice() * l.length)],
    round = (v, to = 1000) => Math.round(v * to) / to,
    out = [], add = (what, args, said) => out.push([what, args, said]);
  if (data) {
    add('data', [], {
      ROWS: sb.ROWS, CARTS: sb.CARTS, KEEPERS: L.KEEPERS.map(k => ({ ...k, at: k.at || '' })), BAKER: L.BAKER, SPOTS: L.SPOTS, BANKS: tr.BANKS,
      SIGNPOSTS: tr.SIGNPOSTS, WASHING: tr.WASHING, GARDENS: tr.GARDENS,
      PROPS: tp.TPROPS.map(p => ({ k: p.k, e: p.e, says: ['dawn', 'day', 'dusk', 'night'].map(h => p[h] ?? p.say) })),
      STAIRS: gr.STAIRS.filter(gr.stairThere).map(({ kind, ...s }) => s),
      props: PLACES.placed.flatMap(([name, ...m]) => {
        const p = tp.TPROPS.find(p => p.k === L.PROP_OF[name]), d = p && sp.placeDoor({ model: name, m, at: [0, 0] });
        return p ? [[p.k, p.n, d.x, d.z]] : [];
      }),
    });
    const runs = [];
    for (let j = 0; j < SOLIDS.size; j++) for (let i = 0; i < SOLIDS.size; i++) {
      const v = bl.solidAt((i + 0.5) * SOLIDS.cell - sb.SB.wall, (j + 0.5) * SOLIDS.cell - sb.SB.wall);
      if (!runs.length || runs[runs.length - 1][0] !== v) runs.push([v, 0]);
      runs[runs.length - 1][1]++;
    }
    add('grid', [], runs);
  }
  // Places worth trying: anywhere, and round what stands in the way.
  const spots = [
    ...PLACES.placed.map(([, ...m]) => [m[9], m[11], 4]), ...PLACES.lots.map(l => [l[0], l[1], 7]),
    ...sb.ROWS.map(r => [r[0], r[1], 4]), ...sb.CARTS.map(r => [r[0], r[1], 3]), ...gr.STAIRS.map(s => [s.x, s.z, 5]),
    ...tr.GARDENS.map(g => [g[0], g[1], 4]), ...[0, 60, 120, 180, 240, 300].map(d => [...sb.at(d, 57), 4]),
  ];
  const spot = () => {
    if (dice() < 0.25) return [round(num(-62, 62)), round(num(-62, 62))];
    if (dice() < 0.05) return sb.at(num(64, 112), num(78, 88)).map(v => round(v));
    const [x, z, r] = any(spots);
    return [round(x + num(-r, r)), round(z + num(-r, r))];
  };
  const open = () => { for (;;) { const p = spot(); if (!bl.blocked(...p)) return p; } };
  for (let town = 0; town < 4; town++) {
    const kinds = ['farm', 'smithy', 'forge', 'apoth', 'mill', 'tavern', 'house'].filter(k => BLD[k]),
      plots = PLACES.lots.map(() => dice() < 0.35 ? null
        : { k: any(kinds), l: 1, hp: dice() < 0.25 ? 0 : 50, w: dice() < 0.5 ? ['Ann'] : [] });
    if (town === 0) plots.fill(null);
    bu.standing(plots);
    add('standing', [plots], [[...bl.STAKED], bl.BUILT.map(b => [b.x, b.z, b.turn, b.hw, b.hd])]);
    S.plots = plots;
    S.b = { forge: round(num(0, 1)) };
    const where = sp.placeSpots(plots);
    add('keepers', [plots, S.b.forge], tp.twPlaces().map(q => {
      const model = where[q.key]?.model, k = model && !(q.p && q.p.hp <= 0) && L.KEEPERS.find(k => k.at === model);
      if (!k) return null;
      // (keeperSpot in js/square3dkeepers.js, with three.js's own sums written out)
      const m = sp.placedAt(model), b = PLACES.models[model].box, [across, along] = k.spot || [0, 0],
        x = (b[0] + b[3]) / 2 + ((b[3] - b[0]) / 2) * across, z = (b[2] + b[5]) / 2 + ((b[5] - b[2]) / 2) * along;
      return [L.keeperCalled(k), k.stand ? { x: k.stand[0], z: k.stand[1], yaw: k.stand[2] } : { x: m[0] * x + m[6] * z + m[9], z: m[2] * x + m[8] * z + m[11], yaw: Math.atan2(m[6], m[8]) },
        L.keeperWords(k, 'line', q), L.keeperWords(k, 'says', q)];
    }));
    add('baker', [], L.SPOTS.map(([d, r]) => sb.at(d, r)).find(([x, z]) => !bl.blocked(x, z)) || [0, 8]);
    for (let i = 0; i < 1500; i++) {
      const [x, z] = spot();
      add('spot', [x, z], [gr.edgeLeft(x, z), gr.heightAt(x, z), gr.inWater(x, z), gr.inTown(x, z), bl.blocked(x, z), wa.smallAt(x, z)]);
    }
    for (let i = 0; i < 700; i++) {
      const [x, z] = dice() < 0.8 ? open() : spot(), far = any([0.05, 0.1, 0.3, 2, 9]), a = num(0, 7),
        dx = round(Math.cos(a) * far), dz = round(Math.sin(a) * far);
      add('step', [x, z, x + dx, z + dz], [bl.canStep(x, z, x + dx, z + dz), bl.clear(x, z, x + dx, z + dz)]);
      const p = wa.walk(x, z, dx, dz);
      add('walk', [x, z, dx, dz], [p.x, p.z, p.y]);
    }
    for (let i = 0; i < 60; i++) {
      // By the stick: held a while one way, wavering a little, then another; at the pace of slow and quick phones.
      let [x, z] = open(), at = [x, z], slip = null, a = num(0, 7);
      const pushes = [], said = [], pace = any([0.05, 0.08, 0.15, 0.3]);
      for (let n = 0; n < 80; n++) {
        if (dice() < 0.04) a = num(0, 7);
        const b = a + num(-0.03, 0.03) * (dice() < 0.5), stop = dice() < 0.01 ? 0 : pace;
        pushes.push([round(Math.cos(b) * stop, 1e6), round(Math.sin(b) * stop, 1e6)]);
        const p = wa.steer(x, z, ...pushes[n], slip);
        ({ x, z, slip } = p);
        said.push([x, z, slip?.to.length || 0]);
      }
      add('steer', [...at, pushes], said);
    }
    for (let i = 0; i < 14; i++) {
      const a = open(), b = dice() < 0.7 ? open() : spot();
      add('route', [...a, ...b], ro.route(...a, ...b));
    }
    for (let i = 0; i < 20; i++) {
      const q = [round(num(20, 41)), round(dice()), round(num(0, 2.2)), any(['house-a', 'blacksmith', 'tavern']), any(['dawn', 'day', 'dusk', 'night']), plots];
      add('trim', q, [tr.bankWide(tr.BANKS[0].runs[0], q[0]), tr.bankHigh(q[1], q[2]), tr.fireLit(q[3], q[1], q[4], q[5])]);
    }
  }
  return out;
}`;
// A number written so that Godot reads every digit of it (its own reading gets the last one wrong now and then).
const exact = v => {
  if (typeof v === 'number' && !Number.isInteger(v)) {
    const b = Buffer.alloc(8);
    b.writeDoubleLE(v);
    return '~' + b.toString('hex');
  }
  if (Array.isArray(v)) return v.map(exact);
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, exact(x)]));
  return v;
};

(async () => {
  const [times = 4, first = 0] = process.argv.slice(2).map(Number);
  project();
  const all = new Map(),
    slow = [];
  let bad = 0;
  await atOnce(
    Array.from({ length: times }, (_, i) => first + i),
    async seed => {
      const game = await openGame({ seed: 'walk' + seed }),
        asked = await game.evaluate(ask, {
          seed,
          data: seed === first,
          root: ROOT,
          lifted: lifted(),
        }),
        errors = await game.close(),
        name = 'walk' + seed;
      if (errors.length) throw new Error(errors[0]);
      put(
        name + '.asked',
        asked.map(([what, args]) => exact([what, args])),
      );
      const words = await godot('walk', name),
        said = get(name + '.said');
      if (/ERROR/.test(words)) console.log(words.split('\n').slice(0, 20).join('\n'));
      if (said.length !== asked.length)
        console.log(`${name}: Godot answered ${said.length} of ${asked.length}`);
      if (seed === first) slow.push(...words.split('\n').filter(l => l.startsWith('time')));
      asked.forEach(([what, args, want], i) => {
        const n = all.get(what) || [0, 0, 0],
          out = parted(want, said[i], { near: 1e-9 });
        all.set(what, n);
        n[0]++;
        if (what === 'route' && want.length) n[2]++;
        if (!out.length) return;
        bad++;
        if (++n[1] <= 3)
          console.log(
            `${name} ${what} ${JSON.stringify(args).slice(0, 160)}\n  ${out.join('\n  ')}`,
          );
      });
    },
  );
  for (const [what, [n, wrong, some]] of all)
    console.log(`${what}: ${n} asked, ${wrong} parted${some ? ` (${some} with a way)` : ''}`);
  console.log(slow.join('\n'));
  process.exitCode = bad ? 1 : 0;
})();
