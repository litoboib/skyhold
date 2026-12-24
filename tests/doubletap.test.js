// A double (or triple) tap does what one tap does: whatever the first has put under the finger is
// neither bought, paid for nor answered by the next (tapRepeats in js/dom.js).
const { withPage, newGame, tapsAt, eq, ok } = require('./lib');

const phone = { seed: 'taps', viewport: { width: 640, height: 360 }, touch: true };
// A town that can pay for anything, with this on screen; code is the page's.
const show = (page, code) =>
  page.evaluate(code => {
    SET.t3d = false;
    SET.town = 'map';
    saveSet();
    for (const k of ['wood', 'stone', 'food', 'herbs', 'ore', 'essence']) S.res[k] = 9000;
    S.manaCrystals = 90000;
    UI.view = 'game';
    (0, eval)(code);
    draw();
  }, code);
/** Taps the middle of sel n times, `every` ms apart, wherever things move meanwhile. */
async function taps(page, sel, n, every) {
  const b = page.locator(sel).first();
  await b.scrollIntoViewIfNeeded();
  const r = await b.boundingBox();
  await tapsAt(page, r.x + r.width / 2, r.y + r.height / 2, n, every);
}
const pause = page => page.waitForTimeout(700);

// A question opened by a button that lies just where its "yes" will be: three taps, slow enough
// for the last to come after the question's own wait.
const asked = (code, sel, count) => () =>
  withPage(phone, async page => {
    await newGame(page, 4);
    await show(page, code);
    const spot = await page.evaluate(sel => {
      const b = document.querySelector(sel);
      b.click();
      const y = document.querySelector('[data-ask=yes]').getBoundingClientRect(),
        x = y.x + y.width / 2;
      closeAsk();
      let box = b.parentElement;
      while (box !== document.body && !/auto|scroll/.test(getComputedStyle(box).overflowY))
        box = box.parentElement;
      if (box === document.body) box = document.scrollingElement;
      const o = b.getBoundingClientRect();
      box.scrollTop += o.y + o.height / 2 - (y.y + y.height / 2);
      const now = b.getBoundingClientRect(),
        at = Math.max(now.y, y.y) + 3;
      // The finger is on both the button and the answer that comes over it.
      return [
        x,
        at,
        at < Math.min(now.bottom, y.bottom) && b.contains(document.elementFromPoint(x, at)),
      ];
    }, sel);
    ok(spot[2], 'the answer comes up over the button: ' + spot);
    const was = await page.evaluate(count);
    await tapsAt(page, spot[0], spot[1], 3, 320);
    ok(await page.locator('#ask').isVisible(), 'the question still waits');
    eq(await page.evaluate(count), was, 'and nothing has been done');
    await pause(page);
    await page.locator('[data-ask=yes]').tap();
    ok((await page.evaluate(count)) !== was, 'a tap of its own answers it');
  });

