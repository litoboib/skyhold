// Telling a damaged save from a good one (js/savecheck.js). Coming back to the page with one is in
// tests/recovery.test.js.
const { withGame, eq, ok } = require('./lib');

// ---------- a party out in the Mist ----------
// What the phone keeps.
const keeps = () =>
  Object.fromEntries(
    ['skyhold', 'skyhold-good', 'skyhold-deaths', 'skyhold-broken']
      .map(k => [k, localStorage.getItem(k)])
      .filter(([, v]) => v !== null),
  );
// Three champions of a town set out and are 25 seconds along, with loot. Gives what is kept then.
async function away() {
  let kept;
  await withGame({ seed: 'trip-guard' }, async game => {
    await game.found(2);
    kept = await game.evaluate(() => {
      S.res.food = 60;
      fight(1, true);
      R.t = 25;
      R.mist.crystals = 10;
      for (const u of R.units) u.hp = u.max = 1e6;
      // (On the built file the party goes on by itself between one opening and the next, and on
      // a slow machine it has time to slay something: nothing out there carries crystals.)
      for (const g of R.gobs) g.crystals = 0;
      // (And it stands still until what is kept has been read: once a monster is after someone,
      // the save names that traveller there first, and the cases below would damage another part.)
      R.speed = 0;
      if (S.trip.team.length !== 3 || !save()) throw Error('nobody set out');
      return null;
    });
    kept = await game.evaluate(keeps);
  });
  eq(kept.skyhold, kept['skyhold-good'], 'both copies are good');
  return kept;
}
// The town now: who lives, who fell, who is out (name, dead), what they carry, the food left.
const state = () => ({
  living: allC()
    .map(c => c.name)
    .sort(),
  fallen: (S.fallen || []).map(f => f.n),
  out: trip()?.units.map(u => [u.name, !!u.dead]) ?? null,
  team: S.trip?.team ?? null,
  crystals: trip()?.mist.crystals ?? 0,
  food: S.res.food,
  problem: saveProblem,
});
// Opens the game `times` times, each on what the one before had kept. Gives what it finds.
async function opens(kept, times = 1) {
  const seen = [];
  for (let i = 0; i < times; i++)
    await withGame({ storage: kept }, async game => {
      seen.push(await game.evaluate(state));
      kept = await game.evaluate(keeps);
    });
  return { seen, kept };
}
/** The saved text, changed. @param {string} raw @param {(s: any) => void} change */
const changed = (raw, change) => {
  const s = JSON.parse(raw);
  change(s);
  return JSON.stringify(s);
};
// The entry k of the packed trip, and one of its travellers.
const part = (v, k) => v.entries.find(e => e[0] === k),
  traveller = (s, i) => part(s.mistRun, 'units')[1].list[i];

