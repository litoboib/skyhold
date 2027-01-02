// Upgrading an older save (SAVE_STEPS in js/core.js) must never make the game easier (the owner's
// rule; the two gifts, 11 → 12 and 15 → 16, were the owner's word). For a town of every older version: whatever its
// steps change is written down here, and all the rest must come out just as it was, so a step that
// gives anything else is caught. What 5 → 6 does to the money is in upgrade.test.js, real saves on the
// page in tests/saves.test.js.
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');

const SAVES = path.join(__dirname, '../saves'),
  read = f => JSON.parse(fs.readFileSync(path.join(SAVES, f), 'utf8')),
  copy = v => JSON.parse(JSON.stringify(v)),
  people = s => [...s.champs, ...(s.bench || [])];

// Every place where two saves differ, as [path, before, after].
const differ = (a, b, at = '', out = []) => {
  if (a === b) return out;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') out.push([at, a, b]);
  else
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      differ(a[k], b[k], at + '/' + k, out);
  return out;
};

// A town of version v with everything in it a step could be generous with: the wounded, the ill, the
// grieving, the fallen, someone who died in the battle the app was closed in, debts, potions in the
// stash and the bags, a brewing under way, worn-out gear, a dungeon about to break.
function town(v) {
  const s = read('2026-12-22-a8d28f7.json'),
    now = s.hapT;
  s.v = v;
  // (Parties were of five until 2 → 3.)
  if (v < 3) s.champs.push(...s.bench.splice(0, 2));
  Object.assign(s.res, { wood: 7, stone: 5, food: 3, herbs: 2, ore: 1, potion: 2, essence: 9 });
  const all = people(s),
    [a, b, c, d] = all;
  Object.assign(a, { recoveringUntil: now + 6e5, rs: 12, hap: 9 });
  Object.assign(b, { grief: { n: 'Old Bram', h: 20 }, missedRuns: 2 });
  a.life = { coin: 41, trust: -3, training: 0, illUntil: now + 9e5 };
  b.life = { coin: 0, trust: 0, training: 0 };
  a.inv = [{ k: 'potion', q: 2 }, { k: 'tonic', q: 1 }, ...Array(8).fill(null)];
  if (a.eq?.main) a.eq.main.durability = 3;
  s.stash = [
    { k: 'potion', q: 3 },
    { k: 'ring', p: 4, n: 'Worn Ring', b: 'ring' },
    { k: 'tonic', q: 1 },
    { k: 'firebomb', q: 2 },
  ];
  s.fallen = [{ n: 'Old Bram', r: 'Tank', L: 1 }];
  // (Saved so since 4 → 5; written down in an older one, it must not get lost either.)
  s.slain = [{ n: d.name, L: 1 }];
  s.breakQ = 2;
  s.unlocked = 2;
  s.plots[0] = { k: 'apoth', l: 1, hp: 50, w: [c.name] };
  // An enhancer and a damage dealer with a skill that has left their class (7 → 8).
  const e = all[all.length - 1];
  for (const k of ['cls', 'el', 'heals', 'dskills']) delete e[k];
  Object.assign(e, { role: 'enhancer', skill: 'Ward' });
  for (const k of ['skill', 'el', 'heals', 'sskills']) delete c[k];
  Object.assign(c, { role: 'damage', cls: 'Archer', dskills: ['cleave'], fl: 1, lv: 2 });
  for (const k of ['skill', 'el', 'heals', 'dskills', 'cls']) delete a[k];
  Object.assign(a, { role: 'tank' });
  if (v >= 6) {
    delete s.res.gold;
    Object.assign(s, { manaCrystals: 123, portal: { held: 45 } });
    b.owes = 300;
    b.tax = null;
    c.tax = { at: now + 864e5 * 3 };
  } else s.res.gold = 101;
  if (v < 7) s.plots[0].prog = 4;
  else {
    s.stash = s.stash.filter(it => !['potion', 'tonic'].includes(it.k));
    s.plots[0].brew = { k: 'potionS', n: 2, h: 3, paid: { crystals: 105, herbs: 2 } };
  }
  if (v >= 9) {
    e.sskills = [e.skill];
    delete e.skill;
  }
  if (v >= 10) for (const t of all) if (t.role === 'tank') t.tskills = [];
  return s;
}
// What the steps from version v on may make of that save, and nothing else.
function want(s, now) {
  const { v } = s,
    w = copy(s);
  w.v = now.v;
  if (v < 2) for (const c of people(w)) c.sc = 1;
  if (v < 3) w.bench = w.bench.concat(w.champs.splice(3));
  if (v < 6) {
    w.manaCrystals = Math.floor(w.res.gold * 2.5);
    w.portal = { held: 0 };
    delete w.res.gold;
  }
  if (v < 7) {
    for (const it of w.stash)
      if (it.k === 'potion' || it.k === 'tonic') w.res[it.k] = (w.res[it.k] || 0) + it.q;
    w.stash = w.stash.filter(it => it.k !== 'potion' && it.k !== 'tonic');
    delete w.plots[0].prog;
  }
  if (v < 9)
    for (const c of people(w))
      if (c.skill) {
        c.sskills = [c.skill];
        delete c.skill;
      }
  if (v < 10) for (const c of people(w)) if (c.role === 'tank') c.tskills ||= [];
  // (The first of two gifts, by the owner's word: a shield for a tank who has none.)
  if (v < 12)
    for (const c of people(w))
      if (c.role === 'tank' && c.eq.off?.k !== 'shield') c.eq.off = { ...SHIELD };
  // (12 → 13, 14 → 15 and 16 → 17 give nobody a path: they choose it themselves.)
  // (Every town there was is Hardcore: the fallen never return.)
  if (v < 14) w.mode = 'hardcore';
  // (Mana potions went with mana, for their usual price, by the owner's word: js/oldmana.js.)
  if (v < 16) {
    const paid = tonics(w);
    if (paid) Object.assign(w, { manaPaid: paid, manaCrystals: w.manaCrystals + paid });
    delete w.res.tonic;
    w.stash = w.stash.filter(it => it.k !== 'tonic');
    for (const c of people(w)) if (c.inv) c.inv = c.inv.map(it => (it?.k === 'tonic' ? null : it));
  }
  // (A number of their own, for whoever had none.)
  w.id ??= now.id;
  people(w).forEach((c, i) => (c.id ??= people(now)[i]?.id));
  return w;
}
// What the mana potions of a save are worth. (Of whoever fell as the app was closed: nothing.)
const PRICE = { tonicS: 150, tonic: 400, tonicL: 1000 };
const tonics = s => {
  const fell = (s.slain || []).filter(d => !d.soft).map(d => d.n),
    bags = people(s).flatMap(c => (fell.includes(c.name) ? [] : c.inv || []));
  return Object.entries(PRICE).reduce(
    (sum, [k, p]) =>
      bags
        .concat(s.stash || [], { k, q: s.res[k] || 0 })
        .reduce((n, it) => n + (it?.k === k ? p * (it.q ?? 1) : 0), sum),
    0,
  );
};
const SHIELD = { k: 'shield', p: 2, n: 'Worn Buckler', b: 'buckler' };
const VERSIONS = 17; // the versions there are steps from: a new step needs its line above

