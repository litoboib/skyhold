// The sums the comparisons stand on: with Num.matched, Godot's rules work out sines, angles and powers step by step
// (godot/rules/core/num.gd), and the check has today's game do the same (cutMath in lib.js). Here both are given the
// same numbers and must answer alike to the last digit; and the answers must be the machine's own to about 1e-15.
//   GODOT=/path/to/godot node tools/godot-check/battle/maths.js
const { project, godot, put, get, cutMath } = require('./lib');

/** The numbers asked about, as whole numbers over a power of two (which both read alike): [kind, a, b]. */
function questions() {
  let seed = 20261231;
  const whole = n => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  const all = [];
  for (let i = 0; i < 100000; i++) {
    all.push(['turn', whole(i % 3 ? 200000 : 80000000) - (i % 3 ? 100000 : 40000000), 0]);
    all.push(['angle', whole(60000) - 30000, i % 7 ? whole(60000) - 30000 : whole(5) - 2]);
    all.push(
      i % 2
        ? ['power', 1 + whole(1024), whole(80) - 20]
        : ['root', 1 + whole(4096), whole(128) - 64],
    );
  }
  for (const y of [0, 1, -1, 3, -3])
    for (const x of [0, 1, -1, 4, -4]) all.push(['angle', y, x], ['nought', y, x]);
  return all;
}
const bits = v => {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(v);
  return b.toString('hex');
};
/** maths.gd does the same, line for line. */
const answer = ([kind, a, b]) =>
  kind === 'turn'
    ? [Math.sin(a / 4096), Math.cos(a / 4096)]
    : kind === 'angle'
      ? [Math.atan2(a / 64, b / 64)]
      : kind === 'nought' // (a nought with a minus before it, as 0 * -1 gives)
        ? [Math.atan2(a * -0, b * -0), Math.atan2(a * -0, b), Math.atan2(a, b * -0)]
        : kind === 'power'
          ? [Math.pow(a / 256, b)]
          : [Math.pow(a / 256, b / 16)];

(async () => {
  const all = questions(),
    real = { sin: Math.sin, cos: Math.cos, atan2: Math.atan2, pow: Math.pow };
  const own = all.map(answer);
  cutMath();
  const here = all.map(answer);
  project();
  put('maths.json', all);
  await godot('maths');
  const there = get('maths-gd.json');
  let wrong = 0,
    far = 0,
    n = 0;
  all.forEach((q, i) =>
    here[i].forEach((v, k) => {
      n++;
      if (bits(v) !== there[i][k]) {
        if (wrong++ < 8) console.log(`  ${q}: ${v} (${bits(v)}) is ${there[i][k]} in Godot`);
      }
      const o = own[i][k],
        by = Math.abs(v - o) / Math.max(1, Math.abs(o));
      if (!Object.is(v, o) && !(by <= 4e-15)) {
        if (far++ < 8) console.log(`  ${q}: ${v}, the machine's own says ${o}`);
      }
    }),
  );
  Object.assign(Math, real);
  console.log(
    `Sines, angles and powers step by step: ${n - wrong}/${n} answers the same in both to the last digit; ` +
      `${n - far}/${n} within 4e-15 of the machine's own`,
  );
  process.exit(wrong || far ? 1 : 0);
})();
