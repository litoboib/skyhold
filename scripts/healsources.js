// Where health comes back from in the goblin town (level 1), counted blow by blow: a healer's
// spells, potions, a champion's own skill (Second Wind, Blood Thirst), worn gear of renewal, and
// resting out of combat. The computer leads (nobody steers, nobody sits down to rest).
// docs/proposals/HEALING_SOURCES.md says what came of it. Not a test: it prints a table.
// Every party has the same dice. All amounts are in health bars: 1.00 is one champion from empty to full.
// Usage: node scripts/healsources.js              100 battles a row (about ten minutes)
//        node scripts/healsources.js 20 only=healer+Mage   fewer battles, only parties with both
// JOBS=2 (the default) battles are played at a time.
const fs = require('fs'),
  path = require('path'),
  { openGame } = require('../tests/rules/lib');

const args = process.argv.slice(2),
  opt = (k, d) => (args.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1) || d,
  N = Number(args.find(a => /^\d+$/.test(a)) || 100),
  CHUNK = 20, // battles to one game, each game with its own dice
  // Which line of js/selfheal.js gives health back: Second Wind's, or the worn gear's.
  SELF = fs.readFileSync(path.join(__dirname, '../js/selfheal.js'), 'utf8').split('\n'),
  line = word => 1 + SELF.findIndex(l => l.includes('regain(') && l.includes(word)),
  LINES = { wind: line('w.pow'), gear: line('.regen') };
if (!LINES.wind || !LINES.gear) throw new Error('js/selfheal.js has changed: see LINES');
// What a party brings besides its three: s the skills (the tank's Second Wind, Blood Thirst for a
// Brawler or an Assassin), g a ring and a pendant of renewal of power 5 each, p five Regular
// healing potions between them. '-' nothing of it.
const ROWS = [
  ['tank', 'healer', 'Mage', '-'],
  ['tank', 'healer', 'Mage', 's'],
  ['tank', 'healer', 'Mage', 'g'],
  ['tank', 'healer', 'Mage', 'p'],
  ['tank', 'healer', 'Mage', 'sgp'],
  ['tank', 'healer', 'Brawler', '-'],
  ['tank', 'healer', 'Brawler', 'sgp'],
  ['tank', 'healer', 'Archer', 'sgp'],
  ['tank', 'Archer', 'Mage', '-'],
  ['tank', 'Archer', 'Mage', 's'],
  ['tank', 'Archer', 'Mage', 'g'],
  ['tank', 'Archer', 'Mage', 'p'],
  ['tank', 'Archer', 'Mage', 'sgp'],
  ['tank', 'Assassin', 'Brawler', '-'],
  ['tank', 'Assassin', 'Brawler', 's'],
  ['tank', 'Assassin', 'Brawler', 'g'],
  ['tank', 'Assassin', 'Brawler', 'p'],
  ['tank', 'Assassin', 'Brawler', 'sgp'],
].map(r => ({ who: r.slice(0, 3), kit: r[3] }));

