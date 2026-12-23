// The fallen never return (js/burial.js): every way to die, and the app closed in the middle of a
// battle. docs/proposals/DEATH_RECORD.md says what each case is there for.
const { withGame, ok, eq } = require('./lib');

const KEYS = ['skyhold', 'skyhold-good'];
// The app closed at this moment: what the phone has kept.
const closed = game =>
  game.evaluate(
    keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)]).filter(e => e[1])),
    KEYS,
  );
// Who lives and who has fallen, by name.
const roll = () => ({
  living: allC()
    .map(c => c.name)
    .sort(),
  fallen: (S.fallen || []).map(f => f.n),
});
// A battle under way ('town' the goblin town, 'defence' a dungeon break) in which the first of
// the party has just been struck down.
const oneDown = kind => {
  window.skyAuto = true;
  if (kind === 'town') fight(1);
  else {
    S.breakQ = 1;
    maybeDefend();
  }
  for (let i = 0; i < 20; i++) raidStep(0.05);
  const u = R.units[1];
  Object.assign(u.c, { inv: [{ k: 'potion', q: 1 }] });
  relAdd(u.name, S.champs[0].name, 80);
  u.saved = 1;
  raidHurtUnit(u, 1e9, R.gobs[0], '');
  raidStep(0.05);
  return { name: u.name, over: R.over, before: allC().map(c => c.name) };
};

module.exports = {
  'a champion who falls in a battle stays dead when the app is closed before its end': async () => {
    for (const kind of ['town', 'defence']) {
      let storage, name, before;
      await withGame({ seed: 'cut-' + kind }, async game => {
        await game.found(3);
        ({ name, before } = await game.evaluate(
          `kind => { const r = (${oneDown})(kind); return r; }`,
          kind,
        ));
        storage = await closed(game);
      });
      await withGame({ seed: 'again', storage }, async game => {
        const r = await game.evaluate(roll);
        eq(r.fallen, [name], kind + ': the fallen');
        eq(r.living, before.filter(n => n !== name).sort(), kind + ': the living');
        const more = await game.evaluate(name => {
          const mourner = allC().find(c => c.grief);
          return {
            grief: mourner?.grief.n,
            slain: 'slain' in S,
            honours: S.journal.honors.filter(h => h.name === name).length,
            fallen: S.fallen[0].town || 0,
            again: (S.breakQ || 0) > 0,
            win: [S.last || '', S.unlocked, S.liberated || 0, S.gear],
          };
        }, name);
        eq(more.grief, name, kind + ': their friend mourns');
        eq([more.slain, more.honours], [false, 1], kind + ': buried once');
        eq(more.win, ['', 1, 0, 0], kind + ': no level, no loot');
        eq(more.fallen, kind === 'defence' ? 1 : 0, kind + ': where they fell');
        storage = await closed(game);
      });
      // And again: nobody is buried twice.
      await withGame({ storage }, async game => {
        eq((await game.evaluate(roll)).fallen, [name], kind + ': the third time');
      });
    }
  },

  'who falls defending the town leaves their gear there, even if the app is closed': async () => {
    let storage;
    await withGame({ seed: 'gear' }, async game => {
      await game.found(3);
      await game.evaluate(oneDown, 'defence');
      storage = await closed(game);
    });
    await withGame({ storage }, async game => {
      const r = await game.evaluate(() => S.stash.filter(i => i.k === 'potion').length);
      ok(r > 0, 'their potion is not in the stash');
    });
  },

  'the end of a battle buries those who fell in it once, with nothing left over': () =>
    withGame({ seed: 'once' }, async game => {
      await game.found(3);
      for (const kind of ['town', 'defence']) {
        const r = await game.evaluate(
          `kind => {
            const was = (S.fallen || []).length, { name } = (${oneDown})(kind);
            const told = (S.slain || []).map(s => s.n), alive = allC().some(c => c.name === name);
            raidFinish(false, true);
            return [told[0] === name, alive, S.fallen.length - was, 'slain' in S,
              localStorage.getItem('skyhold') === JSON.stringify(S)];
          }`,
          kind,
        );
        eq(
          r,
          [true, true, 1, false, true],
          kind + ': told, still listed, buried once, cleared, saved',
        );
        await game.evaluate(() => {
          raidForget();
          RUN.busy = false;
          S.breakQ = 0;
        });
      }
    }),

  'die() ends a champion in the town: gone from it, remembered, mourned, their gear kept': () =>
    withGame({ seed: 'die' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        const c = S.champs[1],
          friend = S.champs[0];
        relAdd(c.name, friend.name, 80);
        const gear = worn(c).length,
          stash = S.stash.length;
        const lines = die(c, { L: 0 }),
          twice = die(c, { L: 0 });
        return {
          gone: !allC().includes(c),
          fallen: S.fallen.map(f => [f.n === c.name, f.L]),
          grief: friend.grief?.n === c.name,
          lines: lines.length,
          twice: twice.length,
          gear: S.stash.length - stash === gear && gear > 0,
          honours: S.journal.honors.length,
        };
      });
      eq(r, {
        gone: true,
        fallen: [[true, 0]],
        grief: true,
        lines: 1,
        twice: 0,
        gear: true,
        honours: 1,
      });
    }),

  'every death goes through js/burial.js: no other file writes the list of the fallen': () => {
    const fs = require('fs'),
      path = require('path'),
      dir = path.join(__dirname, '../../js');
    const bad = fs
      .readdirSync(dir)
      .filter(f => f.endsWith('.js') && f !== 'burial.js')
      .filter(f =>
        /\bS\.fallen\s*=[^=]|S\.fallen\.(push|unshift|splice)|\brecordLoss\(c\);/.test(
          fs.readFileSync(path.join(dir, f), 'utf8'),
        ),
      );
    eq(bad, [], 'files that bury the dead themselves');
  },
};