module.exports = {
  'a trip is saved as a fight begins, every 2 seconds of it, and every 30 in peace': () =>
    withGame({ seed: 'tripsave' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        tripLook();
        const g = R.gobs[0];
        R.gobs = [g];
        R.auto = false;
        // Nobody gets anywhere or comes to harm; the monster is far off.
        for (const u of R.units) Object.assign(u, { spd: 0, atk: 0 });
        Object.assign(g, { x: 1e5, y: 1e5, hx: 1e5, hy: 1e5, spd: 0 });
        const at = [];
        let from = 0;
        on('save:prepare', () => at.push(Math.round(R.t - from)));
        const run = (seconds, more) => {
          from = R.t;
          at.length = 0;
          for (let i = 0; i < seconds * 10; i++) {
            Object.assign(g, more);
            emit('mist:step');
            R.t += 0.1;
          }
          return [...at];
        };
        save();
        const peace = run(95, { aggro: false });
        save();
        const fighting = run(7, { aggro: true });
        return { peace, fighting };
      });
      // (Counted from the save before each.)
      eq(r.peace, [30, 60, 90], 'in peace');
      eq(r.fighting, [0, 2, 4, 6], 'in a fight');
    }),
  'a save that falls due while a picture is made waits for its end; a death does not': () =>
    withGame({ seed: 'tripowed' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        tripLook();
        for (const u of R.units) Object.assign(u, { spd: 0, atk: 0 });
        const g = R.gobs[0];
        R.gobs = [g];
        Object.assign(g, { x: 1e5, y: 1e5, hx: 1e5, hy: 1e5, spd: 0, aggro: true });
        let saves = 0;
        on('save:prepare', () => void saves++);
        const out = [];
        picture.on = true;
        emit('mist:step');
        out.push(saves, saveOwed(), saveOwed(), picture.on);
        // No picture in the making: at once, as ever.
        R.t += 5;
        emit('mist:step');
        out.push(saves);
        picture.on = true;
        Object.assign(R.units[0], { dead: true, hp: 0 });
        buryFallen(R);
        out.push(saves > 1);
        saveOwed();
        return out;
      });
      eq(r, [0, true, false, false, 1, true], 'saves');
    }),
  'structural damage does not become the recovery copy': () =>
    withGame(async game => {
      const failures = await game.evaluate(() => {
        S.res.wood = 17;
        save();
        const samples = [
          { res: null },
          { res: { wood: 1 } },
          { unlocked: 1e9 },
          { v: -1 },
          { v: 0.5 },
          { bench: [null] },
          { plots: [{ k: 'forge', l: 1, w: 3 }] },
          { stash: [null] },
          { lodge: { lv: 1e9, rooms: [], chefs: [] } },
          { def: { guards: [null] } },
          { exp: { team: 42 } },
          { firstDone: {} },
        ];
        return samples.filter(patch => {
          const bad = JSON.stringify({ ...fresh(), ...patch });
          localStorage.setItem('skyhold', bad);
          setS(load() || fresh());
          finishLoad();
          return (
            saveProblem !== 'restored' ||
            S.res.wood !== 17 ||
            JSON.parse(localStorage.getItem('skyhold-good')).res.wood !== 17 ||
            localStorage.getItem('skyhold-broken') !== bad
          );
        });
      });
      eq(failures, [], 'all structural errors recovered');
    }),
  'a recovery copy from a newer version is left alone, and so is the older town beside it': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        S.manaCrystals = 17;
        save();
        const town = localStorage.getItem('skyhold') + ' ',
          copy = JSON.stringify({ ...JSON.parse(town), v: SAVE_V + 1 }) + ' ';
        localStorage.setItem('skyhold', town);
        localStorage.setItem('skyhold-good', copy);
        setS(load() || fresh());
        finishLoad();
        const saved = save();
        return [
          saveProblem,
          saved,
          localStorage.getItem('skyhold') === town,
          localStorage.getItem('skyhold-good') === copy,
        ];
      });
      eq(r, ['newer', false, true, true], 'both as they were');
    }),
  'nor is it for a trip that is damaged in the older town: nothing is mended yet': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        save();
        const s = { ...JSON.parse(localStorage.getItem('skyhold')), trip: { team: ['Nobody'] } },
          town = JSON.stringify(s),
          copy = JSON.stringify({ ...s, v: SAVE_V + 1 });
        localStorage.setItem('skyhold', town);
        localStorage.setItem('skyhold-good', copy);
        setS(load() || fresh());
        finishLoad();
        return [
          saveProblem,
          save(),
          localStorage.getItem('skyhold') === town,
          localStorage.getItem('skyhold-good') === copy,
          localStorage.getItem('skyhold-broken'),
        ];
      });
      eq(r, ['newer', false, true, true, null], 'both as they were');
    }),
  'a trip damaged in the save alone comes back from the backup, and stays': async () => {
    const good = await away(),
      { seen } = await opens(good),
      whole = seen[0];
    ok(whole.out.length === 3 && whole.crystals === 10, 'an undamaged trip carries on');
    const harm = {
      'the trip is gone': s => delete s.mistRun,
      'the trip is empty': s => (s.mistRun = {}),
      'the trip is of the wrong kind': s => (s.mistRun = 'mist'),
      'nobody is on it': s => (part(s.mistRun, 'units')[1].list = []),
      'one of the party is not on it': s => part(s.mistRun, 'units')[1].list.pop(),
      'a traveller has no health': s => (part(traveller(s, 1), 'hp')[1] = null),
      'no map': s => s.mistRun.entries.splice(s.mistRun.entries.indexOf(part(s.mistRun, 'map')), 1),
      'a traveller is missing from the town': s => s.champs.splice(1, 1),
      'two are': s => s.champs.splice(1, 2),
    };
    for (const [what, change] of Object.entries(harm)) {
      const bad = changed(good.skyhold, change),
        after = await opens({ ...good, skyhold: bad }, 3);
      eq(
        after.seen,
        [{ ...whole, problem: 'restored' }, whole, whole],
        what + ': the same party is out, with what they carry, however often it is opened',
      );
      eq(after.kept['skyhold-broken'], bad, what + ': the damaged save is kept aside');
      eq(after.kept.skyhold, after.kept['skyhold-good'], what + ': both copies are good again');
    }
  },
  'an older copy brought back for the trip still has its dead': async () => {
    const good = await away(),
      name = JSON.parse(good.skyhold).champs[1].name;
    // They die on the trip. The save has it, the backup is from before.
    let dead;
    await withGame({ storage: good }, async game => {
      await game.evaluate(name => {
        const u = trip().units.find(u => u.name === name);
        u.hp = 0;
        u.dead = true;
        withBattle(trip(), () => raidStep(0.05));
      }, name);
      dead = await game.evaluate(keeps);
    });
    const mourned = (await opens(dead)).seen[0];
    eq([mourned.fallen, mourned.living.includes(name)], [[name], false], 'they died');
    const bad = changed(dead.skyhold, s => delete s.mistRun),
      stale = { skyhold: bad, 'skyhold-good': good.skyhold };
    // With only the damaged save to tell of it, then with only a note.
    await withGame({ storage: good }, async game => {
      stale.note = await game.evaluate(name => {
        noteDeath(
          allC().find(c => c.name === name),
          { L: 1, by: 'trip' },
        );
        return localStorage.getItem('skyhold-deaths');
      }, name);
    });
    const { note, ...copies } = stale,
      lone = changed(good.skyhold, s => delete s.mistRun);
    for (const [what, kept] of Object.entries({
      'the save tells of it': copies,
      'a note tells of it': { ...copies, skyhold: lone, 'skyhold-deaths': note },
      both: { ...copies, 'skyhold-deaths': note },
    }))
      for (const s of (await opens(kept, 3)).seen) {
        eq([s.fallen, s.living.includes(name)], [[name], false], what + ': dead, and once');
        eq(s.out?.find(u => u[0] === name)?.[1], true, what + ': on the trip too');
        eq([s.out.length, s.team.length], [3, 2], what + ': the others go on');
      }
  },
  // As the last of a party dies, the town is saved with their deaths before the trip is put away:
  // the one moment the game itself writes a trip without what it carries. The app closed right
  // then, the backup still has all of them alive.
  'a whole party that died stays dead when the app is closed before the backup is written':
    async () => {
      const good = await away();
      let half;
      await withGame({ storage: good }, async game => {
        half = await game.evaluate(() => {
          const texts = [],
            // (the page's storage, or the plain one in Node)
            own = typeof Storage === 'undefined' ? localStorage : Storage.prototype,
            set = own.setItem;
          own.setItem = function (k, v) {
            if (k === 'skyhold') texts.push([v, localStorage.getItem('skyhold-deaths')]);
            return set.call(this, k, v);
          };
          for (const u of trip().units) {
            u.hp = 0;
            u.dead = true;
          }
          // (nobody watching, as in tripTick: js/trip.js)
          withBattle(trip(), () => hush(() => raidStep(0.05)));
          own.setItem = set;
          return texts.find(([v]) => JSON.parse(v).trip && !JSON.parse(v).mistRun);
        });
      });
      ok(half, 'the game no longer writes such a save');
      const party = JSON.parse(good.skyhold).trip.team.slice().sort();
      for (const kept of [
        { skyhold: half[0], 'skyhold-good': good.skyhold },
        { skyhold: half[0], 'skyhold-good': good.skyhold, 'skyhold-deaths': half[1] },
        { skyhold: half[0], 'skyhold-good': half[0] },
      ])
        for (const s of (await opens(kept, 2)).seen) {
          eq(s.fallen.slice().sort(), party, 'each has one grave');
          ok(!s.living.some(n => party.includes(n)), 'nobody came back');
        }
    },
  'with no good backup, a traveller lost from the town alone is not dead': async () => {
    const good = await away(),
      name = JSON.parse(good.skyhold).champs[1].name,
      whole = (await opens(good)).seen[0],
      bad = changed(good.skyhold, s => s.champs.splice(1, 1));
    for (const [what, kept] of Object.entries({
      'no backup': { skyhold: bad },
      'the same damage in both': { skyhold: bad, 'skyhold-good': bad },
    }))
      eq(
        (await opens(kept, 3)).seen.map(s => ({ ...s, problem: null })),
        [whole, whole, whole],
        what + ': they are in the town, and still out',
      );
    // Someone known to have died stays dead, by the list of the fallen or by a note.
    const note = await (async () => {
      let line;
      await withGame({ storage: good }, async game => {
        line = await game.evaluate(name => {
          noteDeath(
            allC().find(c => c.name === name),
            { L: 1, by: 'trip' },
          );
          return localStorage.getItem('skyhold-deaths');
        }, name);
      });
      return line;
    })();
    const buried = changed(bad, s => (s.fallen = [{ n: name, r: 'x', L: 1 }]));
    for (const kept of [{ skyhold: buried }, { skyhold: bad, 'skyhold-deaths': note }])
      for (const s of (await opens(kept, 2)).seen)
        eq(
          [s.fallen, s.living.includes(name), s.out.find(u => u[0] === name)[1]],
          [[name], false, true],
          'the dead stay dead',
        );
  },
  'a traveller brought back from an old trip gains no skill by it': async () => {
    const good = await away(),
      old = changed(good.skyhold, s => {
        // From before Second Wind: nobody has a list of a tank's skills, at home or on the trip.
        s.v = 6;
        s.champs.concat(s.bench || []).forEach(c => delete c.tskills);
      });
    await withGame({ storage: { skyhold: old } }, async game => {
      const r = await game.evaluate(() => {
        const lost = {
          role: 'tank',
          star: 3,
          name: 'Old Tank',
          tier: 1,
          inv: [],
          heals: undefined,
        };
        const s = JSON.parse(localStorage.getItem('skyhold')),
          run = unpackTrip(s.mistRun);
        run.units[0].name = lost.name;
        run.units[0].c = lost;
        s.mistRun = packTrip(run);
        mendTrip(s);
        const back = s.champs.concat(s.bench || []).find(c => c.name === lost.name);
        addCls(back);
        return [
          allC()
            .filter(c => c.role === 'tank')
            .map(c => c.tskills.length),
          back.tskills,
        ];
      });
      eq([r[0].every(n => n === 0), r[1]], [true, []], 'no Second Wind for old tanks');
    });
  },
  'with the trip damaged in every copy, the town still opens and nobody dies': async () => {
    const good = await away(),
      whole = (await opens(good)).seen[0];
    for (const change of [s => delete s.mistRun, s => (s.mistRun = { id: 0, entries: 7 })]) {
      const bad = changed(good.skyhold, change);
      for (const kept of [{ skyhold: bad }, { skyhold: bad, 'skyhold-good': bad }])
        for (const s of (await opens(kept, 2)).seen)
          eq(
            [s.living, s.fallen, s.out, s.team, s.food],
            [whole.living, [], null, null, whole.food],
            'everyone is home, and the food stays spent',
          );
    }
  },
  'every save of a trip that goes on by itself is taken as sound, to its end': () =>
    withGame({ seed: 'whole-trip' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, true);
        for (const u of R.units) u.hp = u.max = 1e6;
        const out = { saves: 0, unsound: 0, dead: 0 },
          run = trip();
        for (let i = 0; i < 40000 && !run.over; i++) {
          // One of them falls on the way.
          if (i === 6000) {
            const u = run.units[1];
            u.hp = 0;
            u.dead = true;
          }
          if (i === 20000) run.t = Math.max(run.t, run.mist.duration - 60); // (nearly home)
          withBattle(run, () => raidStep(0.1));
          if (i % 100) continue;
          save();
          out.saves++;
          const s = JSON.parse(localStorage.getItem('skyhold'));
          if (!run.over && (!s.mistRun || !tripFits(s))) out.unsound++;
        }
        out.dead = S.fallen.length;
        return { ...out, over: !!run.over, left: !!S.trip || !!S.mistRun };
      });
      ok(r.saves > 50, r.saves + ' saves');
      eq([r.unsound, r.dead, r.over, r.left], [0, 1, true, false], 'sound, and home');
    }),
};
