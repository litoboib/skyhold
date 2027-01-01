// What the owner's phone showed wrong (held sideways it is nearly square, 840 by 640), and a small
// phone with it: buttons too low for a thumb, words that ignored the text size or broke in the
// middle, and things lying over one another once the letters are large.
const { withPage, newGame, inStreets, wait3d, eq } = require('./lib');

const PHONES = [
  { width: 640, height: 360 },
  { width: 840, height: 640 },
];
const LARGEST = 1.3;
const text = (page, ts) => page.evaluate(ts => ((SET.ts = ts), applyTextSize()), ts);
/** A case on each phone. */
const each = run => async () => {
  for (const viewport of PHONES)
    await withPage({ viewport, touch: true, seed: 'phonefit' }, page =>
      run(page, `${viewport.width}x${viewport.height}`),
    );
};
/** Those of the controls that are lower or narrower than a thumb needs (40 pixels). */
const low = (page, sel) =>
  page.evaluate(sel => {
    const all = [...document.querySelectorAll(sel)].filter(e => e.checkVisibility());
    if (!all.length) return ['none of ' + sel];
    return all
      .map(e => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 39.5 || r.width < 39.5)
      .map(({ e, r }) => `${e.id || e.textContent.trim()} ${r.width | 0}x${r.height | 0}`);
  }, sel);
/** How far one box lies over another, up and down (0: clear of it; null: one is not there). */
const over = (page, a, b) =>
  page.evaluate(
    ([a, b]) => {
      const [p, q] = [a, b].map(s => document.querySelector(s)?.getBoundingClientRect());
      if (!p?.width || !q?.width) return null;
      if (p.right <= q.left || q.right <= p.left) return 0;
      return Math.max(0, Math.round(Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)));
    },
    [a, b],
  );
/** Which of the boxes a lie over which of the boxes b (none of a in sight: said so). */
const clash = (page, a, b) =>
  page.evaluate(
    ([a, b]) => {
      const seen = q =>
          [...document.querySelectorAll(q)]
            .filter(e => e.checkVisibility({ visibilityProperty: true }))
            .map(e => ({ e, r: e.getBoundingClientRect() })),
        name = e => e.id || e.dataset.ra || e.className || e.textContent.trim();
      const all = seen(a);
      if (!all.length) return ['none of ' + a];
      return all.flatMap(({ e, r }) =>
        seen(b)
          .filter(
            ({ e: o, r: q }) =>
              o !== e &&
              Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 &&
              Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1,
          )
          .map(({ e: o }) => name(e) + ' over ' + name(o)),
      );
    },
    [a, b],
  );
/** Those whose words stand on more than one line. */
const twoLines = (page, sel) =>
  page.evaluate(
    sel =>
      [...document.querySelectorAll(sel)]
        .filter(e => e.checkVisibility())
        .filter(e => {
          const words = document.createRange(),
            walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT),
            rows = [];
          for (let n; (n = walk.nextNode());) {
            words.selectNodeContents(n);
            rows.push(...[...words.getClientRects()].filter(r => r.width));
          }
          // (On one line, every piece reaches below the top of every other.)
          return Math.max(...rows.map(r => r.top)) >= Math.min(...rows.map(r => r.bottom)) - 1;
        })
        .map(e => e.textContent.trim()),
    sel,
  );
/** A party of three out in the Mist, watched, led by hand, with the clock stopped and nobody about. */
const inMist = async page => {
  await newGame(page, 3);
  await page.evaluate(() => {
    S.res.food = 60;
    fight(1, { fed: 7, region: 'woods' });
    for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
    R.mist.rollAt = 1e9;
    byItself(R, false);
    R.speed = 0;
    raidHud(true);
  });
};

