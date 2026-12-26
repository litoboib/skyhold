// A leader killed in a battle on its screen: the news of it ("X has fallen! Y leads the party now")
// is told, whatever the screen or the player's hand does between the blow and the next step.
// (How long it stays: tests/rules/fellmsg.test.js.)
const { withPage, newGame, eq, ok } = require('./lib');

// A battle on level 1, stopped, with one goblin awake beside the leader, who has one health left.
const battle = async page => {
  await newGame(page, 3);
  return page.evaluate(() => {
    SET.t3d = false;
    startDungeon(1);
    R.speed = 0;
    R.msgT = 0;
    const lead = R.lead,
      g = R.gobs[0];
    R.gobs = [g];
    Object.assign(g, { k: 'goblin', rng: 0, hp: 9999, max: 9999, spawnAt: 0, spd: 0 });
    Object.assign(g, { x: lead.x + 18, y: lead.y, aggro: true, cd: 0, tgt: lead });
    g.threat?.set(lead, 99);
    R.units.forEach(u => Object.assign(u, { manual: true, cd: 99 }));
    lead.hp = 1;
    return lead.name;
  });
};
// The step in which the goblin's blow kills the leader, then `between`, then the next step.
const told = (page, between) =>
  page.evaluate(async between => {
    const was = R.lead;
    for (let i = 0; i < 200 && !was.dead; i++) raidStep(0.05);
    const died = was.dead && R.lead === was;
    if (between === 'frame') {
      // The battle goes on as on a phone: its picture is drawn between two steps.
      R.speed = 1;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise(r => setTimeout(r, 300));
    } else {
      if (between === 'key') raidNudge(1, 0);
      if (between === 'tap') raidTap(was.x + 60, was.y);
      raidStep(0.05);
    }
    return [died, R.lead !== was && !R.lead.dead, R.msg, R.fellMsg];
  }, between);

module.exports = Object.fromEntries(
  [
    ['frame', 'the picture is drawn'],
    ['key', 'an arrow key is pressed'],
    ['tap', 'the ground is tapped'],
  ].map(([between, words]) => [
    `the leader's fall is told when ${words} before the next step`,
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'fell' }, async page => {
        const name = await battle(page);
        const [died, led, msg, fell] = await told(page, between);
        ok(died, 'the blow killed the leader');
        ok(led, 'someone living leads');
        eq(msg, fell, 'the news is on the screen');
        ok(msg.includes(name), 'and names who fell');
      }),
  ]),
);
