// The game on phones held sideways (the owner's choice: sideways only), a small screen and a
// large one, with touch. Nothing may stick
// out past the screen's sides, and every button must take taps from a finger-sized area
// (28 × 28 pixels around its middle; small buttons may reach past their drawn edge).
const { withPage, newGame, started, inStreets, camStill, drawn, frames, eq, ok } = require('./lib');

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
    // Words and numbers are at least 11 pixels high (a badge's picture or the drawn map may be less).
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const e = texts.currentNode.parentElement;
      if (
        /[\p{L}\p{N}]/u.test(texts.currentNode.textContent || '') &&
        e instanceof HTMLElement &&
        e.checkVisibility({ visibilityProperty: true }) &&
        parseFloat(getComputedStyle(e).fontSize) < 10.99
      )
        out.push('small letters: ' + name(e));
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

// Every number of five digits or more on the screen as shown (crystals come to that now), in root:
// how many there are, and which are cut off, broken over two lines, past the side or covered.
const digits = (page, root) =>
  page.evaluate(root => {
    const out = [];
    let seen = 0;
    const from = root && document.querySelector(root),
      walk = document.createTreeWalker(from || document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode,
        e = node.parentElement,
        text = node.textContent || '';
      if (!e?.checkVisibility({ visibilityProperty: true })) continue;
      for (const m of text.matchAll(/\d{5,}/g)) {
        e.scrollIntoView({ block: 'center', inline: 'nearest' });
        const range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const lines = range.getClientRects(),
          r = range.getBoundingClientRect(),
          bad = (/** @type {string} */ why) =>
            out.push(
              `${why}: "${text.trim().slice(0, 40)}" in ${e.id || e.className || e.tagName}`,
            );
        if (!r.width) continue;
        seen++;
        if (lines.length > 1) bad('broken');
        if (r.left < 0 || r.right > innerWidth) bad('past the side');
        for (
          let p = e;
          p && p !== document.body;
          p = /** @type {HTMLElement} */ (p.parentElement)
        ) {
          const box = p.getBoundingClientRect(),
            css = getComputedStyle(p);
          if (css.overflowX !== 'visible' && (r.left < box.left - 1 || r.right > box.right + 1))
            bad('cut off');
          // (A button or a card is as wide as what it says.)
          if (p.tagName === 'BUTTON' && (r.left < box.left || r.right > box.right))
            bad('sticks out');
        }
        // (What lets taps through to the map cannot be found under a point.)
        const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2),
          through = getComputedStyle(e).pointerEvents === 'none';
        if (!through && (!hit || !(hit.contains(e) || e.contains(hit)))) bad('covered');
      }
    }
    return { seen, out: [...new Set(out)] };
  }, root);

// Controls whose middle does not take a tap because something else lies over it, or that are off
// the screen. Pins on the map are left out: the map slides, and panels open over it.
const covered = page =>
  page.evaluate(() => {
    const out = [],
      cover = ['#lost', '#raid', '#inside', '.sdlg'].map(q => document.querySelector(q)),
      root = cover.find(e => e && !(/** @type {HTMLElement} */ (e).hidden)) || document.body;
    for (const e of root.querySelectorAll('button:not(.sbp, .wkr), select, summary')) {
      if (!e.checkVisibility({ visibilityProperty: true })) continue;
      e.scrollIntoView({ block: 'center', inline: 'center' });
      const r = e.getBoundingClientRect(),
        hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!r.width || (hit && (e === hit || e.contains(hit)))) continue;
      out.push(
        `${e.id || e.textContent?.trim().slice(0, 20)} under ${hit ? hit.id || hit.className || hit.tagName : 'the edge'}`,
      );
    }
    return out;
  });
const streets = async page => {
  await newGame(page, 4);
  await inStreets(page);
};
// The edges a phone keeps for itself (its notch and home bar), as in a real one.
const edges = async (page, insets) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
  return cdp;
};
const NOTCH = { top: 0, right: 44, bottom: 21, left: 44 };

