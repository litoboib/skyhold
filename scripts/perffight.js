// Measures one crowded battle of the goblin town, the heaviest there is: 60 seconds of fighting in
// three parts, each with three classes against nine goblins who use every trick, everyone casting all
// they have as soon as they can. For each run it reports the game's own work for one picture (its
// script time: rules, figures, marks, numbers, the buttons), and the longest single pictures.
//   node scripts/perffight.js                     the processor slowed 4 and 6 times, both qualities
//   node scripts/perffight.js ../before . --runs=3    another checkout of the game beside this one
//   --slow=4  --gfx=low  --secs=60  --profile (what costs most)
// Every run plays the same (seeded, each picture 1/20 of a second later than the last), so two
// checkouts compare well. The browser here has no graphics chip, so the 3D's drawing itself is left out
// (the draw calls are counted instead): run nothing else meanwhile.
/* global PF -- made in the page by hold() below */
const path = require('path');

const args = process.argv.slice(2),
  opt = (k, d) => args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d,
  dirs = args.filter(a => !a.startsWith('--')),
  RUNS = +opt('runs', 1),
  SLOW = opt('slow', '4,6').split(',').map(Number),
  GFX = opt('gfx', 'default,low').split(','),
  SECS = +opt('secs', 60),
  PROFILE = args.includes('--profile');

