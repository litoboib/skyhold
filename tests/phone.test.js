// The game on phones held sideways (the owner's choice: sideways only), a small screen and a
// large one, with touch. Nothing may stick
// out past the screen's sides, and every button must take taps from a finger-sized area
// (28 × 28 pixels around its middle; small buttons may reach past their drawn edge).
const { withPage, newGame, eq } = require('./lib');

const PHONES = {
  'small sideways phone': { width: 640, height: 360 },
  'large sideways phone': { width: 844, height: 390 },
};

// Problems on the screen as shown: elements past the sides, buttons too small to tap.
const problems = page =>
  page.evaluate(() => {
    const W = innerWidth,
      out = [],
      name = e =>
        (e.id ? '#' + e.id : e.className ? '.' + String(e.className).split(' ')[0] : e.tagName) +
        ' "' +
        (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 16) +
        '"';
    if (document.documentElement.scrollWidth > W) out.push('page scrolls sideways');
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      // Rows meant to scroll sideways (build bar, chips, tabs, parties) may hold more, and so
      // may the town map, which a finger drags.
      if (!r.width || !r.height || e.closest('[hidden], .bs, .chips, .stb, .party, .rparty, .sbmv'))
        continue;
      if (r.right > W + 1 || r.left < -1) out.push('past the side: ' + name(e));
    }
    // Map walkers (.wkr) are left out: one near the map's edge loses a sliver of its tap area
    // to the edge, and they are also reached in the streets.
    for (const e of document.querySelectorAll('button:not(.wkr), select, input')) {
      // Short sideways screens scroll panels: a player scrolls a button into view first.
      e.scrollIntoView({ block: 'center', inline: 'nearest' });
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.disabled) continue;
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      // Something else drawn on top (a panel over the map) is not this button's problem.
      const top = document.elementFromPoint(cx, cy);
      if (
        !top ||
        !(e === top || e.contains(top) || (e.labels && [...e.labels].some(l => l.contains(top))))
      )
        continue;
      // A tap near the middle that lands on what is behind the button (its row, the page) means
      // the button is too small there. Off screen, or on something drawn over it, is fine.
      const own = (x, y) => {
        const h = document.elementFromPoint(x, y);
        if (!h || h === e || (e.labels && [...e.labels].some(l => l.contains(h)))) return true;
        return !h.contains(e);
      };
      if (
        ![
          [-14, 0],
          [14, 0],
          [0, -14],
          [0, 14],
        ].every(([dx, dy]) => own(cx + dx, cy + dy))
      )
        out.push('small to tap: ' + name(e) + ` ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return [...new Set(out)];
  });

const upright = async (viewport, touch) => {
  let shown;
  await withPage({ viewport, touch }, async page => {
    shown = await page.evaluate(() => getComputedStyle(byId('turn')).display !== 'none');
  });
  return shown;
};

module.exports = Object.fromEntries([
  [
    'a phone held upright is asked to turn sideways; sideways, a computer or a mouse is not',
    async () => {
      eq(await upright({ width: 360, height: 640 }, true), true, 'upright phone');
      eq(await upright({ width: 640, height: 360 }, true), false, 'sideways phone');
      eq(await upright({ width: 400, height: 820 }, false), false, 'narrow window with a mouse');
    },
  ],
  ...Object.entries(PHONES).map(([phone, viewport]) => [
    `${phone}: every screen fits and every button is big enough to tap`,
    () =>
      withPage({ viewport, touch: true }, async page => {
        const seen = {};
        const look = async where => {
          const p = await problems(page);
          if (p.length) seen[where] = p;
        };
        await look('start');
        await page.evaluate(() => openSet(true));
        await look('settings');
        await page.evaluate(() => openSet(false));
        await newGame(page);
        for (const k of ['portal', 'chamber', 'lodge', 'wild', 0]) {
          await page.evaluate(k => {
            SET.town = 'map';
            UI.tab = 'town';
            UI.msel = k;
            draw();
          }, k);
          await look('map, ' + k + ' panel');
        }
        for (const tb of ['units', 'store']) {
          await page.evaluate(tb => {
            UI.msel = null;
            UI.tab = tb;
            draw();
          }, tb);
          await look(tb);
        }
        await page.evaluate(() => {
          UI.tab = 'town';
          startDungeon(1);
        });
        await page.waitForTimeout(300);
        await look('battle');
        // A tap on a champion in the party list picks them.
        // (The list is redrawn often, so tap the spot, not the element.)
        const at = await page.evaluate(() => {
          const r = document.querySelector('#rparty [data-ru="0"]').getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
        await page.touchscreen.tap(at.x, at.y);
        await page.waitForTimeout(100);
        eq(await page.evaluate(() => R.sel === R.units[0]), true, 'tapped a champion');
        // Their skills show, one button each: on the wheel above the party bars (the rest in
        // their panel at the top), the two not overlapping.
        eq(
          await page.evaluate(() => {
            const p = byId('rsel').getBoundingClientRect(),
              w = byId('rwheel').getBoundingClientRect(),
              bars = byId('rparty').getBoundingClientRect();
            return [
              document.querySelectorAll('#rsel [data-ra], #rwheel [data-ra]').length ===
                raidAbilities(R.sel).length,
              w.bottom <= bars.top,
              // the panel and the wheel do not overlap
              p.bottom <= w.top || p.right <= w.left,
            ];
          }),
          [true, true, true],
          'skills shown above the party bars',
        );
        await look('battle, champion picked');
        eq(seen, {}, 'problems');
      }),
  ]),
]);
