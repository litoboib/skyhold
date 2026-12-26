// What is told of a wave in the town's defense: "stopped" only when nobody of it broke in.
const { withGame, eq } = require('./lib');

// The first wave of a town's defense: `inside` of its monsters break in, the rest are slain.
// Returns what was told, in order.
function wave(inside) {
  S.breakQ = 1;
  startDefense();
  R.speed = 1;
  const own = R.gobs.filter(g => g.camp === 0),
    told = [];
  own.forEach((g, i) => {
    R.msg = '';
    if (i < inside) raidBreach(g);
    else raidHurtGob(g, 1e6, R.units[0]);
    if (R.msg) told.push(R.msg);
  });
  return [own.length, R.map.camps[0].freed, told];
}
async function told(inside) {
  let r;
  await withGame({ seed: 'waves' }, async game => {
    await game.found(3);
    r = await game.evaluate(wave, inside);
  });
  return r;
}

module.exports = {
  'a wave that was slain to the last is stopped': async () =>
    eq(await told(0), [2, true, ['Wave 1 stopped']]),
  'a wave of which one broke into the town is over, not stopped': async () =>
    eq(await told(1), [2, true, ['1 monster has broken into town!', 'Wave 1 is over']]),
};
