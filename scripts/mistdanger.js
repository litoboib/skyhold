// Who comes home from a first trip into the Mist, and what kills those who do not: whole trips, played
// by the rules alone (no browser), with nobody steering, no kits and no potions
// (docs/proposals/MIST_DANGER.md). It changes nothing in the game.
//   node --no-warnings scripts/mistdanger.js 8                 8 trips of every party
//   node --no-warnings scripts/mistdanger.js 8 Assassin,tank,healer    only this party
//   ... --stars=1             the main character has 1 star instead of 4
//   ... --from=100            other dice: trips 100, 101...
//   ... --goblins             the same parties in the goblin town instead, 1 fight a trip (seconds),
//                             marching from camp to camp as in `npm run balance`
//   ... --far=half            how far out they are told to go: near, half or far (js/findkinds.js)
//   ... --answer=careful      who answers when they ask: careful or greedy (scripts/mistplayers.js);
//                             without it nobody does, and they walk on after a while
//   ... --out=file.json       keeps every trip, with how each one fell
// The party's name is main character first, then the two companions (always 1 star). The same number
// has the same dice, so two versions of the game can be compared on the same trips, though a trip
// soon goes its own way once something differs. A trip takes about half a minute; four are played at a time.
const fs = require('fs'),
  { openGame } = require('../tests/rules/lib'),
  PLAYERS = require('./mistplayers');

const PARTIES = [
  'tank,healer,Mage',
  'tank,healer,Assassin',
  'tank,Assassin,Archer',
  'healer,Archer,Mage',
  'healer,tank,Assassin',
  'healer,tank,Mage',
  'Assassin,healer,Archer',
  'Assassin,tank,healer',
  'Assassin,tank,Archer',
  'Archer,tank,healer',
  'Archer,healer,Assassin',
  'Archer,tank,Assassin',
  'Mage,tank,healer',
  'Mage,healer,Assassin',
  'Mage,tank,Assassin',
];

// ---------- inside the game ----------
// The trip begins: the main character and two of 1 star, as after the opening of a new town.
const begin = ({ kinds, stars, goblins, far, player }) => {
  const now = Date.now();
  Date.now = () => now;
  TRIP.save.calm = TRIP.save.fight = 1e9; // (nothing here is ever loaded again)
  S.champs = kinds.map((k, i) => {
    const c = ['tank', 'healer'].includes(k) ? { role: k } : { role: 'damage', cls: k };
    Object.assign(c, {
      name: newName(),
      star: i ? 1 : stars,
      tier: i ? tierRoll() : 2,
      v: i ? vr() : 1,
    });
    if (k === 'Mage') c.el = pick(ELS);
    addCls(c);
    ensureInv(c);
    return c;
  });
  S.bench = [];
  S.walker = S.heroName = S.champs[0].name;
  S.res.food = S.res.wood = 200;
  if (goblins) {
    window.skyAuto = true;
    startDungeon(1);
    const r = R;
    for (let s = 0; s < 36000 && !r.over; s++) raidStep(0.05);
    const up = r.units.filter(u => !u.dead).length;
    return { home: r.won ? up : 0, main: !r.units[0].dead, crystals: 0, fell: [] };
  }
  startDungeon(1, { far });
  tripLeave();
  const r = trip();
  if (r.auto) throw new Error('the party would only march from camp to camp (window.skyAuto)');
  // (Told by name, since a game without "how far out" would only ignore it.)
  if (far !== 'far' && globalThis.howFar?.(r) !== far)
    throw new Error('they cannot be told: ' + far);
  if (player && !globalThis.askView) throw new Error('nobody asks anything in this game');
  const answers = player && (0, eval)(`(${player})`);
  // (What the guild's warning says of them, where the game has one.)
  const odds = globalThis.tripOdds ? globalThis.tripOdds(S.champs, far).p : null;
  globalThis.look = { r, fight: null, fights: [], fell: [], asked: {}, answers, odds };
};
// A stretch of the trip. Notes each fight as it begins and each champion as they fall.
const further = () => {
  const L = globalThis.look,
    { r } = L,
    m = r.mist,
    pct = n => Math.round(n * 100),
    zone = o => band(r.map, o) + 1,
    awake = () => r.gobs.filter(g => g.aggro && !g.dead),
    state = () =>
      r.units.map(u => ({
        k: u.c.cls || u.c.role,
        hp: u.dead ? 0 : pct(u.hp / u.max),
        mp: pct(u.mp / u.mmax),
      }));
  withBattle(r, () => {
    for (let s = 0; s < 30000 && !r.over; s++) {
      const was = awake(),
        doing = m.sleepUntil ? 'sleep' : m.doing,
        up = r.units.filter(u => !u.dead);
      raidStep(TRIP.step);
      if (L.answers && m.ask && !awake().length) {
        const v = globalThis.askView(r),
          a = v && L.answers(v);
        if (v && globalThis.askChoose(r, a)) {
          const k = v.kind + ' ' + a;
          L.asked[k] = (L.asked[k] || 0) + 1;
        }
      }
      const now = awake();
      if (now.length && !was.length)
        L.fight = {
          at: r.t,
          zone: zone(r.lead),
          doing,
          goal: doing === 'hunt' || doing === 'scout' || doing === 'gather' ? doing : '',
          ambush: now.some(g => g.hunting),
          start: state(),
          woke: new Set(),
        };
      const F = L.fight;
      if (F) for (const g of now) F.woke.add(g);
      for (const u of up)
        if (u.dead) {
          const healer = r.units.find(o => o.beh === 'healer'),
            foes = [...(F?.woke || [])];
          L.fell.push({
            who: u.c.cls || u.c.role,
            main: u === r.units[0],
            by: u.foe || 'hunger',
            hour: hoursOut(r),
            into: F ? r.t - F.at : 0,
            zone: F ? F.zone : zone(u),
            doing: F?.doing,
            ambush: !!F?.ambush,
            start: F?.start,
            now: state(),
            foes: foes.length,
            packs: new Set(foes.map(g => g.camp + '|' + g.pack)).size,
            boss: foes.some(g => g.boss),
            slain: foes.filter(g => g.dead).length,
            left: r.units.filter(o => !o.dead).length,
            healerMana: healer && !healer.dead ? Math.round(healer.mp) : null,
            healerFar: healer && !healer.dead ? Math.round(rdist(healer, u)) : null,
          });
        }
      if (!now.length && F) {
        L.fights.push([F.zone, F.woke.size, [...F.woke].some(g => g.boss), r.t - F.at]);
        L.fight = null;
      }
    }
  });
  if (!r.over) return null;
  return {
    home: r.units.filter(u => !u.dead).length,
    main: !r.units[0].dead,
    crystals: r.won ? m.crystals : 0,
    fights: L.fights.length,
    kills: r.killed,
    bosses: r.gobs.filter(g => g.boss && g.dead).length,
    boxes: r.won ? (m.boxes || []).length : 0,
    asked: L.asked,
    odds: L.odds,
    fell: L.fell,
  };
};

