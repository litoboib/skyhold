// Someone falls in the middle of everything a fight can have going at once: a potion just drunk, a
// Second Wind blowing, a heal on its way to them, the risen up, a snare and a banner laid, fire on the
// ground, everybody called together. Their death is written down in that very step, nothing brings them
// back, and the next battle knows nothing of the last one: it goes exactly as it does in the same town
// opened afresh from what the phone kept.
/* global seedDice, mess, going, step, nextBattle, storedNow -- made in the game by `tools` below */
const { withGame, ok, eq } = require('./lib');

// The game's dice, so that two games can be given the same ones (before the rules load).
const DICE = `() => {
  let a = 1;
  window.seedDice = n => { a = n; };
  const own = Math.random;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.ownDice = () => { Math.random = own; };
}`;
const tools = `ownDice();
  const member = (role, more) => {
    const c = { name: newName(), role, star: 3, tier: 1, v: 1, rs: 90, hap: 60, ...more };
    addCls(c);
    ensureInv(c);
    return c;
  };
  const WHO = {
    tank: () => member('tank', { tskills: ['wind'] }),
    healer: () => member('healer', { heals: ['mend', 'renew', 'radiance'] }),
    necromancer: () => member('damage', { cls: 'Necromancer', dskills: ['raise', 'gravehands'] }),
    brawler: () => member('damage', { cls: 'Brawler', dskills: ['whirl', 'thirst', 'grit'] }),
    archer: () => member('damage', { cls: 'Archer', dskills: ['barrage', 'pin'] }),
    sabotager: () => member('sabotager', { sskills: ['Snare', 'Slow', 'Silence'] }),
    enhancer: () => member('enhancer', { sskills: [BANNER, 'Vigor', 'Fury'] }),
  };
  globalThis.step = secs => {
    for (let i = 0; i < Math.round(secs / 0.05) && !R.over; i++) raidStep(0.05);
  };
  // Starts the battle ('town' the goblin town, 'defence' a dungeon break, 'mist' a trip) with everything going;
  // number dies of the party is the one most hurt, and so the one the healer looks to.
  globalThis.mess = (kind, team, dies) => {
    globalThis.dying = dies;
    S.champs = team.map(k => WHO[k]());
    S.bench = ['healer', 'archer', 'tank'].map(k => WHO[k]());
    Object.assign(S, { started: true, heroAsked: true, breakQ: 0, unlocked: 1 });
    RUN.busy = false;
    window.skyAuto = false;
    if (kind === 'defence') {
      S.breakQ = 1;
      startDefense();
    } else if (kind === 'mist') {
      S.res.food = S.res.wood = 60;
      fight(1, {});
      byItself(R, false);
    } else startDungeon(1);
    if (R.map.grid) R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    // (Only the party counts, not who else is at home.)
    R.units = R.units.filter(u => S.champs.includes(u.c));
    R.lead = R.units[0];
    const at = kind === 'mist' ? { x: R.lead.x, y: R.lead.y } : { x: R.map.w / 2, y: R.map.h - 420 };
    R.units.forEach((u, i) => Object.assign(u,
      { x: at.x + (i - 1) * 24, y: at.y, cd: 99, scd: 0, mp: 1e4, mmax: 1e4, hp: u.max * (i === dies ? 0.3 : 0.5), saved: 1 }));
    R.gobs.forEach((g, i) => Object.assign(g, i < 3
      ? { k: 'goblin', x: at.x + (i - 1) * 20, y: at.y - 30, hp: 1e6, max: 1e6, atk: 0, def: 0, rng: 0, cd: 1e6, spd: 0 }
      : { x: 40, y: 40, dead: true, breach: true }));
    R.gobs.slice(0, 3).forEach((g, i) =>
      Object.assign(g, { spawnAt: 0, boss: false, captain: false, aggro: true, tgt: R.units[i], agi: -1e3 }));
    if (R.gobs[3]) Object.assign(R.gobs[3], { x: at.x + 30, y: at.y + 30, breach: false });
    const of = r => R.units.find(u => u.c.role === r || u.c.cls === r),
      cast = (u, id) => {
        if (!u) return;
        Object.assign(u, { scd: 0, hcd: {}, hgcd: 0, cd: 99 });
        raidCast(u, id);
      };
    // (A healer works from further back: a monster close by would cut the long heal short.)
    if (of('healer')) of('healer').y += 130;
    if (canGather()) raidGather();
    for (const id of ['d:raise', 'd:gravehands']) cast(of('Necromancer'), id);
    for (const id of ['d:whirl', 'd:thirst', 'd:grit']) cast(of('Brawler'), id);
    for (const id of ['d:barrage', 'd:pin']) cast(of('Archer'), id);
    for (const id of ['s:Slow', 's:Silence', 's:Snare']) cast(of('sabotager'), id);
    for (const id of ['s:Vigor', 's:Fury', 's:' + BANNER]) cast(of('enhancer'), id);
    cast(of('tank'), 'r:wind');
    for (const id of ['h:renew', 'h:radiance']) cast(of('healer'), id);
    R.units.forEach(u => {
      u.c.inv[0] = { k: 'potion', q: 2 };
      raidUseItem(u, 0);
    });
  };
  // What is going on now, in words.
  globalThis.going = () => Object.entries({
    gather: gathering() > 0,
    risen: R.clones.some(k => k.minion && !k.dead),
    ground: R.zones?.length > 0,
    laid: R.laid.map(l => l.k).join(),
    mute: silenced(),
    buff: Object.keys(R.buff).filter(k => R.buff[k] > 0).join(),
    debuff: Object.keys(R.debuff).filter(k => R.debuff[k] > 0).join(),
    wind: R.units.some(u => u.wind),
    leech: R.units.some(u => u.leech),
    spin: R.units.some(u => u.spin),
    grit: R.units.some(u => u.grit > 0),
    heal: R.units.some(u => u.cast && u.cast.tgt === R.units[globalThis.dying]),
    hots: R.units.some(u => u.hots?.length),
    shield: R.units.some(u => u.sh > 0),
    pinned: R.gobs.some(g => g.pin > 0),
    snared: R.gobs.some(g => g.snared > 0),
    drunk: R.used.potion || 0,
  }).filter(e => e[1]).map(e => e[0] + (e[1] === true ? '' : ' ' + e[1]));
  // The town as the phone has it now.
  globalThis.storedNow = () => JSON.parse(localStorage.getItem('skyhold'));
  // The whole of a battle as plain data: whatever stands in it twice is only pointed at.
  const plain = v => {
    const seen = new Map();
    const walk = v => {
      if (typeof v === 'function' || v === undefined) return undefined;
      if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : String(v);
      if (v === null || typeof v !== 'object') return v;
      if (seen.has(v)) return '#' + seen.get(v);
      seen.set(v, seen.size);
      if (v instanceof Map || v instanceof Set) return [...v].map(walk);
      if (Array.isArray(v) || ArrayBuffer.isView(v)) return Array.from(v, walk);
      if (Object.getPrototypeOf(v) !== Object.prototype) return 'thing';
      return Object.fromEntries(Object.keys(v).filter(k => !LOOKS.includes(k)).map(k => [k, walk(v[k])]));
    };
    return walk(v);
  };
  const LOOKS = ['raf', 'last', 'cam', 'hudT', 'fx', 'at']; // (the screen's own, and the time of day)
  // The survivors and one from the reserve go down again and fight by themselves for a while: how
  // it stood at the start, in every second, and at the end.
  globalThis.nextBattle = secs => {
    [relFix, lodgeFix, hpFix, defFix, jobFix, calcB].forEach(f => f());
    while (S.champs.length < 3 && S.bench.length) S.champs.push(S.bench.shift());
    RUN.busy = false;
    window.skyAuto = true;
    seedDice(77);
    startDungeon(1);
    R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    const log = [going(), plain(R)];
    for (let i = 0; i < secs; i++) {
      step(1);
      log.push(plain(R.units.concat(R.clones).map(u => [u.name, u.x, u.y, u.hp, u.mp, u.dead])));
    }
    log.push(plain(R));
    return log;
  };`;
