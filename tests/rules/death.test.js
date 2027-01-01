// The fallen never return (js/burial.js): every way to die, and the app closed in the middle of a
// battle. docs/proposals/DEATH_RECORD.md says what each case is there for.
const { withGame, openGame, ok, eq } = require('./lib');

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
// A town, one of its champions, and the note written when they died: { before (the storage as it
// was while they lived), line, name }.
async function noted(kind = 'die') {
  let got;
  await withGame({ seed: 'noted' }, async game => {
    await game.found(4);
    if (kind === 'trip')
      await game.evaluate(() => {
        S.res.food = S.res.wood = 60;
        fight(1, {});
        tripLeave();
        raidForget();
      });
    await game.evaluate(() => save());
    const before = await closed(game);
    got = await game.evaluate(async kind => {
      const c = S.champs[1];
      if (kind === 'trip')
        withBattle(trip(), () => {
          R.units[1].saved = 1;
          raidHurtUnit(R.units[1], 1e9, R.gobs[0], '');
          raidStep(0.05);
        });
      else {
        die(c, { L: 0, by: 'rite' });
        save();
      }
      return { name: c.name, line: (await second.lines())[0] };
    }, kind);
    got.before = before;
  });
  return got;
}
// Who lives in a town opened with this storage and this text for its notes.
async function livingWith(storage, notes) {
  let living;
  await withGame({ storage: { ...storage, 'skyhold-deaths': notes } }, async game => {
    living = (await game.evaluate(roll)).living;
    ok(await game.evaluate(() => save()), 'the town no longer saves');
  });
  return living;
}
// A battle under way ('town' the goblin town, 'defence' a dungeon break) in which the first of
// the party has just been struck down.
const oneDown = kind => {
  window.skyAuto = true;
  if (kind === 'town') fight(1);
  else {
    S.breakQ = 1;
    maybeDefend();
  }
  if (R.raf) cancelAnimationFrame(R.raf); // (in the browser: the test makes the steps)
  for (let i = 0; i < 20; i++) raidStep(0.05);
  const u = R.units[1];
  Object.assign(u.c, { inv: [{ k: 'potion', q: 1 }] });
  relAdd(u.name, S.champs[0].name, 80);
  u.saved = 1;
  raidHurtUnit(u, 1e9, R.gobs[0], '');
  raidStep(0.05);
  return { name: u.name, over: R.over, before: allC().map(c => c.name) };
};

