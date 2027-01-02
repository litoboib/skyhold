// The healer's, the enhancer's, the sabotager's and the tank's own skills by touch on a phone held sideways: a held
// button shows on the ground who the skill is for, and a button with nothing to do rests and says
// why when it is tapped; every button is big enough for a thumb, whole on the screen and under
// nothing. The rules behind it are in tests/rules/supportpick.test.js.
const { withPage, tapsAt, eq, ok } = require('./lib'),
  { party } = require('./party');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;
const phone = { seed: 'support-touch', touch: true };

// A stopped battle on the flat map: a tank, a healer and a sabotager close together, three sturdy
// monsters beside them that do nothing.
async function begin(page, third = 'sabotager') {
  await page.evaluate(
    ([party, third]) => {
      S.heroAsked = true;
      (0, eval)(`(${party})`)(1, 6, [0, 1, 3]);
      S.champs[0].tskills = ['wind'];
      S.champs[1].heals = ['cleanse', 'mend'];
      Object.assign(S.champs[2], {
        role: third,
        sskills: third === 'sabotager' ? ['Hex', 'Snare'] : ['Vigor', 'Fury', 'Ward', 'War Banner'],
      });
      delete S.champs[2].cls;
      SET.t3d = false;
      SET.taught = { 'raid.teach.lead': 1, 'raid.teach.aim': 1 };
      fight(1);
      R.speed = 0;
      const at = R.units[0];
      R.units.forEach((u, i) => Object.assign(u, { x: at.x + i * 26, y: at.y, cd: 1e6, scd: 0 }));
      R.gobs.length = 3;
      R.gobs.forEach((g, i) => {
        Object.assign(g, { x: at.x + 30 + i * 14, y: at.y - 50, spawnAt: 0, aggro: true });
        Object.assign(g, { hp: 1e6, max: 1e6, atk: 0, cd: 1e6, tgt: at, rng: 0, spd: 0 });
      });
    },
    [party.toString(), third],
  );
  await page.waitForSelector('#rwheel [data-ra]', { timeout: LONG });
}
// Champion n leads; the wheel is theirs once its button `id` is there.
async function leads(page, n, id) {
  await page.evaluate(n => {
    R.lead = R.units[n];
    Object.assign(R, { pv: null, msg: '', msgT: 0 });
    raidHud(true);
  }, n);
  await page.waitForSelector(`#rwheel [data-ra="${id}"]`, { timeout: LONG });
}
const button = id => `#rwheel [data-ra="${id}"]`;
// A long look: a press this long shows who the skill is for and casts nothing (js/raidscreen.js).
const LOOK = 700;
// Presses the button and keeps the thumb down; returns what lifts it again. The thumb is lifted
// only once the press is a long look: how long the machine takes to look at the marks must not
// decide whether it was a tap.
async function hold(page, id) {
  const cdp = await page.context().newCDPSession(page),
    b = await page.locator(button(id)).boundingBox(),
    at = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }],
    from = Date.now(),
    finger = (type, touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: Date.now() / 1000 });
  await finger('touchStart', at);
  await page.waitForFunction(() => R.pv?.ring.look, null, { timeout: LONG });
  return async () => {
    await page.waitForTimeout(Math.max(0, LOOK - (Date.now() - from)));
    await finger('touchEnd', []);
    await page.waitForFunction(() => !R.pv, null, { timeout: LONG });
    await cdp.detach();
  };
}
// A quick tap on the button, which casts. (It carries its own time: a busy machine cannot make a
// long look of it.)
async function tap(page, id) {
  const b = await page.locator(button(id)).boundingBox();
  await tapsAt(page, b.x + b.width / 2, b.y + b.height / 2, 1);
}
// Who the held skill marks on the ground: their places in the party (or among the monsters).
const marked = (page, of) =>
  page.evaluate(of => R.pv.ring.look(null).hit.map(o => R[of].indexOf(o)), of);

// What a thumb could not do with the leader's buttons (nothing): each is at least THUMB wide and
// high, whole on the screen, has a name, and nothing lies over its middle.
const THUMB = 40;
const outOfReach = page =>
  page.evaluate(
    THUMB =>
      [...document.querySelectorAll('#rwheel [data-ra]')]
        .map(b => {
          const r = b.getBoundingClientRect(),
            top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            id = b.getAttribute('data-ra');
          if (r.width < THUMB || r.height < THUMB) return `${id} is ${r.width}x${r.height}`;
          if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight)
            return `${id} is off the screen`;
          if (!b.contains(top)) return `${id} is under something`;
          return b.getAttribute('aria-label') ? '' : `${id} has no name`;
        })
        .filter(Boolean),
    THUMB,
  );
// Why a resting button could not be used, as it stands on the screen: its words, and what is wrong
// with where they are (nothing): whole on the screen, letters of 12 px or more, over no button.
const said = page =>
  page.evaluate(() => {
    const e = document.getElementById('rmsg'),
      r = e.getBoundingClientRect(),
      over = [...document.querySelectorAll('#rwheel [data-ra]')].some(b => {
        const q = b.getBoundingClientRect();
        return q.x < r.right && q.right > r.x && q.y < r.bottom && q.bottom > r.y;
      });
    return [
      e.textContent,
      r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        ? ''
        : 'off the screen',
      parseFloat(getComputedStyle(e).fontSize) >= 12 ? '' : 'small letters',
      over ? 'over a button' : '',
    ];
  });

