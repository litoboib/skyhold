// The shared core (godot/rules/core/) against today's game: GODOT=... node tools/godot-check/battle/core.js
const { openGame } = require('../../../tests/rules/lib');
const { project, godot, put, get, parted } = require('./lib');
const SEEDS = 400;

/** Inside the game; core.gd does the same, line for line. */
const ask = seeds => {
  const out = {
    dice: withDice(1, () => Array.from({ length: 10000 }, rand)),
    v: SAVE_V,
    seeds: [],
  };
  out.shuffled = withDice(3, () => [1, 2, 3, 7, 12, 40].map(n => shuffle([...Array(n).keys()])));
  // (A name may hold what looks like a mark.)
  out.words = [
    t('raid.linked'),
    t('no.such.key', { n: 1 }),
    t('trip.dh', { d: '{h}', h: 2.5 }),
    t('trip.dh', { h: '{d}' }),
    t('raid.fell', { name: '{name} {' }),
  ];
  const { relFix, relHour, bfEvents, griefHour } = globalThis;
  for (let seed = 0; seed < seeds; seed++) {
    setS(fresh());
    setWorld(1.7e12);
    S.wt = 1.7e12;
    S.b.forge = seed % 4;
    S.b.barracks = seed % 3;
    const got = { champs: [], said: [] };
    // (What only goblins leave: their weapons, and their sets.)
    const OWN = Object.keys(BASES).filter(b => BASES[b].drop === 0);
    withDice(seed, () => {
      const roles = ['tank', 'healer', 'damage', 'enhancer', 'sabotager'];
      for (let i = 0; i < 5; i++) {
        const c = {
          name: newName(),
          role: pick(roles),
          star: 1 + rnd(5),
          tier: tierRoll(),
          v: vr(),
        };
        setFloor(c, rnd(30));
        if (rnd(4) === 0) c.born = 1;
        addCls(c);
        ensureInv(c);
        c.hap = rnd(101);
        (i < 3 ? S.champs : S.bench).push(c);
        for (let k = 0; k < 9; k++) {
          const it = rnd(8)
            ? newItem(1 + rnd(25), rnd(3) ? undefined : pick(OWN))
            : // (A find may turn out to be nothing, since the mana potions went: then a plain item.)
              newConsumable() || newItem(1);
          if (!isCon(it) && rnd(2)) it.r = pick(Object.keys(ELS));
          if (rnd(5) === 0) it.durability = rnd(100);
          c.inv[k] = it;
          const worn = wornFor(c, it);
          got.said.push([gradeName(it), itemSub(it), itemIcon(it), worn && worn.n, equip(c, k)]);
          if (!isCon(it)) got.said.push([statTxt(it), runeTxt(it), useWhy(c, it), usersOf(it)]);
          if (setOf(it, c)) got.said.push([setOf(it, c).set.n, setOf(it, c).on]);
        }
        got.said.push(bagAdd(c, 'heal', rnd(30)), bagCount(c, 'heal'), unequip(c, 'main'));
        got.said.push(
          toStash(c, rnd(10)),
          rangedOf(c),
          runeFx(c),
          eqBonus(c),
          fearful(c),
          setBonus(c),
        );
        drop(1 + rnd(25));
        got.said.push(fromStash(c, rnd(S.stash.length)));
        got.champs.push([stats(c), mood(c), magePath(c), floorOf(c), jLv(c, 'smith')]);
      }
      const all = allC();
      S.plots[0] = { w: all.slice(0, 2).map(c => c.name) };
      for (let i = 0; i < 12; i++) {
        const a = pick(all),
          b = pick(all);
        relAdd(a.name, b.name, rnd(120) - 40);
        got.said.push(relV(a.name, b.name), relLab(relV(a.name, b.name)), clash(a, b));
      }
      for (let i = 0; i < 20; i++) bfEvents();
      relHour();
      got.said.push(all.map(c => bondMul(c, all)));
      const gone = S.bench.pop();
      got.said.push(griefFor(gone.name, 1));
      relFix();
      griefHour();
      got.said.push(
        all.map(c => (c.memories || []).map(m => recall(m))),
        rand(),
      );
    });
    got.S = S;
    out.seeds.push(JSON.parse(JSON.stringify(got)));
  }
  return out;
};
(async () => {
  project();
  const game = await openGame({ seed: 'core' }),
    js = await game.evaluate(ask, SEEDS),
    errors = await game.close();
  if (errors.length) throw new Error(errors[0]);
  put('core.json', SEEDS);
  await godot('core');
  const gd = get('core-gd.json');
  const other = js.seeds.map((s, i) => parted(s, gd.seeds[i])).filter(Boolean);
  const bad = [
    parted(js.dice, gd.dice, 0),
    parted([js.v, js.shuffled, js.words], [gd.v, gd.shuffled, gd.words]),
  ];
  console.log(
    `10,000 dice, mixed lists, filled wording, the save's version: ${bad.filter(Boolean)[0] || 'the same'}`,
  );
  console.log(
    `Champions, gear, bags, bonds and grief: ${SEEDS - other.length}/${SEEDS} small towns the same`,
  );
  if (other.length) console.log(other.slice(0, 8).join('\n'));
  if (other.length || bad.some(Boolean)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
