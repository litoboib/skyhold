// The two modes of a town on screen (js/modeview.js; the rules: tests/rules/modes.test.js): choosing
// one when a town is founded, the mark of a Hardcore town, who is hurt in a Normal one, and the one
// way from Normal to Hardcore. On the smallest phone at the largest text, and on a common one.
const { withPage, newGame, reloadWith, ok, eq } = require('./lib');

const SIZES = [
  { viewport: { width: 640, height: 360 }, ts: 1.3 },
  { viewport: { width: 844, height: 390 }, ts: 1 },
];
/** Runs fn on a page of each size, without 3D. */
const each = (/** @type {(page: any) => Promise<void>} */ fn) => async () => {
  for (const { viewport, ts } of SIZES)
    await withPage({ viewport, touch: true, seed: 'modes' }, async page => {
      await plain(page, ts);
      await fn(page);
    });
};
const plain = (page, ts) =>
  page.evaluate(ts => {
    SET.t3d = false;
    t3Ensure();
    SET.ts = ts;
    applyTextSize();
  }, ts);
// (A finger that taps the same spot twice in a row chooses only once: tapRepeats in js/dom.js.)
const tap = async (page, sel) => {
  await page.waitForTimeout(600);
  await page.tap(sel);
};
/** What of these is cut off, off the screen's sides, or (within: a page that does not scroll) below it. */
const wrong = (page, sel, still = false) =>
  page.evaluate(
    ([sel, still]) =>
      [...document.querySelectorAll(sel)]
        .filter(e => e.checkVisibility({ visibilityProperty: true }))
        .flatMap(e => {
          const r = e.getBoundingClientRect(),
            name = e.textContent.slice(0, 40);
          return [
            ...(r.left < 0 || r.right > innerWidth + 0.5 ? ['off the side: ' + name] : []),
            ...(still && (r.top < 0 || r.bottom > innerHeight + 0.5) ? ['off: ' + name] : []),
            ...(e.scrollWidth > e.clientWidth + 1 && e.clientWidth ? ['cut off: ' + name] : []),
            ...(still && e.scrollHeight > e.clientHeight + 1 && e.clientHeight
              ? ['too long: ' + name]
              : []),
          ];
        }),
    [sel, still],
  );
/** A Normal town where two of the party have just fallen; who they are. */
const fallen = page =>
  page.evaluate(() => {
    S.mode = 'normal';
    const two = S.champs.slice(0, 2);
    bury(two, { n: '', r: '', L: 1, by: 'raid' });
    save();
    draw();
    return two.map(c => c.name);
  });
const journal = async (page, tab) => {
  await page.evaluate(() => byId('journal-open').onclick());
  await tap(page, `#journal nav [data-value=${tab}]`);
};

