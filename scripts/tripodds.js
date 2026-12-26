// Where the guild's warning (js/tripodds.js) comes from: whole trips of all sorts of parties,
// played by the rules alone, and whether anyone died. A weight for each thing the warning looks at
// is fitted to them, and then tried on other trips it was not made from.
// Usage: npm run odds                            all of it anew: 150 parties, 60 more to try it on, and
//                                                 the fit (about two and a half hours on 4 cores)
//        node scripts/tripodds.js play 100        plays trips 0 to 99 at each distance (long: about
//                                                 8 minutes for 100 on 4 cores) into tripodds.json
//        node scripts/tripodds.js play 60 1000    the trips to try it on: from 1000 on
//        node scripts/tripodds.js fit             fits it to those below 1000, writes the weights
//                                                 into js/tripodds.js and tries them on the rest
// Nobody answers when these parties ask, and they pack only food, as in npm run trips.
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { openGame } = require('../tests/rules/lib');
const FILE = path.join(__dirname, 'tripodds.json'),
  RULE = path.join(__dirname, '../js/tripodds.js'),
  FARS = ['near', 'half', 'far'];
const [what, ...rest] = process.argv.slice(2);

// Inside the game: a party such as a town of the first weeks may send, and its trip until someone
// dies or everyone is home.
function play(far) {
  const now = Date.now();
  Date.now = () => now;
  TRIP.save.calm = TRIP.save.fight = 1e9;
  const size = rand() < 0.8 ? 3 : rand() < 0.75 ? 2 : 1,
    roles = ['tank', 'healer', 'damage'];
  if (rand() < 0.5) roles.forEach((_, i) => (roles[i] = pick(['tank', 'healer', 'damage'])));
  const luck = rand(), // some towns are better off than others
    gear = rand() < 0.5 ? 0 : rnd(5),
    // Two in five are as a town is right after its opening: a leader of 3 or 4 stars, the others 1.
    lead = rand() < 0.4 ? rnd(size) : -1,
    leads = 3 + rnd(2);
  S.champs = roles
    .slice(size === 3 ? 0 : rnd(4 - size))
    .slice(0, size)
    .map((role, at) => {
      const star =
          at === lead
            ? leads
            : lead < 0
              ? 1 + Number(rand() < luck) + Number(rand() < luck * luck)
              : 1,
        c = { name: newName(), role, star, tier: rnd(4), v: 1, rs: 60, hap: 60 };
      addCls(c);
      ensureInv(c);
      for (const it of Object.values(c.eq)) if (it) it.p += rnd(gear + 1);
      return c;
    });
  const signs = tripSigns(S.champs).map(x => Math.round(x * 1000) / 1000),
    who = S.champs.map(c => c.star + (c.cls || c.role));
  S.res.food = S.res.wood = 60;
  startDungeon(1, { fed: 7, far });
  tripLeave();
  const r = trip();
  while (trip() && !r.units.some(u => u.dead)) {
    S.wt += 25000 * CLOCK.speed;
    do tripTick();
    while (trip() && r.mist.owed > 0.1);
  }
  return { far, signs, who, died: Number(r.units.some(u => u.dead)) };
}

const load = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : []);
async function collect(n, from) {
  const rows = load(),
    // (The same party at each distance, so that only the distance differs.)
    jobs = Array.from({ length: n }, (_, i) => FARS.map(far => ({ i: from + i, far })))
      .flat()
      .filter(j => !rows.some(r => r.i === j.i && r.far === j.far));
  const keep = () =>
    fs.writeFileSync(
      FILE,
      '[\n' +
        rows
          .sort((a, b) => a.i - b.i || FARS.indexOf(a.far) - FARS.indexOf(b.far))
          .map(r => JSON.stringify(r))
          .join(',\n') +
        '\n]\n',
    );
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(4, os.cpus().length)) }, async () => {
      while (next < jobs.length) {
        const j = jobs[next++],
          game = await openGame({ seed: `odds ${j.i}` });
        rows.push({ i: j.i, ...(await game.evaluate(play, j.far)) });
        await game.close();
        if (rows.length % 20 === 0) keep();
      }
    }),
  );
  keep();
  console.log(`${rows.length} trips in scripts/tripodds.json`);
}

