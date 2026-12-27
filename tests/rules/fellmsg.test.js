// The news that the leader fell ("X has fallen! Y leads the party now") stays up its whole time: a red
// circle's warning does not take its place, and other news waits until it has been read.
const { withGame, eq, ok } = require('./lib');

// A battle on level 1 with one monster, a boss beside the second champion and ready to strike; the
// leader has just died.
function fallen() {
  S.heroAsked = true;
  SET.t3d = false;
  SET.town = 'map';
  summon();
  summon();
  fight(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  R.speed = 1;
  R.msgT = 0;
  R.gobs = [R.gobs[0]];
  const [lead, next] = R.units,
    g = R.gobs[0];
  R.lead = lead;
  Object.assign(g, { k: 'goblin', rng: 0, boss: true, hp: 9999, max: 9999, spawnAt: 0 });
  Object.assign(g, { x: next.x + 20, y: next.y, aggro: true, cd: 0, spd: 0, tgt: next });
  R.units.forEach(u => Object.assign(u, { manual: true, cd: 99, hp: u.max }));
  return [lead.name, next.name];
}
// (The leader dies in the same go as the step that tells of it: on the built file a drawn frame
// between the two would pick the next leader first, js/nearby.js, and nothing would be told.)
const dies = 'Object.assign(R.lead, { hp: 0, dead: true });';

module.exports = {
  'a red circle that starts as the leader falls does not take the news of it away': () =>
    withGame({ seed: 'fell' }, async game => {
      const [lead] = await game.evaluate(fallen);
      await game.evaluate(`() => { ${dies} raidStep(0.05); }`);
      const r = await game.evaluate(() => {
        const g = R.gobs[0],
          seen = [];
        const first = [R.msg, !!g.windup];
        // (Its whole time on the screen: three seconds of the battle.)
        for (let i = 0; i < 56; i++) {
          raidStep(0.05);
          seen.push(R.msg);
        }
        const same = seen.every(m => m === R.fellMsg);
        return { first, same, circle: t('raid.circle'), leads: R.lead.name };
      });
      ok(r.leads !== lead, 'someone living leads');
      const news = await game.evaluate(
        ([a, b]) => t('raid.fell', { name: a }) + ' ' + t('raid.leadsNow', { name: b }),
        [lead, r.leads],
      );
      eq(r.first, [news, true], 'who fell and who leads, with the circle already on the ground');
      ok(r.same, 'and it stays for its three seconds');
      ok(news !== r.circle, 'the warning is another message');
    }),
  'after a leader falls, the living one with the shortest health bar leads': () =>
    withGame({ seed: 'fell' }, async game => {
      const leads = await game.evaluate(() => {
        S.heroAsked = true;
        SET.t3d = false;
        for (let i = 0; i < 4; i++) summon();
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        R.gobs = [];
        // How full each one's bar is, and how large. (The shortest has the most health in numbers.)
        const after = (...bars) => {
          R.units.forEach((u, i) =>
            Object.assign(u, { dead: false, max: bars[i][1], hp: bars[i][0] * bars[i][1] }),
          );
          R.lead = R.units[0];
          Object.assign(R.lead, { hp: 0, dead: true });
          delveLead();
          return R.units.indexOf(R.lead);
        };
        return {
          shortest: after([1, 100], [0.9, 50], [0.4, 400], [0.7, 60]),
          alike: after([1, 100], [0.5, 100], [0.5, 40], [0.8, 60]),
          chosen: (R.units[0].dead = false) || (delveLead(), R.units.indexOf(R.lead)),
        };
      });
      eq(
        leads,
        { shortest: 2, alike: 1, chosen: 1 },
        'who leads (and nobody takes over a living leader)',
      );
    }),
  'other news waits until the fall has been read, then shows': () =>
    withGame({ seed: 'fell' }, async game => {
      await game.evaluate(fallen);
      await game.evaluate(`() => { R.gobs[0].cd = 99; ${dies} raidStep(0.05); }`);
      const r = await game.evaluate(() => {
        const fell = R.msg;
        raidToast('first');
        raidToast('second');
        const during = R.msg === fell && R.msgT > 0;
        for (let i = 0; i < 70 && R.msg === fell; i++) raidStep(0.05);
        const after = [R.msg, R.msgT > 0];
        // And a second death is told at once.
        Object.assign(R.lead, { hp: 0, dead: true });
        raidStep(0.05);
        return { during, after, again: R.msg === R.fellMsg && R.msg !== fell };
      });
      eq(r, { during: true, after: ['second', true], again: true });
    }),
  'a job’s answer that cannot be given is said after the news of the fall, not over it': () =>
    withGame({ seed: 'fell' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        S.res.food = 90;
        S.noticeRoll = 2;
        fight(1, { region: 'woods', contract: 'trade' });
        byItself(R, false);
        R.speed = 1;
        R.gobs = [];
        R.mist.wood = 0; // (to barter takes three wood)
        const why = jobChoices(R)[0].why;
        // Said at once with nobody fallen...
        const plain = [chooseEvent(R, 0), R.msg === why];
        R.msgT = 0;
        // ...and with the leader just fallen, after that has had its time.
        Object.assign(R.lead, { hp: 0, dead: true });
        raidStep(0.05);
        const fell = R.msg;
        const no = chooseEvent(R, 0);
        const during = R.msg === fell && fell === R.fellMsg && R.msgT > 0;
        for (let i = 0; i < 70 && R.msg === fell; i++) raidStep(0.05);
        return { kind: R.mist.contract.kind, why: !!why, plain, no, during, after: R.msg === why };
      });
      eq(r, {
        kind: 'trade',
        why: true,
        plain: [false, true],
        no: false,
        during: true,
        after: true,
      });
    }),
  'with nobody fallen a red circle warns as before': () =>
    withGame({ seed: 'fell' }, async game => {
      await game.evaluate(fallen);
      const r = await game.evaluate(() => {
        Object.assign(R.units[0], { hp: R.units[0].max, dead: false });
        raidStep(0.05);
        return [R.msg === t('raid.circle'), !!R.gobs[0].windup];
      });
      eq(r, [true, true]);
    }),
};
