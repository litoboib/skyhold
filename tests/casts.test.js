// What the player taps in a fight where watching pays (docs/proposals/FIGHTS_NEXT.md, section 5):
// Shield Bash against a chanting shaman, the leader's own skills and the Setting for them.
// The rules themselves are in tests/rules/casts.test.js.
const { withPage, eq } = require('./lib');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;
const phone = { seed: 'casts', viewport: { width: 640, height: 360 }, touch: true };

// A tank leads, on open ground, with only the monsters a case asks for.
function start() {
  S.heroAsked = true;
  while (S.champs.length < 3) summon();
  S.champs[0].role = 'tank';
  fight(1);
  R.gobs.length = 2;
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  R.speed = 1;
  R.lead = R.units.find(u => u.beh === 'tank');
}
// A shaman beside the leader, chanting so long that only a skill can end it.
function chant() {
  const u = R.lead,
    g = R.gobs[0];
  Object.assign(g, { k: 'goblin_shaman', x: u.x + 50, y: u.y, spawnAt: 0, aggro: true });
  Object.assign(g, { hp: 1e6, max: 1e6, atk: 0, tgt: u });
  g.cast = { from: R.t, end: Infinity };
}
module.exports = {
  'a tap on Shield Bash breaks a chant, and its button calls for it': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      await page.evaluate(chant);
      const bash = page.locator('#rwheel [data-ra="k:bash"]');
      await page.waitForSelector('#rwheel [data-ra="k:bash"].now', { timeout: LONG });
      const box = await bash.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(() => !R.gobs[0].cast, null, { timeout: LONG });
      const r = await page.evaluate(() => [R.broken, R.lead.kcd > 0]);
      eq(r, [1, true], 'broken once, and the skill has its wait');
      await page.waitForSelector('#rwheel [data-ra="k:bash"].off:not(.now)', { timeout: LONG });
    }),

  'the leader’s skills wait for a tap until Settings say otherwise': () =>
    withPage(phone, async page => {
      const pick = async how => {
        await page.evaluate(() => openSet(true));
        await page.selectOption('#slead', how);
        await page.evaluate(() => byId('sclose').click());
      };
      const taunts = async () => {
        await page.evaluate(() => {
          // A goblin after the healer: a tank left alone taunts it.
          const g = R.gobs[1];
          Object.assign(g, { spawnAt: 0, x: R.lead.x + 60, y: R.lead.y, aggro: true, hp: 1e6 });
          Object.assign(g, { atk: 0, tgt: R.units.find(u => u !== R.lead), taunt: 0 });
          g.threat.clear();
          g.threat.set(g.tgt, 1e6);
          Object.assign(R.lead, { mp: 150, scd: 0 });
          window.from = R.t;
        });
        await page.waitForFunction(() => R.lead.mp < 150 || R.t > window.from + 2, null, {
          timeout: LONG,
        });
        return page.evaluate(() => R.lead.mp < 150);
      };
      eq(await page.evaluate(() => byId('slead').value), 'tap', 'to begin with');
      await page.evaluate(start);
      eq(await taunts(), false, 'waits');
      await page.evaluate(() => {
        SET.lead = undefined;
        raidFinish(false, true);
        raidClose();
      });
      await pick('self');
      eq(await page.evaluate(() => SET.lead), 'self', 'kept');
      await page.evaluate(start);
      eq(await taunts(), true, 'by themselves');
    }),
};
