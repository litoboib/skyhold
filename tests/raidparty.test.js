// The party on the battle screen (js/raidparty.js): the champion you play large at the top left with
// their bars beside them, the others small below, and a tap that makes two change places.
const { withPage, newGame, inStreets, eq, ok } = require('./lib');

const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
  [640, 360, 1.3], // the largest text
  [840, 640, 1.3],
  [640, 360, 1, true], // a notch on both sides and a home bar
  [844, 390, 1.3, true],
  [933, 704], // the owner's phone
  [933, 704, 1.3, true],
];
const said = ([w, h, text = 1, notch]) =>
  `${w}x${h}${text > 1 ? ', large text' : ''}${notch ? ', notch' : ''}`;
async function set(page, [, , text = 1, notch]) {
  if (notch)
    await page.addStyleTag({
      content: ':root { --sl: 44px !important; --sr: 44px !important; --sb: 21px !important; }',
    });
  await page.evaluate(text => {
    SET.t3d = false;
    SET.ts = text;
    applyTextSize();
  }, text);
}
// What lies over each other on the battle screen, or past its edges. (What stands above the map is
// measured after two frames: the strip along the top tells the rest how tall it is.)
const tangles = page =>
  page.evaluate(async () => {
    raidHud();
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    const edge = byId('raid').getBoundingClientRect(),
      parts = [
        '#rparty .rpm',
        '#rtop',
        '#rmapb',
        '#rmsg.on',
        '#rinfo',
        '#rcontract',
        '#rres',
        '#rwheel .rwb',
        '.rpotn',
        '#rdash',
        '.stick-home',
        '.rbar button',
      ].flatMap(q =>
        [...document.querySelectorAll('#raid ' + q)]
          .filter(e => e.checkVisibility({ visibilityProperty: true }))
          .map(e => ({ q, e, b: e.getBoundingClientRect() })),
      ),
      name = p => p.q + (p.e instanceof HTMLElement && p.e.dataset.ru ? p.e.dataset.ru : ''),
      out = [];
    for (const [i, a] of parts.entries()) {
      if (
        a.b.left < edge.left - 0.5 ||
        a.b.top < edge.top - 0.5 ||
        a.b.right > edge.right + 0.5 ||
        a.b.bottom > edge.bottom + 0.5
      )
        out.push(name(a) + ' past the edge');
      for (const c of parts.slice(i + 1)) {
        // (The skills' round buttons stand close, corner in corner, and only the circles count; an open card lies over the
        // stick's outline, which only shows where a thumb may start.)
        if (a.q === c.q && a.q === '#rwheel .rwb') {
          const mid = (/** @type {DOMRect} */ b) => [b.x + b.width / 2, b.y + b.height / 2],
            [ax, ay] = mid(a.b),
            [cx, cy] = mid(c.b);
          if (Math.hypot(ax - cx, ay - cy) < (a.b.width + c.b.width) / 2 - 0.5)
            out.push(`${a.e.className} on ${c.e.className}`);
          continue;
        }
        if (a.q === '#rinfo' && c.q === '.stick-home') continue;
        if (
          a.b.left < c.b.right - 0.5 &&
          c.b.left < a.b.right - 0.5 &&
          a.b.top < c.b.bottom - 0.5 &&
          c.b.top < a.b.bottom - 0.5
        )
          out.push(name(a) + ' over ' + name(c));
      }
    }
    return out;
  });
// The one in the large place, and where everyone stands.
const stands = page =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('#rparty .rpm')],
      big = all.filter(e => e.classList.contains('main'));
    return {
      large: big.map(e => R.units[Number(e.dataset.ru)].name),
      spots: all.map(e => [e.offsetLeft, e.offsetTop].join()),
      face: qs(big[0], '.por').getBoundingClientRect().width,
      others: all
        .filter(e => !big.includes(e))
        .map(e => qs(e, '.por').getBoundingClientRect().width),
    };
  });