module.exports = {
  'Settings, the hero creator, the party, a champion and a place: every button is as high as a thumb':
    each(async (page, size) => {
      await page.evaluate(() => openSet(true));
      eq(await low(page, '#settings :is(select, input[type=range])'), [], size + ': settings');
      await page.evaluate(() => openSet(false));
      await newGame(page, 4);
      const tab = (tab, msel = null) =>
        page.evaluate(
          ([tab, msel]) => {
            Object.assign(UI, { tab, msel });
            SET.town = 'map';
            draw();
          },
          [tab, msel],
        );
      await tab('party');
      eq(await low(page, '.pbar button'), [], size + ': under a party card');
      await tab('town', 'guard');
      eq(await low(page, '.ip .pb'), [], size + ': the Town Hall on the map');
      await tab('units');
      await page.tap('#units .ccard');
      await page.waitForSelector('.stb button');
      eq(await low(page, '.stb button'), [], size + ': the pages of a champion');
      await page.evaluate(() => heroOpen());
      eq(await low(page, '#hero .hop'), [], size + ': the hero creator');
    }),
  'the list of places follows the text size, and its buttons are as high as a thumb': each(
    async (page, size) => {
      await newGame(page, 2);
      await page.evaluate(() => {
        SET.town = 'walk';
        S.heroAsked = true;
        draw();
      });
      await inStreets(page);
      await page.locator('#tbar .wx', { hasText: 'Places' }).tap();
      await page.waitForSelector('.sqHeading');
      const list = '#tpan :is(.sqDestination, .sqHeading button, summary)',
        letters = () =>
          page.evaluate(
            sel =>
              [sel, '.sqHeading', '.sqLandmarks summary'].map(q =>
                parseFloat(getComputedStyle(document.querySelector(q)).fontSize),
              ),
            '.sqDestination',
          );
      eq(await low(page, list), [], size);
      const plain = await letters();
      await text(page, LARGEST);
      const large = await letters();
      eq(
        large.map((n, i) => n > plain[i] * 1.2),
        [true, true, true],
        `${size}: larger (${plain} to ${large})`,
      );
      eq(
        await page.evaluate(() =>
          [...document.querySelectorAll('#tpan button')]
            .filter(e => e.scrollWidth > e.clientWidth + 1)
            .map(e => e.textContent),
        ),
        [],
        size + ': every name fits its button',
      );
    },
  ),
  'the first words of the streets are clear of the round button, in any letters': each(
    async (page, size) => {
      await newGame(page, 2);
      await page.evaluate(() => {
        SET.town = 'walk';
        S.heroAsked = true;
        draw();
      });
      await inStreets(page);
      // (By the fountain, which has a button.)
      await page.evaluate(() => sqStand(...SBP.list.find(p => p.pr === TPROPS[0]).door));
      await page.waitForSelector('#townwalk .nbub:not([hidden])');
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        const under = await page.evaluate(() => {
          twNote(t('walk.start', { name: 'Bartholomew' }));
          twPanel();
          const b = document.querySelector('#townwalk .nbub').getBoundingClientRect(),
            words = document.createRange();
          words.selectNodeContents(byId('tpan'));
          return [...words.getClientRects()].filter(
            r => r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom,
          ).length;
        });
        eq(under, 0, `${size}, letters ${ts}: lines under the button`);
      }
    },
  ),
  'in the largest letters no name of a piece of furniture breaks in the middle of a word': each(
    async (page, size) => {
      await newGame(page, 1);
      await text(page, LARGEST);
      await page.evaluate(() => enterRoom('lodge'));
      await page.tap('#ibuild');
      await page.waitForSelector('.ifur');
      const broken = await page.evaluate(async () => {
        await document.fonts.ready;
        const out = [];
        for (const e of document.querySelectorAll('.ifur > span')) {
          const node = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode(),
            words = document.createRange();
          for (const m of (node?.textContent || '').matchAll(/\S+/g)) {
            words.setStart(node, m.index);
            words.setEnd(node, m.index + m[0].length);
            if (new Set([...words.getClientRects()].map(r => Math.round(r.top))).size > 1)
              out.push(m[0]);
          }
        }
        return out;
      });
      eq(broken, [], size);
    },
  ),
  'in larger letters the words in a room leave the walking stick in sight': each(
    async (page, size) => {
      await newGame(page, 1);
      await page.evaluate(() => enterRoom('lodge'));
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        await page.waitForSelector('#inside .stick-home');
        eq(await over(page, '#inside .stick-home', '#ipan'), 0, `${size}, letters x ${ts}`);
      }
    },
  ),
  'the Mist button leaves the tabs free, with a question waiting too': each(async (page, size) => {
    await newGame(page, 3);
    await page.evaluate(() => {
      SET.town = 'map';
      S.res.food = 60;
      fight(1, { fed: 7 });
      tripLeave();
      const r = trip();
      for (const g of r.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
      r.mist.rollAt = 1e9;
      draw();
    });
    await page.waitForSelector('#tripchip');
    for (const asks of [false, true]) {
      if (asks)
        await page.evaluate(() => {
          const r = trip(),
            { x, y } = r.lead,
            finds = [{ kind: 'vein', x, y, day: 0, seed: 5 }];
          Object.assign(r.mist, { ask: null, last: null, askIn: 0, finds });
          tickFinds(r, 0.05);
        });
      if (asks) await page.waitForSelector('#tripchip.asks');
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        eq(await over(page, '#tripchip', '#ts'), 0, `${size}, asks ${asks}, letters x ${ts}`);
        const top = await page.evaluate(() => byId('tl').getBoundingClientRect().top);
        eq(top >= 0, true, `${size}: the first tab is on the screen`);
      }
    }
  }),
  'a find’s card in the field never cuts the battle’s own message in half': each(
    async (page, size) => {
      await newGame(page, 3);
      await page.evaluate(() => {
        S.res.food = 60;
        fight(1, { fed: 7 });
        for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
        const { x, y } = R.lead,
          finds = [{ kind: 'thick', x, y, day: 0, seed: 5 }];
        Object.assign(R.mist, { ask: null, last: null, askIn: 0, finds });
        tickFinds(R, 0.05);
        R.speed = 0;
        raidHud(true);
      });
      await page.waitForSelector('#finddlg.field[open]');
      const cut = await page.evaluate(() => {
        R.msgT = 60;
        raidHud(true);
        const m = byId('rmsg'),
          a = m.getBoundingClientRect(),
          b = byId('finddlg').getBoundingClientRect();
        return (
          !!m.textContent &&
          m.checkVisibility({ visibilityProperty: true }) &&
          a.left < b.right &&
          b.left < a.right &&
          a.top < b.bottom &&
          b.top < a.bottom
        );
      });
      eq(cut, false, size);
      await page.tap('#finddlg [data-ans="aside"]');
      await page.waitForSelector('#rmsg.on', { state: 'visible' });
    },
  ),
  'the circle round the one you pick stays clear of their name': each(async (page, size) => {
    await page.evaluate(() => {
      SET.t3d = true;
      t3Ensure();
      openingStep();
      openingChoose();
    });
    await wait3d(page);
    await page.tap('#town');
    await page.waitForFunction(() => stageNow()?.figs.length === 5);
    await page.tap('.op-cast button:nth-child(4)');
    await page.waitForFunction(() => stageNow().figs[3].ahead > 0.99);
    // (The lowest point of the circle as drawn, against the top of the letters of the name.)
    const gap = await page.evaluate(() => {
      const s = stageNow(),
        host = s.host.getBoundingClientRect(),
        at = s.ring.position,
        p = new THREE.Vector3(at.x, at.y, at.z + 0.43).project(s.cam),
        name = document.querySelector('.op-cast .on b').getBoundingClientRect();
      return Math.round(name.top - (host.top + ((1 - p.y) / 2) * host.height));
    });
    eq(gap >= -2, true, `${size}: ${gap} pixels between them`);
  }),
  'on a trip the buttons along the bottom stand on one line, clear of the stick, the skills and the arrow':
    each(async (page, size) => {
      await inMist(page);
      for (const ts of [1, 1.15, LARGEST])
        for (const awake of [false, true]) {
          await text(page, ts);
          const shown = await page.evaluate(awake => {
            // Hurt, with nothing awake: Rest. Something awake: Stay close, with its tick.
            Object.assign(R.gobs[0], { dead: false, aggro: awake, x: 5, y: 5 });
            R.lead.hp = R.lead.max / 4;
            R.close = awake;
            R.mist.kits = 10;
            raidHud(true);
            return [...document.querySelectorAll('.rbar > button')].filter(e => e.checkVisibility())
              .length;
          }, awake);
          const at = `${size}, letters x ${ts}, ${awake ? 'Stay close' : 'Rest'}`;
          eq(shown, 5, at + ': pack, camp, by hand, rest or stay close, to town');
          eq(await low(page, '.rbar > button'), [], at);
          eq(await twoLines(page, '.rbar > button'), [], at + ': one line each');
          eq(
            await clash(
              page,
              '.rbar > button, #rswitch button',
              '.stick-home, #rwheel .rwb, #rdash',
            ),
            [],
            at,
          );
        }
    }),
  'a find put aside: its button lies on no portrait, job or news, and the open card cuts neither':
    each(async (page, size) => {
      await inMist(page);
      await page.evaluate(() => {
        Object.assign(R.mist, { ask: null, askIn: 0, last: null, finds: [] });
        R.mist.contract = {
          ...board(S, 'woods').find(q => q.kind === 'rescue'),
          x: R.lead.x,
          y: R.lead.y,
        };
        tickFinds(R, 0.05);
      });
      const say = () =>
        page.evaluate(async () => {
          raidToast(t('find.traveler.shared', { n: 75 })); // (the longest news of a trip)
          R.msgT = 60;
          raidHud(true);
          // (What stands above it is measured a picture later.)
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        });
      const lines = '#rcontract .contractNote, #rmsg.on';
      await page.waitForSelector('#finddlg.field[open]');
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        await say();
        eq(await clash(page, '#finddlg', lines), [], `${size}, letters x ${ts}: the card`);
      }
      await page.tap('#finddlg [data-ans="aside"]');
      await page.waitForSelector('#findagain', { state: 'visible' });
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        await say();
        const at = `${size}, letters x ${ts}: the way back`;
        eq(await low(page, '#findagain'), [], at);
        await page.waitForSelector('#rmsg.on', { state: 'visible' });
        eq(
          await clash(page, '#findagain', lines + ', #rparty .rpm, #rtop, .stick-home, #rmapb'),
          [],
          at,
        );
      }
    }),
  'the potions laid out can be tapped with a monster’s card open': each(async (page, size) => {
    await newGame(page, 3);
    await page.evaluate(() => {
      startDungeon(1);
      R.speed = 0;
      const inv = (R.lead.c.inv = Array(10).fill(null));
      ['potionS', 'tonicS', 'potionM', 'tonicM'].forEach((k, i) => (inv[i] = { k, q: 3 }));
      raidHud(true);
    });
    await page.tap('.rwb.potx');
    await page.waitForSelector('.rpots .rpk');
    for (const ts of [1, LARGEST]) {
      await text(page, ts);
      const under = await page.evaluate(() => {
        infoShow(R.gobs[0]);
        raidHud(true);
        return [...document.querySelectorAll('.rpots .rpk')]
          .filter(e => {
            const r = e.getBoundingClientRect();
            return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          })
          .map(e => e.textContent);
      });
      eq(under, [], `${size}, letters x ${ts}`);
    }
  }),
  'with ten defenders a monster’s card leaves every skill and portrait free': each(
    async (page, size) => {
      await newGame(page, 7);
      await page.evaluate(() => {
        S.breakQ = 1;
        startDefense();
        byId('rgo').click();
        R.speed = 0;
        raidSelect(R.units[1]);
      });
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        await page.evaluate(async () => {
          infoShow(R.gobs[0]);
          raidHud(true);
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        });
        eq(
          await clash(page, '#rinfo', '#rwheel .rwb, #rparty .rpm, #rtop'),
          [],
          `${size}, letters x ${ts}`,
        );
      }
    },
  ),
  'Find a landmark follows the text size and lies on no name as the map opens': each(
    async (page, size) => {
      await newGame(page, 3);
      const letters = [];
      for (const ts of [1, 1.15, LARGEST]) {
        await text(page, ts);
        await page.evaluate(() => {
          Object.assign(UI, { tab: 'town', msel: null, mscroll: null });
          SET.town = 'map';
          draw();
        });
        const at = `${size}, letters x ${ts}`;
        eq(await low(page, '.sbFinder select'), [], at);
        eq(await clash(page, '.sbFinder', '.sbp .sbb, .hud > *, .bb, #fsay'), [], at);
        letters.push(
          await page.evaluate(() =>
            parseFloat(getComputedStyle(qs(document, '.sbFinder select')).fontSize),
          ),
        );
      }
      eq(letters[2] > letters[0] * 1.2, true, `${size}: larger (${letters})`);
      // With a place chosen, its Walk button too.
      await page.selectOption('.sbFinder select', { index: 1 });
      eq(await low(page, '.sbFinder :is(select, button:not([hidden]))'), [], size);
      const inside = await page.evaluate(() => {
        const a = qs(document, '.sbFinder').getBoundingClientRect(),
          b = qs(document, '.sbmv').getBoundingClientRect();
        return a.left >= b.left && a.right <= b.right;
      });
      eq(inside, true, size + ': within the map');
    },
  ),
  'what a workshop needs is read whole, clear of the button, as its panel opens': async () => {
    for (const viewport of [...PHONES, { width: 844, height: 390 }])
      await withPage({ viewport, touch: true, seed: 'phonefit' }, async page => {
        await newGame(page, 3);
        // (Stores as they are after a while: the longer the numbers, the more room they take.)
        await page.evaluate(() => {
          Object.assign(S.res, { wood: 2400, stone: 1800 });
          S.manaCrystals = 3600;
        });
        for (const ts of [1, 1.15, LARGEST])
          for (const place of ['blacksmith', 'apothecary', 'smithy', 'apoth']) {
            await text(page, ts);
            const at = `${place}, ${viewport.width}x${viewport.height}, letters x ${ts}`;
            const hid = await page.evaluate(place => {
              const waits = place in WAITS;
              Object.assign(UI, {
                tab: 'town',
                mscroll: null,
                msel: waits ? place : S.plots.findIndex(p => !p),
                bk: waits ? null : place,
              });
              SET.town = 'map';
              draw();
              const panel = qs(document, '.ip'),
                box = panel.getBoundingClientRect(),
                go = qs(panel, '.pb').getBoundingClientRect(),
                rows = [...panel.querySelectorAll('.pd, .mh, .mb em')];
              return [
                ...(rows.length < 4 ? ['only ' + rows.length + ' rows'] : []),
                ...(go.height < 39.5 || go.bottom > box.bottom + 1 ? ['the button'] : []),
                ...rows
                  .filter(e => {
                    const words = document.createRange();
                    words.selectNodeContents(e);
                    const r = words.getBoundingClientRect();
                    return r.bottom > go.top + 1 || r.top < box.top || r.right > box.right;
                  })
                  .map(e => e.textContent),
              ];
            }, place);
            eq(hid, [], at);
          }
      });
  },
};
