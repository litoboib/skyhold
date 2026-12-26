// The Blacksmith and the Apothecary on screen before anything is built for them (WAITS in
// js/stonebridgespots.js): named on the map from the start, a tap says what to build and what it
// costs, the streets name them and their keeper says it, and once built the place is the
// player's building as before. The rule itself is in tests/rules/townwaits.test.js.
const { withPage, newGame, inStreets, ok, eq, noErrors } = require('./lib');

const onMap = page =>
  page.evaluate(() => {
    UI.tab = 'town';
    SET.town = 'map';
    UI.msel = null;
    draw();
  });

module.exports = {
  'the map names the Blacksmith and the Apothecary from the start, clear of their neighbours': () =>
    withPage(async page => {
      await newGame(page);
      for (const [w, h, ts] of [
        [640, 360, 1],
        [640, 360, 1.3],
        [844, 390, 1],
        [844, 390, 1.3],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        await page.evaluate(ts => {
          SET.ts = ts;
          applyTextSize();
        }, ts);
        await onMap(page);
        const r = await page.evaluate(() => {
          const label = k =>
              document.querySelector(`.sbp[data-sel="${k}"] .sbb`)?.getBoundingClientRect(),
            hits = (a, b) =>
              !!a &&
              !!b &&
              a.left < b.right &&
              b.left < a.right &&
              a.top < b.bottom &&
              b.top < a.bottom,
            names = k =>
              document.querySelector(`.sbp[data-sel="${k}"]`)?.getAttribute('aria-label');
          return {
            names: [names('blacksmith'), names('apothecary')],
            shown: [label('blacksmith')?.width > 20, label('apothecary')?.width > 20],
            covers: ['synth', 'portal', 'lodge', 'chamber', 'wild', 'guard'].filter(
              k => hits(label('blacksmith'), label(k)) || hits(label('apothecary'), label(k)),
            ),
          };
        });
        eq(
          r,
          { names: ['Blacksmith', 'Apothecary'], shown: [true, true], covers: [] },
          `labels at ${w}x${h}, text ${ts}`,
        );
      }
      noErrors(page);
    }),

  'a tap says what to build and its price, and shows a free lot; once built it is the smithy': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize({ width: 640, height: 360 });
      await onMap(page);
      await page.locator('.sbp[data-sel="blacksmith"]').click();
      const said = await page.evaluate(() => {
        const panel = document.querySelector('.ip'),
          c = bcost('smithy', 0);
        return {
          title: panel.querySelector('h3').textContent,
          says: panel.querySelector('.pd').textContent,
          price: Object.keys(c).every(r => panel.textContent.includes('/' + c[r])),
          inView: panel.querySelector('.pb').getBoundingClientRect().bottom <= innerHeight,
        };
      });
      eq(
        said,
        {
          title: 'Blacksmith',
          says: 'No forge burns here yet. Build a Smithy on a free lot and the smith sets to work here.',
          price: true,
          inView: true,
        },
        'the Blacksmith before a Smithy',
      );
      await page.locator('.ip .pb').click();
      const lot = await page.evaluate(() => [
        typeof UI.msel === 'number' && S.plots[UI.msel] === null,
        !!document.querySelector('[data-bk="smithy"]'),
      ]);
      eq(lot, [true, true], 'a free lot is chosen, with the buildings to choose from');
      // Built: the waiting place is gone and the smithy is the building's one name.
      const built = await page.evaluate(() => {
        const plots = S.plots.slice();
        plots[UI.msel] = { k: 'smithy', l: 1, hp: maxHp({ k: 'smithy', l: 1 }), w: [] };
        setS({ ...S, plots });
        const i = UI.msel;
        UI.msel = null;
        draw();
        const pin = document.querySelector(`.sbp[data-sel="${i}"]`),
          m = placedAt('blacksmith'),
          [l, tp] = mapPct(...outline('blacksmith', m).mid);
        return {
          waiting: !!document.querySelector('.sbp[data-sel="blacksmith"]'),
          name: pin.getAttribute('aria-label'),
          onIt:
            Math.abs(parseFloat(pin.style.left) - l) < 0.2 &&
            Math.abs(parseFloat(pin.style.top) - tp) < 0.2,
          apothecary: !!document.querySelector('.sbp[data-sel="apothecary"]'),
        };
      });
      eq(
        built,
        { waiting: false, name: 'Smithy, level 1', onIt: true, apothecary: true },
        'the Blacksmith once a Smithy is built',
      );
      noErrors(page);
    }),

  'the streets name the Blacksmith, Places lists it and the smith says there is no forge yet': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize({ width: 640, height: 360 });
      await page.evaluate(() => {
        SET.anim = false;
        UI.tab = 'town';
        SET.town = 'walk';
        draw();
      });
      await inStreets(page);
      const r = await page.evaluate(() => {
        const place = SBP.list.find(p => p.q?.key === 'blacksmith'),
          listed = destinations().map(d => d.name);
        sqGo(place);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
        sqStep(0.05);
        const point = LANDMARKS.find(p => p.key === 'sbm.blacksmith');
        twStop(true);
        const guide = [...document.querySelectorAll('#tpan [data-ta="landmark"]')].map(
          b => b.textContent,
        );
        return {
          there: !!place && !!place.tag,
          listed: listed.filter(n => /Blacksmith|Apothecary/.test(n)).sort(),
          // (The smith is a model of the phone app: the single file has none, and the place's
          // panel says the same words there.)
          talk: [!!keeperOf(place.q), keeperWords(keeperOf(place.q)?.k, 'says', place.q)],
          atDoor: Math.hypot(SQ.x - point.door[0], SQ.z - point.door[1]) < 1.5,
          guide: guide.filter(n => /Blacksmith|Apothecary/.test(n)),
        };
      });
      eq(
        r,
        {
          there: true,
          listed: ['⚗️ Apothecary · not open yet', '🔨 Blacksmith · no forge yet'],
          talk: [
            !process.env.TEST_DIST,
            'No forge burns here yet. Build a Smithy on a free lot and the smith sets to work here.',
          ],
          atDoor: true,
          guide: ['Blacksmith', 'Apothecary'],
        },
        'the Blacksmith in the streets',
      );
      ok(await page.evaluate(() => !document.body.innerText.includes('sbm.')), 'no raw wording');
      noErrors(page);
    }),
};