// Logistic regression by plain gradient descent, held back a little so that few trips do not make
// it too sure of itself.
function fit(rows) {
  const k = rows[0].signs.length,
    mean = Array.from(
      { length: k },
      (_, j) => rows.reduce((n, r) => n + r.signs[j], 0) / rows.length,
    ),
    wide = mean.map(
      (m, j) => Math.sqrt(rows.reduce((n, r) => n + (r.signs[j] - m) ** 2, 0) / rows.length) || 1,
    ),
    X = rows.map(r => r.signs.map((x, j) => (j ? (x - mean[j]) / wide[j] : 1))),
    w = Array(k).fill(0);
  for (let n = 0; n < 20000; n++) {
    const g = Array(k).fill(0);
    X.forEach((x, i) => {
      const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0)));
      x.forEach((v, j) => (g[j] += (p - rows[i].died) * v));
    });
    w.forEach(
      (_, j) => (w[j] -= 0.3 * (g[j] / rows.length + (j ? (1.5 * w[j]) / rows.length : 0))),
    );
  }
  const out = w.map((v, j) => (j ? v / wide[j] : v));
  out[0] -= w.reduce((s, v, j) => s + (j ? (v * mean[j]) / wide[j] : 0), 0);
  return out.map(v => Math.round(v * 1000) / 1000);
}
function fitAll() {
  const rows = load(),
    src = fs.readFileSync(RULE, 'utf8'),
    limit = k => +src.match(new RegExp(`${k}: ([\\d.]+),`))[1],
    // One set of weights for all three distances, each with its own start: every trip counts.
    near = far => FARS.slice(0, 2).map(f => Number(f === far)),
    all = fit(
      rows.filter(r => r.i < 1000).map(r => ({ ...r, signs: [...r.signs, ...near(r.far)] })),
    ),
    fits = Object.fromEntries(
      FARS.map((f, i) => {
        const w = all.slice(0, -2);
        w[0] = Math.round((w[0] + (all[w.length + i] || 0)) * 1000) / 1000;
        return [f, w];
      }),
    );
  const word = r => {
    const n = r.signs.reduce((s, x, j) => s + x * fits[r.far][j], 0),
      p = 1 / (1 + Math.exp(-n));
    return p < limit('safe') ? 'safe' : p > limit('doomed') ? 'doomed' : 'risky';
  };
  for (const [name, ok] of [
    ['made from', r => r.i < 1000],
    ['tried on', r => r.i >= 1000],
  ]) {
    console.log(`Trips it was ${name}:`);
    for (const f of [...FARS, 'all']) {
      const of = rows.filter(r => ok(r) && (f === 'all' || r.far === f)),
        part = k => {
          const l = of.filter(r => word(r) === k);
          return `${k}: someone died on ${l.filter(r => r.died).length} of ${l.length}`;
        };
      console.log(`  ${f.padEnd(5)} ${['safe', 'risky', 'doomed'].map(part).join('; ')}`);
    }
  }
  fs.writeFileSync(
    RULE,
    src.replace(
      /fit: \{[^}]*\}/,
      `fit: { ${FARS.map(f => `${f}: [${fits[f].join(', ')}]`).join(', ')} }`,
    ),
  );
  console.log('Weights written into js/tripodds.js');
}
if (what === 'all')
  (async () => {
    fs.rmSync(FILE, { force: true }); // (trips of an older game say nothing about this one)
    await collect(+rest[0] || 150, 0);
    await collect(+rest[1] || 60, 1000);
    fitAll();
  })();
else if (what === 'play') collect(+rest[0] || 20, +rest[1] || 0);
else if (what === 'fit') fitAll();
else console.log('all, play <trips> [from], or fit: see the top of scripts/tripodds.js');