// Random fights, each cut off at a random moment, on a phone whose storage refuses at random.
// Plain Node only: it closes and opens the app thousands of times in one game (reopen()).
async function fights({ n, seed }) {
  const dice = seededRng(seed),
    roll = m => Math.floor(dice() * m),
    put = localStorage.setItem,
    keep = second.set;
  /** What the phone does with each write: 'ok', 'full' (no room for more), 'no' (refuses all). */
  let first = 'ok',
    other = 'ok';
  localStorage.setItem = (k, v) => {
    const old = localStorage.getItem(k);
    if (first === 'no' || (first === 'full' && v.length > (old ?? '').length))
      throw new Error('refused');
    put(k, v);
  };
  second.set = async (k, line) => (other === 'ok' ? keep(k, line) : false);
  let onUnsaved = () => {};
  if (!window.listens) on('death:unsaved', names => window.listens(names));
  window.listens = names => onUnsaved(names);
  const KEYS = ['skyhold', 'skyhold-good', 'skyhold-deaths'],
    disk = () => KEYS.map(k => localStorage.getItem(k)),
    names = xs => xs.map(c => c.name).sort(),
    town = (window.townWas ||= disk().map(x => x.replaceAll(S.id, 'TOWN'))),
    bad = [],
    did = { fights: 0, fell: 0, cut: 0, back: 0, refused: 0, late: 0, none: 0 };
  for (let i = 0; i < n && bad.length < 5; i++) {
    // A town like the one before, with the same champions but a number of its own: the notes the
    // second place still holds are about others.
    KEYS.forEach((k, j) => put(k, town[j].replaceAll('TOWN', 'town' + seed + '.' + i)));
    await window.reopen();
    const all = names(allC()),
      gone = new Set((S.fallen || []).map(f => f.n));
    const kind = ['town', 'defence', 'trip'][roll(3)];
    // How many times the player fights before the app closes for good, and what goes wrong.
    // ('room': the storage is full and the second place gone, so only the room kept free is left.)
    const trouble = ['ok', 'full', 'no', 'second', 'room', 'late', 'both'][roll(7)];
    let old = disk(),
      sure = new Set(gone);
    const watch = r => {
      for (const u of r.units)
        if (u.dead && !gone.has(u.name)) {
          gone.add(u.name);
          did.fell++;
          if (first === 'no' && other === 'no') did.none++;
          else sure.add(u.name);
        }
    };
    if (kind === 'defence') {
      S.breakQ = 1;
      save();
      maybeDefend();
      R.speed = 1;
    } else if (kind === 'trip') {
      S.res.food = S.res.wood = 60;
      fight(1, {});
      tripLeave();
      raidForget();
    } else fight(1);
    const r = kind === 'trip' ? trip() : R,
      stop = roll(260),
      start = roll(stop + 1);
    for (const u of r.units) if (roll(2)) u.hp = u.max = 30 + roll(80);
    if (kind === 'trip' && !roll(3)) for (const u of r.units) u.hunger = roll(3);
    let warned = '';
    onUnsaved = names => (warned = names);
    for (let q = 0; q < stop && !r.over; q++) {
      withBattle(r, () => {
        if (q === start) {
          old = disk();
          first =
            trouble === 'full' || trouble === 'room'
              ? 'full'
              : trouble === 'no' || trouble === 'both'
                ? 'no'
                : 'ok';
          other = ['second', 'room', 'both'].includes(trouble) ? 'no' : 'ok';
        }
        const u = r.units[roll(3)];
        if (!roll(90) && u && !u.dead) raidHurtUnit(u, 1e4, r.gobs[0], roll(2) ? 'ail' : '');
        raidStep(0.1);
        watch(r);
      });
      // A death the save did not take: the fight waits for the second place's answer.
      if (RUN.hold) await new Promise(r => setTimeout(r));
      if (RUN.hold) break;
    }
    // It stops for good only when neither place takes the note, and says for whom.
    const alone = [...gone].filter(n => !sure.has(n));
    if (RUN.hold !== alone.length > 0 || (RUN.hold && !alone.includes(warned)))
      bad.push([i, kind, trouble, 'held: ' + RUN.hold, 'warned: ' + warned, alone].join(' | '));
    did.fights++;
    if (!r.over) did.cut++;
    // Closed. Whoever was seen to fall must be gone; everyone else must live.
    if (trouble === 'late' && first === 'ok') {
      // The phone went dead before the browser had stored any of it (the second place had).
      KEYS.forEach((k, j) => (old[j] === null ? localStorage.removeItem(k) : put(k, old[j])));
      did.late++;
    }
    if (trouble !== 'ok') did.refused++;
    first = other = 'ok';
    const expect = trouble === 'both' ? null : all.filter(n => !gone.has(n));
    for (const time of ['first', 'second']) {
      await window.reopen();
      const living = names(allC()),
        fell = (S.fallen || []).map(f => f.n);
      const wrong =
        (expect && living.join() !== expect.join() && 'the living: ' + living + ' not ' + expect) ||
        (living.some(n => !all.includes(n)) && 'a stranger') ||
        (all.some(n => !living.includes(n) && !gone.has(n)) && 'a living champion died') ||
        (living.some(n => sure.has(n)) && 'the dead are back') ||
        (new Set(fell).size !== fell.length && 'buried twice: ' + fell) ||
        (living.length + fell.length !== all.length && 'someone is missing') ||
        (saveProblem && 'save: ' + saveProblem) ||
        (!save() && 'it does not save') ||
        ('slain' in S && 'still waiting to be buried') ||
        (trip()?.units.some(u => !u.dead && !living.includes(u.name)) && 'a ghost on the trip');
      if (wrong) bad.push([i, kind, trouble, time, wrong].join(' | '));
    }
    if (gone.size) did.back++;
    // Whoever is left goes on with the trip.
    if (trip())
      withBattle(trip(), () => {
        for (let q = 0; q < 20 && !R.over; q++) raidStep(0.1);
      });
  }
  localStorage.setItem = put;
  second.set = keep;
  return { bad, did };
}

