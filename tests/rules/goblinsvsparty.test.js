// Goblins against the party's way of fighting (shooters that keep their distance and give ground:
// js/fightstand.js; the tank's anger tally: js/aggro.js; followers' manners: js/follow.js), on the
// town's defense, the first fight in the street and dungeon level 1. Every fight is seeded and
// stepped by the rules alone, so nothing here hangs on the hour or the machine's speed, and each
// limit is several times what the fights show (written by each case).
const { withGame, ok, eq } = require('./lib');
const { person, party } = require('../../scripts/balanceplayer');
const { watch } = require('../goblinwatch');

/**
 * Runs inside the game: one fight to its end, watched (tests/goblinwatch.js).
 * mode 'defense' | 'dungeon' | 'street'; who leads: 'computer', 'person' (looks out and uses skills;
 * on the defense: sends everyone but the healer at the goblin nearest the gate),
 * 'plain' (the street: strikes the nearest), 'runner' (only ever runs from the nearest goblin; on the
 * defense every champion does), 'late' (as the computer, with every goblin kept from walking for
 * its first minute). third: the party's third champion, or which of the five in the street.
 */
const FIGHT = `([mode, who, third]) => {
  (${person})();
  globalThis.window = globalThis;
  if (mode !== 'street') (${party})([1, 1, third]);
  globalThis.skyAuto = who === 'computer' || who === 'late';
  if (mode === 'dungeon') startDungeon(1);
  else if (mode === 'defense') { S.breakQ = 1; startDefense(); R.speed = 1; }
  else { openingStep(); openingChoose(); openingTake(third); S.opening.step = 'street'; startStreet(); }
  const r = R, W = (${watch})(), think = balancePerson(true, () => {});
  const away = (u, far, go) => {
    const g = raidNearestGob(u, r.gobs.filter(o => !o.dead && R.t >= o.spawnAt));
    if (!g) return;
    const d = rdist(u, g) || 1;
    go(u.x + ((u.x - g.x) / d) * far, u.y + ((u.y - g.y) / d) * far);
  };
  let steps = 0;
  while (!r.over && steps < 20 * 60 * 30) {
    if (who === 'late') r.gobs.forEach(g => R.t >= g.spawnAt && R.t < g.spawnAt + 60 && (g.pin = 1));
    if (mode === 'street') {
      if (steps % 8 === 0) {
        if (who === 'runner') away(r.units[0], 80, delveTap);
        else if (r.street.k === 'walk') delveTap(r.gobs[0].x, r.gobs[0].y + 20);
        else {
          // (To the nearest, then the button: it walks nobody there.)
          const you = r.units[0],
            g = raidNearestGob(you, r.gobs.filter(o => R.t >= o.spawnAt)),
            far = shoots(you) ? RAID.shootRange * 0.9 : 26;
          if (g && rdist(you, g) < far) raidFire(true, Math.atan2(g.y - you.y, g.x - you.x));
          else if (g) delveTap(g.x, g.y);
        }
      }
    } else if (who === 'runner') {
      if (steps % 5 === 0) r.units.forEach(u => u.dead || away(u, 48, (x, y) => raidOrderMove(u, x, y)));
    } else if (who === 'person' && mode === 'defense') {
      // (Nobody leads on the wall: a person picks each champion and points at a goblin.)
      const g = r.gobs.filter(o => !o.dead && R.t >= o.spawnAt).sort((a, b) => b.y - a.y)[0];
      if (g && steps % 20 === 0)
        r.units.forEach(u => u.dead || u.beh === 'healer' || (u.order = { k: 'attack', g }));
    } else if (who === 'person') {
      if (steps % 5 === 0) think();
      if (r.won) raidFinish(true);
    }
    W.step(0.05);
    steps++;
  }
  return { ...W.report(), over: r.over, grid: !!r.map.grid, gobs: r.gobs.length };
}`;
/** One fight in a game of its own. @returns {Promise<any>} */
async function fight(seed, mode, who, third) {
  let out;
  await withGame({ seed }, async game => {
    if (mode !== 'street') await game.found(2);
    out = await game.evaluate(FIGHT, [mode, who, third]);
  });
  return out;
}
/** The fights, one after another. @returns {Promise<any[]>} */
async function fights(list) {
  const out = [];
  for (const [seed, mode, who, third] of list)
    out.push({
      ...(await fight(seed, mode, who, third)),
      name: [mode, who, third, seed].join(' '),
    });
  return out;
}
// No goblin stands doing nothing while the champion it is after is in sight, out of its reach, and
// nobody is in its way: at most STILL seconds on end (the fights show 0.1).
const STILL = 1;
// No goblin on these two small fields is struck for longer than this while walking after someone
// without striking once itself (the fights show 7 seconds on the defense, 3 in the street).
const UNANSWERED = 20;
function steady(all) {
  all.forEach(f => console.log(f.name, Math.round(f.secs), JSON.stringify(f.worst), f.gobs));
  for (const f of all) {
    ok(f.over, `${f.name}: the fight ended`);
    ok(f.worst.still <= STILL, `${f.name}: a ${f.worst.stillBy} stood ${f.worst.still} s`);
    ok(
      f.worst.unanswered <= UNANSWERED,
      `${f.name}: a ${f.worst.unansweredBy} was struck ${f.worst.unanswered} s without an answer`,
    );
  }
}