module.exports = {
  'a tank of a kept town is handed one plain shield, once: on the arm, in the bag or in the store; nobody else is':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          const sword = { k: 'weapon1h', p: 9, n: 'S', b: 'sword' },
            maul = { k: 'weapon2h', p: 9, n: 'M', b: 'warhammer' },
            tower = { k: 'shield', p: 7, n: 'T', b: 'tower_shield' },
            none = Array(10).fill(null),
            who = (role, eq, inv = none) => ({ role, eq, inv: [...inv] }),
            s = {
              champs: [
                who('tank', { main: sword }),
                who('tank', { main: maul }),
                who('healer', {}),
              ],
              bench: [
                who('tank', { main: maul }, Array(10).fill(sword)),
                who('tank', { main: sword, off: tower }),
                who('tank', { main: maul }, [null, tower, ...none.slice(2)]),
                who('tank', {}),
              ],
            },
            show = () => ({
              off: s.champs.concat(s.bench).map(c => c.eq.off?.b),
              bag: s.champs.concat(s.bench).map(c => c.inv.filter(it => it?.k === 'shield').length),
              stash: (s.stash || []).map(it => [it.b, it.p, it.g]),
            });
          handShields(s);
          const out = show();
          // (Loading runs a step once. Even so, whoever has one now gets no second.)
          s.bench.splice(0, 1);
          handShields(s);
          return { out, again: [show().off.filter(Boolean).length, show().bag, s.stash.length] };
        });
        eq(r.out, {
          off: ['buckler', undefined, undefined, undefined, 'tower_shield', undefined, 'buckler'],
          bag: [0, 1, 0, 0, 0, 1, 0],
          stash: [['buckler', 2, undefined]],
        });
        eq(r.again, [3, [0, 1, 0, 0, 1, 0], 1], 'no second one');
      }),

  'from every older version a town keeps just what it had: no step gives, heals, forgives or raises':
    () =>
      withGame(async game => {
        eq(await game.evaluate(() => SAVE_V), VERSIONS, 'every step is known to this test');
        for (let v = 0; v < VERSIONS; v++) {
          const s = town(v),
            say = `from version ${v}: `;
          const r = await game.evaluate(raw => {
            localStorage.removeItem('skyhold-good');
            localStorage.setItem('skyhold', raw);
            const s = load(),
              text = JSON.stringify(s),
              problem = saveProblem,
              own = s && skillsOf('Archer');
            if (!s) return { problem };
            setS(s);
            buryLeft(); // (as js/main.js does)
            finishLoad();
            save();
            const lives = allC().map(c => c.name),
              kept = localStorage.getItem('skyhold');
            // Opened again: a second upgrade changes nothing more.
            const again = JSON.stringify(load()) === kept;
            finishLoad();
            return { text, problem, own, lives, again, fallen: S.fallen.map(f => f.n) };
          }, JSON.stringify(s));
          eq(r.problem, null, say + 'it opens');
          const now = JSON.parse(r.text),
            w = want(s, now);
          eq(now.manaPaid, v < 16 ? tonics(s) : undefined, say + 'paid for its mana potions');
          // 7 → 8 trades a skill their class has lost for one it has: one for one, and says so.
          if (v < 8) {
            const c = people(now).find(c => c.cls === 'Archer' && c.dskills),
              was = people(w).find(x => x.name === c.name);
            eq(
              [c.dskills.length, r.own.includes(c.dskills[0])],
              [1, true],
              say + 'a skill for a skill',
            );
            for (const x of people(w)) {
              const y = people(now).find(o => o.name === x.name);
              eq(y.dskills?.length, x.dskills?.length, say + 'as many skills');
              if (x.dskills) x.dskills = y.dskills;
            }
            ok(
              now.relearned.some(x => x.n === was.name && x.was === 'cleave'),
              say + 'told',
            );
            w.relearned = now.relearned;
          }
          eq(differ(w, now), [], say + 'what is not as it should be');
          const slain = s.slain.map(d => d.n);
          eq(
            [...r.lives].sort(),
            people(s)
              .map(c => c.name)
              .filter(n => !slain.includes(n))
              .sort(),
            say + 'the living, without who died as the app was closed',
          );
          eq([...r.fallen].sort(), ['Old Bram', ...slain].sort(), say + 'the dead stay dead');
          ok(r.again, say + 'opened again it is the same');
        }
      }),

  'nobody comes back or gets better in any real older save, whichever version made it': () =>
    withGame(async game => {
      for (const f of fs.readdirSync(SAVES).filter(f => f.endsWith('.json'))) {
        const old = read(f);
        const now = await game.evaluate(raw => {
          localStorage.removeItem('skyhold-good');
          localStorage.setItem('skyhold', raw);
          return JSON.parse(JSON.stringify(load()));
        }, JSON.stringify(old));
        const count = c => ['dskills', 'heals', 'sskills', 'tskills'].map(k => (c[k] || []).length),
          // All about them that makes them strong, whole or free.
          about = c => ({
            ...{ star: c.star, tier: c.tier, lv: c.lv, fl: c.fl, cls: c.cls, el: c.el, xp: c.xp },
            ...{ eq: c.eq, inv: c.inv, rs: c.rs, hap: c.hap, grief: c.grief, coin: c.life?.coin },
            ...{
              ill: c.life?.illUntil,
              hurt: c.recoveringUntil,
              tax: c.tax,
              jail: c.jail,
              owes: c.owes,
            },
            ...{ skills: count(c).reduce((a, n) => a + n, 0) + (c.skill ? 1 : 0), idle: c.idle },
          }),
          all = s => Object.fromEntries(people(s).map(c => [c.name, about(c)]));
        // (But for the one gift, by the owner's word: 11 → 12. In these saves every such arm is free.)
        const was = all(old);
        if (old.v === undefined || old.v < 12)
          for (const c of people(old).filter(c => c.role === 'tank' && c.eq?.off?.k !== 'shield'))
            was[c.name].eq = { ...c.eq, off: { ...SHIELD } };
        // (Mana potions are gone from every bag: 15 → 16.)
        for (const c of Object.values(was))
          c.inv = c.inv?.map(it => (/^tonic/.test(it?.k) ? null : it));
        eq(differ(was, all(now)), [], f + ': the champions');
        const rest = s => {
          const { potion, ...res } = { ...s.res, gold: null, tonic: null },
            held = k => (s.stash || []).filter(it => it.k === k).reduce((a, it) => a + it.q, 0);
          return {
            res,
            // (Potions moved from the stash to the store: as many in both together.)
            potions: (potion || 0) + held('potion'),
            stash: (s.stash || []).filter(it => it.k !== 'potion' && it.k !== 'tonic'),
            ...{
              b: s.b,
              lodge: s.lodge,
              def: s.def && { ...s.def, found: null },
              breakQ: s.breakQ,
            },
            ...{ unlocked: s.unlocked, gear: s.gear, pop: s.pop, clearedAt: s.clearedAt },
            ...{
              wt: s.wt,
              hapT: s.hapT,
              fallen: s.fallen,
              slain: s.slain,
              mats: s.mats,
              ing: s.ing,
            },
            plots: (s.plots || []).map(p => p && { ...p, prog: 0 }),
          };
        };
        eq(differ(rest(old), rest(now)), [], f + ': the town');
        const crystals = s => (s.manaCrystals || 0) + (s.portal?.held || 0);
        ok(
          crystals(now) <=
            (old.v >= 6 ? crystals(old) : Math.floor((old.res.gold || 0) * 2.5)) + tonics(old),
          f + ': no more crystals than it had and its mana potions cost',
        );
      }
    }),
};