// ---------- the report ----------
const args = process.argv.slice(2),
  opt = (k, or) => (args.find(a => a.startsWith(`--${k}=`)) || `--${k}=${or}`).split('=')[1],
  n = +(args.find(a => /^\d+$/.test(a)) || 8),
  from = +opt('from', 0),
  stars = +opt('stars', 4),
  goblins = args.includes('--goblins'),
  far = opt('far', 'far'),
  answer = opt('answer', ''),
  parties = args.filter(a => a.includes(',') && !a.startsWith('--')),
  list = parties.length ? parties : PARTIES,
  jobs = Array.from({ length: n }, (_, i) => list.map(p => ({ p, i: from + i }))).flat(),
  /** @type {any[]} */
  got = [];

if (!['near', 'half', 'far'].includes(far) || (answer && !(answer in PLAYERS)))
  throw new Error(`Not known: --far=${far} --answer=${answer}`);

async function one({ p, i }) {
  const game = await openGame({ seed: `danger ${p} ${i}` });
  try {
    await game.found(0);
    const fought = await game.evaluate(begin, {
      kinds: p.split(','),
      stars,
      goblins,
      far,
      player: answer && PLAYERS[answer].toString(),
    });
    if (fought) return { p, i, ...fought };
    for (;;) {
      const r = await game.evaluate(further);
      if (r) return { p, i, ...r };
    }
  } finally {
    await game.close();
  }
}
function table() {
  const row = (name, l) => {
    const back = l.filter(r => r.home),
      mean = (x, k) => Math.round(x.reduce((a, r) => a + r[k], 0) / (x.length || 1));
    return {
      party: name,
      trips: l.length,
      'all home': l.filter(r => r.home === 3).length,
      'some fell': l.filter(r => r.home && r.home < 3).length,
      'nobody home': l.length - back.length,
      'main fell': l.filter(r => !r.main).length,
      'crystals (home)': mean(back, 'crystals'),
      'crystals (all)': mean(l, 'crystals'),
    };
  };
  console.table([
    ...list.map(p =>
      row(
        p,
        got.filter(r => r.p === p),
      ),
    ),
    row('all', got),
  ]);
}
(async () => {
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < jobs.length) {
        got.push(await one(jobs[next++]));
        if (opt('out', '')) fs.writeFileSync(opt('out', ''), JSON.stringify(got));
      }
    }),
  );
  console.log(
    `${goblins ? 'The goblin town' : `The Mist, how far out: ${far}, answers: ${answer || 'nobody'}`}, main character ${stars} stars`,
  );
  table();
})();
