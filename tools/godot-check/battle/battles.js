// Battles fought in today's game and in Godot, the same battle in both, compared at every step:
//   GODOT=/path/to/godot node tools/godot-check/battle/battles.js <kind> [how many] [first=seed]
// kind: town     the goblin town (dungeon level 1), with a player who tries everything
//       stick    the same town, walked with a held stick
//       defense  a break into the town
//       street   the fight in the street that opens a new town
//       mist     trips into the Mist: the first day or so
//       trip     the same as the game runs them: the clock, looking in from town, the game closed and opened
//       home     whole trips of seven days (minutes)
//   most=<steps>         stops each battle there
//   look=<seed>:<step>   that battle alone, with everybody who differs round that step
// (Only level 1 and what comes out of it: the owner's rule for every check.)
const fs = require('fs'),
  path = require('path');
const { openGame } = require('../../../tests/rules/lib');
const { PARTS, project, godot, put, get, parted, cutMath } = require('./lib');
const { FIGHTS } = require('./fights');
const said = process.argv.slice(2),
  opt = k => (said.find(a => a.startsWith(k + '=')) || '=').split('=')[1],
  // How many fit in about a minute.
  USUAL = { town: 40, stick: 24, defense: 80, street: 60, mist: 16, trip: 8, home: 4 },
  KIND = said.find(a => a in USUAL) || 'town',
  first = +opt('first'),
  [LOOK, AT] = opt('look').split(':').map(Number),
  N = LOOK ? 1 : +(said.find(a => /^\d+$/.test(a)) || USUAL[KIND]),
  // How far a step's sums may be apart, as a share of them (0: not at all).
  NEAR = +(process.env.NEAR || 0);

/** The march of a held stick (js/keys.js) without its page: the text of that file, unchanged. A picture is drawn when
 * the player's part says so (nextPicture). */
const keys = fs.readFileSync(path.join(__dirname, '../../../js/keys.js'), 'utf8'),
  from = keys.indexOf('const STRIDE = 48'),
  to = keys.indexOf('// The stick moved (d: a direction');
if (from < 0 || to < from) throw new Error('js/keys.js has changed: where is its march?');
const STICK = `let stickDir = null, stickGone, nextPicture = null;
  const steerDir = () => stickDir, keyScene = () => (R ? 'raid' : ''),
    requestAnimationFrame = f => ((nextPicture = f), 1), cancelAnimationFrame = () => (nextPicture = null);
  ${keys.slice(from, to).replace(/^export /gm, '')}`;
