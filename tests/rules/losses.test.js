// What a loss leaves behind, and the ways the dead could still come back: by their name, as a
// legend, by an old copy of the town. (The burial itself is in death.test.js.)
const { withGame, ok, eq } = require('./lib');

module.exports = {
  'nobody new ever takes the name of someone who died, or of anyone else': () =>
    withGame({ seed: 'names' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        const dead = [S.champs[1], S.bench[0]].map(c => c.name);
        for (const n of dead)
          die(
            allC().find(c => c.name === n),
            { L: 0 },
          );
        save();
        // (Half as many as there are names to give: without the rule some would come twice.)
        const came = [];
        for (let i = 0; i < 200; i++) {
          const c = newcomer();
          if (!c.legend) came.push(c.name); // (a legend has one name: the next case)
          S.bench.length = 1; // (they need not all live here)
        }
        return { dead, came, living: S.champs.map(c => c.name) };
      });
      const all = [...r.dead, ...r.living, ...r.came];
      eq(
        r.came.filter(n => r.dead.includes(n)),
        [],
        'the names of the dead are theirs',
      );
      eq(
        all.filter((n, i) => all.indexOf(n) !== i),
        [],
        'every name is given once',
      );
    }),
  'a legend who fell is never called again': () =>
    withGame({ seed: 'legend' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        // The portal calls so many, one after another: gives the legends among them.
        const call = n => {
          const got = [];
          for (let i = 0; i < n; i++) {
            const c = newcomer();
            if (c.legend) got.push(c);
            else S.bench = S.bench.filter(x => x !== c);
          }
          return got;
        };
        // (She may have come already, with the town's first two: then nobody calls her twice.)
        const first = [...allC().filter(c => c.legend), ...call(800)],
          [her] = first;
        if (!her) return null;
        die(her, { L: 0 });
        save();
        return {
          first: first.length,
          grave: S.fallen.map(f => f.n).includes(her.name),
          again: call(800).length,
          lives: allC().some(c => c.name === her.name),
        };
      });
      eq(r, { first: 1, grave: true, again: 0, lives: false }, 'one legend, and one death');
    }),
  'with no room for a second copy of the town, no copy is left in which the dead live': () =>
    withGame({ seed: 'full' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        save();
        const name = S.champs[1].name,
          // Whether they live in each of the two copies; null when there is none.
          living = () =>
            ['skyhold', 'skyhold-good'].map(k => {
              const s = JSON.parse(localStorage.getItem(k) || 'null');
              return s && [...s.champs, ...s.bench].some(c => c.name === name);
            }),
          before = living(),
          // (A page's storage has its functions one step up.)
          box = Object.hasOwn(localStorage, 'setItem')
            ? localStorage
            : Object.getPrototypeOf(localStorage),
          set = box.setItem;
        box.setItem = function (k, v) {
          if (k === 'skyhold-good') throw Error('full');
          set.call(this, k, v);
        };
        die(S.champs[1], { L: 0 });
        const saved = save();
        box.setItem = set;
        return { before, saved, after: living() };
      });
      eq(r.before, [true, true], 'both copies had them');
      eq([r.saved, r.after[0]], [true, false], 'the town is saved with the death');
      ok(!r.after[1], 'the old copy still has them alive');
    }),
  'after a battle whoever is too afraid steps back to the reserve; the dead do not': () =>
    withGame({ seed: 'afraid' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        const [afraid, dead, brave] = S.champs,
          names = l => l.map(c => c.name).sort(),
          before = names(allC());
        S.rel = {}; // (nobody grieves, and nobody is a rival)
        afraid.rs = 15;
        brave.rs = 90;
        for (const c of S.bench) c.rs = 90;
        runResult(
          true,
          S.champs.map(c => ({ ...c, hp: c === dead ? 0 : 20 })),
          1,
        );
        return {
          party: names(S.champs),
          back: S.bench.filter(c => c.name === afraid.name).length,
          fallen: S.fallen.map(f => f.n),
          all: names(allC()),
          want: before.filter(n => n !== dead.name),
          brave: brave.name,
          dead: dead.name,
        };
      });
      eq(r.party, [r.brave], 'who still goes out');
      eq(r.back, 1, 'the frightened one waits in the reserve, once');
      eq([r.fallen, r.all], [[r.dead], r.want], 'one has died, and nobody else is gone');
    }),
  'a promise to eat with someone who died becomes a remembrance, and can still be kept': () =>
    withGame({ seed: 'promise' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const [a, b, c] = S.champs,
          meal = () => ({ kind: 'meal', goal: 'Share a meal with ' + b.name, who: b.name });
        resident(a).quest = meal();
        resident(c).quest = { ...meal(), done: true }; // (they ate together in time)
        die(b, { L: 0 });
        const after = [a, c].map(x => [x.life.quest.kind, x.life.quest.who === b.name]);
        progress(a, 'honor', b.name);
        return { after, asked: ambition(a).kind, kept: !!a.life.quest?.done };
      });
      eq(r.after[0], ['honor', true], 'to honour them instead');
      eq(r.after[1], ['meal', true], 'a promise already kept stays as it was');
      eq([r.asked, r.kept], ['honor', true], 'kept at the memorial');
    }),
  'one time in four some of what the fallen wore far away is found, each piece once': () =>
    withGame({ seed: 'found' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const out = { times: 0, wrong: 0, pieces: new Set() };
        for (let i = 0; i < 400; i++) {
          S.stash = [];
          const c = {
              name: 'Lost',
              eq: { main: newItem(1), chest: newItem(1) },
              inv: [newItem(1)],
            },
            all = worn(c),
            got = gearFound(c);
          if (got.length) out.times++;
          out.pieces.add(got.length);
          // Only what they had, no piece twice, and all of it in the stash.
          if (
            got.some(it => !all.includes(it)) ||
            new Set(got).size !== got.length ||
            S.stash.length !== got.length ||
            got.some(it => !S.stash.includes(it))
          )
            out.wrong++;
        }
        return { ...out, pieces: [...out.pieces].sort() };
      });
      ok(r.times > 65 && r.times < 135, 'about 100 of 400 leave something: ' + r.times);
      eq([r.pieces, r.wrong], [[0, 1, 2, 3], 0], 'from nothing to everything');
    }),
};