module.exports = {
  'a champion who falls in a battle stays dead when the app is closed before its end': async () => {
    for (const kind of ['town', 'defence']) {
      let storage, name, before;
      await withGame({ seed: 'cut-' + kind }, async game => {
        await game.found(3);
        ({ name, before } = await game.evaluate(oneDown, kind));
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
      const r = await game.evaluate(() => S.res.potion || 0);
      ok(r > 0, 'their potion is not in the town');
    });
  },

  'the end of a battle buries those who fell in it once, with nothing left over': () =>
    withGame({ seed: 'once' }, async game => {
      await game.found(3);
      for (const kind of ['town', 'defence']) {
        const { name } = await game.evaluate(oneDown, kind);
        const r = await game.evaluate(name => {
          const buried = () => (S.fallen || []).filter(f => f.n === name).length,
            before = [S.slain[0].n === name, allC().some(c => c.name === name), buried()];
          raidFinish(false);
          const same = localStorage.getItem('skyhold') === JSON.stringify(S);
          return [...before, buried(), 'slain' in S, same];
        }, name);
        eq(
          r,
          [true, true, 0, 1, false, true],
          kind + ': told, still listed, buried once at the end, cleared, saved',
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

  'a note buries the champion it names, once, wherever the town had them': async () => {
    for (const kind of ['die', 'trip']) {
      const { before, line, name } = await noted(kind);
      await withGame({ storage: { ...before, 'skyhold-deaths': line } }, async game => {
        const r = await game.evaluate(
          name => [
            allC().some(c => c.name === name),
            S.fallen.map(f => [f.n, f.by]),
            trip() ? trip().units.map(u => !!u.dead) : 0,
            // The party goes on.
            trip() ? withBattle(trip(), () => raidStep(0.05)) || S.fallen.length : 1,
          ],
          name,
        );
        const by = kind === 'trip' ? 'trip' : 'rite';
        eq(r, [false, [[name, by]], kind === 'trip' ? [false, true, false] : 0, 1], kind);
      });
      // The same from the second place, which answers a moment later.
      await withGame({ storage: before }, async game => {
        const r = await game.evaluate(
          async ([line, name]) => {
            const lived = allC().some(c => c.name === name);
            await second.set('a line', line);
            const told = await buryLater();
            return [lived, told, S.fallen.map(f => f.n), trip()?.units.map(u => !!u.dead) ?? 0];
          },
          [line, name],
        );
        const lying = kind === 'trip' ? [false, true, false] : 0;
        eq(r, [true, [name], [name], lying], kind + ', the second place');
      });
    }
  },

  'a note never touches the living: another town, a namesake, no number, a damaged line':
    async () => {
      const { before, line, name } = await noted(),
        s = JSON.parse(before.skyhold),
        n = s.champs.length + s.bench.length,
        as = change => {
          const t = JSON.parse(before.skyhold);
          change(
            t,
            t.champs.find(c => c.name === name),
          );
          return { skyhold: JSON.stringify(t), 'skyhold-good': JSON.stringify(t) };
        };
      eq((await livingWith(before, line)).length, n - 1, 'the one who died');
      const cases = {
        'another town': [as(t => (t.id = 'another')), line],
        'a town with no number yet': [as(t => delete t.id), line],
        'a new champion with the name of the fallen': [as((t, c) => (c.id = 'another')), line],
        'a champion with no number yet': [as((t, c) => delete c.id), line],
        'the same number under another name': [as((t, c) => (c.name = 'Somebody')), line],
        'half a line': [before, line.slice(0, 60)],
        nonsense: [before, '\u0000{{{#1'],
        'a line that is no note': [before, 'null#' + 'x\n{}#\n#'],
      };
      for (const k in cases) eq((await livingWith(...cases[k])).length, n, k);
      // Every letter of the note damaged in turn; and a damaged note between two good ones.
      await withGame({ storage: before }, async game => {
        const r = await game.evaluate(
          async ([line, town]) => {
            const all = () => allC().length,
              out = { died: 0 };
            for (let i = 0; i < line.length; i++) {
              setS(JSON.parse(town));
              const was = all(),
                odd = String.fromCharCode((line.charCodeAt(i) % 90) + 33);
              if (odd === line[i]) continue;
              localStorage.setItem('skyhold-deaths', line.slice(0, i) + odd + line.slice(i + 1));
              buryLeft();
              out.died += was - all();
            }
            setS(JSON.parse(town));
            localStorage.setItem('skyhold', town);
            setS(load());
            finishLoad();
            const [a, b] = allC().map(c => c.name),
              was = all();
            die(S.champs[0], { L: 0 });
            die(S.champs[0], { L: 0 });
            const text = localStorage.getItem('skyhold-deaths').trim().split('\n');
            setS(JSON.parse(town));
            localStorage.setItem(
              'skyhold-deaths',
              [text[0], text[1].slice(0, 50), text[1]].join('\n'),
            );
            out.two = buryLeft().join() === [a, b].join() && was - all();
            return out;
          },
          [line, before.skyhold],
        );
        eq(r, { died: 0, two: 2 }, 'damaged notes');
      });
    },

  'towns from older versions lose nobody to a note, and everyone in them gets a number':
    async () => {
      const fs = require('fs'),
        path = require('path'),
        dir = path.join(__dirname, '../saves'),
        { line } = await noted();
      for (const f of fs.readdirSync(dir)) {
        const raw = fs.readFileSync(path.join(dir, f), 'utf8'),
          old = JSON.parse(raw),
          // (Who fell in a battle the app was closed in is buried by the town's own save, not by a note.)
          fell = (old.slain || []).map(d => d.n),
          names = [...old.champs, ...(old.bench || [])]
            .map(c => c.name)
            .filter(n => !fell.includes(n))
            .sort();
        const storage = { skyhold: raw, 'skyhold-deaths': line };
        await withGame({ storage }, async game => {
          const r = await game.evaluate(() => {
            const kept = JSON.parse(localStorage.getItem('skyhold')),
              ids = allC().map(c => c.id);
            return {
              living: allC()
                .map(c => c.name)
                .sort(),
              numbers: new Set(ids).size === ids.length && ids.every(x => x?.length > 12),
              saved: !!kept.id && [...kept.champs, ...kept.bench].every((c, i) => c.id === ids[i]),
            };
          });
          eq(r, { living: names, numbers: true, saved: true }, f);
        });
      }
    },

  'numbers are kept, never given twice, and leave the dice alone': async () => {
    const dice = [];
    for (const extra of [0, 3])
      await withGame({ seed: 'dice' }, async game => {
        await game.found(4);
        dice.push(
          await game.evaluate(extra => {
            for (let i = 0; i < extra; i++) {
              for (const c of allC()) delete c.id;
              save();
            }
            return rand();
          }, extra),
        );
      });
    eq(dice[0], dice[1], 'the next roll');
    let was, storage;
    await withGame(async game => {
      await game.found(4);
      was = await game.evaluate(() => save() && [S.id, ...allC().map(c => c.id)]);
      storage = await closed(game);
    });
    eq(new Set(was).size, was.length, 'all different');
    await withGame({ storage }, async game => {
      const r = await game.evaluate(() => [S.id, ...allC().map(c => c.id)]);
      eq(r, was, 'the same after the app is opened again');
    });
    // A town that has none yet gets the same ones each time it is opened, until they are saved:
    // someone who falls after a start that failed (nothing is saved then) is known the next time.
    const fresh = JSON.parse(storage.skyhold),
      opened = async town => {
        let ids;
        await withGame({ storage: { skyhold: JSON.stringify(town) } }, async game => {
          ids = await game.evaluate(() => [S.id, ...allC().map(c => c.id)]);
        });
        return ids;
      };
    for (const x of [fresh, ...fresh.champs, ...fresh.bench]) delete x.id;
    const first = await opened(fresh);
    eq(await opened(fresh), first, 'the same numbers for the same saved town');
    const other = await opened({ ...fresh, pop: fresh.pop + 1 });
    ok(!first.some(id => other.includes(id)), 'and others for any other town');
  },

  'a note is crossed out once the save and its backup show the death, later in the second place':
    () =>
      withGame({ seed: 'cross' }, async game => {
        await game.found(4);
        const r = await game.evaluate(async () => {
          save();
          const out = [],
            look = async () =>
              out.push([
                localStorage.getItem('skyhold-deaths').trim().length > 0,
                (await second.lines()).length,
              ]);
          await look();
          const c = S.champs[1];
          die(c, { L: 0 });
          await look(); // written, not saved yet
          save();
          await look(); // saved: the room beside the save is free again
          await laterNotes();
          await look(); // the save may still be on its way to the disk
          const now = Date.now;
          Date.now = () => now() + 2 * 36e5;
          await laterNotes();
          Date.now = now;
          await look();
          return [out, localStorage.getItem('skyhold-deaths').length];
        });
        eq(
          r,
          [
            [
              [false, 0],
              [true, 1],
              [false, 1],
              [false, 1],
              [false, 0],
            ],
            4096,
          ],
          'the two places',
        );
      }),

  'while a death can be kept nowhere, the fight and the trip wait; once there is room they go on':
    async () => {
      for (const kind of ['a battle', 'a trip'])
        await withGame({ seed: 'unkept' }, async game => {
          await game.found(2);
          const r = await game.evaluate(async kind => {
            S.res.food = 60;
            save();
            fight(1, kind === 'a trip' ? {} : undefined);
            if (kind === 'a trip') tripLook();
            const before = localStorage.getItem('skyhold'),
              told = [],
              put = localStorage.setItem,
              put2 = second.set,
              u = R.units[1],
              rest = () => new Promise(r => setTimeout(r, 20)),
              // Whether time goes by: in the field, and for a trip on the world's clock too.
              goes = () => {
                const t = R.t;
                raidStep(0.05);
                if (kind === 'a trip') {
                  R.speed = 1;
                  S.wt += 5000 * CLOCK.speed;
                  tripRun();
                }
                return R.t > t;
              };
            on('death:unsaved', s => told.push(s));
            localStorage.setItem = () => {
              throw new Error('full');
            };
            second.set = async () => false;
            const out = { before: goes() };
            u.saved = 1;
            u.c.inv = [];
            raidHurtUnit(u, 1e9, R.gobs[0], '');
            raidStep(0.05); // (the step they fall in)
            await rest();
            out.held = [goes(), RUN.hold, told.join()];
            // Tried again too soon: nothing has changed.
            retryNotes();
            await rest();
            out.still = [goes(), RUN.hold];
            localStorage.setItem = put;
            retryNotes();
            // (The app may close here, before the town is saved again: the note alone has the death.)
            const notes = localStorage.getItem('skyhold-deaths'),
              kept = localStorage.getItem('skyhold') === before;
            const held = R.t;
            out.after = [RUN.hold, told.at(-1), kept, goes()];
            // A trip then catches up with the world: of the three times 5 seconds, none is lost.
            out.behind = kind === 'a trip' && R.t - held < 14;
            second.set = put2;
            // Once the save has it, the note has done its work.
            save();
            const town = JSON.parse(localStorage.getItem('skyhold'));
            out.saved = [...(town.fallen || []), ...(town.slain || [])].filter(
              f => f.n === u.name,
            ).length;
            return { out, name: u.name, notes, before };
          }, kind);
          eq(r.out.before, true, kind + ' goes on');
          eq(r.out.held, [false, true, r.name], kind + ' waits, and the player hears of whom');
          eq(r.out.still, [false, true], kind + ' waits on');
          eq(r.out.after, [false, '', true, true], kind + ' goes on once the note is written');
          eq(r.out.behind, false, 'the time the trip waited is not lost');
          eq(r.out.saved, 1, 'the saved town has the death once');
          ok(
            !(await livingWith({ skyhold: r.before }, r.notes)).includes(r.name),
            r.name + ' is alive again after ' + kind,
          );
        });
    },
  // The save shows a death (or the change to Hardcore) at once; the second place answers a moment
  // later. An app closed in between, its save then replaced by an older copy, has the note still.
  'a note stays beside the save until the second place has answered, whatever the save shows':
    async () => {
      for (const kind of ['death', 'hardcore']) {
        /** @type {any} */
        let r;
        await withGame({ seed: 'moment' }, async game => {
          await game.found(4);
          r = await game.evaluate(async kind => {
            if (kind === 'hardcore') S.mode = 'normal';
            save();
            const old = localStorage.getItem('skyhold'),
              { name } = S.champs[1],
              put = second.set,
              beside = () => localStorage.getItem('skyhold-deaths').trim(),
              happens = () => (kind === 'death' ? die(S.champs[1], { L: 0 }) : harden());
            /** @type {((v: boolean) => void)[]} */
            const answers = [];
            second.set = () => new Promise(yes => answers.push(yes));
            happens();
            save();
            save();
            const note = beside(),
              now = localStorage.getItem('skyhold'),
              backup = localStorage.getItem('skyhold-good') === now;
            answers.forEach(yes => yes(true));
            await new Promise(yes => setTimeout(yes));
            save();
            const taken = beside();
            second.set = put;
            return { old, name, note, now, backup, taken, asked: answers.length };
          }, kind);
        });
        ok(r.now !== r.old && r.backup, kind + ': the save and its backup show it');
        eq(r.asked, 1, kind + ': the second place is asked once');
        ok(r.note, kind + ': the note is there while the second place is silent');
        eq(r.taken, '', kind + ': and crossed out at the next save once it has answered');
        // Closed in that moment, the second place without the note: back with the old copy, and with the
        // newer one first, which saves before the old one comes.
        const came = (/** @type {string} */ skyhold, /** @type {string} */ notes) => {
          let out;
          return withGame({ storage: { skyhold, 'skyhold-deaths': notes } }, async game => {
            out = await game.evaluate(async name => {
              save();
              for (let i = 0; i < 100 && !(await second.lines()).length; i++)
                await new Promise(yes => setTimeout(yes, 10));
              return [S.mode, allC().some(c => c.name === name), (await second.lines()).length];
            }, r.name);
          }).then(() => out);
        };
        const wanted = ['hardcore', kind !== 'death', 1];
        eq(await came(r.old, r.note), wanted, kind + ': an older copy takes nothing back');
        eq(await came(r.now, r.note), wanted, kind + ': the second place is given the note again');
      }
    },
  'a second place that refuses holds no note back': () =>
    withGame({ seed: 'refuses' }, async game => {
      await game.found(4);
      const left = await game.evaluate(async () => {
        save();
        const put = second.set;
        second.set = async () => false;
        die(S.champs[1], { L: 0 });
        await new Promise(yes => setTimeout(yes));
        save();
        second.set = put;
        return localStorage.getItem('skyhold-deaths').trim();
      });
      eq(left, '', 'crossed out as the save shows it');
    }),
  'a window whose town is out of date writes no note': () =>
    withGame({ seed: 'stale' }, async game => {
      await game.found(4);
      const r = await game.evaluate(async () => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.res.wood += 1;
        localStorage.setItem('skyhold', JSON.stringify(s)); // another window saved
        die(S.champs[1], { L: 0 });
        return [
          save(),
          localStorage.getItem('skyhold-deaths').trim(),
          (await second.lines()).length,
        ];
      });
      eq(r, [false, '', 0], 'saved, first place, second place');
    }),

  // DEATH_FIGHTS=5000 tries that many.
  'random fights cut off at random moments: the fallen stay dead and nobody else dies':
    async () => {
      const n = +(process.env.DEATH_FIGHTS || 150),
        game = await openGame({ seed: 'fights' });
      try {
        await game.found(4);
        await game.evaluate(() => save());
        const each = 250;
        for (let k = 0; k * each < n; k++) {
          const { bad, did } = await game.evaluate(fights, {
            n: Math.min(each, n - k * each),
            seed: k + 1,
          });
          eq(bad, [], 'fights that went wrong');
          ok(did.fell > did.fights / 3 && did.cut > did.fights / 3, JSON.stringify(did));
          if (process.env.DEATH_FIGHTS) console.log(JSON.stringify(did));
        }
      } finally {
        eq(await game.close(), [], 'errors');
      }
    },

  'the memorial keeps who they were: friends, rivals, husband or wife, who was with them, what killed them':
    async () => {
      // Two of the party, married to each other, fall in the same moment.
      const fall = async kind => {
        const [a, b, c] = S.champs,
          bench = S.bench[0];
        relAdd(a.name, b.name, 90);
        relAdd(b.name, c.name, -50);
        relAdd(b.name, bench.name, 40);
        for (const [x, y] of [
          [a, b],
          [b, a],
        ])
          Object.assign(resident(x), { partner: y.name, married: true });
        remember(b, { kind: 'rescue', who: c.name });
        const who = { names: [a.name, b.name, c.name, bench.name], pers: b.pers, star: b.star };
        S.res.food = S.res.wood = 60;
        if (kind === 'defence') {
          S.breakQ = 1;
          maybeDefend();
        } else fight(1, ...(kind === 'trip' ? [{}] : []));
        if (R.raf) cancelAnimationFrame(R.raf);
        const units = R.units.filter(u => u.c === a || u.c === b),
          foe = R.gobs[0];
        for (const u of units) {
          u.saved = 1;
          raidHurtUnit(u, 1e9, foe, '');
        }
        raidStep(0.05);
        const near = R.units.filter(u => u.c !== b).map(u => u.name);
        return { ...who, foe: foe.k, zone: R.mist?.region, near };
      };
      for (const kind of ['fight', 'defence', 'trip'])
        for (const cut of [false, true]) {
          let was, storage;
          const look = async game => {
            const r = await game.evaluate(() => {
              relFix(); // as every drawing of a screen does
              save();
              return JSON.parse(localStorage.getItem('skyhold')).fallen;
            });
            const [a, b, c, d] = was.names,
              say = kind + (cut ? ', cut short' : ''),
              own = r.find(f => f.n === b);
            eq(
              r.map(f => f.n),
              [a, b],
              say,
            );
            eq([own.by, own.foe, own.zone, own.with], [kind, was.foe, was.zone, was.near], say);
            ok(own.at > 0 && own.who.id, say + ': when, and their number');
            eq(
              [own.who.pers, own.who.star, own.who.partner, own.who.married],
              [was.pers, was.star, a, true],
              say + ': who they were',
            );
            eq(
              [own.who.friends, own.who.rivals, own.who.memories[0]],
              [[a, d], [c], { kind: 'rescue', who: c }],
              say + ': their bonds',
            );
            ok(JSON.stringify(own).length < 700, say + ': ' + JSON.stringify(own).length);
          };
          await withGame({ seed: 'memorial' }, async game => {
            await game.found(4);
            was = await game.evaluate(fall, kind);
            storage = await closed(game);
            if (cut) return;
            await game.evaluate(kind => {
              if (kind !== 'trip') raidFinish(false);
            }, kind);
            await look(game);
          });
          if (cut) await withGame({ storage }, look);
        }
      // Hunger, and the promotion rite.
      await withGame({ seed: 'ways' }, async game => {
        await game.found(4);
        const r = await game.evaluate(() => {
          const rite = S.bench[0];
          delete rite.legend; // (chance could send a legend, who never takes the rite)
          rite.star = 3;
          setFloor(rite, 60);
          for (const k in S.res) S.res[k] = 1e6;
          S.res.essence = S.manaCrystals = 1e6;
          const was = { ...PROMOTE[3] };
          PROMOTE[3].death = 100;
          const { died } = tryPromote(rite);
          Object.assign(PROMOTE[3], was);
          fight(1, {});
          R.mist.rations = 0;
          Object.assign(R.units[0], { hunger: 0.001, unfed: true });
          raidStep(0.05);
          return [died, S.fallen.map(f => f.by)];
        });
        eq(r, [true, ['rite', 'hunger']], 'the ways to die');
      });
    },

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
