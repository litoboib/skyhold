// The rules tests (tests/rules/) run the game's rules in Node, started by tests/rules/world.js in
// place of the page. This holds the two together: with the same dice and clock, the page and Node
// arrive at the same save. When it fails after a change to how a game starts (js/main.js), a town
// is founded (js/hero.js) or a draw tidies the save (draw() in js/ui.js), make the same change in
// tests/rules/world.js.
const { withPage, newGame, eq } = require('./lib'),
  { openGame } = require('./rules/lib'),
  steadySort = require('./rules/sort');

// The clock stands still, so no time passes between a step here and the same step there.
const still = () => {
  const at = Date.parse('2026-06-01T09:00:00Z');
  Date.now = () => at;
};
// Plays the same steps on the page and in Node; what each step gave, side by side.
async function both(steps) {
  const play = async (evaluate, found) => {
    const out = [];
    for (const step of steps) out.push(await (step === 'found' ? found() : evaluate(step)));
    return out;
  };
  let page = [],
    node = [],
    errors = [];
  await withPage({ seed: 'same', init: `(${steadySort})();(${still})();` }, async p => {
    page = await play(
      f => p.evaluate(f),
      () => newGame(p, 0),
    );
  });
  const game = await openGame({ seed: 'same', init: still });
  try {
    node = await play(game.evaluate, () => game.found(0));
  } finally {
    errors = await game.close();
  }
  eq(errors, [], 'errors logged in Node');
  return { page, node };
}
// Every place where two values differ: 'res.gold: 10 on the page, 9 in Node'. (Not the numbers of
// the town and its champions, which are never the same twice: numbers() in js/core.js.)
function differ(page, node, at = '') {
  if (page && node && typeof page === 'object' && typeof node === 'object')
    return [...new Set([...Object.keys(page), ...Object.keys(node)])].flatMap(k =>
      k === 'id' ? [] : differ(page[k], node[k], at ? at + '.' + k : k),
    );
  return page === node
    ? []
    : [`${at}: ${JSON.stringify(page)} on the page, ${JSON.stringify(node)} in Node`];
}
const save = () => JSON.parse(JSON.stringify(S));

module.exports = {
  'the rules in Node start a game and found a town as the page does': async () => {
    const { page, node } = await both([save, 'found', save]);
    eq(differ(page[0], node[0]), [], 'a new game');
    // How each champion spends free time is picked once the town is on screen.
    page[2].champs.forEach(c => delete c.idle);
    eq(differ(page[2], node[2]), [], 'a town just founded');
  },
  'the same dice give the same champions, town and battle in Node as on the page': async () => {
    const { page, node } = await both([
      // (still in the lobby, so no screen rolls the dice)
      () => {
        S.heroAsked = true;
        summon();
        S.res.gold = 5000;
        for (let i = 0; i < 6; i++) summonOne();
        return JSON.parse(JSON.stringify(S));
      },
      // Two days of work.
      () => {
        const [a, b] = S.bench;
        S.plots[0] = { k: 'farm', l: 2, hp: 100, w: [a.name] };
        S.plots[1] = { k: 'smithy', l: 1, hp: 100, w: [b.name] };
        Object.assign(S.res, { ore: 40, wood: 40 });
        for (let h = 0; h < 48; h++) {
          setWorld(worldNow() + HR);
          hapTick();
        }
        return JSON.parse(JSON.stringify(S));
      },
      // A battle's opening. (Not its end: the last digit of a sine differs between Node and a
      // browser, and by the end of a battle that can change who hit whom.)
      () => {
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const near = x => Math.round(x * 1e6) / 1e6;
        return [
          R.units.map(u => [u.name, u.hp, near(u.atk), u.def, near(u.cd)]),
          R.gobs.map(g => [g.k, near(g.x), near(g.y), near(g.hp), near(g.spd), g.pack]),
        ];
      },
    ]);
    eq(differ(page[0], node[0]), [], 'summons');
    eq(differ(page[1], node[1]), [], 'two days in town');
    eq(differ(page[2], node[2]), [], 'the opening of a battle');
  },
};
