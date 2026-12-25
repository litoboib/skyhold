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
  // The fight stands still until the tap is in, the monsters where lead() put them. Left running, a
  // mage backs away from what is after them, and on a busy machine the tap came seconds later, with
  // nobody left in reach: the skill rightly did nothing.
  await page.evaluate(() => {
    R.speed = 0;
    const u = R.lead;
    R.gobs.forEach((g, i) => Object.assign(g, { x: u.x + 24 + i * 12, y: u.y - 12 + i * 12 }));
    // (And whoever was raised stands where it rose: its master may have backed away from it.)
    for (const c of R.clones || []) Object.assign(c, { x: u.x + 48, y: u.y + 12 });
  });
  await page.locator(b).tap({ timeout: LONG }); // (once it stands still)
  await page.waitForFunction(id => R.lead.hcd[id] > 0, id, { timeout: LONG });
  await page.evaluate(() => (R.speed = 1));
};

const phone = {
  seed: 'class-skills',
  viewport: { width: 640, height: 360 },
  touch: true,
};
/** @type {Record<string, any>} */
module.exports = {};
for (const [width, height] of [
  [640, 360],
  [840, 640],
])
  module.exports[`hold and slide sends Blink where the thumb says, at ${width}x${height}`] = () =>
    withPage({ ...phone, viewport: { width, height } }, async page => {
      await lead(page, 'Mage', ['blink']);
      await page.evaluate(() => (R.speed = 0));
      const b = page.locator('#rwheel [data-ra="d:blink"]');
      await b.scrollIntoViewIfNeeded();
      const box = /** @type {any} */ (await b.boundingBox()),
        cdp = await page.context().newCDPSession(page),
        x = box.x + box.width / 2,
        y = box.y + box.height / 2,
        send = (/** @type {any} */ type, /** @type {number[][]} */ ...at) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: at.map(([x, y]) => ({ x, y })),
          }),
        from = await page.evaluate(() => [R.lead.x, R.lead.y]);
      await send('touchStart', [x, y]);
      await page.waitForFunction(() => R.pv?.ring.look?.(null));
      await send('touchMove', [x - 20, y]);
      await send('touchMove', [x - 60, y]);
      await page.waitForFunction(() => R.pv?.off?.x < -40);
      // (What the ground shows as the thumb lifts is where they land.)
      const shown = await page.evaluate(() => {
        const { off, ring } = R.pv,
          p = ring.look({ x: R.lead.x + off.x, y: R.lead.y + off.y }).at;
        return [p.x, p.y];
      });
      await send('touchEnd');
      const at = await page.evaluate(() => [R.lead.x, R.lead.y]);
      ok(at[0] < from[0] - 20, `to the left: ${from} to ${at}`);
      ok(Math.hypot(at[0] - shown[0], at[1] - shown[1]) < 1, `as shown: ${shown}, not ${at}`);
    });
module.exports[
  'held, a skill that cannot be aimed says it aims itself, and one that can does not'
] = () =>
  withPage(phone, async page => {
    await lead(page, 'Necromancer', ['raise', 'withertouch']);
    await page.evaluate(() => (R.speed = 0));
    const cdp = await page.context().newCDPSession(page),
      hold = async (/** @type {string} */ id) => {
        const b = /** @type {any} */ (
          await page.locator(`#rwheel [data-ra="d:${id}"]`).boundingBox()
        );
        await page.evaluate(() => Object.assign(R, { msg: '', msgT: 0 }));
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }],
        });
        await page.waitForFunction(() => R.pv);
        // (Set after the button's own: by then it has said what it has to say.)
        await page.evaluate(() => new Promise(done => setTimeout(done, 450)));
        const msg = await page.evaluate(() => R.msg);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        return msg;
      };
    const says = await page.evaluate(() => t('raid.aim.self', { skill: DPS_SKILLS.raise.n }));
    eq(await hold('raise'), says, 'Raise');
    eq(await hold('withertouch'), '', 'Wither Touch shows its mark and can be slid');
  });
module.exports['who vanishes in the middle of a 3D fight is seen through, then solid again'] = () =>
  withPage(phone, async page => {
    await lead(page, 'Assassin', ['vanish']);
    await page.evaluate(() => {
      R.speed = 0;
      SET.t3d = true;
      t3Ensure();
    });
    await page.waitForFunction(() => D3?.R === R && D3.figs?.get(R.lead), null, { timeout: LONG });
    // Which program draws them: the solid one paints over whatever `opacity` says.
    const solid = (/** @type {number} */ hid) =>
      page.evaluate(async hid => {
        R.lead.hid = hid;
        const m = D3.figs.get(R.lead).mats[0],
          v = m.version;
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        return [m.transparent, m.version - v];
      }, hid);
    eq(await solid(0), [false, 0], 'solid, and left alone');
    eq(await solid(3), [true, 1], 'seen through, and the card is told once');
    eq(await solid(0), [false, 1], 'solid again');
  });
module.exports[
  'a button without the mana for it says how much it takes; Raise rests with nobody fallen'
] = () =>
  withPage(phone, async page => {
    await lead(page, 'Necromancer', ['raise', 'withertouch']);
    const look = (/** @type {number} */ mp, /** @type {boolean} */ dead) =>
      page.evaluate(
        ([mp, dead]) => {
          R.speed = 0;
          Object.assign(R.lead, { mp, scd: 0, hcd: {} });
          R.gobs[2].dead = dead;
          raidHud(true);
          return ['raise', 'withertouch'].map(id => {
            const b = /** @type {any} */ (document.querySelector(`[data-ra="d:${id}"]`)),
              em = b.querySelector('em');
            return [
              b.classList.contains('off'),
              b.classList.contains('dry'),
              em.textContent,
              em.scrollWidth <= em.clientWidth + 1,
            ];
          });
        },
        [mp, dead],
      );
    const need = await page.evaluate(() => [35, 25].map(n => t('raid.needs', { n })));
    eq(
      await look(0, true),
      need.map(s => [true, true, s, true]),
      'no mana',
    );
    eq(
      await look(100, true),
      need.map(() => [false, false, '', true]),
      'ready',
    );
    eq(
      (await look(100, false)).map(b => b[0]),
      [true, false],
      'nobody to raise',
    );
  });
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