/** One battle, in the game. @param {[string[], string, { wind: number, gear: number }]} a */
const battle = ([who, kit, lines]) => {
  S.champs = who.map(id => {
    const role = id === 'tank' || id === 'healer' ? id : 'damage',
      c = { name: newName(), role, star: 1, tier: 1, v: 1 };
    if (role === 'damage') c.cls = id;
    addCls(c);
    ensureInv(c);
    setFloor(c, 0);
    // (Drawn again until the skills are not Blood Thirst, which only `s` brings.)
    for (let i = 0; i < 50 && c.dskills?.includes('thirst'); i++) {
      delete c.dskills;
      addCls(c);
    }
    if (role === 'tank') c.tskills = kit.includes('s') ? ['wind'] : [];
    if (kit.includes('s') && (id === 'Brawler' || id === 'Assassin'))
      c.dskills[c.dskills.length - 1] = 'thirst';
    if (kit.includes('g')) {
      c.eq.ring2 = { k: 'ring', b: 'ring_renewal', p: 5, n: 'Ring of renewal' };
      c.eq.necklace = { k: 'necklace', b: 'pendant_renewal', p: 5, n: 'Pendant of renewal' };
    }
    return Object.assign(c, { rs: 60, hap: 60 });
  });
  if (kit.includes('p')) S.champs.forEach((c, i) => (c.inv[0] = { k: 'potion', q: i < 2 ? 2 : 1 }));
  S.bench = [];
  S.unlocked = 1;
  S.started = true;
  RUN.busy = false;
  window.skyAuto = true;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  // Every gain of health is put down to whoever gave it, by where in the game it was given.
  const got = { healer: 0, potion: 0, skill: 0, gear: 0, rest: 0, restFight: 0, lost: 0, manaFight: 0 }; // prettier-ignore
  const awake = () => R.gobs.some(g => g.aggro && !g.dead);
  for (const u of R.units) {
    let hp = u.hp;
    Object.defineProperty(u, 'hp', {
      get: () => hp,
      set: v => {
        const d = (v - hp) / u.max;
        hp = v;
        if (d < 0) return void (got.lost -= d);
        if (!(d > 0)) return;
        const st = String(new Error().stack);
        // (One who falls is set from below nothing to nothing: that much was never theirs to lose.)
        if (st.includes('raidFall')) return void (got.lost -= d);
        const from = st.includes('raidHealUnit')
          ? 'healer'
          : st.includes('raidUseItem')
            ? 'potion'
            : st.includes('leechHit') || st.includes(`selfheal.js:${lines.wind}:`)
              ? 'skill'
              : st.includes(`selfheal.js:${lines.gear}:`)
                ? 'gear'
                : st.includes('calmStep')
                  ? awake()
                    ? 'restFight'
                    : 'rest'
                  : '';
        if (!from) throw new Error('health from nowhere known: ' + st);
        got[from] += d;
      },
    });
  }
  let steps = 0,
    fights = 0,
    was = false;
  while (!R.over && steps < 36000) {
    const mp = R.units.map(u => u.mp);
    raidStep(0.05);
    // Mana that came back by itself while a monster was awake (casting only takes it; no tonic here).
    if (awake()) R.units.forEach((u, i) => (got.manaFight += Math.max(0, u.mp - mp[i])));
    if (awake() && !was) fights++;
    was = awake();
    steps++;
  }
  const out = {
    ...got,
    fights,
    mins: (steps * 0.05) / 60,
    won: +!!R.won,
    fell: R.units.filter(u => u.dead).length,
  };
  raidForget();
  return out;
};

const only = opt('only', ''),
  todo = ROWS.filter(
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
        game = await openGame({ seed: 'heal' + i });
      row.got ||= [];
      for (let k = 0; k < n; k++)
        row.got.push(await game.evaluate(battle, [row.who, row.kit, LINES]));
      const wrong = await game.close();
      if (wrong.length) throw new Error(row.who + ': ' + wrong[0]);
      if (row.got.length < N) continue;
      const each = k => row.got.reduce((a, r) => a + r[k], 0) / N,
        f = k => each(k).toFixed(2);
      console.log(
        `| ${row.who.slice(1).join(' + ')} | ${row.kit} | ${Math.round(100 * each('won'))}% | ${f('fell')} | ${each('fights').toFixed(1)} | ${each('mins').toFixed(1)} | ${f('lost')} | ${f('healer')} | ${f('potion')} | ${f('skill')} | ${f('gear')} | ${f('rest')} | ${f('restFight')} | ${each('manaFight').toFixed(0)} |`,
      );
    }
  };
  console.log(
    '| With the tank | Brings | Won | Fell | Fights | Minutes | Health lost | Healer | Potions | Own skill | Worn gear | Rest, nothing awake | Rest, something awake | Mana back, something awake |',
  );
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || 2 }, work));
})();