module.exports = {
  ...Object.fromEntries(
    SIZES.flatMap(size => {
      const opts = {
        viewport: { width: size[0], height: size[1] },
        touch: true,
        seed: 'party',
      };
      return [
        [
          `the portraits and everything beside them keep clear of each other (${said(size)})`,
          () =>
            withPage(opts, async page => {
              await newGame(page);
              await set(page, size);
              await page.evaluate(() => {
                UI.busy = false;
                // Potions of two kinds in every bag: the drink and the button to choose another.
                for (const c of S.champs)
                  c.inv.splice(0, 2, ...['potion', 'tonic'].map(k => ({ k, q: 9 })));
                startDungeon(1);
                R.speed = 0;
                R.gobs.forEach(g => (g.spawnAt = Infinity));
              });
              await page.waitForSelector('#raid .stick-home', { state: 'visible' });
              eq(await tangles(page), [], 'a fresh fight');
              await page.evaluate(() => {
                raidToast('A champion leads the party');
                const u = R.lead;
                u.hp = 1;
                raidAfflict(u, R.gobs[0], 'bleed');
                u.wall = 3;
              });
              eq(await tangles(page), [], 'a message');
              // Hurt, with nothing awake: the Rest button stands in the bar. Each line that teaches
              // something, and Shield Bash at its largest as it calls for a tap.
              await page.addStyleTag({
                content: '.rwb.now { animation: rwnow 1s -9s linear forwards !important; }', // (its last picture)
              });
              const lines = await page.evaluate(() => {
                const g = R.gobs[0];
                raidHud();
                if (byId('rrest').hidden) throw new Error('no Rest button');
                // (Asleep, or there would be no resting; and here, or it could not be struck.)
                Object.assign(g, { x: R.lead.x + 50, y: R.lead.y, spawnAt: 0 });
                g.cast = { from: R.t, end: Infinity };
                return Object.keys(TEXT).filter(k =>
                  /^raid\.(teach\.|circle$|rest\.|exploreHint$)/.test(k),
                );
              });
              ok(lines.length >= 7, 'the lines: ' + lines);
              for (const id of lines) {
                await page.evaluate(id => raidToast(t(id, { n: 88 })), id);
                eq(await tangles(page), [], id);
              }
              ok(await page.locator('#rwheel [data-ra="k:bash"].now').count(), 'Shield Bash calls');
              // Something awake: Stay close stands there instead, off and on.
              for (const on of [false, true]) {
                const shown = await page.evaluate(on => {
                  R.gobs[0].aggro = true;
                  R.close = on;
                  raidToast(t('raid.teach.gather'));
                  raidHud();
                  return [byId('rgather').hidden, byId('rrest').hidden];
                }, on);
                eq(shown, [false, true], 'Stay close, and no Rest');
                eq(await tangles(page), [], on ? 'staying close' : 'Stay close');
              }
              // A tank's fifth skill has a circle of its own (that none lies on another: tangles above).
              const six = await page.evaluate(() =>
                [...document.querySelectorAll('#rwheel > :is([data-rx], [data-ra])')].map(e => [
                  e.dataset.ra || e.dataset.rx,
                  Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height),
                ]),
              );
              eq(
                six.map(b => b[0]),
                ['hit', 't:taunt', 'c:sweep', 'k:bash', 'r:wind', 'w:wall'],
                'the wheel of a new Guardian',
              );
              await page.evaluate(() => {
                Object.assign(R.gobs[0], { cast: null, aggro: false });
                R.close = false;
                raidToast('A champion leads the party');
                raidHud();
              });
              // The most skills anyone has: five in circles.
              await page.evaluate(() => {
                const u = R.lead;
                window.was = { ...u.c };
                Object.assign(u.c, { role: 'damage', cls: 'Mage', el: 'fire', star: 6, lv: 100 });
                u.c.dskills = ['blink', 'repel'];
                raidHud(true);
              });
              eq(await page.locator('#rwheel > [data-ra]').count(), 5, 'five in circles');
              eq(await tangles(page), [], 'a mage’s five skills');
              // The owner's six: a Guardian on each path, with bells or borrowed wounds on the button.
              for (const id of ['vanguard', 'revenant', 'gravewarden']) {
                const [least, off] = await page.evaluate(id => {
                  const u = R.lead;
                  Object.assign(u.c, window.was, { cls: undefined, dskills: undefined });
                  Object.assign(u.c, { lv: 40, path: { id, slots: pathStart(id) } });
                  Object.assign(u, { bells: 3, debt: [{ amt: 888, left: 5, from: null }] });
                  raidHud(true);
                  raidToast(t('raid.exploreHint'));
                  const all = [
                    ...document.querySelectorAll('#rwheel > :is([data-rx], [data-ra])'),
                  ].map(e => ({ e, b: e.getBoundingClientRect() }));
                  return [
                    [all.length, ...all.map(({ b }) => Math.min(b.width, b.height))],
                    // (Each takes the tap at its middle.)
                    all
                      .filter(
                        ({ e, b }) =>
                          !e.contains(
                            document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
                          ),
                      )
                      .map(({ e }) => e.getAttribute('aria-label')),
                  ];
                }, id);
                eq(least[0], 6, 'six buttons');
                ok(Math.min(...least.slice(1)) >= 48, id + ', too small for a thumb: ' + least);
                eq(off, [], 'something lies on them');
                eq(await tangles(page), [], 'six on the path of the ' + id);
                // The potions laid out to choose from lie on none of them.
                await page.tap('.potx');
                const under = await page.evaluate(() => {
                  const c = byId('rwheel').querySelector('.rpots').getBoundingClientRect();
                  return [...document.querySelectorAll('#rwheel > :is([data-rx], [data-ra])')]
                    .filter(e => {
                      const b = e.getBoundingClientRect(),
                        x = b.x + b.width / 2,
                        y = b.y + b.height / 2;
                      return (
                        Math.hypot(
                          x - Math.max(c.left, Math.min(x, c.right)),
                          y - Math.max(c.top, Math.min(y, c.bottom)),
                        ) <
                        b.width / 2 - 0.5
                      );
                    })
                    .map(e => e.getAttribute('aria-label'));
                });
                eq(under, [], 'under the potions');
                await page.waitForTimeout(550);
                await page.tap('.potx');
              }
              await page.evaluate(() => {
                Object.assign(R.lead, { bells: 0, debt: [] });
                delete R.lead.c.path;
                Object.assign(R.lead.c, { cls: undefined, dskills: undefined }, window.was);
                raidHud(true);
              });
              // Every portrait takes a finger.
              const small = await page.evaluate(() =>
                [...document.querySelectorAll('#rparty .rpm, #rmapb')]
                  .map(e => e.getBoundingClientRect())
                  .filter(b => b.width < 44 || b.height < 44)
                  .map(b => [b.width, b.height]),
              );
              eq(small, [], 'too small to tap');
              // The bars' numbers and the name lie inside their places.
              const cut = await page.evaluate(() =>
                [...document.querySelectorAll('.rpm.main :is(.rhp, .rmp) > b, .rpm.main .rnm')]
                  .filter(e => e.scrollWidth > e.clientWidth + 1)
                  .map(e => e.textContent),
              );
              eq(cut, [], 'too long for its place');
              await page.evaluate(() => {
                R.msgT = 0;
                infoShow(R.gobs[0]);
              });
              eq(await tangles(page), [], "a monster's card");
            }),
        ],
        [
          `ten defenders keep clear of everything (${said(size)})`,
          () =>
            withPage(opts, async page => {
              await newGame(page, 7);
              await set(page, size);
              await page.evaluate(() => {
                S.breakQ = 1;
                startDefense();
              });
              await page.waitForSelector('#raid .stick-home', { state: 'visible' });
              eq(await page.evaluate(() => R.units.length), 10, 'defenders');
              eq(await tangles(page), [], 'before it starts');
              await page.evaluate(() => {
                byId('rgo').click();
                R.speed = 0;
                raidSelect(R.units[4]);
                raidToast('Out of reach');
              });
              eq(await tangles(page), [], 'the fight');
              // The lines of a fight stand above it, not over the red circle they warn of.
              const lines = await page.evaluate(() =>
                Object.keys(TEXT).filter(k => /^raid\.(teach\.|circle$)/.test(k)),
              );
              for (const id of lines) {
                await page.evaluate(id => raidToast(t(id)), id);
                eq(await tangles(page), [], id);
                const low = await page.evaluate(
                  () => byId('rmsg').getBoundingClientRect().bottom / innerHeight,
                );
                ok(low < 0.36, `${id} reaches down to ${low}`);
              }
              await page.evaluate(() => {
                infoShow(R.gobs[0]);
                raidToast(t('raid.circle'));
              });
              const over = (await tangles(page)).filter(s => s.includes('#rmsg'));
              eq(over, [], "a message with a monster's card open");
              await page.evaluate(() => infoShow(null));
              const small = await page.evaluate(() =>
                [...document.querySelectorAll('#rparty .rpm')]
                  .map(e => e.getBoundingClientRect())
                  .filter(b => b.width < 44 || b.height < 44),
              );
              eq(small.length, 0, 'too small to tap');
              eq((await stands(page)).spots.length, 10, 'everyone has a place');
              eq(new Set((await stands(page)).spots).size, 10, 'each their own');
            }),
        ],
      ];
    }),
  ),
  'the portal’s page has the party’s faces drawn, so that the battle begins without a stutter':
    () =>
      withPage(
        {
          viewport: { width: 640, height: 360 },
          seed: 'party',
          init: () => {
            // Every picture drawn of a champion is given an address here.
            const give = URL.createObjectURL;
            /** @type {any} */ (window).pictures = 0;
            URL.createObjectURL = what => {
              // (A portrait is a PNG with no name: not the menus' little drawings, js/pictos.js, nor the
              // pictures inside the models still coming in.)
              if (!(what instanceof File) && what.type === 'image/png')
                /** @type {any} */ (window).pictures++;
              return give.call(URL, what);
            };
          },
        },
        async page => {
          await newGame(page, 2);
          await page.evaluate(() => {
            SET.town = 'walk';
            draw();
          });
          await inStreets(page);
          await page.evaluate(() => {
            SET.town = 'map';
            UI.msel = 'portal';
            /** @type {any} */ (window).pictures = 0;
            draw();
          });
          const drawn = () => page.evaluate(() => /** @type {any} */ (window).pictures);
          // Three champions, and the leader's face close up.
          await page.waitForFunction(() => /** @type {any} */ (window).pictures >= 4, null, {
            timeout: 60000,
          });
          await page.click('[data-act="enter"]');
          await page.waitForFunction(
            () =>
              document.querySelectorAll('#rparty .pfc').length === 3 &&
              document.querySelector('#rparty .main .pfc[data-close="yes"]'),
            null,
            { timeout: 60000 },
          );
          eq(await drawn(), 4, 'pictures drawn, before the battle and in it');
        },
      ),
  'a tapped champion changes places with the one in the large place': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'party' }, async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.t3d = false;
        SET.anim = false; // (no movement: they are in their new places at once)
        UI.busy = false;
        startDungeon(1);
        R.speed = 0;
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        raidHud();
      });
      const was = await stands(page),
        { lead, names } = await page.evaluate(() => ({
          lead: R.units.indexOf(R.lead),
          names: R.units.map(u => u.name),
        })),
        n = lead === 2 ? 1 : 2;
      eq(was.large, [names[lead]], 'the leader is the large one');
      ok(
        was.others.every(w => w < was.face * 0.8),
        'larger than the others: ' + [was.face, ...was.others],
      );
      await page.tap(`[data-ru="${n}"]`);
      await page.waitForFunction(n => R.lead === R.units[n], n);
      const now = await stands(page),
        other = 3 - lead - n;
      eq(now.large, [names[n]], 'the one tapped is the large one');
      eq(
        [now.spots[n], now.spots[lead], now.spots[other]],
        [was.spots[lead], was.spots[n], was.spots[other]],
        'the two changed places, and the third stayed',
      );
      // Read out: who it is, their health and their mana, for the large one and the others.
      const says = await page.evaluate(() => {
        const [a, b] = R.units;
        a.hp = 7;
        a.mp = 3;
        b.hp = 5.2;
        raidHud();
        return [a, b].map((u, i) => [
          document.querySelector(`[data-ru="${i}"]`).getAttribute('aria-label'),
          u.name,
          `Health ${i ? 6 : 7} of ${Math.round(u.max)}`,
          `mana ${i ? Math.floor(u.mp) : 3} of ${Math.round(u.mmax)}`,
        ]);
      });
      for (const [label, ...parts] of says)
        ok(
          parts.every(p => label.includes(p)),
          label + ' / ' + parts,
        );
    }),
  'the bars show health and mana as they are, in numbers too': () =>
    withPage({ viewport: { width: 844, height: 390 }, seed: 'party' }, async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        SET.t3d = false;
        SET.anim = false;
        applyAnimSetting();
        UI.busy = false;
        startDungeon(1);
        R.speed = 0;
        const u = R.lead,
          el = qs(byId('rparty'), '.main'),
          // How much of a bar's trough its filling covers.
          full = q => {
            const a = qs(el, q + ' .rbo').getBoundingClientRect(),
              b = qs(el, q + ' .rbf').getBoundingClientRect();
            return Math.round((100 * Math.max(0, b.right - a.left)) / a.width);
          },
          look = () => {
            raidHud();
            return [full('.rhp'), qs(el, '.rhp > b').textContent, full('.rmp')];
          };
        u.max = 200;
        u.mmax = 100;
        return [
          [200, 100],
          [50, 25],
          [0.4, 0],
        ].map(([hp, mp]) => {
          Object.assign(u, { hp, mp });
          return look();
        });
      });
      eq(
        r,
        [
          [100, '200 / 200', 100],
          [25, '50 / 200', 25],
          [0, '1 / 200', 0],
        ],
        'how full, and the words',
      );
    }),
  'when the champion you play falls, the next leader takes the large place': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'party' }, async page => {
      await newGame(page);
      const fell = await page.evaluate(() => {
        SET.t3d = false;
        SET.anim = false;
        UI.busy = false;
        startDungeon(1);
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        const u = R.lead;
        u.hp = 0;
        u.dead = true;
        return u.name;
      });
      await page.waitForFunction(() => !R.lead.dead);
      await page.evaluate(() => raidHud());
      eq(
        await page.evaluate(() => [
          R.units[Number(qs(byId('rparty'), '.main').dataset.ru)] === R.lead,
          [...document.querySelectorAll('#rparty .rpm.dead')].map(
            e => R.units[Number(e.dataset.ru)].name + ' ' + e.classList.contains('main'),
          ),
        ]),
        [true, [fell + ' false']],
        'the new leader large, the fallen one small and grey',
      );
    }),
  "in a town's defense the large place is for the one picked, then for someone who still stands":
    () =>
      withPage(
        { viewport: { width: 640, height: 360 }, touch: true, seed: 'party' },
        async page => {
          await newGame(page, 7);
          const r = await page.evaluate(() => {
            SET.t3d = false;
            SET.anim = false;
            S.breakQ = 1;
            startDefense();
            byId('rgo').click();
            R.speed = 0;
            const large = () => {
              const e = qs(byId('rparty'), '.main');
              return [Number(e.dataset.ru), e.classList.contains('sel')];
            };
            const out = [large()];
            raidSelect(R.units[6]);
            out.push(large());
            raidSelect(R.units[6]); // (picked again: let go)
            out.push(large());
            R.units[6].dead = true;
            R.units[0].dead = true;
            raidHud();
            out.push(large());
            return out;
          });
          eq(
            r,
            [
              [0, false],
              [6, true],
              [6, false],
              [1, false],
            ],
            'nobody picked, picked, let go, fallen',
          );
        },
      ),
};