const start = storage => ({ init: DICE, ...(storage ? { storage } : {}) });
// Where two pieces of plain data differ (the first few places).
function differ(a, b, at = '', out = []) {
  if (out.length > 4 || a === b) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      differ(a[k], b[k], at + '.' + k, out);
    return out;
  }
  out.push(`${at}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`.slice(0, 160));
  return out;
}
// `first`: the next battle in the town that has just fought; it must be a clean one, and go as in that
// same town opened from `storage`.
async function sameAsNew(first, storage, where) {
  eq(first[0], [], where + ': the next battle starts with nothing going on');
  await withGame(start(storage), async game => {
    await game.evaluate(`() => { ${tools} }`);
    const again = await game.evaluate(secs => nextBattle(secs), 25);
    ok(again.at(-1).t > 5, where + ': the next battle never got going');
    eq(differ(first, again), [], where + ': the next battle, and the same in a town just opened');
  });
}

// One such battle, in which number `dies` of the party falls. on: what must be going at that moment.
async function falls(kind, team, dies, on) {
  const where = `${kind}, ${team.join(' ')}, the ${team[dies]} falls`;
  let first, storage, name;
  await withGame(start(), async game => {
    await game.evaluate(`() => { ${tools} }`);
    const r = await game.evaluate(
      ([kind, team, dies]) => {
        seedDice(5);
        mess(kind, team, dies);
        const u = R.units[dies],
          before = going(),
          left = u.c.inv[0].q;
        raidHurtUnit(u, 1e9, R.gobs[0], '');
        raidStep(0.05);
        const at = storedNow(),
          kept = localStorage.getItem('skyhold'),
          still = [];
        for (let i = 0; i < 12; i++) {
          step(1);
          still.push(u.hp, u.dead);
        }
        const written = [
          (at.slain || []).map(s => s.n),
          at.champs.concat(at.bench).find(c => c.name === u.name)?.inv[0]?.q,
        ];
        raidFinish(false, true);
        raidForget();
        return { name: u.name, before, left, written, kept, still: [...new Set(still)] };
      },
      [kind, team, dies],
    );
    name = r.name;
    eq(r.before.sort(), [...on].sort(), where + ': what is going on');
    eq(r.left, 1, where + ': one of two potions drunk');
    eq(r.written, [[name], 1], where + ': written down in that step, the potion too');
    eq(r.still, [0, true], where + ': nothing brings them back');
    storage = { skyhold: await game.evaluate(() => localStorage.getItem('skyhold')) };
    // The app closed in that very step.
    await withGame(start({ skyhold: r.kept }), async cut => {
      await cut.evaluate(`() => { ${tools} }`);
      const roll = await cut.evaluate(
        name => [
          S.fallen.map(f => f.n),
          allC().some(c => c.name === name),
          allC().length,
          'slain' in S,
          R ? going().concat(R.units.some(u => u.dead) ? ['dead'] : []) : 'no battle',
        ],
        name,
      );
      // (A dungeon break that was not beaten begins again, for those who live.)
      const now = kind === 'defence' ? [] : 'no battle';
      eq(roll, [[name], false, 5, false, now], where + ': closed then, and opened again');
    });
    first = await game.evaluate(secs => nextBattle(secs), 25);
  });
  await sameAsNew(first, storage, where);
}