module.exports = {
  'the game closed on the first journey, after the hero fell: the fairy no longer calls to the attack':
    async () => {
      for (const mode of ['normal', 'hardcore'])
        await withPage({ viewport: SIZES[0].viewport, touch: true, seed: 'first' }, async page => {
          await plain(page, 1);
          const raw = await page.evaluate(mode => {
            chooseMode(mode);
            openingStep();
            openingTake(0);
            openingOn(true);
            openingSetOut(
              openingFriends()
                .slice(0, 2)
                .map(c => c.name),
            );
            const u = R.units[0];
            u.saved = 1;
            raidHurtUnit(u, 1e9, R.gobs[0], '');
            raidStep(0.05);
            return localStorage.getItem('skyhold');
          }, mode);
          await reloadWith(page, raw);
          const r = await page.evaluate(() => {
            SET.town = 'map';
            draw();
            const lobby = byId('lsay').textContent;
            UI.view = 'game';
            UI.tab = 'town';
            draw();
            return { said: lobby + ' | ' + byId('fsay').textContent, over: !S.opening };
          });
          ok(!/under attack/.test(r.said), mode + ': ' + r.said);
          ok(r.over, mode + ': the opening is over');
        });
    },
  'a new town asks for its mode first, says what each means, and chooses none by itself': each(
    async page => {
      await page.tap('#town');
      await page.waitForSelector('#opening[data-step=mode]');
      const all = '#opening :is(.op-mode, .op-mode *, .op-top h2, .op-say p, .op-go)';
      eq(await wrong(page, all, true), [], 'all of it is in sight, without scrolling');
      const says = await page.textContent('.op-modes');
      ok(/3 days in bed, about 3 hours/.test(says), 'how long the hurt are hurt: ' + says);
      ok(/for good: the town can never become Normal/.test(says), 'that Hardcore is for good');
      eq(await page.locator('.op-mode[aria-pressed=true]').count(), 0, 'neither is picked');
      ok(await page.isDisabled('[data-op=found]'), 'and nothing goes on without a choice');
      await page.tap('[data-m=normal]');
      await page.tap('[data-m=hardcore]');
      eq(await page.getAttribute('[data-m=normal]', 'aria-pressed'), 'false', 'only one is lit');
      ok(/Hardcore/.test(await page.textContent('[data-op=found]')), 'the button names it');
      eq(await wrong(page, all, true), [], 'it still fits');
      eq(await page.evaluate(() => S.mode), undefined, 'looking chooses nothing');
      await tap(page, '[data-op=found]');
      eq(await page.evaluate(() => S.mode), 'hardcore', 'chosen');
    },
  ),
  'a mode chosen by mistake can be changed until the town is founded, and not after': each(
    async page => {
      await page.tap('#town');
      await page.tap('[data-m=hardcore]');
      await tap(page, '[data-op=found]');
      await page.evaluate(() => (openingChoose(), draw()));
      const five = await page.evaluate(() => S.opening.five.map(c => c.name).join());
      eq(await wrong(page, '#opening :is(.op-remode, .op-top h2)', true), [], 'the way back fits');
      const apart = await page.evaluate(() => {
        const [a, b] = ['.op-remode', '.op-top h2'].map(q =>
          qs(document, '#opening ' + q).getBoundingClientRect(),
        );
        return a.top >= b.bottom || a.right <= b.left;
      });
      ok(apart, 'and lies clear of the question');
      await tap(page, '[data-op=remode]');
      await page.waitForSelector('#opening[data-step=mode]');
      await page.tap('[data-m=normal]');
      await tap(page, '[data-op=found]');
      await page.evaluate(() => (openingChoose(), draw()));
      eq(await page.evaluate(() => S.opening.five.map(c => c.name).join()), five, 'the same five');
      await page.tap('.op-cast button:nth-child(1)');
      await tap(page, '[data-op=take]');
      eq(
        await page.evaluate(() => [
          S.mode,
          !!S.started,
          chooseMode('hardcore'),
          S.mode,
          !!document.querySelector('.op-remode'),
        ]),
        ['normal', true, false, 'normal', false],
        'founded: the choice is closed',
      );
    },
  ),
  'a Hardcore town carries its mark on the start screen and in the hall; a Normal one does not':
    each(async page => {
      await newGame(page);
      await page.evaluate(() => ((UI.view = 'lobby'), draw()));
      ok(await page.isVisible('#lmode .hcm'), 'on the start screen');
      eq(await wrong(page, '#lmode, #lmode *', true), [], 'it fits');
      const meets = await page.evaluate(() => {
        const a = qs(document, '#lmode .hcm').getBoundingClientRect();
        return ['#lsay', '#lres', '#brand b', '#town', '#lset'].filter(q => {
          const b = qs(document, q).getBoundingClientRect();
          return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        });
      });
      eq(meets, [], 'and lies over nothing');
      await journal(page, 'Heroes');
      ok(await page.isVisible('#journal header .hcm'), 'on the journal');
      ok(await page.isVisible('#journal .modec.hard .hcb'), 'its banner in the hall');
      eq(await page.locator('[data-j=harden]').count(), 0, 'and no way to another mode');
      eq(await wrong(page, '#journal :is(h2, h3, p, button, small)'), [], 'nothing is cut off');
      await page.evaluate(() => {
        byId('journal').close();
        S.mode = 'normal';
        draw();
      });
      eq(await page.locator('.hcm:visible').count(), 0, 'a Normal town has no mark');
    }),
  'the hurt: on their card, their page, the party screen, in the sickroom and in the news': each(
    async page => {
      await newGame(page, 5);
      const [one] = await fallen(page);
      await page.evaluate(() => ((UI.tab = 'units'), (UI.ugrid = true), draw()));
      eq(await page.locator('#units .ccard .ccw').count(), 2, 'two cards say so');
      ok(/Hurt/.test(await page.locator('#units .ccw').first().textContent()), 'in words');
      eq(await wrong(page, '#units .ccw'), [], 'they fit their cards');
      await page.locator('#units .ccard', { hasText: one }).tap();
      ok(/Hurt/.test(await page.textContent('#units .cloc')), 'on their page');
      // Nobody can put them in the party, and the screen says why.
      await tap(page, '#units #sw');
      ok(!(await page.evaluate(n => S.champs.some(c => c.name === n), one)), 'they stay in bed');
      ok((await page.textContent('#units .swno')).includes(one), 'and it says why');
      await page.evaluate(() => ((UI.tab = 'party'), (UI.usw = false), draw()));
      eq(await page.locator('#partyv .cgrid .ccw').count(), 2, 'in the reserve of the party');
      await page.evaluate(() => ((UI.tab = 'lodge'), draw()));
      const room = page.locator('#lodge h2:text-is("Sickroom") + .party');
      eq(await room.locator('.ch').count(), 2, 'in the sickroom');
      eq(await wrong(page, '#lodge .ch *'), [], 'nothing cut off there');
      await journal(page, 'Gazette');
      ok(
        (await page.textContent('#journal ol')).includes(one + ' fell and woke at the inn, hurt'),
        'in the news',
      );
      await page.evaluate(() => byId('journal').close());
      // Dressed in bed; and once they are well nothing speaks of it any more.
      await page.evaluate(() => {
        S.wt += 4 * 864e5;
        UI.tab = 'units';
        UI.ugrid = true;
        draw();
      });
      eq(await page.locator('#units .ccw').count(), 0, 'well again');
    },
  ),
  'with everyone down the guide says who is up first and when': each(async page => {
    await newGame(page, 1);
    await page.evaluate(() => {
      S.mode = 'normal';
      bury(allC(), { n: '', r: '', L: 1, by: 'raid' });
      draw();
    });
    ok(/Everyone is hurt/.test(await page.textContent('#fsay')), 'the tip');
    ok(!(await page.isVisible('#lost')), 'and the town has not fallen');
  }),
  'a fall in a Normal town ends with word that they live': each(async page => {
    await newGame(page);
    const name = await page.evaluate(() => {
      S.mode = 'normal';
      startDungeon(1);
      const u = R.units[1];
      raidHurtUnit(u, 1e6, null, 'slam');
      R.won = true;
      raidFinish(true);
      return u.name;
    });
    const said = await page.textContent('#rres');
    ok(/Down, but alive/.test(said) && said.includes(name), said);
    ok(!/will not return/.test(said), 'nothing of a death');
  }),
  'the report of a trip says what each champion keeps, whoever was struck down too': each(
    async page => {
      await newGame(page, 1);
      const says = await page.evaluate(() => {
        const of = more => {
          S.tripReport = {
            win: true,
            days: 3,
            home: ['Aria', 'Bram'],
            fallen: [],
            crystals: 900,
            share: 100,
            wood: 0,
            stone: 0,
            gear: [],
            kills: 2,
            rest: 2,
            notes: [],
            ...more,
          };
          return reportHtml();
        };
        const out = [of({ hurt: ['Cole'], shares: 3 }), of({})];
        delete S.tripReport;
        return out;
      });
      ok(
        /each champion keeps ◆ 100, whoever was struck down too.*receives ◆ 600/.test(says[0]),
        says[0],
      );
      ok(/each survivor keeps ◆ 100.*receives ◆ 700/.test(says[1]), says[1]);
    },
  ),

  'from Normal to Hardcore: asked first, for good, and the same after a reload': each(
    async page => {
      await newGame(page);
      await page.evaluate(() => ((S.mode = 'normal'), save(), draw()));
      await journal(page, 'Heroes');
      await tap(page, '[data-j=harden]');
      ok(/cannot be undone/.test(await page.textContent('#askd')), 'the warning');
      eq(await wrong(page, '#ask, #ask *', true), [], 'it fits');
      await tap(page, '#ask [data-ask=no]');
      eq(await page.evaluate(() => S.mode), 'normal', 'no is no');
      await tap(page, '[data-j=harden]');
      await tap(page, '#ask [data-ask=yes]');
      eq(await page.evaluate(() => S.mode), 'hardcore', 'yes');
      ok(await page.isVisible('#journal header .hcm'), 'the mark is there at once');
      eq(await page.locator('[data-j=harden]').count(), 0, 'and no button leads on or back');
      const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
      await reloadWith(page, raw.replace('"mode":"hardcore"', '"mode":"normal"'));
      // (If the second place had the note already, it is the one that says so, a moment after the
      // game opens; if not, the note is still beside the save: js/deathnote.js.)
      await page.waitForFunction(() => S.mode === 'hardcore');
      eq(await page.evaluate(() => S.mode), 'hardcore', 'an older copy does not take it back');
    },
  ),
};