// In the page, before the game loads: pictures come when the script asks, and the clock it gives them
// moves 50 ms each time.
function hold() {
  const real = window.requestAnimationFrame.bind(window);
  let queue = [];
  window.PF = { on: false, now: 0, ms: [], calls: 0 };
  window.requestAnimationFrame = cb => (PF.on ? (queue.push(cb), queue.length) : real(cb));
  PF.start = () => {
    PF.now = performance.now();
    PF.on = true;
  };
  // (What was asked for last is still drawn: the game would wait for it for ever.)
  PF.stop = () => {
    PF.on = false;
    queue.forEach(cb => real(cb));
    queue = [];
  };
  PF.frame = () => {
    const go = queue;
    queue = [];
    PF.now += 50;
    const a = performance.now();
    go.forEach(cb => cb(PF.now));
    PF.ms.push(performance.now() - a);
  };
}
// Three champions at 3★ with every skill of their class, and nine goblins round them.
function scene(team) {
  UI.gfxAdapt = false; // (a slow device is given a lower quality: here every run draws the same)
  S.heroAsked = true;
  S.champs = team.map(([role, cls, el]) => {
    const c = { name: newName(), role, star: 3, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    if (el) c.el = el;
    addCls(c);
    ensureInv(c);
    c.rs = c.hap = 60;
    if (role === 'healer') c.heals = Object.keys(HEAL_SKILLS);
    if (role === 'damage')
      c.dskills = Object.keys(DPS_SKILLS).filter(k => DPS_SKILLS[k].for?.includes(cls));
    if (role === 'enhancer')
      c.sskills = ['Vigor', 'Fury', 'Haste', 'Ward', 'War Banner'].filter(
        k => typeof SUPPORT_USE === 'undefined' || SUPPORT_USE[k],
      );
    if (role === 'sabotager')
      c.sskills = ['Slow', 'Hex', 'Silence', 'Snare', 'Wither'].filter(
        k => typeof SUPPORT_USE === 'undefined' || SUPPORT_USE[k],
      );
    return c;
  });
  S.bench = [];
  RUN.busy = false;
  startDungeon(1);
  R.speed = 1;
}
function stage() {
  const L = (R.lead = R.units[0]),
    kinds =
      'goblin_warchief goblin_shaman powder_goblin goblin_knight goblin_archer kobold goblin goblin_knight goblin_archer'.split(
        ' ',
      ),
    at = i => {
      const a = (i / kinds.length) * Math.PI * 2;
      return { x: L.x + Math.cos(a) * 85, y: L.y + Math.sin(a) * 70 };
    };
  const boss = R.gobs.find(g => g.boss && !g.mini) || R.gobs[0],
    crowd = [boss, ...R.gobs.filter(g => g !== boss && !g.captain).slice(0, kinds.length - 1)];
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  crowd.forEach((g, i) =>
    Object.assign(g, at(i), { k: kinds[i], spawnAt: 0, aggro: true, tgt: L, hp: 1e5, max: 2e5 }),
  );
  crowd.forEach(g => Object.assign(g, { hx: g.x, hy: g.y }));
  R.units.forEach(u => Object.assign(u, { max: 1e5, hp: 7e4, mmax: 1e4, mp: 1e4 }));
  let n = 0;
  // Before each picture: everyone uses the next skill that is ready, and nobody runs out of life.
  PF.before = () => {
    n++;
    R.units.forEach((u, i) => {
      u.mp = u.mmax;
      if ((n + i * 5) % 14) return;
      const all = raidAbilities(u).filter(a => a.wait() <= 0);
      if (all.length) raidCast(u, all[Math.floor(n / 14) % all.length].id);
      // (Every skill comes again within the part.)
      for (const k in u.hcd) u.hcd[k] = Math.min(u.hcd[k], 5);
      u.scd = Math.min(u.scd, 1);
    });
    crowd.forEach((g, i) => {
      if (!g.dead) return;
      Object.assign(g, at(i), { dead: false, hp: 1e5, aggro: true, fuse: null, windup: null });
    });
    // Goblins without life for the necromancer's dead and Finish.
    const weak = crowd[6 + (Math.floor(n / 80) % 3)];
    if (n % 80 === 0 && !weak.dead) weak.hp = 1;
    if (n % 100 === 50) delveTap(L.x + (n % 200 === 50 ? 50 : -50), L.y);
  };
}
const TEAMS = [
  [['tank'], ['healer'], ['damage', 'Brawler']],
  [['damage', 'Necromancer'], ['enhancer'], ['sabotager']],
  [
    ['damage', 'Mage', 'fire'],
    ['damage', 'Archer'],
    ['damage', 'Assassin'],
  ],
];

async function run(dir, slow, gfx, no) {
  const { open, newGame } = require(path.resolve(dir, 'tests/lib'));
  const page = await open({
    seed: 'perffight',
    viewport: { width: 840, height: 640 },
    touch: true,
    init: hold,
  });
  await newGame(page);
  if (gfx !== 'default') await page.evaluate(q => (SET.gfx = q), gfx);
  const cdp = await page.context().newCDPSession(page),
    all = [],
    parts = [];
  let calls = 0,
    top = {};
  for (const team of TEAMS) {
    await page.evaluate(scene, team);
    await page.waitForFunction(() => D3 && D3.R === R && R.t > 0.6, null, { timeout: 90000 });
    await page.evaluate(stage);
    await page.evaluate(() => {
      const gl = T3.ren.getContext();
      if (gl.pf) return;
      gl.pf = true;
      // (Or the game finds its picture blank and gives 3D up.)
      T3.ok = true;
      // (No graphics chip here: what it would draw is counted, not drawn.)
      for (const k of [
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]) {
        const was = gl[k].bind(gl);
        gl[k] = (...q) => {
          PF.calls++;
          if (PF.show) was(...q);
        };
      }
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    if (PROFILE) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
      await cdp.send('Profiler.start');
    }
    const r = await page.evaluate(
      async ({ frames }) => {
        PF.ms = [];
        PF.calls = 0;
        PF.start();
        const next = () => new Promise(r => setTimeout(r, 0));
        await next();
        // (the picture asked for before the clock was held)
        await new Promise(r => setTimeout(r, 200));
        PF.ms = [];
        for (let i = 0; i < frames; i++) {
          PF.before();
          PF.frame();
          await next();
        }
        PF.stop();
        return { ms: PF.ms, calls: PF.calls / frames };
      },
      { frames: Math.round((SECS / 3) * 20) },
    );
    if (PROFILE) {
      const { profile } = await cdp.send('Profiler.stop');
      top = spent(profile, top);
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    all.push(...r.ms);
    parts.push(r.ms);
    calls += r.calls / TEAMS.length;
    await page.evaluate(() => {
      R.over = true;
      raidClose();
    });
  }
  const errors = page.errors.length ? page.errors : null;
  await page.done();
  const s = [...all].sort((a, b) => a - b),
    q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  const out = {
    dir: path.basename(path.resolve(dir)),
    slow,
    gfx,
    run: no,
    mean: +(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1),
    half: +q(0.5).toFixed(1),
    p95: +q(0.95).toFixed(1),
    worst: s
      .slice(-4)
      .reverse()
      .map(v => +v.toFixed(0)),
    parts: parts.map(p => +(p.reduce((a, b) => a + b, 0) / p.length).toFixed(1)),
    worstAt: parts.map(p => p.indexOf(Math.max(...p))),
    calls: Math.round(calls),
    ...(errors ? { errors } : {}),
  };
  console.log(JSON.stringify(out));
  if (PROFILE) print(top, all.length);
}
// Time by function: its own, and with all it calls.
function spent(p, top) {
  const by = new Map(p.nodes.map(n => [n.id, n])),
    own = {},
    kids = n => (n.children || []).map(i => by.get(i));
  p.samples.forEach((id, i) => (own[id] = (own[id] || 0) + p.timeDeltas[i] / 1000));
  const name = n =>
    `${n.callFrame.functionName || '(unnamed)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  const walk = (n, over) => {
    const k = name(n),
      fresh = !over.has(k);
    const sum =
      (own[n.id] || 0) +
      kids(n).reduce((a, c) => a + walk(c, fresh ? new Set(over).add(k) : over), 0);
    top[k] ||= { own: 0, all: 0 };
    top[k].own += own[n.id] || 0;
    if (fresh) top[k].all += sum;
    return sum;
  };
  walk(p.nodes[0], new Set());
  return top;
}
function print(top, frames) {
  const rows = Object.entries(top).filter(([k]) => !/^\((root|program|idle)/.test(k));
  for (const by of ['own', 'all'])
    console.log(
      `${by}, ms a picture:\n` +
        rows
          .sort((a, b) => b[1][by] - a[1][by])
          .slice(0, 45)
          .map(([k, v]) => `  ${(v[by] / frames).toFixed(2).padStart(6)}  ${k}`)
          .join('\n'),
    );
}
(async () => {
  for (let no = 1; no <= RUNS; no++)
    for (const slow of SLOW)
      for (const gfx of GFX)
        for (const dir of dirs.length ? dirs : ['.']) await run(dir, slow, gfx, no);
  for (const dir of dirs.length ? dirs : ['.'])
    await require(path.resolve(dir, 'tests/lib')).closeBrowser();
})();