const DARK = ['risen', 'ground', 'laid Snare', 'mute', 'debuff Slow,Silence', 'wind', 'drunk 3'],
  LOUD = [
    'spin',
    'leech',
    'grit',
    'heal',
    'hots',
    'shield',
    'buff Fury',
    'laid War Banner',
    'drunk 3',
  ],
  FAR = ['ground', 'pinned', 'heal', 'hots', 'wind', 'drunk 3'];
// Each of the party in turn falls in the goblin town (where they can be called together), and the
// first of them at the town's gate.
const each = (team, on) => async () => {
  for (const dies of [0, 1, 2]) await falls('town', team, dies, [...on, 'gather']);
  await falls('defence', team, 0, on);
};

module.exports = {
  'a death amid the risen, a snare, a Silence, a Second Wind and a Gather leaves nothing behind':
    each(['tank', 'necromancer', 'sabotager'], DARK),
  'a death amid a whirl, stolen life, a banner, shields and a heal on its way leaves nothing behind':
    each(['healer', 'brawler', 'enhancer'], LOUD),
  'a death amid falling arrows, with a long heal under way for them, leaves nothing behind': each(
    ['tank', 'archer', 'healer'],
    FAR,
  ),
  'a death in the Mist is buried in that step; the trip goes on without them, also reopened, and leaves nothing':
    async () => {
      for (const [team, dies] of [
        [['tank', 'necromancer', 'sabotager'], 1],
        [['healer', 'brawler', 'enhancer'], 1],
        [['tank', 'archer', 'healer'], 0],
      ]) {
        const where = `${team.join(' ')}, the ${team[dies]} falls`;
        let first, storage;
        // Twelve seconds more of the trip: who lies there, and who was buried.
        const goesOn = `name => {
          let u, still = [];
          withBattle(trip(), () => {
            u = R.units.find(u => u.name === name);
            for (let i = 0; i < 12; i++) { step(1); still.push(u.hp, u.dead); }
          });
          return [[...new Set(still)], S.fallen.map(f => f.n), S.trip.team.length,
            allC().some(c => c.name === name)];
        }`;
        await withGame(start(), async game => {
          await game.evaluate(`() => { ${tools} }`);
          const r = await game.evaluate(
            ([team, dies]) => {
              seedDice(6);
              mess('mist', team, dies);
              const u = R.units[dies],
                before = going();
              raidHurtUnit(u, 1e9, R.gobs[0], '');
              raidStep(0.05);
              const at = storedNow();
              return {
                name: u.name,
                before,
                kept: localStorage.getItem('skyhold'),
                written: [
                  at.fallen.map(f => f.n),
                  at.trip.team.length,
                  at.champs.concat(at.bench).some(c => c.name === u.name),
                ],
              };
            },
            [team, dies],
          );
          ok(r.before.length > 5, where + ': too little going on: ' + r.before);
          eq(r.written, [[r.name], 2, false], where + ': buried in that step');
          const gone = [[0, true], [r.name], 2, false];
          eq(await game.evaluate(goesOn, r.name), gone, where + ': the trip goes on');
          await withGame(start({ skyhold: r.kept }), async cut => {
            await cut.evaluate(`() => { ${tools} }`);
            eq(await cut.evaluate(goesOn, r.name), gone, where + ': closed then, and opened again');
          });
          const home = await game.evaluate(() => {
            raidFinish(true);
            raidForget();
            return [S.fallen.length, S.tripReport.fallen, S.tripReport.home.length, 'trip' in S];
          });
          eq(home, [1, [r.name], 2, false], where + ': home without them, and buried once');
          storage = { skyhold: await game.evaluate(() => localStorage.getItem('skyhold')) };
          first = await game.evaluate(secs => nextBattle(secs), 25);
        });
        await sameAsNew(first, storage, where);
      }
    },
  'a fall in the opening’s street is written down in that step, and leaves nothing behind':
    async () => {
      let first, storage;
      await withGame(start(), async game => {
        await game.evaluate(`() => { ${tools} }`);
        const r = await game.evaluate(() => {
          seedDice(9);
          openingStep();
          openingChoose();
          openingTake(1);
          openingOn();
          startStreet();
          const you = R.units[0];
          step(2);
          const before = [R.mode, R.clones.length > 0, R.beyond.length > 0];
          raidHurtUnit(you, 1e9, R.gobs[0], '');
          raidStep(0.05);
          const at = storedNow(),
            over = R.over;
          raidForget();
          return {
            before,
            over,
            name: you.name,
            fallen: at.fallen.map(f => f.n),
            alive: at.champs.concat(at.bench).map(c => c.name),
            slain: 'slain' in at,
          };
        });
        eq(r.before, ['street', true, true], 'the street, its guards and the fight beyond');
        eq([r.over, r.fallen, r.slain], [true, [r.name], false], 'buried in that step');
        eq([r.alive.length, r.alive.includes(r.name)], [4, false], 'and the other four are there');
        storage = { skyhold: await game.evaluate(() => localStorage.getItem('skyhold')) };
        first = await game.evaluate(secs => nextBattle(secs), 25);
      });
      await sameAsNew(first, storage, 'the street');
    },
};
