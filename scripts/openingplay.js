// Measures the street fight that opens a new town (js/openingstreet.js), played by itself many times
// by each of the five: how often the main character falls, how hurt they get and how long it takes.
//   node scripts/openingplay.js [games, 200]
// Four ways to play: 'good' strikes, uses skills and leaves the red circles; 'plain' only strikes;
// 'slow' strikes once every two seconds and does nothing else; 'idle' walks to the first goblin and
// then never touches the screen again (they still fight what comes near them by themselves).
const { withGame } = require('../tests/rules/lib');
const N = +(process.argv[2] || 200),
  NAMES = ['tank', 'healer', 'assassin', 'archer', 'mage'];

const play = ({ i, how, n, base }) => {
  const out = [];
  for (let g = 0; g < n; g++) {
    raidForget();
    RUN.busy = false;
    setS(fresh());
    for (let k = 0; k < (base + g) % 7; k++) rand();
    openingStep();
    openingChoose();
    openingTake(i);
    openingOn();
    startStreet();
    const you = R.units[0];
    let least = 1;
    for (let s = 0; s < 40 * 60 * 5 && !R.over; s++) {
      const near = raidNearestGob(
        you,
        R.gobs.filter(o => R.t >= o.spawnAt),
      );
      if (R.street.k === 'walk') s % 8 || delveTap(R.gobs[0].x, R.gobs[0].y + 20);
      else if (near && how !== 'idle' && s % (how === 'slow' ? 80 : 16) === 0) {
        // (Near enough they strike, or shoot; else they steer to it.)
        const at = Math.atan2(near.y - you.y, near.x - you.x);
        if (rdist(you, near) < (shoots(you) ? RAID.shootRange * 0.9 : 26)) raidAttack(you, at);
        else delveTap(near.x, near.y);
        if (how === 'good')
          for (const a of raidAbilities(you)) if (!a.ring?.pick) raidCast(you, a.id);
      }
      const z = how === 'good' && dangerZones().find(o => rdist(you, o.windup) < o.windup.radius);
      if (z && s % 20 === 0) steerDash(you, null);
      raidStep(0.025);
      least = Math.min(least, you.hp / you.max);
    }
    out.push({ won: !!R.won, dead: you.dead, least, t: R.t, guards: R.clones.length });
  }
  return out;
};

(async () => {
  console.log('who       how    won   fell  least health (mean, worst)  seconds  guards left');
  // (Each of the five in a thread of its own.)
  const lines = await Promise.all(
    NAMES.map(async (name, i) => {
      const said = [];
      for (const how of ['good', 'plain', 'slow', 'idle'])
        await withGame({ seed: `street-${i}-${how}` }, async game => {
          const r = await game.evaluate(play, { i, how, n: N, base: i }),
            mean = f => r.reduce((a, x) => a + f(x), 0) / r.length,
            pc = v => Math.round(v * 100) + '%';
          said.push(
            name.padEnd(10) +
              how.padEnd(7) +
              `${r.filter(x => x.won).length}/${N}`.padEnd(9) +
              String(r.filter(x => x.dead).length).padEnd(6) +
              `${pc(mean(x => x.least))}, ${pc(Math.min(...r.map(x => x.least)))}`.padEnd(26) +
              mean(x => x.t)
                .toFixed(0)
                .padEnd(9) +
              mean(x => x.guards).toFixed(1),
          );
        });
      return said;
    }),
  );
  console.log(lines.flat().join('\n'));
})();
