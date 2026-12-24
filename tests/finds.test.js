// "They found something" on the screen (js/findsview.js): the light in town, the card there and in
// the field, how far out on the trip's page and the map, and the guild's Enter button.
const { withPage, newGame, eq, ok } = require('./lib');
const phone = (seed, viewport = { width: 640, height: 360 }) => ({ seed, viewport, touch: true });

// A party out in the Mist with nobody after it, the player in town, and its next question at hand:
// a crystal vein where they stand.
const setOut = page =>
  page.evaluate(() => {
    SET.town = 'map';
    S.res.food = 60;
    fight(1, { fed: 7 });
    tripLeave();
    const r = trip();
    // No fights: only the questions matter here.
    for (const g of r.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
    r.mist.rollAt = 1e9;
  });
const find = (page, kind) =>
  page.evaluate(kind => {
    const r = trip(),
      { x, y } = r.lead;
    Object.assign(r.mist, {
      ask: null,
      last: null,
      askIn: 0,
      finds: [{ kind, x, y, day: 0, seed: 5 }],
    });
    tickFinds(r, 0.05);
  }, kind);

module.exports = {
  'in town the Mist button lights up; the card answers there, and says what came of it': () =>
    withPage(phone('light'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await find(page, 'vein');
      await page.waitForSelector('#tripchip.asks');
      eq(await page.locator('#finddlg').isVisible(), false, 'nothing opens by itself in town');
      await page.tap('#tripchip');
      await page.waitForSelector('#finddlg[open]');
      ok(await page.locator('#finddlg .findpic').isVisible(), 'a picture');
      eq(await page.locator('#finddlg .fans button').count(), 2, 'two big buttons');
      await page.tap('[data-ans="strike"]');
      await page.waitForFunction(() => trip().mist.ask?.step === 1);
      // The next blow is dangerous, and the card says so.
      ok(await page.locator('[data-ans="strike"] em').isVisible(), 'the danger is told');
      await page.waitForTimeout(700); // (two taps so close would be one: tapRepeats)
      await page.tap('[data-ans="stop"]');
      await page.waitForSelector('.ftold');
      ok((await page.textContent('.ftold')).includes('20'), 'what it gave');
      await page.tap('[data-ans="done"]');
      eq(
        await page.evaluate(() => [
          trip().mist.crystals,
          trip().mist.ask,
          byId('finddlg').open,
          byId('tripchip').classList.contains('asks'),
        ]),
        [20, null, false, false],
        'answered',
      );
    }),

  'the same card is there after the game is opened again, and answers from the trip’s page': () =>
    withPage(phone('again'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await find(page, 'box');
      await page.reload();
      await page.waitForFunction(() => window.trip?.()?.mist.ask);
      await page.evaluate(() => {
        UI.view = 'game';
        draw();
        openTrip();
      });
      await page.tap('#tripdlg [data-trip="ask"]');
      await page.waitForSelector('#finddlg[open] [data-ans="carry"]');
      await page.tap('[data-ans="carry"]');
      await page.waitForSelector('.ftold');
      eq(await page.evaluate(() => trip().mist.boxes.length), 1, 'they carry it');
    }),

  'in the field the card opens by itself, can be put aside, and gives way to a fight': () =>
    withPage(phone('field'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await page.evaluate(() => tripLook());
      await find(page, 'vein');
      await page.waitForSelector('#finddlg.field[open]');
      await page.tap('[data-ans="aside"]');
      await page.waitForSelector('#findagain', { state: 'visible' });
      eq(await page.locator('#finddlg').isVisible(), false, 'put aside');
      await page.tap('#findagain');
      await page.waitForSelector('#finddlg.field[open]');
      const during = await page.evaluate(() => {
        const g = R.gobs[0];
        Object.assign(g, { dead: false, aggro: true, x: R.lead.x + 900, y: R.lead.y });
        raidHud();
        const out = [byId('finddlg').open, byId('findagain').hidden, askChoose(R, 'strike')];
        Object.assign(g, { dead: true, aggro: false });
        raidHud();
        return [...out, byId('finddlg').open];
      });
      eq(during, [false, true, false, true], 'a fight comes first');
      await page.tap('[data-ans="stop"]');
      await page.waitForFunction(() => !trip().mist.ask && !byId('finddlg').open);
      ok(await page.evaluate(() => !!R && !R.over), 'still in the field');
    }),

  'how far out is told on the trip’s page and on the map, and they keep to it': () =>
    withPage(phone('far'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await page.evaluate(() => openTrip());
      await page.tap('#tripdlg [data-far="near"]');
      const on = sel =>
        page.evaluate(
          sel => [
            trip().mist.far,
            document.querySelector(sel + ' [aria-pressed="true"]')?.getAttribute('data-far'),
          ],
          sel,
        );
      eq(await on('#tripdlg'), ['near', 'near'], 'from town');
      await page.tap('#tripdlg [data-trip="look"]');
      await page.waitForFunction(() => R);
      await page.tap('#rmapb');
      await page.tap('#rmfar [data-far="half"]');
      eq(await on('#rmfar'), ['half', 'half'], 'on the map');
    }),

  'the guild’s Enter button and its warning are in sight at every size, wherever the page is': () =>
    withPage(phone('enter'), async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        S.res.food = 60;
        act('openwild');
      });
      for (const [width, height] of [
        [640, 360],
        [844, 390],
        [840, 640],
      ])
        for (const ts of ['1', '1.3']) {
          await page.setViewportSize({ width, height });
          const r = await page.evaluate(ts => {
            document.documentElement.style.setProperty('--ts', ts);
            const out = [];
            for (const to of [0, 0.5, 1]) {
              byId('game').scrollTop = to * byId('game').scrollHeight;
              for (const sel of ['[data-act="mist"]', '.guildgo .odds']) {
                const e = document.querySelector(sel),
                  b = e.getBoundingClientRect(),
                  hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
                if (b.top < 0 || b.bottom > innerHeight || !e.contains(hit)) out.push([sel, to]);
              }
            }
            return out;
          }, ts);
          eq(r, [], `${width}x${height}, text ${ts}`);
        }
      await page.evaluate(() => (byId('game').scrollTop = 0));
      await page.click('.farpick [data-far="near"]');
      eq(
        await page.evaluate(() => [
          document.querySelector('.farpick [aria-pressed="true"]').getAttribute('data-far'),
          document.querySelector('.guildgo .odds').textContent.length > 10,
        ]),
        ['near', true],
        'chosen at the guild',
      );
      await page.click('[data-act="mist"]');
      eq(await page.evaluate(() => R.mist.far), 'near', 'and they set out with it');
    }),
};