/** @type {Record<string, any>} */
module.exports = {};
for (const [width, height] of [
  [640, 360],
  [844, 390],
  [840, 640],
]) {
  module.exports[
    `held, each one's skill shows who it is for; resting, it says why (${width}x${height})`
  ] = () =>
    withPage({ ...phone, viewport: { width, height } }, async page => {
      await begin(page);

      // The sabotager: every monster for Hex, the three the Snare will hold.
      await leads(page, 2, 's:Hex');
      eq(await outOfReach(page), [], 'the sabotager’s buttons');
      let lift = await hold(page, 's:Hex');
      eq(await marked(page, 'gobs'), [0, 1, 2], 'Hex held');
      await lift();
      await tap(page, 's:Hex');
      await page.waitForFunction(() => R.debuff.Hex > 0, null, { timeout: LONG });
      await page.evaluate(() => (R.lead.scd = 0)); // (time stands still: no wait between two)
      lift = await hold(page, 's:Snare');
      eq(await marked(page, 'gobs'), [0, 1, 2], 'Snare held');
      await lift();
      await tap(page, 's:Snare');
      await page.waitForFunction(() => R.laid.some(l => l.k === 'Snare'), null, { timeout: LONG });

      // The tank: Second Wind rests while they are unhurt.
      await leads(page, 0, 'r:wind');
      await page.waitForSelector(button('r:wind') + '.off', { timeout: LONG });
      await page.locator(button('r:wind')).tap();
      await page.waitForFunction(() => R.msgT > 0 && R.msg === t('skill.no.unhurt'), null, {
        timeout: LONG,
      });
      eq(await said(page), [await page.evaluate(() => t('skill.no.unhurt')), '', '', ''], 'why');
      eq(await outOfReach(page), [], 'the tank’s buttons');
      eq(await page.evaluate(() => [R.lead.rcd || 0, !!R.lead.wind]), [0, false], 'nothing spent');
      await page.evaluate(() => {
        R.lead.hp = R.lead.max / 2;
        raidHud(true);
      });
      await page.waitForSelector(button('r:wind') + ':not(.off)', { timeout: LONG });
      lift = await hold(page, 'r:wind');
      eq(await marked(page, 'units'), [0], 'Second Wind held');
      await lift();
      await tap(page, 'r:wind');
      await page.waitForFunction(() => R.lead.wind, null, { timeout: LONG });

      // The healer: Cleanse rests until someone ails; Mending Light is for the hurt tank.
      await leads(page, 1, 'h:cleanse');
      await page.waitForSelector(button('h:cleanse') + '.off', { timeout: LONG });
      await page.locator(button('h:cleanse')).tap();
      await page.waitForFunction(() => R.msgT > 0 && R.msg === t('skill.no.ailing'), null, {
        timeout: LONG,
      });
      eq(await said(page), [await page.evaluate(() => t('skill.no.ailing')), '', '', ''], 'why');
      eq(await outOfReach(page), [], 'the healer’s buttons');
      await page.evaluate(() => {
        R.units[2].ails = [{ id: 'poison', left: 6, next: 1, amt: 2 }];
        raidHud(true);
      });
      await page.waitForSelector(button('h:cleanse') + ':not(.off)', { timeout: LONG });
      lift = await hold(page, 'h:cleanse');
      eq(await marked(page, 'units'), [2], 'Cleanse held');
      await lift();
      await tap(page, 'h:cleanse');
      await page.waitForFunction(() => !R.units[2].ails.length, null, { timeout: LONG });
      await page.evaluate(() => (R.lead.hgcd = 0));
      lift = await hold(page, 'h:mend');
      eq(await marked(page, 'units'), [0], 'Mending Light held');
      const was = await page.evaluate(() => R.units[0].hp);
      await lift();
      await tap(page, 'h:mend');
      await page.waitForFunction(was => R.units[0].hp > was, was, { timeout: LONG });
      ok(await page.evaluate(() => R.units[2].hp === R.units[2].max), 'the archer was not the one');
    });
  module.exports[
    `an enhancer’s four skills: resting with no monster awake, then for the whole party (${width}x${height})`
  ] = () =>
    withPage({ ...phone, viewport: { width, height } }, async page => {
      await begin(page, 'enhancer');
      // No monster awake: all four rest, and a tap says why.
      await page.evaluate(() => R.gobs.forEach(g => (g.aggro = false)));
      await leads(page, 2, 's:Vigor');
      for (const k of ['Vigor', 'Fury', 'Ward', 'War Banner'])
        await page.waitForSelector(button('s:' + k) + '.off', { timeout: LONG });
      eq(await outOfReach(page), [], 'the enhancer’s buttons');
      await page.locator(button('s:Fury')).tap();
      await page.waitForFunction(() => R.msgT > 0 && R.msg === t('skill.no.fight'), null, {
        timeout: LONG,
      });
      eq(await said(page), [await page.evaluate(() => t('skill.no.fight')), '', '', ''], 'why');
      eq(
        await page.evaluate(() => [R.lead.hcd?.Fury || 0, R.buff.Fury > 0]),
        [0, false],
        'nothing spent',
      );

      // They wake: Vigor is for all three, and so is the banner where it would stand.
      await page.evaluate(() => {
        R.gobs.forEach(g => (g.aggro = true));
        raidHud(true);
      });
      await page.waitForSelector(button('s:Vigor') + ':not(.off)', { timeout: LONG });
      let lift = await hold(page, 's:Vigor');
      eq(await marked(page, 'units'), [0, 1, 2], 'Vigor held');
      await lift();
      await tap(page, 's:Vigor');
      await page.waitForFunction(() => R.units.every(u => u.sh > 0), null, { timeout: LONG });
      await page.evaluate(() => (R.lead.scd = 0));
      lift = await hold(page, 's:War Banner');
      eq((await marked(page, 'units')).sort(), [0, 1, 2], 'War Banner held');
      await lift();
      await tap(page, 's:War Banner');
      await page.waitForFunction(() => R.laid.some(l => l.k === BANNER), null, { timeout: LONG });
    });
}