module.exports = {
  'three taps on Synthesize ask, and dissolve nobody': asked(
    `UI.tab = 'synth'; UI.syF = [S.bench.find(c => !c.hero && !isOut(c.name)).name];`,
    '#sygo',
    'allC().length',
  ),
  'three taps on the promotion ask, and risk nobody’s life': asked(
    `for (const c of allC()) c.fl = 60; UI.tab = 'units'; UI.ugrid = false; UI.usel = 1; UI.utab = 'combat';`,
    '#promo',
    'S.res.essence',
  ),

  'a double tap in the store buys no skin; two taps with a look between them do': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      await show(page, `UI.tab = 'store'; UI.sf = 'all';`);
      const have = () => page.evaluate(() => [(S.skins || []).length, S.manaCrystals]);
      await taps(page, '[data-buy]', 3, 120);
      eq(await have(), [0, 90000], 'after three quick taps');
      await pause(page);
      await page.locator('[data-buy].cf').tap();
      eq((await have())[0], 1, 'confirmed');
    }),

  'a double tap raises the walls one level': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      // (With a word already there from the last time, the button stays where it is.)
      await show(page, `UI.tab = 'def'; UI.dmsg = t('def.raised', { n: 0 });`);
      const wall = () => page.evaluate(() => S.def.wall);
      await taps(page, '[data-da="wall"]', 3, 200);
      eq(await wall(), 1, 'one level of wall');
      await pause(page);
      await page.locator('[data-da="wall"]').tap();
      eq(await wall(), 2, 'the next with a new tap');
    }),

  'a double tap pays for one rune': () =>
    withPage(phone, async page => {
      await newGame(page, 2);
      await show(
        page,
        `const m = S.bench[0] || S.champs[1];
         Object.assign(m, { role: 'damage', cls: 'Mage', el: 'fire' });
         S.plots[1] = { k: 'tower', l: 6, hp: 9999, w: [m.name] };
         S.stash = [newItem(1)];
         Object.assign(UI, { tab: 'work', wk: 1, esel: 0, erune: 'water', emsg: 'x' });`,
      );
      const paid = () =>
        page.evaluate(() => {
          const c = enchCost(S.stash[0]);
          return Object.keys(c).map(
            k => (k === 'crystals' ? 90000 - S.manaCrystals : 9000 - S.res[k]) / c[k],
          );
        });
      await taps(page, '[data-ea]', 3, 120);
      ok(
        (await paid()).every(n => n === 1),
        'paid for once: ' + (await paid()),
      );
    }),

  'a double tap on Give to neither equips the piece nor sends it back, wherever the finger is':
    () =>
      withPage(phone, async page => {
        await newGame(page, 1);
        for (const tab of ['units', 'inv'])
          for (const part of [0.25, 0.75]) {
            await show(
              page,
              `const c = allUnits()[1].c;
             ensureInv(c);
             for (const it of Object.values(c.eq)) if (it) it.durability = 40;
             c.inv = c.inv.map(() => null);
             S.stash = [{ k: 'ring', p: 3, n: 'Given', durability: 40 }];
             Object.assign(UI, { tab: '${tab}', dbag: 'stash', ugrid: false, usel: 1, utab: 'gear', isel: { src: 'st', i: 0 } });`,
            );
            const gv = page.locator((tab === 'inv' ? '#stashv' : '#units') + ' #gv');
            await gv.scrollIntoViewIfNeeded();
            const b = await gv.boundingBox();
            await pause(page);
            await tapsAt(page, b.x + b.width * part, b.y + b.height / 2, 3, 120);
            eq(
              await page.evaluate(() => [
                allUnits()[1].c.inv[0]?.n,
                allUnits()[1].c.inv[0]?.durability,
                S.stash.length,
                S.manaCrystals,
              ]),
              ['Given', 40, 0, 90000],
              `${tab}, ${part} along the button`,
            );
          }
      }),

  'a double tap on Equip or Send to stash never repairs what comes under it': () =>
    withPage(phone, async page => {
      await newGame(page, 1);
      for (const [src, sel] of [
        ['inv', '#eq'],
        ['inv', '#st2'],
      ]) {
        await show(
          page,
          `const c = allUnits()[1].c;
           ensureInv(c);
           for (const it of Object.values(c.eq)) if (it) it.durability = 40;
           c.inv = c.inv.map(() => null);
           c.inv[0] = { ...c.eq.main };
           S.stash = Array.from({ length: 12 }, () => newItem(1));
           Object.assign(UI, { tab: 'units', ugrid: false, usel: 1, utab: 'gear', isel: { src: '${src}', i: 0 } });`,
        );
        // Scrolled so that the button to repair is where this one is, once this one has gone.
        const at = await page.evaluate(sel => {
          const pick = UI.isel,
            top = q => document.querySelector(q).getBoundingClientRect();
          UI.isel = null;
          draw();
          let box = document.querySelector('#repairEquipped').parentElement;
          while (box !== document.body && !/auto|scroll/.test(getComputedStyle(box).overflowY))
            box = box.parentElement;
          if (box === document.body) box = document.scrollingElement;
          for (box.scrollTop = 0; box.scrollTop < 5000;) {
            const was = box.scrollTop,
              fix = top('#repairEquipped');
            UI.isel = pick;
            draw();
            box.scrollTop = was;
            const b = top(sel),
              x = b.x + b.width / 2,
              y = b.y + b.height / 2,
              on = document.querySelector(sel).contains(document.elementFromPoint(x, y));
            if (on && x > fix.x && x < fix.right && y > fix.y && y < fix.bottom) return [x, y];
            UI.isel = null;
            draw();
            box.scrollTop = was + 10;
            if (box.scrollTop === was) return null;
          }
          return null;
        }, sel);
        ok(at, sel + ' can give way to the repair button');
        await pause(page);
        const first = await tapsAt(page, at[0], at[1], 1, 0);
        const under = await page.evaluate(
          at => document.elementFromPoint(at[0], at[1]).closest('button')?.id,
          at,
        );
        eq(under, 'repairEquipped', 'under the finger after ' + sel);
        await tapsAt(page, at[0], at[1], 2, 120, first + 120);
        eq(await page.evaluate(() => [S.manaCrystals, UI.isel]), [90000, null], sel);
      }
      await pause(page);
      await page.locator('#repairEquipped').tap();
      ok((await page.evaluate(() => S.manaCrystals)) < 90000, 'a tap of its own repairs');
    }),

  'a double tap on Camp sleeps, and does not break the camp it has just made': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      await show(page, `UI.tab = 'wild'; fight(1, { kits: 2 });`);
      await page.evaluate(() => {
        for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
        byItself(R, false);
        raidHud(true);
      });
      const camp = () => page.evaluate(() => [R.mist.kits, !!R.mist.sleepUntil]);
      await taps(page, '#rcamp', 2, 150);
      eq(await camp(), [1, true], 'asleep, one kit used');
      await pause(page);
      await page.locator('#rcamp').tap();
      eq(await camp(), [1, false], 'a tap of its own wakes them');
    }),

  'the second tap on a yes pays for nothing behind the question': () =>
    withPage(phone, async page => {
      await newGame(page, 2);
      await show(
        page,
        `Object.assign(allUnits()[1].c, { role: 'damage', cls: 'Mage', el: 'fire' });
         Object.assign(UI, { tab: 'units', ugrid: false, usel: 1, utab: 'combat' });`,
      );
      // The question over a mage's page, its "yes" just over another element.
      const at = await page.evaluate(() => {
        const chip = document.querySelector('[data-el="water"]');
        chip.scrollIntoView({ block: 'center' });
        ask({ q: '?', d: '', yes: 'yes', no: 'no' }, () => {});
        const r = chip.getBoundingClientRect(),
          y = document.querySelector('[data-ask=yes]');
        Object.assign(y.style, { position: 'fixed', left: r.x + 'px', top: r.y + 'px' });
        return [r.x + r.width / 2, r.y + r.height / 2];
      });
      await pause(page);
      await tapsAt(page, at[0], at[1], 2, 120);
      eq(
        await page.evaluate(() => [
          document.querySelector('#ask').open,
          allUnits()[1].c.el,
          S.manaCrystals,
        ]),
        [false, 'fire', 90000],
        'answered, and the mage as they were',
      );
    }),
};
