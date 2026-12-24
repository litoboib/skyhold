// Each class's own skills on the screen (js/classskills.js): one tap uses them, each has a mark and
// a sound of its own, and a player whose champions traded a skill is told once. What the skills do
// is in tests/rules/classskills.test.js.
const fs = require('fs'),
  path = require('path');
const { withPage, reloadWith, eq, ok } = require('./lib');
const { party } = require('./party');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;

// A battle on the flat map led by one of class cls who knows only `skills`, three sturdy monsters
// close by that do nothing (dead: the third has fallen).
async function lead(page, cls, skills) {
  await page.evaluate(
    ([party, cls, skills]) => {
      S.heroAsked = true;
      (0, eval)(`(${party})`)(1, 1, [0, 1, 4]);
      const c = S.champs[2];
      Object.assign(c, { cls, dskills: skills });
      if (cls !== 'Mage') delete c.el;
      SET.t3d = false;
      fight(1);
      const u = (R.lead = R.units[2]);
      Object.assign(u, { mp: 1e4, mmax: 1e4, cd: 1e6, scd: 0 });
      R.gobs.length = 3;
      R.gobs.forEach((g, i) => {
        Object.assign(g, { x: u.x + 24 + i * 12, y: u.y - 12 + i * 12, spawnAt: 0, aggro: true });
        Object.assign(g, { hp: 1e6, max: 1e6, atk: 0, agi: -1e3, cd: 1e6, tgt: u, rng: 0 });
      });
      if (cls === 'Necromancer') R.gobs[2].dead = true;
      if (skills.includes('boneburst')) raiseDead(u, R.gobs[2]);
      R.speed = 1;
    },
    [party.toString(), cls, skills],
  );
}
const tapSkill = async (page, id) => {
  const b = `#rwheel [data-ra="d:${id}"]`;
  await page.locator(b).tap({ timeout: LONG }); // (once it stands still)
  await page.waitForFunction(id => R.lead.hcd[id] > 0, id, { timeout: LONG });
};

const phone = {
  seed: 'class-skills',
  viewport: { width: 640, height: 360 },
  touch: true,
};
/** @type {Record<string, any>} */
module.exports = {};
for (const [cls, skills] of Object.entries({
  Brawler: ['charge', 'grit', 'whirl'],
  Assassin: ['finish', 'bleed'],
  Archer: ['pin', 'longshot', 'barrage'],
  Mage: ['repel', 'blink'],
  Necromancer: ['raise', 'gravehands', 'withertouch'],
}))
  module.exports[`one tap uses each of the ${cls}’s own skills`] = () =>
    withPage(phone, async page => {
      await lead(page, cls, skills);
      for (const id of skills) {
        await tapSkill(page, id);
        await page.evaluate(() => (R.lead.scd = 0));
      }
    });
module.exports['one tap uses Bone Burst, and Grit shows on the portrait'] = () =>
  withPage(phone, async page => {
    await lead(page, 'Necromancer', ['boneburst']);
    await tapSkill(page, 'boneburst');
    await page.evaluate(() => Object.assign(R.lead, { grit: 1e6, gritBy: 0.4 }));
    await page.waitForFunction(
      () => [...document.querySelectorAll('#rparty img')].some(i => i.src === skillSrc('d:grit')),
      null,
      { timeout: LONG },
    );
  });

module.exports['every class skill has its own mark, with Animations on and off, and a sound'] =
  () =>
    withPage({ seed: 'class-marks' }, async page => {
      const wrong = await page.evaluate(() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 200;
        const x = ctx2d(cv),
          flat = (px, h, py) => ({ x: px, y: py - h * 12 }),
          wrong = [],
          kinds =
            'spin rush grit finish pin line rain burn hands blink repel raise bones touch cleanse';
        for (const anim of [true, false]) {
          SET.anim = anim;
          const seen = new Map();
          for (const as of kinds.split(' ')) {
            x.clearRect(0, 0, 200, 200);
            const f = { k: 'ring', x: 100, y: 100, r: 60, col: '#ffffff', as };
            Object.assign(f, { t: 0.5, full: 1, x2: 160, y2: 60, sure: true });
            const known = classMark(x, f);
            classFall(x, f, flat);
            const d = x.getImageData(0, 0, 200, 200).data;
            let shape = '';
            for (let i = 3; i < d.length; i += 4) shape += d[i] > 40 ? 1 : 0;
            if (!known || !shape.includes('1')) wrong.push(as + ' draws nothing');
            if (seen.has(shape)) wrong.push(as + ' looks like ' + seen.get(shape));
            seen.set(shape, as);
          }
        }
        for (const [id, k] of Object.entries({ ...CLASS_SKILLS, whirl: DPS_SKILLS.whirl }))
          if (!CLASS_SOUNDS[k.type]) wrong.push(id + ' has no sound');
        return wrong;
      });
      ok(!wrong.length, wrong.join(', '));
    });

module.exports['an old save’s Archer trades Bleed once, and the player is told once'] = () => {
  const raw = fs.readFileSync(path.join(__dirname, 'saves/2026-12-24-3c66b71.json'), 'utf8');
  return withPage({ clock: JSON.parse(raw).hapT + 60000 }, async page => {
    const look = () =>
      page.evaluate(() => {
        const c = S.champs.find(c => c.cls === 'Archer');
        return [c.dskills, byId('lnote').hidden ? '' : byId('lnote').textContent];
      });
    await reloadWith(page, raw);
    const [now, note] = await look();
    ok(now[0] === 'volley' && now.length === 2 && now[1] !== 'bleed', 'skills now: ' + now);
    ok(note.includes('gave up Bleed and learned'), 'told: ' + note);
    await page.evaluate(() => save());
    await reloadWith(page, await page.evaluate(() => localStorage.getItem('skyhold')));
    const [later, again] = await look();
    eq(later, now, 'the same skills the next time');
    ok(!again.includes('gave up'), 'not told again: ' + again);
  });
};
