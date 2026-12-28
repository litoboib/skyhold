// A monster's own loot table (`loot` in js/monsters.js): what it alone may leave as it falls
// (ownLoot in js/raidhits.js). The goblin knight's shield, the owner's word of 27 December 2026.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

/** Runs body in a goblin town battle with a knight in it: `knight`, and hit(g) fells it. */
const inTown = body => `() => {
  (${party})(1, 1);
  startDungeon(1);
  const knight = Object.assign(R.gobs[0], { k: 'goblin_knight' }), L = R.lead,
    hit = g => { g.hp = 1; raidHurtGob(g, 50, L, 'burst'); },
    own = it => it.b === 'goblin_shield',
    line = MONSTER.goblin_knight?.loot?.[0];
  ${body}
}`;

module.exports = {
  'every line of a monster’s own loot table names gear there is, with a fair chance': () =>
    withGame({ seed: 'loot' }, async game => {
      const r = await game.evaluate(() => {
        const rows = Object.values(MONSTER).flatMap(k => k.loot || []);
        return {
          rows,
          good: rows.every(l => (BASES[l.b] || SETS[l.set]) && l.p > 0 && l.p <= 1),
          // Nothing else pays a type that is won from its bearer.
          other: Array.from({ length: 4000 }, () => newItem(1)).filter(
            it => BASES[it.b]?.drop === 0,
          ).length,
        };
      });
      ok(r.good && r.rows.length, 'lines: ' + JSON.stringify(r.rows));
      eq(r.other, 0, 'nothing of theirs from anywhere else');
    }),

  'a goblin knight leaves his shield about once in twenty, and it is as strong as other loot': () =>
    withGame({ seed: 'loot' }, async game => {
      const r = await game.evaluate(
        inTown(`
        let n = 0;
        for (let i = 0; i < 4000; i++) { knight.dead = false; hit(knight); }
        const all = R.gear || [], got = all.filter(own);
        const plain = Array.from({ length: 4000 }, () => newItem(1).p);
        return { p: got.length / 4000, all: all.every(i => own(i) || i.b === 'goblin_sword'), pow: [Math.min(...got.map(i => i.p)), Math.max(...got.map(i => i.p))],
          plain: [Math.min(...plain), Math.max(...plain)], name: gradeName(got[0]) };`),
      );
      ok(Math.abs(r.p - 0.05) < 0.015, 'share ' + r.p);
      ok(r.all, 'only his shield and his sword');
      eq(r.pow, r.plain, 'the same power as other gear of the level');
      ok(/Goblin knight’s shield$/.test(r.name), r.name);
    }),

  'the shield is the party’s once the battle is won, once, and not if it is lost': () =>
    withGame({ seed: 'loot' }, async game => {
      const play = win =>
        game.evaluate(
          inTown(`
          line.p = 1;
          S.stash = [];
          hit(knight);
          const before = S.stash.filter(own).length, waits = R.gear.length;
          if (${win}) R.gobs.forEach(g => (g.dead = true));
          else R.units.forEach(u => Object.assign(u, { hp: 0, dead: true }));
          raidFinish(${win});

          return { before, waits, after: S.stash.filter(own).length, said: R.result.includes('Goblin knight’s shield'),
            tank: canUse({ role: 'tank' }, 'shield'), mage: canUse({ role: 'damage', cls: 'Mage' }, 'shield') };`),
        );
      const won = await play(true);
      eq([won.before, won.waits, won.after, won.said], [0, 1, 1, true], 'won');
      eq([won.tank, won.mage], [true, false], 'who can hold it');
      const lost = await play(false);
      eq([lost.before, lost.after, lost.said], [0, 0, false], 'lost');
    }),

  // (Found by Codex's bug hunt, 28 December 2026: the words promised it, the save had gone before it.)
  'the bonus the words of a won battle promise is in the save at once': () =>
    withGame({ seed: 'loot' }, async game => {
      const r = await game.evaluate(`() => {
        BAG.drop = 1;
        const out = [];
        for (let i = 0; i < 12; i++) {
          (${party})(1, 1);
          startDungeon(1);
          R.gobs.forEach(g => (g.dead = true));
          const had = JSON.stringify([S.stash, S.res]);
          raidFinish(true);
          const kept = JSON.parse(localStorage.getItem('skyhold')),
            now = JSON.stringify([S.stash, S.res]);
          out.push({ paid: now !== had, kept: JSON.stringify([kept.stash, kept.res]) === now });
        }
        return out;
      }`);
      ok(
        r.every(o => o.paid && o.kept),
        JSON.stringify(r),
      );
    }),

  'in the Mist it goes into the packs when there is room; a town’s defense pays none': () =>
    withGame({ seed: 'loot' }, async game => {
      const r = await game.evaluate(`() => {
        (${party})(1, 1);
        S.res.food = S.res.wood = 500;
        startDungeon(1, true);
        MONSTER.goblin_knight.loot = [{ b: 'goblin_shield', p: 1 }];
        const L = R.lead, shields = () => R.mist.gear.filter(i => i.b === 'goblin_shield').length;
        const fell = g => { Object.assign(g, { k: 'goblin_knight', hp: 1 }); raidHurtGob(g, 50, L, 'burst'); };
        fell(R.gobs[0]);
        const packed = shields();
        for (let i = 1; i < R.gobs.length && loadInfo(R).free >= 1; i++) fell(R.gobs[i]);
        const load = loadInfo(R);
        const over = load.free < 0;
        R.mist = undefined; R.mode = 'defense'; R.gear = undefined;
        const g = R.gobs.find(g => !g.dead) || Object.assign(R.gobs[0], { dead: false });
        fell(g);
        return { packed, over, defense: (R.gear || []).length };
      }`);
      eq(r, { packed: 1, over: false, defense: 0 }, 'packs and defense');
    }),

  'the goblin town leaves about four pieces: two of the warchief’s, one of the troll’s, the rest seldom':
    () =>
      withGame({ seed: 'loot' }, async game => {
        const r = await game.evaluate(`() => {
        let sum = 0, least = 99;
        const sets = {};
        const chief = [], troll = [], N = 300;
        for (let i = 0; i < N; i++) {
          (${party})(1, 1);
          startDungeon(1);
          for (const g of [...R.gobs]) {
            const had = (R.gear || []).length;
            g.hp = 1;
            raidHurtGob(g, 50, R.lead, 'burst');
            const n = (R.gear || []).length - had;
            if (g.k === 'goblin_warchief') chief.push(n);
            if (g.k === 'granary_troll') troll.push(n);
          }
          sum += R.gear.length;
          least = Math.min(least, R.gear.length);
          for (const id in SETS) sets[id] = (sets[id] || 0) + R.gear.filter(i => SETS[id].pieces.includes(i.b)).length / N;
          RUN.busy = false;
        }
        // One the horn called has nothing, however lucky.
        startDungeon(1);
        MONSTER.goblin.loot = [{ b: 'goblin_dagger', p: 1 }];
        const c = Object.assign(R.gobs[0], { k: 'goblin', called: true, hp: 1 });
        raidHurtGob(c, 50, R.lead, 'burst');
        return { sets, each: sum / N, least, chief: Math.min(...chief), troll: [Math.min(...troll), Math.max(...troll)], called: (R.gear || []).length };
      }`);
        // Pieces of each set a battle: three different ones take some eight wins, all five about twenty.
        for (const id in r.sets)
          ok(r.sets[id] > 0.35 && r.sets[id] < 1, id + ' set pieces a battle: ' + r.sets[id]);
        ok(r.each > 3.9 && r.each < 4.7, 'pieces a battle: ' + r.each);
        eq(
          [r.least, r.chief, r.troll, r.called],
          [3, 2, [1, 1], 0],
          'sure pieces; none from the called',
        );
      }),
};
