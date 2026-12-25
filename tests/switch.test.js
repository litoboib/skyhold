// The champions' small portraits under the big attack button, for the right thumb: a tap on one
// plays that champion (js/switchview.js). On both sideways phones they keep clear of the wheel, of
// the dash's arrow and of the row's other buttons, and are big enough for a thumb.
const { withPage, newGame, eq, ok } = require('./lib'),
  { party } = require('./party');

const sizes = [
  [640, 360],
  [844, 390],
];
const boxes = page =>
  page.evaluate(() => {
    const box = e => {
      const r = e.getBoundingClientRect();
      return [r.left, r.top, r.right, r.bottom].map(Math.round);
    };
    return {
      mine: [...document.querySelectorAll('#rswitch button')].map(box),
      others: [
        ...document.querySelectorAll(
          '#rwheel .rwb, #rdash, .rbar > button:not([hidden]), .stick-home',
        ),
      ]
        .filter(e => e.getClientRects().length)
        .map(box),
      on: [...document.querySelectorAll('#rswitch button')].map(b =>
        b.getAttribute('aria-pressed'),
      ),
      lead: R.units.indexOf(R.lead),
      big: box(document.querySelector('#rwheel .rwb.big')),
    };
  });
// (Where one lies across the row: a pressed button sits a hair lower.)
const across = m => [m[0], m[2]];
const apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];

module.exports = {
  'a tap on a portrait under the attack button plays that champion, on both sideways phones':
    async () => {
      for (const [width, height] of sizes)
        await withPage({ seed: 'switch', viewport: { width, height }, touch: true }, async page => {
          const size = width + 'x' + height;
          await newGame(page, 2);
          await page.evaluate(() => {
            SET.t3d = false;
            S.heroAsked = true;
            UI.busy = false;
            fight(1);
            raidHud(true);
          });
          await page.waitForSelector('#rswitch button');
          const b = await boxes(page);
          eq([b.mine.length, b.on, b.lead], [3, ['true', 'false', 'false'], 0], size + ': three');
          for (const m of b.mine) {
            ok(m[2] - m[0] >= 40 && m[3] - m[1] >= 40, size + ': big enough for a thumb');
            ok(m[0] >= 0 && m[2] <= width && m[3] <= height, size + ': on the screen');
            ok(m[1] >= b.big[3] && m[2] > b.big[0] - 60, size + ': under the attack button');
            for (const o of b.others) ok(apart(m, o), `${size}: clear of ${o} (${m})`);
          }
          ok(apart(b.mine[0], b.mine[1]) && apart(b.mine[1], b.mine[2]), size + ': apart');
          // The third one: theirs to play now, and the same spot again changes nothing.
          await page.tap('#rswitch button:nth-child(3)');
          await page.waitForFunction(() => R.lead === R.units[2]);
          await page.tap('#rswitch button:nth-child(3)');
          const c = await boxes(page);
          eq(
            [c.on, c.lead, c.mine.map(across)],
            [['false', 'false', 'true'], 2, b.mine.map(across)],
            size + ': the third',
          );
          // One who has fallen leaves a gap: the others stay where the thumb knows them.
          await page.evaluate(() => {
            Object.assign(R.units[1], { dead: true, hp: 0 });
            raidHud(true);
          });
          const d = await boxes(page);
          eq(
            d.mine.map(across),
            [b.mine[0], b.mine[2]].map(across),
            size + ': the fallen leave a gap',
          );
          await page.tap('#rswitch button:nth-child(1)');
          await page.waitForFunction(() => R.lead === R.units[0]);
          // Alone, there is nobody to change to.
          await page.evaluate(() => {
            Object.assign(R.units[2], { dead: true, hp: 0 });
            raidHud(true);
          });
          ok(await page.evaluate(() => byId('rswitch').hidden), size + ': alone, no row');
        });
    },
  'while the Shield Bubble waits for an ally, a small portrait picks them and nobody changes': () =>
    withPage({ seed: 'switch', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(`(${party})(1, 1)`);
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        UI.busy = false;
        fight(1);
        raidHud(true);
      });
      await page.waitForSelector('#rswitch button');
      const healer = await page.evaluate(() => R.units.findIndex(u => u.beh === 'healer')),
        tank = await page.evaluate(() => R.units.findIndex(u => u.beh === 'tank')),
        face = i => `#rswitch button[data-rsw="${i}"]`,
        now = () =>
          page.evaluate(() => ({
            lead: R.units.indexOf(R.lead),
            pick: !!R.pv?.pick,
            bubbles: R.units.map(u => +!!u.bub),
          }));
      await page.tap(face(healer));
      await page.waitForFunction(i => R.lead === R.units[i], healer);
      await page.waitForTimeout(700); // (two taps so close would be one: tapRepeats)
      await page.tap('#rwheel [data-ra="b:bubble"]');
      await page.waitForFunction(() => R.pv?.pick);
      await page.waitForTimeout(700);
      await page.tap(face(tank));
      await page.waitForFunction(i => R.units[i].bub, tank);
      const bubbles = [0, 0, 0];
      bubbles[tank] = 1;
      eq(await now(), { lead: healer, pick: false, bubbles }, 'the tank is shielded');
      // With nothing to pick, the same portrait changes the champion as ever.
      await page.waitForTimeout(700);
      await page.tap(face(tank));
      await page.waitForFunction(i => R.lead === R.units[i], tank);
    }),
};