module.exports = {
  "the town's defense, the computer leading: no goblin stands still, none is led about":
    async () => {
      steady(
        await fights([
          ['gvp1', 'defense', 'computer', 'Archer'],
          ['gvp2', 'defense', 'computer', 'Mage'],
          ['gvp3', 'defense', 'computer', 'Assassin'],
        ]),
      );
    },
  "the town's defense, a person leading: no goblin stands still, none is led about": async () => {
    steady(
      await fights([
        ['gvp1', 'defense', 'person', 'Archer'],
        ['gvp2', 'defense', 'person', 'Mage'],
      ]),
    );
  },
  'the street, each of the five: no goblin stands still, none is led about': async () => {
    steady(await fights([0, 1, 2, 3, 4].map(i => ['gvp' + i, 'street', 'plain', i])));
  },
  'a champion who only ever runs in the street: the fight still ends': async () => {
    const [f] = await fights([['gvp1', 'street', 'runner', 3]]);
    ok(f.over, `it ended (${Math.round(f.secs)} s)`);
    ok(f.worst.still <= STILL, `a ${f.worst.stillBy} stood ${f.worst.still} s`);
  },
  "defenders who only ever run: the town's defense still ends": async () => {
    for (const third of ['Archer', 'Mage']) {
      const [f] = await fights([['gvp1', 'defense', 'runner', third]]);
      ok(f.over, `${third}: it ended (${Math.round(f.secs)} s)`);
    }
  },
  'goblins kept from walking for their first minute: the defense ends once they are loose':
    async () => {
      const [f] = await fights([['gvp1', 'defense', 'late', 'Archer']]);
      ok(f.over, `it ended (${Math.round(f.secs)} s)`);
      // (Nothing on this field can wall a goblin off: it has no walls to walk round.)
      eq(f.grid, false);
    },
  'dungeon level 1, the computer leading: every goblin trick still happens': async () => {
    // A kobold lays its snare and it snaps shut on someone; a shaman starts its chant and finishes
    // one; a powder goblin lights its fuse and bursts; an archer aims along its line; a knight's
    // shield turns a blow; a goblin's cry wakes its pack; captains and the warchief mark their circle.
    const TRICKS = [
        'snare',
        'snap',
        'chant',
        'sung',
        'fuse',
        'burst',
        'line',
        'block',
        'call',
      ].concat('circle', 'bossCircle'),
      all = [],
      sum = {};
    // Two battles. Some tricks come once or twice in one, and none of the warchief's where the party
    // falls on the way to it: what neither showed gets up to four battles more to come up.
    for (let n = 1; n <= 6 && (n <= 2 || TRICKS.some(k => !sum[k])); n++) {
      const [f] = await fights([['gvp' + n, 'dungeon', 'computer', n % 2 ? 'Archer' : 'Mage']]);
      all.push(f);
      for (const [k, x] of Object.entries({ ...f.tricks, ...f.seen })) sum[k] = (sum[k] || 0) + x;
    }
    for (const k of TRICKS) ok(sum[k] > 0, `${k} happened (${JSON.stringify(sum)})`);
    for (const f of all)
      ok(f.worst.still <= STILL, `${f.name}: a ${f.worst.stillBy} stood ${f.worst.still} s`);
    ok(
      all.every(f => f.over),
      'every fight ended',
    );
  },
};
