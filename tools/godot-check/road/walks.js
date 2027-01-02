// Walks on the road to the goblin town in today's game and in Godot, the same walk in both, compared at every step:
//   GODOT=/path/to/godot node tools/godot-check/road/walks.js [how many] [first=seed] [most=steps] [look=seed:step]
//   ... walks.js area=greywatch   the same walks in an area on trial (ROAD_TRIALS in js/roadtable.js) in place of the road
// Both areas, both ways through the Wood, one to three champions, walked by orders or with a held stick; home, on into
// the goblin town, and out again from an open circle; and now and then the game is closed and opened again.
const fs = require('fs'),
  path = require('path');
const { ROOT, PARTS, project, godot, put, get, parted, cutMath, game, run } = require('./lib');
const { WALKS } = require('./walking');
const said = process.argv.slice(2),
  opt = k => (said.find(a => a.startsWith(k + '=')) || '=').split('=')[1],
  [LOOK, AT] = opt('look').split(':').map(Number),
  N = LOOK || AT ? 1 : +(said.find(a => /^\d+$/.test(a)) || 56),
  FIRST = LOOK || AT ? LOOK : +opt('first'),
  MOST = +opt('most') || 5000,
  AREA = opt('area') || '';

// The march of a held stick (js/keys.js) without its page, as in ../battle/battles.js.
const keys = fs.readFileSync(path.join(ROOT, 'js/keys.js'), 'utf8'),
  from = keys.indexOf('const STRIDE = 48'),
  to = keys.indexOf('// The stick moved (d: a direction');
if (from < 0 || to < from) throw new Error('js/keys.js has changed: where is its march?');
const ask = `({ seeds, most, look, area }) => {
  (${cutMath})();
  Date.now = () => 1.7e12;
  let stickDir = null, stickGone, nextPicture = null;
  const steerDir = () => stickDir, keyScene = () => (R ? 'raid' : ''),
    requestAnimationFrame = f => ((nextPicture = f), 1), cancelAnimationFrame = () => (nextPicture = null);
  ${keys.slice(from, to).replace(/^export /gm, '')}
  ${WALKS}
  return seeds.map(seed => walked(seed, most, look, area));
}`;
const took = [0, 0];
async function part(k) {
  const seeds = [];
  for (let i = k; i < N; i += PARTS) seeds.push(FIRST + i);
  if (!seeds.length) return [];
  const start = Date.now(),
    one = await game(),
    js = await one.evaluate(
      { toString: () => ask },
      { seeds, most: MOST, look: AT || -9, area: AREA },
    ),
    errors = await one.close();
  if (errors.length) throw new Error(errors[0]);
  took[0] += Date.now() - start;
  put(
    `walks-${k}.json`,
    js.map(({ steps, said, heard, shown, end, did, ...rest }) => rest),
  );
  await godot('walks', k);
  took[1] += Date.now() - start;
  const gd = get(`walks-gd-${k}.json`);
  return js.map((a, i) => ({ a, b: gd[i], why: differ(a, gd[i]) }));
}
/** Without the numbers a phone gives each champion and town: never the same twice. */
const noNumbers = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' ? undefined : v)));
/** Where the two walks part, or ''. (The sum of the clocks may be off in its last digits: as in battles.js.) */
function differ(a, b) {
  const at = a.steps.findIndex((s, i) => {
    const o = b.steps[i] || [];
    return parted([s[0], s[1], s[3]], [o[0], o[1], o[3]], 0) || !(Math.abs(s[2] - o[2]) <= 1e-8);
  });
  const when = at < 0 ? Infinity : at,
    no = a.asked.findIndex((q, i) => (q[2] ?? '') !== (b.answers[i] ?? ''));
  if (no >= 0 && a.asked[no][0] <= when)
    return `step ${a.asked[no][0]}: ${JSON.stringify(a.asked[no])} answers ${b.answers[no]}`;
  if (at >= 0) return `step ${at} of ${a.n}: ${a.steps[at]} is ${b.steps[at]}`;
  return (
    parted(noNumbers(a.said), noNumbers(b.said), 1e-7, 'said') ||
    parted(a.heard, b.heard, 0, 'heard') ||
    parted(noNumbers(a.end), noNumbers(b.end), 1e-7, 'end')
  );
}
run(async () => {
  project();
  const all = (await Promise.all(Array.from({ length: PARTS }, (_, k) => part(k)))).flat(),
    bad = all.filter(x => x.why).sort((p, q) => p.a.seed - q.a.seed),
    sum = f => all.reduce((n, x) => n + f(x.a), 0),
    of = k => sum(a => a.did[k]);
  console.log(
    `The road: ${all.length - bad.length}/${all.length} walks the same at every one of ${sum(a => a.n)} steps`,
  );
  console.log(
    `(${[1, 2, 3].map(n => sum(a => +(a.size === n))).join(', ')} parties of one, two and three; ${sum(a => +a.stick)} with a held stick; ` +
      `${of('fields')} steps in the Fields, ${of('wood')} in the Wood${AREA ? `, ${of('rise')} in ${AREA} (${of('ruts')} walks by its second road)` : ''}; ${of('areas')} areas begun, ${of('east')} walks by the den's track, ${of('side')} by a side path (a named goblin felled in ${of('named')}; the scarecrow's blow in ${of('scarecrow')}, Sackfingers reached his friends in ${of('fled')}, the horn blown in ${of('horn')}, the warning line crossed in ${of('line')}, the thorn arch sprung in ${of('arch')}; a powder goblin's keg lit in ${of('lit')}, its circle marked in ${of('marked')}, burst in ${of('burst')}), ${of('home')} times home, ${of('town')} into the goblin town, ` +
      `${of('lost')} parties lost, ${of('fell')} champions fell, closed and opened ${of('reopened')} times)`,
  );
  for (const x of bad.slice(0, 12)) console.log(`walk ${x.a.seed}: ${x.why}`.slice(0, 900));
  console.log(
    `(seconds a part: today's game ${took.map(t => Math.round(t / PARTS / 1000)).join(', with Godot ')})`,
  );
  if (LOOK || AT)
    for (const [j, [i, who]] of all[0].a.shown.entries())
      for (const [n, o] of who.entries())
        if (parted(o, all[0].b.shown[j]?.[1][n], 0))
          console.log(`step ${i}:\n  ${o}\n  ${all[0].b.shown[j]?.[1][n]}`);
  if (bad.length) process.exitCode = 1;
});
