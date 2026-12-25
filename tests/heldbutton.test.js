// A skill's button looks pressed while it is held, at every size of phone (js/heldbutton.js).
const { withPage, eq, ok } = require('./lib');
const { party } = require('./party');

const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
];
// A healer leads on the flat map, time standing still: Shield Bubble (tap it, then an ally) and Mend.
async function lead(page) {
  await page.evaluate(party => {
    S.heroAsked = true;
    (0, eval)(`(${party})`)(1, 1, [0, 1, 2]);
    SET.t3d = false;
    SET.taught = { 'raid.teach.lead': 1 };
    fight(1);
    R.lead = R.units.find(u => u.c.role === 'healer');
    Object.assign(R.lead, { mp: 1e4, mmax: 1e4, scd: 0 });
    R.speed = 0;
    raidHud(true);
  }, party.toString());
}
// How each skill button looks: [held, pressed in, its ring's colour].
const looks = page =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('#rwheel [data-ra]')].map(b => {
        const s = getComputedStyle(b);
        return [
          b.dataset.ra,
          [b.classList.contains('held'), s.transform !== 'none', s.borderTopColor].join(' '),
        ];
      }),
    ),
  );

/** @type {Record<string, any>} */
module.exports = {};
for (const [width, height] of SIZES)
  module.exports[
    `a held skill button is pressed in and bright, and let go it is not, at ${width}x${height}`
  ] = () =>
    withPage({ seed: 'held', viewport: { width, height }, touch: true }, async page => {
      await lead(page);
      const cdp = await page.context().newCDPSession(page),
        mid = async id => {
          const b = /** @type {any} */ (
            await page.locator(`#rwheel [data-ra="${id}"]`).boundingBox()
          );
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        },
        send = (type, ...touchPoints) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints }),
        rest = await looks(page),
        ids = Object.keys(rest),
        mend = ids.find(id => id.startsWith('h:')),
        held = 'true true rgb(255, 243, 200)';
      ok(mend && ids.length > 1, 'a heal and Shield Bubble on the wheel: ' + ids);
      ok(
        Object.values(rest).every(l => l.startsWith('false false')),
        'none held: ' + Object.values(rest),
      );

      await send('touchStart', await mid(mend));
      await page.waitForFunction(() => document.querySelector('#rwheel .held'));
      const now = await looks(page);
      eq(now[mend], held, 'the one under the thumb');
      eq(
        ids.filter(id => now[id].startsWith('true')),
        [mend],
        'and no other',
      );
      // The wheel is drawn anew under the thumb: still held.
      await page.evaluate(() => {
        byId('rwheel').dataset.sig = '';
        raidHud(true);
      });
      eq((await looks(page))[mend], held, 'drawn anew');
      // The whole button is still on the screen, ring and all.
      const box = await page.evaluate(() => {
        const r = /** @type {Element} */ (
          document.querySelector('#rwheel .held')
        ).getBoundingClientRect();
        return [r.left >= 3, r.top >= 3, r.right <= innerWidth - 3, r.bottom <= innerHeight - 3];
      });
      eq(box, [true, true, true, true], 'its bright ring fits the screen');
      await send('touchEnd');
      await page.waitForFunction(() => !document.querySelector('#rwheel .held'));
      eq(await looks(page), rest, 'let go: as before');

      // Shield Bubble waits for an ally: held until one is tapped, or it is tapped again.
      const bubble = await mid('b:bubble');
      await page.touchscreen.tap(bubble.x, bubble.y);
      await page.waitForFunction(() => R.pv?.pick);
      eq((await looks(page))['b:bubble'], held, 'waiting for an ally');
      await page.touchscreen.tap(bubble.x, bubble.y);
      await page.waitForFunction(() => !R.pv);
      await page.waitForFunction(() => !document.querySelector('#rwheel .held'));
    });
