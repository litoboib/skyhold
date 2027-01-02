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
  'the traveler, the stone and the thick mist are answered in the field, and it shows after': () =>
    withPage(phone('three'), async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        S.res.food = 60;
        fight(1, { fed: 7 });
        for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
      });
      const say = async (kind, k) => {
        await page.evaluate(() => (trip().mist.crystals = 100));
        await find(page, kind);
        await page.waitForSelector(`#finddlg.field [data-ans="${k}"]:not(:disabled)`);
        eq(
          await page.locator('#finddlg [data-ans="leave"]').count(),
          kind === 'thick' ? 1 : 0,
          'one way to walk on: ' + kind,
        );
        await page.tap(`#finddlg [data-ans="${k}"]`);
        await page.waitForFunction(() => !trip().mist.ask);
        await page.waitForTimeout(700); // (two taps so close would be one: tapRepeats)
        return page.evaluate(() => trip().mist.crystals);
      };
      const bar = words =>
        page.waitForFunction(w => qs(document, '#raid .rtop').textContent.includes(w), words);
      eq(await say('traveler', 'share'), 175, 'the cache');
      eq(await say('stone', 'give'), 50, 'left at the stone');
      await bar('+10%');
      eq(await say('thick', 'round'), 100, 'nothing before they are round it');
      await bar('Round the mist');
      // Led elsewhere, they give it up.
      await page.evaluate(() => delveTap(R.lead.x, R.lead.y - 120));
      await page.waitForFunction(() => !trip().mist.round);
      eq(await say('thick', 'through'), 160, 'behind the mist');
      await bar('Thick mist');
      ok(await page.locator('#raid.mistThick').count(), 'pale all round them');
    }),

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
      // (The page is brought up to date every second, and has news with every hour out there: its
      // button is the same one after it, or a finger resting on it would lose its tap.)
      eq(
        await page.evaluate(() => {
          const b = document.querySelector('#tripdlg [data-trip="ask"]');
          emit('redraw');
          const same = b.isConnected;
          trip().mist.log.unshift({ h: 1, text: 'Something new' });
          emit('redraw');
          return [same, b.isConnected, byId('tripdlg').textContent.includes('Something new')];
        }),
        [true, true, true],
        'the button stays the same one, with and without news',
      );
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

  'in town a fight puts the open card away, and it comes back by itself; the card says what they do else':
    () =>
      withPage(phone('back'), async page => {
        await newGame(page, 0);
        await setOut(page);
        await find(page, 'box');
        await page.tap('#tripchip');
        await page.waitForSelector('#finddlg[open]');
        // (All in one go: no frame of the game may come between.)
        const r = await page.evaluate(() => {
          const run = trip(),
            g = run.gobs[0],
            seen = () => {
              tickFinds(run, 0.05);
              emit('trip:answered');
              findsDraw();
              return [byId('finddlg').open, byId('tripchip').classList.contains('asks')];
            },
            said = byId('finddlg').querySelector('.fwait small').textContent;
          Object.assign(g, { dead: false, aggro: true, x: run.lead.x + 900, y: run.lead.y });
          const out = [seen(), seen()];
          Object.assign(g, { dead: true, aggro: false });
          return { said, during: out, after: seen(), kind: run.mist.ask?.kind };
        });
        eq(r.said, 'In 2 min they choose the careful way', 'what they do without an answer');
        eq(
          r.during,
          [
            [false, false],
            [false, false],
          ],
          'away while they fight',
        );
        eq([r.after, r.kind], [[true, true], 'box'], 'and back for the answer');
        await page.tap('[data-ans="carry"]');
        await page.waitForSelector('.ftold');
      }),

  'in the field the card covers no portrait, stick or skill, and takes a tap beside the stick':
    () =>
      withPage(phone('beside'), async page => {
        await newGame(page, 0);
        await setOut(page);
        await page.evaluate(() => tripLook());
        for (const [width, height, ts] of [
          [640, 360, '1.3'],
          [844, 390, '1.3'],
          [840, 640, '1.3'],
        ]) {
          await page.setViewportSize({ width, height });
          await page.evaluate(ts => {
            document.documentElement.style.setProperty('--ts', ts);
            // (No closed chest within reach. The party walks on by itself, and on a slow machine it
            // had come to one: its button for what is near does lie under the card's edge on a
            // phone, which is the owner's to decide and not what this case is about.)
            for (const c of R.map.chests) if (rdist(c, R.lead) < 300) c.x += 600;
            // The longest card there is: the job's.
            Object.assign(R.mist, { ask: null, askIn: 0, last: null, finds: [] });
            R.mist.contract = {
              ...board(S, 'woods').find(q => q.kind === 'rescue'),
              x: R.lead.x,
              y: R.lead.y,
            };
            tickFinds(R, 0.05);
            raidHud();
          }, ts);
          await page.waitForSelector('#finddlg.field[open]');
          const bad = await page.evaluate(() => {
            const card = byId('finddlg').getBoundingClientRect(),
              over = b =>
                b.width &&
                b.left < card.right &&
                b.right > card.left &&
                b.top < card.bottom &&
                b.bottom > card.top,
              shown = [...document.querySelectorAll('#raid button, #raid .stick-home i')],
              faces = [...document.querySelectorAll('#raid [data-ru] img, #raid [data-ru] canvas')],
              hidden = [...document.querySelectorAll('#finddlg [data-ans]')].filter(b => {
                const r = b.getBoundingClientRect(),
                  at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                return !b.contains(at);
              });
            return [...shown, ...faces]
              .filter(e => over(e.getBoundingClientRect()))
              .map(e => 'covers ' + (e.id || e.className || e.tagName))
              .concat(hidden.map(b => 'out of reach: ' + b.dataset.ans));
          });
          eq(bad, [], `${width}x${height}`);
        }
        // With full bags a tablet has room for every item beside the card too. (A phone has not: there the
        // card lies over the outermost ones, and is gone as soon as anything attacks.)
        const under = await page.evaluate(() => {
          const was = R.lead.c.inv,
            inv = (R.lead.c.inv = Array(10).fill(null));
          ['potionS', 'potionL', 'stoneskin', 'firebomb'].forEach((k, i) => (inv[i] = { k, q: 3 }));
          raidHud(true);
          const card = byId('finddlg').getBoundingClientRect(),
            items = [...document.querySelectorAll('#raid .rwb')];
          // (Those bags weigh 12, and the party gathers as it walks: on a slow machine it had walked
          // long enough to fill the pack, which then had no room for "Salvage", the answer tapped
          // below. The bags go back as they were, and what was gathered is laid down.)
          R.lead.c.inv = was;
          Object.assign(R.mist, { wood: 0, stone: 0, herbs: 0, ore: 0 });
          return [
            items.length > 6,
            items
              .map(e => e.getBoundingClientRect())
              .filter(
                b => b.width && b.left < card.right && b.right > card.left && b.top < card.bottom,
              ).length,
          ];
        });
        eq(under, [true, 0], 'full bags on a tablet');
        const gone = await page.evaluate(() => {
          const g = R.gobs.find(g => !g.boss);
          Object.assign(g, { dead: false, aggro: true, x: R.lead.x + 300, y: R.lead.y });
          raidHud(true);
          const open = byId('finddlg').open;
          Object.assign(g, { aggro: false, dead: true, downAt: 1e9 });
          raidHud(true);
          return [open, byId('finddlg').open];
        });
        eq(gone, [false, true], 'a fight puts the card away, and it comes back after');
        // The left thumb pushes the stick; the other hand taps an answer.
        const input = await page.context().newCDPSession(page),
          touch = (type, ...touchPoints) =>
            input.send('Input.dispatchTouchEvent', { type, touchPoints }),
          mid = sel =>
            page.evaluate(sel => {
              const r = document.querySelector(sel).getBoundingClientRect();
              return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
            }, sel);
        await page.waitForSelector('[data-ans="salvage"]:not(:disabled)');
        const thumb = { ...(await mid('#raid .stick-home')), id: 0 },
          pushed = { ...thumb, x: thumb.x + 30 },
          other = { ...(await mid('[data-ans="salvage"]')), id: 1 };
        await touch('touchStart', thumb);
        await touch('touchMove', pushed);
        await touch('touchStart', pushed, other);
        await touch('touchEnd', other);
        await page.waitForFunction(() => R.mist.contract.action === 'salvage');
        await touch('touchEnd', pushed);
      }),

  'the button for a chest nearby waits while the card is open, and is back after it': () =>
    withPage(phone('chest'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await page.evaluate(() => tripLook());
      // A closed chest beside them wherever they have walked, put back until its button is due (they
      // may open it themselves), and in the same moment: whether the button is in sight.
      const chest = seen =>
        page.waitForFunction(seen => {
          R.map.chests = [{ x: R.lead.x + 20, y: R.lead.y, open: false }];
          const b = document.querySelector('#raid .nbub');
          return b && !b.hidden && (getComputedStyle(b).display !== 'none') === seen;
        }, seen);
      await chest(true);
      await find(page, 'vein');
      await page.waitForSelector('#finddlg.field[open]');
      await chest(false); // (the card would lie over it)
      await page.evaluate(() => {
        Object.assign(R.mist, { ask: null, askIn: 1e6 });
        raidHud();
      });
      await page.waitForSelector('#finddlg', { state: 'hidden' });
      await chest(true);
    }),

  'a tap meant for the ground never answers a card that has only just opened': () =>
    withPage(phone('early'), async page => {
      await newGame(page, 0);
      await setOut(page);
      await page.evaluate(() => tripLook());
      // Each touch says when the finger moved (ms on the page's clock): a busy machine hands a touch
      // to the page late, and the card goes by when the finger came down.
      const input = await page.context().newCDPSession(page),
        touch = (ms, type, ...touchPoints) =>
          input.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: ms / 1000 }),
        clock = () => page.evaluate(() => Date.now()),
        // A vein right where they stand; the middle of its first answer, and whether it is asked still.
        find = () =>
          page.evaluate(() => {
            Object.assign(R.mist, { ask: null, askIn: 0, last: null, crystals: 0 });
            R.mist.finds = [{ kind: 'vein', x: R.lead.x, y: R.lead.y, day: 0, seed: 5 }];
            tickFinds(R, 0.05);
            raidHud();
            const b = document.querySelector('[data-ans="strike"]').getBoundingClientRect();
            return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 0, shown: Date.now() };
          }),
        // The finger is up and the page has had its tap, if one came of it.
        lifted = async n => {
          await page.waitForFunction(n => window.ups >= n, n);
          await page.evaluate(
            () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))),
          );
        },
        struck = () => page.evaluate(() => R.mist.crystals);
      await page.evaluate(() => {
        window.ups = 0;
        addEventListener('pointerup', () => window.ups++, true);
      });
      const { shown, ...at } = await find();
      // (A tenth of a second after the card came, whenever the page gets to hear of it.)
      await touch(shown + 50, 'touchStart', at);
      await touch(shown + 100, 'touchEnd');
      await lifted(1);
      eq(await struck(), 0, 'a tap at once');
      // A finger that was down before the card came, and leaves once the answers can be taken.
      await page.evaluate(() => {
        R.mist.ask = null;
        raidHud();
      });
      await touch(await clock(), 'touchStart', at);
      await find();
      await page.waitForSelector('[data-ans="strike"]:not(:disabled)');
      await touch(await clock(), 'touchEnd');
      await lifted(2);
      eq(await struck(), 0, 'a finger that was already down');
      await page.waitForTimeout(700); // (two taps so close would be one: tapRepeats)
      await page.tap('[data-ans="strike"]');
      await page.waitForFunction(() => R.mist.crystals === FINDS.vein.pays);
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

  'a new town’s party is sent halfway out, with the reason, until the player says otherwise': () =>
    withPage(phone('start'), async page => {
      await newGame(page, 0);
      const shown = () =>
        page.evaluate(() => {
          draw();
          return [
            document.querySelector('.farpick [aria-pressed="true"]').getAttribute('data-far'),
            document.querySelector('.farwhy')?.textContent || '',
          ];
        });
      await page.evaluate(() => {
        SET.town = 'map';
        S.res.food = 60;
        act('openwild');
      });
      const first = await page.evaluate(() => t('far.why.first'));
      eq(await shown(), ['half', first], 'the first trip');
      await page.click('.farpick [data-far="far"]');
      eq(await shown(), ['far', ''], 'the player sends them further');
      // Another town has not been told: it starts halfway too.
      await page.evaluate(() => setS(structuredClone(S)));
      eq(await shown(), ['half', first], 'another town');
      await page.evaluate(() => {
        S.tripsHome = 1;
        S.champs[0].star = 2;
      });
      eq(await shown(), ['far', ''], 'a town that brought a trip home');
      await page.evaluate(() => S.champs.forEach(c => (c.star = 1)));
      eq((await shown())[0], 'half', 'only 1 star');
      await page.click('[data-act="mist"]');
      eq(await page.evaluate(() => R.mist.far), 'half', 'and so they set out');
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
  'with a thumb still on the stick, "Round it" tapped by the other hand is the way they take': () =>
    withPage(phone('roundthumb'), async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        SET.t3d = false;
        S.res.food = 60;
        fight(1, { fed: 7 });
        for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
        // (A question is over 260 from where it was asked, and led by a thumb they are there in under
        // 4 seconds: on a slow machine before the tap below. So these walk at a sixth of their pace.)
        for (const u of R.units) u.spd /= 6;
        raidHud(true);
      });
      const input = await page.context().newCDPSession(page),
        touch = (type, ...touchPoints) =>
          input.send('Input.dispatchTouchEvent', { type, touchPoints }),
        mid = sel =>
          page.evaluate(sel => {
            const r = document.querySelector(sel).getBoundingClientRect();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          }, sel);
      // The left thumb leads them north, and they come upon the bank as they walk.
      await page.waitForSelector('#raid .stick-home');
      const thumb = { ...(await mid('#raid .stick-home')), id: 0 },
        pushed = { ...thumb, y: thumb.y - 40 };
      await touch('touchStart', thumb);
      await touch('touchMove', pushed);
      await page.waitForFunction(() => !R.mist.auto && !!R.dest);
      await find(page, 'thick');
      await page.waitForSelector('#finddlg.field [data-ans="round"]:not(:disabled)');
      await page.waitForTimeout(700); // (a tap so soon after the card opened is for the ground)
      const other = { ...(await mid('#finddlg [data-ans="round"]')), id: 1 };
      await touch('touchStart', pushed, other);
      await touch('touchEnd', other);
      await page.waitForFunction(() => !trip().mist.ask);
      // The thumb rests where it is: they go round, and the stick leads again once it is lifted and put down anew.
      await page.waitForFunction(() => R.mist.round?.to && R.dest?.x === R.mist.round.to.x);
      const from = await page.evaluate(() => R.t);
      await page.waitForFunction(t => R.t > t + 3, from);
      eq(
        await page.evaluate(() => [!!R.mist.round, R.mist.log[0].text]),
        [true, 'They go round the thick mist: 2 hours.'],
        'still on the way round',
      );
      await touch('touchEnd', pushed);
    }),
};