/** Inside the game. */
const ask = `({ seeds, look, kind, most }) => {
  (${cutMath})();
  Date.now = () => 1.7e12;
  TRIP.save.calm = TRIP.save.fight = 1e9; // (nothing here is ever loaded again)
  ${STICK}
  ${FIGHTS}
  return seeds.map(seed => {
    withDice(seed, () => aTown(seed, kind));
    delete SET.taught;
    SET.lead = seed % 3 ? 'hand' : 'self';
    globalThis.skyAuto = kind === 'town' && seed % 6 === 5 ? 1 : 0;
    const how = withDice(seed + 1e6, () => KINDS[kind](seed)),
      cut = most && (how.most = Math.min(how.most, most)),
      tale = played(seed, kind, how, look);
    tale.auto = globalThis.skyAuto;
    globalThis.skyAuto = 0;
    return tale;
  });
}`;
const took = [0, 0];
async function part(k) {
  const seeds = [];
  for (let i = k; i < N; i += PARTS) seeds.push((LOOK || first) + i);
  if (!seeds.length) return [];
  const from = Date.now(),
    game = await openGame({ seed: 'battles' }),
    js = await game.evaluate(
      { toString: () => ask },
      { seeds, kind: KIND, most: +opt('most'), look: AT || -9 },
    ),
    errors = await game.close();
  if (errors.length) throw new Error(errors[0]);
  took[0] += Date.now() - from;
  const name = `${KIND}-${k}`,
    asked = js.map(({ steps, said, heard, end, shown, ...rest }) => ({
      ...rest,
      n: steps.length - 1,
    }));
  put(`fights-${name}.json`, asked);
  await godot('battles', name);
  took[1] += Date.now() - from;
  const gd = get(`fights-gd-${name}.json`);
  return js.map((a, i) => ({ a, b: gd[i], why: differ(a, gd[i]) }));
}
/** Without the numbers a phone gives each champion and town: never the same twice. */
const noNumbers = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' ? undefined : v)));
const CLOCKS = 1e-8;
let apart = 0;
/** Where the two battles part, or ''. */
function differ(a, b) {
  // (The clocks are added up in another order: their sum may be off in its last digits, by CLOCKS at most.)
  const at = a.steps.findIndex((s, i) => {
    const o = b.steps[i] || [];
    apart = Math.max(apart, Math.abs(s[2] - o[2]) || 0);
    return parted(s.slice(0, 2), o.slice(0, 2), NEAR) || !(Math.abs(s[2] - o[2]) <= CLOCKS);
  });
  const when = at < 0 ? Infinity : at;
  // (What was asked is answered before the step.)
  const ask = a.asked.findIndex((q, i) => (q[2] ?? '') !== (b.answers[i] ?? ''));
  if (ask >= 0 && a.asked[ask][0] <= when)
    return `step ${a.asked[ask][0]}: ${JSON.stringify(a.asked[ask])} answers ${b.answers[ask]}`;
  if (at >= 0) return `step ${at} of ${a.steps.length - 1}: ${a.steps[at]} is ${b.steps[at]}`;
  return (
    parted(a.said, b.said, 0, 'said') ||
    parted(noNumbers(a.end), noNumbers(b.end), 1e-7, 'end') ||
    parted(a.heard, b.heard, 0, 'heard')
  );
}
const NAME = {
  town: 'The goblin town',
  stick: 'The goblin town with the stick',
  defense: 'Town defense',
  street: 'The street',
  mist: 'The Mist',
  trip: 'The Mist on the clock',
  home: 'Whole trips into the Mist',
};
(async () => {
  project();
  const all = (await Promise.all(Array.from({ length: PARTS }, (_, k) => part(k)))).flat(),
    bad = all.filter(x => x.why).sort((p, q) => p.a.seed - q.a.seed),
    sum = f => all.reduce((n, x) => n + f(x.a), 0),
    casts = {},
    orders = {};
  for (const { a } of all) {
    for (const k in a.end.casts) casts[k] = (casts[k] || 0) + a.end.casts[k];
    for (const [, c] of a.asked) orders[c.k] = (orders[c.k] || 0) + 1;
  }
  const list = o =>
    Object.entries(o)
      .map(([k, n]) => k + ' ' + n)
      .join(', ');
  console.log(
    `${NAME[KIND]}: ${all.length - bad.length}/${all.length} battles the same at every one of ${sum(a => a.steps.length - 1)} steps`,
  );
  console.log(
    `(${sum(a => +(a.end.over && (KIND === 'defense' ? !a.end.breached : a.end.won)))} won, ${sum(a => +(a.end.over && !(KIND === 'defense' ? !a.end.breached : a.end.won)))} lost, ${sum(a => +!a.end.over)} left unfinished; ` +
      `${sum(a => a.end.killed)} monsters and ${sum(a => a.end.dead.length)} champions fell; orders: ${list(orders)}; skills used: ${list(casts)})`,
  );
  // (What the two modes came to, js/mode.js: who lies hurt in the town after the battle, and after it was opened again.)
  const hurt = s => (s ? [...s.champs, ...(s.bench || [])].filter(c => c.hurtUntil).length : 0),
    normal = all.filter(x => x.a.end.town.mode === 'normal');
  console.log(
    `(modes: ${normal.length} Normal towns, ${all.filter(x => x.a.end.town.mode === 'hardcore').length} chosen Hardcore, ${all.filter(x => !x.a.end.town.mode).length} with none; in the Normal ones ${normal.reduce((n, x) => n + x.a.end.dead.length, 0)} fell, ${normal.reduce((n, x) => n + hurt(x.a.end.town), 0)} lay hurt at the end and ${normal.reduce((n, x) => n + (x.a.end.town.fallen || []).length, 0)} were buried; hurt after the game opened again ${sum(a => hurt(a.end.after))})`,
  );
  if (['mist', 'trip', 'home'].includes(KIND))
    console.log(
      `(asked about: ${list(
        all.reduce((o, { a }) => {
          for (const k of a.end.met) o[k] = (o[k] || 0) + 1;
          return o;
        }, {}),
      )})`,
    );
  const big = all.reduce((o, { a }) => {
    for (const k in a.troll) o[k] = (o[k] || 0) + a.troll[k];
    return o;
  }, {});
  if (Object.keys(big).length) console.log(`(the Granary Troll and the warchief: ${list(big)})`);
  const slashes = a =>
    a.asked.filter(q => q[1].id === 'c:sweep' && q[1].dir != null && q[2] === '').length;
  console.log(
    `(Sweeping Slash: ${sum(slashes)} aimed by hand, ${sum(a => a.heard['fx:freeze'] || 0)} of all slashes knocked monsters back)`,
  );
  for (const x of bad.slice(0, 12)) console.log(`battle ${x.a.seed}: ${x.why}`.slice(0, 900));
  console.log(`(the sums of all clocks never further apart than ${apart.toExponential(1)})`);
  console.log(
    `(seconds a part: today's game ${took.map(t => Math.round(t / PARTS / 1000)).join(', with Godot ')})`,
  );
  if (LOOK)
    for (const [j, [i, who]] of all[0].a.shown.entries())
      for (const [n, one] of who.entries())
        if (parted(one, all[0].b.shown[j][1][n], NEAR))
          console.log(`battle step ${i}:\n  ${one}\n  ${all[0].b.shown[j][1][n]}`);
  if (bad.length) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