module.exports = Object.fromEntries([
  [
    'a new chair redirects the champion and a visitor walking to the dining table',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await newGame(page, 3);
        const result = await page.evaluate(() => {
          S.res.wood = 500;
          enterRoom('lodge');
          const you = IN.you;
          IN.men = [you];
          Object.assign(you, { x: 180, y: 450 });
          inTap(180, 280);
          const visitor = { ...you, mine: false, path: you.path.slice() };
          IN.men.push(visitor);
          const old = you.path.slice();
          IN.build = true;
          IN.pick = 'chair';
          inTap(180, 360);
          return {
            placed: IN.room.props.some(q => q.decor?.f === 'chair'),
            crossed: old.some(p => iBlocked(p.x, p.y)),
            routes: IN.men.map(m => {
              let a = m;
              for (const b of m.path) {
                for (let i = 0; i <= 40; i++)
                  if (iBlocked(a.x + ((b.x - a.x) * i) / 40, a.y + ((b.y - a.y) * i) / 40))
                    return 'blocked';
                a = b;
              }
              return a.x === old.at(-1).x && a.y === old.at(-1).y ? 'table' : 'stopped';
            }),
          };
        });
        eq(
          result,
          { placed: true, crossed: true, routes: ['table', 'table'] },
          'both walks stay clear',
        );
      }),
  ],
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
        await page.evaluate(() => newestReady());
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
        for (const tb of ['units', 'store', 'wild']) {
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
        await frames(page, 5);
        await look('battle');
        // A tap on a champion in the party list picks them.
        // (The list is redrawn often, so tap the spot, not the element.)
        const at = await page.evaluate(() => {
          const r = document.querySelector('#rparty [data-ru="0"]').getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
        await page.touchscreen.tap(at.x, at.y);
        // (the browser tells the game of a tap a moment after the finger is up)
        await page.waitForFunction(() => R.lead === R.units[0]).catch(() => {});
        eq(await page.evaluate(() => R.lead === R.units[0]), true, 'tapped a champion');
        // Their skills show, one button each, on the wheel: no circle over a portrait or its bars.
        eq(
          await page.evaluate(() => {
            const box = q => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()),
              party = box('#rparty .rpm');
            return [
              document.querySelectorAll('#rwheel [data-ra]').length ===
                raidAbilities(R.lead).length,
              party.length,
              box('#rwheel button').filter(w =>
                party.some(
                  p => w.left < p.right && p.left < w.right && w.top < p.bottom && p.top < w.bottom,
                ),
              ).length,
            ];
          }),
          [true, 3, 0],
          'skills shown, clear of the party',
        );
        await look('battle, champion picked');
        eq(seen, {}, 'problems');
      }),
  ]),
  ...Object.entries(PHONES).map(([phone, viewport]) => [
    `${phone}: nothing covers a control on the main screens, with or without a notch`,
    () =>
      withPage({ viewport, touch: true }, async page => {
        const seen = {};
        const look = async where => {
          const c = await covered(page);
          if (c.length) seen[where] = c;
        };
        await streets(page);
        for (const notch of [false, true]) {
          if (notch) await edges(page, NOTCH);
          const as = notch ? ', notch' : '';
          await page.evaluate(() => {
            UI.view = 'lobby';
            newestReady();
            draw();
          });
          await look('lobby' + as);
          await page.evaluate(() => openSet(true));
          await look('settings' + as);
          await page.evaluate(() => {
            openSet(false);
            UI.view = 'game';
            SET.town = 'walk';
            UI.tab = 'town';
            UI.msel = null;
            draw();
          });
          await look('streets' + as);
          await page.evaluate(() => {
            TW.sel = { q: SBP.list.find(b => b.q?.key === 'guard').q };
            twReach();
          });
          await look('streets, at the Town Hall' + as);
          for (const k of [null, 'portal', 'lodge', 0]) {
            await page.evaluate(k => {
              SET.town = 'map';
              UI.msel = k;
              draw();
            }, k);
            await look(`map, ${k}` + as);
          }
          for (const tab of ['units', 'party', 'inv', 'recruit', 'store']) {
            await page.evaluate(tab => {
              UI.msel = null;
              UI.tab = tab;
              draw();
            }, tab);
            await look(tab + as);
          }
        }
        await page.evaluate(() => {
          UI.tab = 'town';
          startDungeon(1);
          R.speed = 0;
        });
        await frames(page, 5);
        await look('battle');
        await page.evaluate(() => {
          raidSelect(R.units[0]);
          raidHud();
        });
        await look('battle, champion picked');
        // A chest beside the party: its button keeps clear of the skills and of the top bar.
        const open = await page.evaluate(() => {
          R.map.chests = [{ x: R.lead.x, y: R.lead.y, r: 0 }];
          nearHud('raid');
          const b = document.querySelector('.rwrap > .nbub:not([hidden])')?.getBoundingClientRect();
          return b && [b.top >= 0, b.right <= innerWidth];
        });
        eq(open, [true, true], 'the button for a chest is on the screen');
        await look('battle, a chest beside the party');
        await page.click('#rmapb');
        eq(await page.isVisible('#rmini'), true, 'the map is open');
        await look('battle, the map open');
        eq(seen, {}, 'covered controls');
      }),
  ]),
  ...[
    { width: 1000, height: 660 },
    { width: 900, height: 600 },
    { width: 820, height: 640 },
  ].map(viewport => [
    `an unfolded phone, nearly square (${viewport.width}x${viewport.height}): the map fills its view, and no open panel covers a control`,
    () =>
      withPage({ viewport, touch: true }, async page => {
        eq(
          await page.evaluate(() => getComputedStyle(byId('turn')).display),
          'none',
          'not asked to turn the phone',
        );
        await newGame(page, 4);
        const map = await page.evaluate(() => {
          S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
          SET.town = 'map';
          UI.tab = 'town';
          draw();
          const view = qs(document, '.sbmv');
          return qs(view, '.sbmap').offsetWidth >= view.clientWidth;
        });
        eq(map, true, 'no bare strip beside the map');
        await page.evaluate(() => enterRoom(0));
        await page.waitForSelector('#inside .stick-home', { state: 'visible' });
        await page.tap('#ibuild');
        await page.waitForSelector('#inside .stick-home', { state: 'hidden' });
        // Which of these boxes lie over each other.
        const meet = (/** @type {string} */ over, /** @type {string} */ under) =>
          page.evaluate(
            ([over, under]) => {
              const a = qs(document, over).getBoundingClientRect(),
                all = [...document.querySelectorAll(under)].filter(e => e.checkVisibility());
              if (!a.width || !all.length) return 'not on the screen';
              return all
                .filter(e => {
                  const b = e.getBoundingClientRect();
                  return (
                    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
                  );
                })
                .map(e => e.id || e.className);
            },
            [over, under],
          );
        await page.evaluate(() => {
          byId('ileave').click();
          startDungeon(1);
          R.speed = 0;
          R.map.chests = [{ x: R.lead.x, y: R.lead.y, r: 0 }];
          raidSelect(R.units[0]);
          raidHud();
          nearHud('raid');
        });
        eq(await meet('#rmapb', '.rwb, .rwrap > .nbub'), [], 'under the map button');
        await page.evaluate(() => {
          raidFinish(false);
          raidClose();
          S.res.food = 60;
          fight(1, {});
          R.speed = 0;
          raidSelect(R.units[0]);
          raidHud();
          byId('rpack').click();
        });
        // The pack is a page of its own over the battle, as the inventory is in town.
        eq(
          await page.evaluate(() => {
            const p = byId('rrecipes'),
              r = p.getBoundingClientRect();
            return [r.left, r.top, r.width, r.height, p.scrollWidth > p.clientWidth];
          }),
          await page.evaluate(() => [0, 0, innerWidth, innerHeight, false]),
          'the pack fills the screen',
        );
        await page.click('#rpackx');
        eq(await covered(page), [], 'covered controls');
      }),
  ]),
  ...Object.entries(PHONES).map(([phone, viewport]) => [
    `${phone}: what the notice board says stands beside your champion, not over them`,
    () =>
      withPage({ viewport, touch: true }, async page => {
        await streets(page);
        const [panel, middle] = await page.evaluate(() => {
          TW.sel = SBP.list.find(b => b.pr?.n === 'Notice board');
          twReach();
          const view = byId('townwalk').getBoundingClientRect();
          // (the camera keeps your champion in the middle)
          return [byId('tpan').getBoundingClientRect().left, view.left + view.width / 2];
        });
        ok(panel >= middle + 30, `the panel starts at ${panel}, your champion is at ${middle}`);
      }),
  ]),
  [
    'the start screen on a nearly square screen shows the whole portal',
    () =>
      withPage({ viewport: { width: 840, height: 640 }, touch: true }, async page => {
        const right = await page.evaluate(
          () => qs(document, '.lart ellipse').getBoundingClientRect().right,
        );
        ok(right < 840, 'the portal ends at ' + right);
      }),
  ],
  [
    'the town: a camera button works by touch, and the opening line goes away by itself',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await streets(page);
        const height = () => page.evaluate(() => SQ.cam.position.y);
        eq(await page.isVisible('#tpan'), true, 'the opening line shows');
        await page.evaluate(() => (TW.note.left = 0));
        await page.waitForFunction(() => byId('tpan').hidden);
        const was = await height(),
          at = await page.locator('.sqLens button').nth(3).boundingBox();
        await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
        await page.waitForFunction(y => SQ.cam.position.y < y - 0.5, was);
      }),
  ],
  [
    'the opening line can be read however long the town takes to load',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        if (process.env.TEST_DIST) return; // the single file downloads no models: nothing to wait for
        let come = () => {};
        const late = new Promise(ok => (come = ok));
        await page.route('**/town-bench*.glb', async r => {
          await late;
          await r.continue();
        });
        // (The start screen fetches the models already: it opens anew, with the bench held back.)
        await page.reload();
        await started(page);
        await page.evaluate(() => (SQV.wait = 1e6)); // the loading screen waits for the bench
        await newGame(page, 4);
        await page.waitForFunction(() => SQ.scene && SQ.loaded === SQ.loading - 1, null, {
          timeout: 60000,
        });
        await page.evaluate(() => (TW.note.left = 0.01));
        await drawn(page, 5);
        const hidden = () => page.evaluate(() => [byId('sqload').hidden, byId('tpan').hidden]);
        eq(await hidden(), [false, false], 'still there behind the loading screen');
        come();
        await inStreets(page);
        await page.waitForFunction(() => byId('tpan').hidden);
      }),
  ],
  [
    'a long notice scrolls under a thumb, a short one lets it through, and new words start at the top',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await streets(page);
        const say = text =>
          page.evaluate(text => {
            TW.msg = text;
            twPanel();
            const p = byId('tpan');
            return [p.scrollTop, getComputedStyle(p).pointerEvents];
          }, text);
        eq(await say('Rain is coming.'), [0, 'none'], 'a short line');
        eq(await say('A long tale of the old bridge. '.repeat(60)), [0, 'auto'], 'a long one');
        const cdp = await page.context().newCDPSession(page),
          box = await page.locator('#tpan').boundingBox();
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2 + 60;
        const touch = (type, touchPoints) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        await touch('touchStart', [{ x, y }]);
        for (let i = 1; i <= 12; i++) await touch('touchMove', [{ x, y: y - i * 10 }]);
        await touch('touchEnd', []);
        // (the scroll follows the thumb a frame or two later)
        await page.waitForFunction(() => byId('tpan').scrollTop > 40).catch(() => {});
        eq(await page.evaluate(() => byId('tpan').scrollTop > 40), true, 'a swipe scrolls it');
        eq(await say('Another tale of the river. '.repeat(60)), [0, 'auto'], 'new words');
      }),
  ],
  [
    'a map panel stays where it was scrolled, and opens at its top for something else',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await newGame(page, 4);
        const top = change =>
          page.evaluate(change => {
            const panel = () => document.querySelector('#island .ip');
            SET.town = 'map';
            UI.tab = 'town';
            UI.msel = 'portal';
            UI.sel = 1;
            S.unlocked = 2; // (only its panel is read: nobody goes there)
            S.champs.forEach(c => (c.fl = 1));
            draw();
            panel().scrollTop = 120;
            if (change === 'level') UI.sel = 2;
            else if (change === 'place') UI.msel = 'lodge';
            else act('pack-long');
            draw();
            return [UI.sel, panel().scrollTop];
          }, change);
        eq(await top('pack'), [1, 120], 'packing keeps the place');
        eq((await top('place'))[1], 0, 'another building');
        // So does the page where trips are planned: a choice low on it does not jump to the top.
        const guild = await page.evaluate(() => {
          act('openwild');
          const g = byId('game');
          g.scrollTop = 220;
          act('pack-kits2');
          return [g.scrollTop, qs(byId('wild'), '[data-act="pack-kits2"]').ariaPressed];
        });
        eq(guild, [220, 'true'], 'packing at the guild');
        eq((await top('level'))[1], 0, 'another level');
      }),
  ],
  [
    'the card of a find or a job holds its words and its buttons, in the largest text',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await newGame(page, 4);
        await edges(page, NOTCH);
        await page.evaluate(() => {
          startDungeon(1, true);
          R.gobs.length = 0; // (nothing to fight: the card stays)
          document.documentElement.style.setProperty('--ts', '1.3');
        });
        for (const kind of [
          'vein',
          'box',
          'camp',
          'traveler',
          'stone',
          'thick',
          'rescue',
          'relic',
          'trade',
          'defend',
        ]) {
          const bad = await page.evaluate(kind => {
            const m = R.mist,
              { x, y } = R.lead,
              job = !(kind in FINDS);
            R.speed = 1;
            m.wood = 3;
            m.rations = 6; // (the traveler's longest words: someone starves)
            m.contract = job ? { kind, title: 'The long road', x, y, reward: 100 } : null;
            const until = R.t + 300;
            m.ask = { kind: job ? 'job' : kind, x, y, from: { x, y }, seed: 1, step: 1, until };
            raidHud();
            const all = [...document.querySelectorAll('#finddlg button')],
              box = byId('finddlg').getBoundingClientRect();
            const out = all
              .filter(b => {
                const r = b.getBoundingClientRect();
                return (
                  b.scrollWidth > b.clientWidth ||
                  b.scrollHeight > b.clientHeight ||
                  r.height < 40 ||
                  r.left < 0 ||
                  r.right > innerWidth ||
                  r.top < 0 ||
                  r.bottom > innerHeight ||
                  document
                    .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
                    ?.closest('button') !== b
                );
              })
              .map(b => b.textContent);
            m.ask = null;
            raidHud();
            R.speed = 0;
            return [all.length >= 3, out, box.height <= innerHeight];
          }, kind);
          eq(bad, [true, [], true], kind);
        }
      }),
  ],
  [
    'furnishing a room: the squares are big enough to tap, and a tap puts the chair there',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await newGame(page, 3);
        await page.evaluate(() => {
          S.res.wood = 500;
          S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
          enterRoom(0);
        });
        await page.waitForFunction(() => I3 && T3.ready, null, { timeout: 60000 });
        await page.tap('#ibuild');
        await page.tap('.ifur[data-if="chair"]');
        // Where two neighbouring squares in the middle of the room are on the screen, once the
        // camera has come to rest.
        await camStill(page, () => (I3?.look ? [I3.look.x, I3.look.z, I3.look.d] : null));
        const now = await page.evaluate(() => {
          const cv = T3.ren.domElement,
            r = cv.getBoundingClientRect();
          return [5.5, 6.5].map(n => {
            const v = new THREE.Vector3(n * FURN_TILE * T3S, 0, IH * 0.6 * T3S).project(I3.cam);
            return [r.x + ((v.x + 1) / 2) * r.width, r.y + ((1 - v.y) / 2) * r.height];
          });
        });
        const wide = now[1][0] - now[0][0];
        ok(wide >= 24, `a square is ${Math.round(wide)} pixels wide`);
        await page.touchscreen.tap(now[0][0], now[0][1]);
        await page.waitForFunction(() => IN.room.props.some(q => q.decor));
      }),
  ],
  [
    'larger text: five digits of crystals fit wherever they show',
    () =>
      withPage(
        { seed: 'rich', viewport: PHONES['small sideways phone'], touch: true },
        async page => {
          await newGame(page, 3);
          const bad = {};
          const look = async (where, root) => {
            const r = await digits(page, root);
            if (!r.seen) bad[where] = 'no such number there';
            else if (r.out.length) bad[where] = r.out;
          };
          await page.evaluate(() => {
            document.documentElement.style.setProperty('--ts', '1.3');
            S.heroAsked = true;
            SET.town = 'map';
            Object.assign(S.res, { wood: 12345, stone: 23456, food: 34567, essence: 45678 });
            S.manaCrystals = 98765;
            S.portal = { held: 43210 };
            S.unlocked = 40;
            S.plots[0] = { k: 'tower', l: 9, hp: 1e4, w: [] };
            Object.assign(S.champs[0], { star: 5, fl: 80 });
            resident(S.champs[0]).coin = 54321;
            UI.view = 'lobby';
            draw();
          });
          await look('lobby');
          for (const [tab, spot] of [
            ['town', null],
            ['town', 'portal'],
            ['town', 'lodge'],
            ['town', 'guard'],
            ['town', 0],
            ['store', null],
            ['recruit', null],
            ['units', null],
            ['lodge', null],
          ]) {
            await page.evaluate(
              ([tab, spot]) => {
                UI.view = 'game';
                UI.tab = tab;
                UI.msel = spot;
                UI.ugrid = false;
                UI.usel = 0;
                draw();
              },
              [tab, spot],
            );
            await look(tab + (spot === null ? '' : ', ' + spot));
          }
          for (const tab of ['Market', 'Quests']) {
            await page.evaluate(() => {
              UI.view = 'lobby';
              draw();
            });
            if (tab === 'Market') await page.click('#journal-open');
            await page.click(`[data-j=tab][data-value=${tab}]`);
            await look('journal, ' + tab, '#journal');
          }
          await page.evaluate(() => {
            byId('journal').close();
            S.res.food = 60;
            fight(1, {});
            R.speed = 0;
            R.mist.crystals = 12345;
            raidHud(true);
          });
          await look('battle in the Mist', '#raid');
          await page.evaluate(() => {
            tripLeave();
            openTrip();
          });
          await look('trip page', '#tripdlg');
          await page.evaluate(() => {
            tripLook();
            raidFinish(true); // the report: what was brought, each one's share, the town's
            raidClose();
            openTrip();
          });
          await look('trip report', '#tripdlg');
          eq(bad, {}, 'numbers that do not fit');
        },
      ),
  ],
  [
    'larger text: the end of the game still shows its button',
    () =>
      withPage({ viewport: PHONES['small sideways phone'], touch: true }, async page => {
        await newGame(page, 0);
        const r = await page.evaluate(() => {
          document.documentElement.style.setProperty('--ts', '1.3');
          S.champs = [];
          S.bench = [];
          S.fell = true;
          draw();
          const b = document.querySelector('#lost button').getBoundingClientRect();
          return [b.top >= 0, b.bottom <= innerHeight];
        });
        eq(r, [true, true], 'the button is on the screen');
      }),
  ],
]);
