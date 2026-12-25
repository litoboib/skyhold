// Which parties of three can win the goblin town (level 1): a tank with a healer and one fighter, or
// with every pair of fighters and no healer. A person who looks out leads them
// (scripts/balanceplayer.js); docs/proposals/PARTY_BALANCE.md says what came of it.
// Not a test: it prints a table. Every party has the same dice.
// Usage: node scripts/parties.js                 200 battles a row, 1★ and 2★ (over an hour)
//        node scripts/parties.js 40 star=1       40 battles a row, only 1★
//        node scripts/parties.js 40 only=Mage,healer+Archer   only parties with a Mage, or with both of those
//        node scripts/parties.js 40 kit=new      only that kit (KITS)
//        node scripts/parties.js 40 set='RAID.heroDmg=1.1'   with one number changed, for this run only
//        node scripts/parties.js 40 game=<dir>   the game in another folder
// JOBS=2 (the default) battles are played at a time.
const path = require('path');

const args = process.argv.slice(2),
  opt = (k, d) => (args.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1) || d,
  N = Number(args.find(a => /^\d+$/.test(a)) || 200),
  GAME = path.resolve(opt('game', path.join(__dirname, '..'))),
  CHUNK = 20, // battles to one game, each game with its own dice
  FIGHTERS = ['Archer', 'Assassin', 'Brawler', 'Mage', 'Necromancer'];
// What they bring. plain: as summoned, with one of their class's older skills. new: the tank has
// Second Wind, the Brawler and the Assassin Blood Thirst, and each two pieces of renewal of power 5.
// potions: plain, with five Regular healing potions between them.
const KITS = ['plain', 'new', 'potions'];
const { openGame } = require(path.join(GAME, 'tests/rules/lib')),
  /** @type {{ battle: Function, person?: Function }} */
  { battle, person } = require(path.join(GAME, 'scripts/balanceplayer'));
// The battle without a page round it, saying too how much health was left and who fell.
const fight = `(arg => {
  const byId = () => ({}), UI = {};
  const r = (${battle
    .toString()
    .replace(
      'const out = {',
      'const out = { left: R.units.reduce((a, u) => a + Math.max(0, u.hp) / u.max, 0) / R.units.length, fell: R.units.map(u => +u.dead), drunk: Object.values(R.used || {}).reduce((a, n) => a + n, 0),',
    )})(arg);
  return r;
})`;
/** @param {[string[], number, string, string]} a */
const setOut = ([who, star, kit, set]) => {
  if (set) (0, eval)(set);
  S.champs = who.map(id => {
    const role = id === 'tank' || id === 'healer' ? id : 'damage',
      c = { name: newName(), role, star, tier: 1, v: 1 };
    if (role === 'damage') c.cls = id;
    addCls(c);
    ensureInv(c);
    setFloor(c, 0);
    // (Drawn again until the skills are not the new one, which only the kit `new` brings.)
    for (let i = 0; i < 50 && c.dskills?.includes('thirst'); i++) {
      delete c.dskills;
      addCls(c);
    }
    if (role === 'tank') c.tskills = kit === 'new' ? ['wind'] : [];
    if (kit === 'new') {
      if (id === 'Brawler' || id === 'Assassin') c.dskills[c.dskills.length - 1] = 'thirst';
      c.eq.ring2 = { k: 'ring', b: 'ring_renewal', p: 5, n: 'Ring of renewal' };
      c.eq.necklace = { k: 'necklace', b: 'pendant_renewal', p: 5, n: 'Pendant of renewal' };
    }
    return Object.assign(c, { rs: 60, hap: 60 });
  });
  if (kit === 'potions') S.champs.forEach((c, i) => (c.inv[0] = { k: 'potion', q: i < 2 ? 2 : 1 }));
  S.bench = [];
  S.unlocked = 1;
  S.started = true;
};

const rows = [];
for (const star of opt('star', '1,2').split(',').map(Number))
  for (const kit of opt('kit', KITS.join()).split(',')) {
    for (const f of FIGHTERS) rows.push({ star, kit, who: ['tank', 'healer', f] });
    FIGHTERS.forEach((a, i) =>
      FIGHTERS.slice(i + 1).forEach(b => rows.push({ star, kit, who: ['tank', a, b] })),
    );
  }
const only = opt('only', ''),
  todo = rows.filter(
    r => !only || only.split(',').some(p => p.split('+').every(w => r.who.includes(w))),
  ),
  jobs = todo.flatMap(row =>
    Array.from({ length: Math.ceil(N / CHUNK) }, (_, i) => ({
      row,
      i,
      n: Math.min(CHUNK, N - i * CHUNK),
    })),
  );
(async () => {
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      const { row, i, n } = job,
        game = await openGame({ seed: 'party' + i }),
        out = [];
      if (person) await game.evaluate(person);
      for (let k = 0; k < n; k++) {
        await game.evaluate(setOut, [row.who, row.star, row.kit, k ? '' : opt('set', '')]);
        out.push(await game.evaluate(`arg => (${fight})(arg)`, [1, 'person']));
      }
      const wrong = await game.close();
      if (wrong.length) throw new Error(row.who + ': ' + wrong[0]);
      row.got = (row.got || []).concat(out);
      if (row.got.length < N) continue;
      const each = f => row.got.reduce((a, r) => a + f(r), 0) / N,
        pc = f => Math.round(100 * each(f)) + '%';
      console.log(
        `| ${row.star}★ | ${row.kit} | ${row.who.slice(1).join(' + ')} | ${pc(r => +r.won)} | ${pc(r => +(r.won && !r.deaths))} | ${each(r => r.deaths).toFixed(2)} | ${pc(r => r.left)} | ${[0, 1, 2].map(i => pc(r => r.fell[i])).join(' ')} | ${each(r => r.drunk).toFixed(1)} |`,
      );
    }
  };
  console.log(
    '| Stars | Kit | With the tank | Won | Nobody lost | Deaths | Health left | Who fell | Drunk |',
  );
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || 2 }, work));
})();
