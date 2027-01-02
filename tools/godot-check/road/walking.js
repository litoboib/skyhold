// Inside today's game: a party walks the road, told step by step. The check (walks.js) has Godot walk the same (walk.gd).
// What the player may ask in any battle, and the towns, are the battles' own (../battle/fights.js).
const { FIGHTS } = require('../battle/fights');

/** What can be asked on the road alone; the rest is asked as in every battle. */
const roadDo = c => {
  switch (c.k) {
    case 'setout':
      return String(c.trial ? roadTry(c.trial) : roadSetOut(c.i));
    case 'walk':
      return void roadWalk(c.circle, c.east, c.side);
    case 'travel':
      return String(roadTravel(c.home));
    case 'shut': // (the page's button after a lost walk)
      return void raidClose();
    case 'day':
      S.wt += 86400000;
      return null;
    case 'reopen': {
      // The game is closed and opened again, in the order of js/main.js.
      emit('save:prepare');
      const s = JSON.parse(JSON.stringify(S));
      raidForget();
      RUN.busy = false;
      setS(s);
      const fell = buryLeft();
      roadUpgrade();
      backToWork();
      return [...fell, roadResume()].join();
    }
  }
  return doIt(c);
};
/** The way the stick is held: along the road the leader would find to p. */
const heading = p => {
  const L = R.lead,
    to = dPath(L, p.x, p.y)?.find(q => rdist(q, L) > 20) || p,
    d = rdist(to, L) || 1;
  return [(to.x - L.x) / d, (to.y - L.y) / d];
};
/** What the walker does now, or nothing. way: what this walk is out for. */
const walker = (own, way) => {
  if (!R && way.trial) return { k: 'setout', i: -1, trial: way.trial };
  if (!R) return { k: 'setout', i: roadOpen(way.from) ? way.from : -1 };
  if (R.over) return { k: 'shut' };
  if (own() < way.reopen) return { k: 'reopen' };
  // (In some walks somebody is nearly down now and then, so that they fall.)
  if (way.frail && raidAggro().length && own() < 0.12)
    return { k: 'hurt', u: Math.floor(own() * R.units.length) };
  if (!R.road || raidAggro().length) return player(own, way.careful);
  const m = R.map,
    live = R.units.filter(u => !u.dead),
    goal = way.back ? m.circle : m.exit,
    hurt = live.some(u => u.hp < u.max * 0.6);
  if (own() < 0.002) return { k: 'travel', home: own() < 0.5 }; // (mostly refused)
  if (own() < 0.02) return { k: 'lead', u: R.units.indexOf(live[Math.floor(own() * live.length)]) };
  if (own() < 0.01) return { k: 'tap', x: own() * m.w, y: own() * m.h };
  if (roadNear(goal) && !roadCalm()) return R.rest ? null : { k: 'rest' };
  if (roadNear(goal) && own() < 0.5) {
    // (An area on trial joins nothing: its way out leads home.)
    if (way.back || R.road.trial) return { k: 'travel', home: true };
    if (R.road.i === 1 && own() < 0.3) return { k: 'travel', home: true };
    return { k: 'travel', home: false };
  }
  if (R.rest) return null;
  if (hurt) return own() < 0.3 ? { k: 'rest' } : null;
  if (own() < 0.0005) way.back = !way.back;
  const chest = m.chests.find(
    c =>
      !c.open &&
      !c.blocked &&
      rdist(c, R.lead) < 700 &&
      (c.guard < 0 || m.camps[c.guard].freed || way.nosy),
  );
  // By the side path, a held stick is steered from bend to bend of it.
  const alt = way.side && !way.back && m.sideRoad;
  if (alt) {
    if (way.area !== R.road.i) [way.area, way.bend] = [R.road.i, 0];
    while (way.bend < alt.length && rdist(R.lead, alt[way.bend]) < 70) way.bend++;
  }
  const to = chest || (alt && alt[way.bend]) || goal;
  if (way.stick) return { k: 'stick', dir: own() < 0.05 ? null : heading(to) };
  if (R.dest) return null;
  return chest
    ? { k: 'tap', x: chest.x, y: chest.y }
    : { k: 'walk', circle: way.back, east: way.east, ...(way.side && { side: true }) };
};
/** The numbers of the road itself, beside those of every battle. */
const roadPicture = () => {
  let a =
    (R.haul || 0) + 3 * (R.gear || []).length + 7 * (R.snares || []).length + (R.savedAt ?? 0);
  if (R.road) a += 11 * R.road.i + R.road.chance;
  for (const g of R.gobs)
    a +=
      (g.back ? 1 : 0) +
      (g.denSleeper ? 5 : 0) +
      // (What a side path's own are up to: js/roadside.js.)
      (g.ready ? 29 : 0) +
      (g.unready ? 31 : 0) +
      (g.sprung ? 37 : 0) +
      (g.flee ? 41 : 0) +
      (g.fled ? 43 : 0) +
      (g.horned ? 47 : 0);
  for (const [k, n] of [
    ['line', 53],
    ['arch', 59],
    ['horn', 61],
  ])
    if (R.side?.[k]) a += n;
  for (const c of R.map.chests) a += (c.open ? 17 : 0) + (c.blocked ? 19 : 0);
  return a + 23 * (R.dest?.bends?.length ?? 0);
};
/** The town now, but for the walk under way in its save: only that there is one. */
const townNow = () => {
  const s = town();
  if (s.road) s.road.run = !!s.road.run;
  return s;
};
const walked = (seed, most, look, trial) => {
  const own = seededRng(seed + 9e6),
    way = {
      ...(trial && { trial }),
      east: seed % 2 === 1,
      // (Some go by the side path of each area: the bank path, the Briar Walk.)
      side: seed % 9 === 4 || seed % 9 === 7,
      stick: seed % 4 > 1,
      careful: seed % 3 > 0,
      nosy: seed % 5 === 0,
      back: false,
      frail: seed % 4 === 3,
      reopen: seed % 3 === 2 ? 0 : 0.004,
      from: seed % 8 > 3 ? 1 : -1, // (half of them set out in the Wood, whose circle they know)
    };
  localStorage.removeItem('skyhold-deaths');
  withDice(seed, () => aTown(seed, seed % 4 === 3 ? 'town' : 'home'));
  delete SET.taught;
  delete S.opening;
  if (way.from === 1) S.road = { circles: [0, 1], version: 2 };
  for (const c of allC()) delete c.recoveringUntil;
  SET.lead = seed % 3 ? 'hand' : 'self';
  const before = JSON.parse(JSON.stringify(S)),
    set = JSON.parse(JSON.stringify(SET)),
    [asked, steps, said, shown] = [[], [], [], []],
    heard = {},
    ears = ['sound', 'fx', 'gear', 'loot', 'raid:close', 'raid:hud'].map(n => {
      const fn = (at, more) => {
        const key = n + ':' + (n === 'gear' ? more.n : n === 'loot' ? more : (at ?? ''));
        heard[key] = (heard[key] || 0) + 1;
      };
      on(n, fn);
      return [n, fn];
    }),
    did = {
      fields: 0,
      wood: 0,
      rise: 0,
      ruts: 0,
      areas: 0,
      home: 0,
      town: 0,
      lost: 0,
      fell: 0,
      reopened: 0,
      killed: 0,
      east: 0,
      side: 0,
      named: 0,
      scarecrow: 0,
      fled: 0,
      horn: 0,
      line: 0,
      arch: 0,
      lit: 0,
      marked: 0,
      burst: 0,
    },
    kegs = new Set();
  const order = (i, c) => {
    for (const o of [c, c.at, c.dir])
      for (const k in o || {}) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1024) / 1024;
    const area = R?.road?.i,
      dead = S.fallen?.length || 0,
      why = roadDo(c);
    asked.push([i, JSON.parse(JSON.stringify(c)), typeof why === 'string' ? why : null]);
    if (['setout', 'travel', 'reopen', 'shut'].includes(c.k)) said.push([i, townNow()]);
    if (c.k === 'reopen') did.reopened++;
    if (c.k === 'setout' && why === 'true') {
      did.areas++;
      way.back = own() < 0.15;
    }
    if (c.k === 'travel' && why === 'true') {
      if (c.home) did.home++;
      else if (R.roadTown) did.town++;
      else did.areas++;
      if (c.home) {
        way.from = Math.floor(own() * 4) - 1;
        if (own() < 0.4) order(i, { k: 'day' });
      }
      way.back = area === 0 && own() < 0.15;
    }
    did.fell += (S.fallen?.length || 0) - dead;
  };
  stickMarch(null);
  withDice(seed + 5e6, () => {
    let msg = '',
      inTown = 0;
    for (let i = 0; i < most; i++) {
      if (i % 5 === 0) {
        const c = walker(own, way);
        if (c && !(c.k === 'setout' && !roadReady())) order(i, c);
        if (!R && !roadReady()) break; // (nobody left)
      }
      if (way.stick && R) {
        const draw = nextPicture;
        nextPicture = null;
        draw?.();
      }
      if (!R) {
        steps.push([0, 0, 0, 0]);
        continue;
      }
      if (R.roadTown && ++inTown > 1500) break;
      const over = R.over,
        r = R;
      if (!over) {
        raidStep(0.05);
        // (As the page does between two pictures: js/raidloop.js.)
        if ((R.road || R.roadTown) && !R.over && R.t - (R.savedAt ?? 0) >= 2) save();
      }
      if (R.over && !over) {
        did.lost++;
        did.fell += r.units.length;
        said.push([i, townNow()]);
      }
      steps.push([...picture(), roadPicture()]);
      if (R.road) did[R.road.trial ? 'rise' : R.road.i ? 'wood' : 'fields']++;
      if (R.road?.trial && rdist(R.lead, R.map.eastRoad[3]) < 80) did.ruts = 1;
      if (R.road?.i === 1 && R.lead.x > 1300 && R.lead.y < 1900) did.east = 1;
      // (On the side path: by its middle bend, far from the road.)
      const mid = R.road && R.map.sideRoad?.[3];
      if (mid && rdist(R.lead, mid) < 80) did.side = 1;
      if (R.gobs.some(g => g.named && g.dead)) did.named = 1;
      if (R.gobs.some(g => g.sprung && g.cd > 0 && R.msg === t('field.road.scarecrow')))
        did.scarecrow = 1;
      if (R.gobs.some(g => g.fled && !g.flee && !g.dead)) did.fled = 1;
      for (const k of ['horn', 'line', 'arch']) if (R.side?.[k]) did[k] = 1;
      // (A powder goblin: its keg lit, its circle marked, and gone with it.)
      for (const g of R.gobs) {
        if (g.fuse) did.lit = 1;
        if (g.fuse && g.windup) ((did.marked = 1), kegs.add(g));
        if (kegs.has(g) && g.dead) did.burst = 1;
      }
      if (Math.abs(i - look) < 3) shown.push([i, everybody()]);
      if (R.msg !== msg) said.push([i, (msg = R.msg)]);
    }
    did.killed = R?.killed || 0;
    steps.push([rand(), 0, 0, 0]);
  });
  void ears;
  const end = townNow();
  raidForget();
  RUN.busy = false;
  return JSON.parse(
    JSON.stringify({
      seed,
      n: steps.length - 1,
      stick: way.stick,
      size: before.champs.length,
      before,
      set,
      asked,
      steps,
      said,
      heard,
      shown,
      look,
      end,
      did,
    }),
  );
};
module.exports = {
  WALKS:
    FIGHTS +
    '\n' +
    Object.entries({ roadDo, heading, walker, roadPicture, townNow, walked })
      .map(([k, f]) => `const ${k} = ${f};`)
      .join('\n'),
};
