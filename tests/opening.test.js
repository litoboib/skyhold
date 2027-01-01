// The opening on screen (js/openingview.js, js/openingstreetview.js, js/openingstage.js): every step
// fits the smallest phone, waits where the player left it, and leads into the first dungeon. Its
// rules are in tests/rules/opening.test.js.
const { withPage, newGame, reloadWith, started, wait3d, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 },
  LARGE = { width: 844, height: 390 },
  WIDE = { width: 840, height: 640 };
const flat = (viewport = SMALL, seed = 'opening') => ({ viewport, seed, touch: true });
/** Without 3D, as on a phone that has none. */
const no3d = page => page.evaluate(() => ((SET.t3d = false), t3Ensure()));
const text = (page, ts) => page.evaluate(ts => ((SET.ts = ts), applyTextSize()), ts);
const step = page => page.evaluate(() => document.getElementById('opening')?.dataset.step);
// (A finger that taps the same spot twice in a row chooses only once: tapRepeats in js/dom.js.)
const tap = async (page, op) => {
  await page.waitForTimeout(500);
  await page.tap(`#opening [data-op=${op}]`);
};
/** The first question of all: the town's mode (js/modeview.js). */
const mode = async (page, m = 'hardcore') => {
  await page.waitForSelector('#opening[data-step=mode]');
  await page.tap(`#opening [data-m=${m}]`);
  await tap(page, 'found');
};
/**
 * What does not fit: words cut off, or a button that no tap reaches. Asked again until all is well
 * or five seconds are over: what is on the screen may still be sliding in.
 */
async function wrong(page, root = '#opening') {
  let bad = [];
  for (let i = 0; i < 25; i++) {
    bad = await page.evaluate(root => {
      const out = [];
      for (const e of document.querySelectorAll(
        `${root} :is(button, p, h2, b, small, input, #rlesson)`,
      )) {
        if (!e.checkVisibility({ visibilityProperty: true })) continue;
        const r = e.getBoundingClientRect(),
          name = e.dataset.op || e.id || e.textContent.slice(0, 30);
        if (!r.width) continue;
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
          out.push('off the screen: ' + name);
        if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push('cut off: ' + name);
        if (e.matches('button')) {
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!e.contains(at)) out.push('no tap reaches: ' + name);
          // (The arrow under the big button is for whoever cannot slide: css/dash.css sets its size.)
          if (r.height < 36 && e.id !== 'rdash') out.push('too small to tap: ' + name);
        }
      }
      return out;
    }, root);
    if (!bad.length) return bad;
    await page.waitForTimeout(200);
  }
  return bad;
}
/** Plays the street to its end as a plain player would; until: the lesson to stop at. */
const play = (page, until = '') =>
  page.evaluate(until => {
    R.speed = 0; // (the rules step here, not on the clock)
    const you = R.units[0];
    for (let i = 0; i < 40 * 60 * 5 && !R.over && R.street.k !== until; i++) {
      if (i % 8 === 0)
        if (R.street.k === 'walk') delveTap(R.gobs[0].x, R.gobs[0].y + 20);
        else {
          // They turn to the nearest and hold the button, or walk nearer (js/freeshot.js).
          const g = raidNearestGob(
            you,
            R.gobs.filter(g => R.t >= g.spawnAt),
          );
          if (!g) raidFire(false);
          else if (rdist(you, g) < (shoots(you) ? RAID.shootRange * 0.9 : 26))
            raidFire(true, Math.atan2(g.y - you.y, g.x - you.x));
          else delveTap(g.x, g.y);
        }
      raidStep(0.025);
    }
    raidHud(true);
    return R.street.k;
  }, until);
const leave = page => page.waitForFunction(() => !R);

module.exports = {
  'the way home from the goblin town is in sight on the smallest phone, at the largest text': () =>
    withPage(
      { viewport: { width: 640, height: 360 }, touch: true, seed: 'way home' },
      async page => {
        await newGame(page, 2);
        await page.evaluate(() => {
          SET.ts = 1.3;
          applyTextSize();
          startDungeon(1);
          R.won = true;
          raidFinish(true);
        });
        await page.waitForSelector('#rdone');
        const r = await page.evaluate(() => {
          const b = byId('rdone'),
            r = b.getBoundingClientRect();
          byId('rres').querySelector('p').textContent += ' And more.'.repeat(60);
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
            now = b.getBoundingClientRect();
          return [b.contains(at), now.bottom <= innerHeight, now.top >= 0];
        });
        eq(r, [true, true, true], 'the button, without scrolling');
        await page.tap('#rdone');
        await page.waitForFunction(() => !R);
      },
    ),
  'a new game leads from the bells to the goblin town, fitting the smallest phone at the largest text':
    () =>
      withPage(flat(), async page => {
        await no3d(page);
        await text(page, 1.3);
        const bad = {},
          look = async name => {
            const w = await wrong(page);
            if (w.length) bad[name] = w;
          };
        await page.tap('#town');
        eq(await step(page), 'mode', 'the first screen');
        await look('the modes');
        ok(await page.isDisabled('[data-op=found]'), 'nothing is chosen for anybody');
        for (const m of ['normal', 'hardcore']) {
          await page.tap(`[data-m=${m}]`);
          await look('mode ' + m);
        }
        eq(await page.evaluate(() => S.mode), undefined, 'looking at them chooses neither');
        await mode(page);
        eq(await step(page), 'bells', 'then the bells');
        ok(!(await page.$('[data-op=skipLines]')), 'nothing to skip for a newcomer');
        for (const i of [1, 2, 3]) {
          await look('bells ' + i);
          await tap(page, 'line');
        }
        await look('the five');
        eq((await page.$$('.op-cast button')).length, 5, 'five to choose from');
        for (const i of [1, 2, 3, 4, 5]) {
          await page.tap(`.op-cast button:nth-child(${i})`);
          await look('champion ' + i);
        }
        eq(await page.evaluate(() => !!S.started), false, 'looking at them chooses nobody');
        await tap(page, 'naming');
        await look('naming');
        await tap(page, 'named');
        await tap(page, 'take');
        await look('the cheering');
        await tap(page, 'line');
        await look('the gift');
        eq(await page.evaluate(() => !!S.champs[0].eq.main), false, 'empty hands');
        await tap(page, 'gift');
        ok(await page.evaluate(() => !!S.champs[0].eq.main), 'the weapon');
        await look('the guard');
        await tap(page, 'fight');
        await page.waitForFunction(() => R?.mode === 'street' && R.street);
        const seen = [],
          // (The goblins left of all five, as every other battle counts them.)
          count = () => page.evaluate(() => (raidHud(true), byId('rtop').textContent.slice(-3)));
        eq(await count(), '5/5', 'five to come');
        for (const k of ['strike', 'skill', 'dash', 'done']) {
          const w = await wrong(page, '#raid');
          if (w.length) bad['street before ' + k] = w;
          seen.push(await play(page, k));
        }
        eq(seen, ['strike', 'skill', 'dash', 'done'], 'the lessons');
        await play(page);
        ok(await page.evaluate(() => R.won && !R.units[0].dead), 'the street holds');
        eq(await count(), '0/5', 'none left');
        const w = await wrong(page, '#rres');
        if (w.length) bad['the end'] = w;
        // (What lies behind the button that stays in sight is the panel's own color.)
        eq(
          await page.evaluate(() => {
            const paper = getComputedStyle(byId('rres')).backgroundColor;
            return getComputedStyle(byId('rdone')).boxShadow.startsWith(paper + ' ');
          }),
          true,
          'no band of another color behind the button',
        );
        await page.tap('#rdone');
        await leave(page);
        await look('who comes along');
        ok(await page.isDisabled('[data-op=go]'), 'not alone');
        await page.tap('.op-cast button:nth-child(1)');
        await page.tap('.op-cast button:nth-child(3)');
        await look('two chosen');
        await tap(page, 'go');
        await page.waitForFunction(() => R?.mode === 'raid');
        eq(
          await page.evaluate(() => [R.LS, R.units.length, S.bench.length]),
          [1, 3, 2],
          'the party',
        );
        await page.evaluate(() => raidFinish(false));
        await page.tap('#rdone');
        await leave(page);
        await look('the last word');
        await tap(page, 'guild');
        eq(await page.evaluate(() => [UI.tab, !!S.opening]), ['wild', false], 'at the Guild');
        eq(bad, {}, 'what does not fit');
      }),

  'closing the game at any step brings it back there, with the same five and the same people': () =>
    withPage(flat(), async page => {
      await no3d(page);
      const again = async () => {
        const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
        await reloadWith(page, raw);
        await no3d(page);
        await page.tap('#town');
        await page.waitForSelector('#opening:not([hidden])');
        return step(page);
      };
      await page.tap('#town');
      const five = await page.evaluate(() => S.opening.five.map(c => c.name).join());
      eq(await again(), 'mode', 'at the first question');
      await mode(page);
      eq(await again(), 'bells', 'at the bells');
      await page.evaluate(() => (openingChoose(), draw()));
      eq(await again(), 'choose', 'at the choice');
      eq(await page.evaluate(() => S.opening.five.map(c => c.name).join()), five, 'the same five');
      await page.tap('.op-cast button:nth-child(5)');
      await tap(page, 'take');
      eq(await again(), 'arrive', 'at the arrival');
      await tap(page, 'line');
      await tap(page, 'gift');
      await tap(page, 'fight');
      await page.waitForFunction(() => R?.street);
      eq(await again(), 'street', 'in the street: back to the guard, before the fight');
      eq(
        await page.evaluate(() => [S.champs.length, S.bench.length, !!S.champs[0].eq.main]),
        [1, 4, true],
        'everyone is there, and the weapon with them',
      );
      await page.evaluate(() => (openingOn(true), draw()));
      eq(await again(), 'out', 'at setting out');
      await page.tap('.op-cast button:nth-child(1)');
      await page.tap('.op-cast button:nth-child(2)');
      await tap(page, 'go');
      await page.waitForFunction(() => R?.mode === 'raid');
      const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
      await reloadWith(page, raw);
      await no3d(page);
      await page.tap('#town');
      await page.waitForSelector('#opening:not([hidden])');
      eq(
        await step(page),
        'out',
        'the first fight cut short: it never happened, they set out again',
      );
    }),

  'when some have died the guard asks for no more than are left, and never for the dead': () =>
    withPage(flat(), async page => {
      await no3d(page);
      await text(page, 1.3);
      await page.tap('#town');
      await page.waitForSelector('#opening:not([hidden])');
      await page.evaluate(() => {
        openingChoose();
        openingTake(S.opening.five.findIndex(c => c.role === 'tank'));
        openingOn(true);
        // The healer and one more have died: whom to take along is still to be chosen.
        const h = S.bench.find(c => c.role === 'healer');
        S.bench = S.bench.filter(c => c !== h).slice(0, 2);
        draw();
      });
      const says = () => page.evaluate(() => document.getElementById('opening').innerText);
      eq(await step(page), 'out', 'setting out');
      ok(await page.isDisabled('[data-op=go]'), 'nobody chosen yet');
      ok(!/other two|healer/.test(await says()), 'nothing of a healer or of two who stay');
      await page.tap('.op-cast button:nth-child(1)');
      await page.waitForTimeout(500);
      if (await page.isDisabled('[data-op=go]')) await page.tap('.op-cast button:nth-child(2)');
      ok(await page.isEnabled('[data-op=go]'), 'the portal opens');
      ok(!/other two|healer/.test(await says()), 'still nothing of them');
      eq(await wrong(page), [], 'it fits');
      await page.evaluate(() => {
        S.opening.step = 'after';
        S.last = 'loss';
        draw();
      });
      ok((await says()).includes(await page.evaluate(() => t('open.after.lost'))), 'after a loss');
      eq(await wrong(page), [], 'that fits too');
      await page.evaluate(() => {
        S.last = 'win';
        draw();
      });
      ok(!/Take the healer/.test(await says()), 'the dead healer is not asked for');
    }),

  'a name of one’s own: checked as it is typed, never one of the others’, or drawn by lot; and a look':
    () =>
      withPage(flat(), async page => {
        await no3d(page);
        await page.tap('#town');
        await page.evaluate(() => (openingChoose(), draw()));
        await page.tap('.op-cast button:nth-child(2)');
        await tap(page, 'naming');
        const five = await page.evaluate(() => S.opening.five.map(c => c.name)),
          named = () => page.evaluate(() => S.opening.five[1].name),
          type = async name => {
            await page.fill('#opname', name);
            return page.textContent('.op-why');
          };
        const why = (key, parts) => page.evaluate(([k, p]) => t(k, p), [key, parts]);
        eq(await type(''), await why('hero.why.name'), 'no name');
        await tap(page, 'named');
        eq([!!(await page.$('#opname')), await named()], [true, five[1]], 'it is asked again');
        eq(await type('R2-D2'), await why('hero.why.letters'), 'letters only');
        eq(await type(five[1]), '', 'their own name is theirs');
        await type(five[3]);
        await tap(page, 'named');
        eq(
          [await page.textContent('.op-why'), await named()],
          [await why('hero.why.taken', { name: five[3] }), five[1]],
          'the name of another of the five',
        );
        // By lot: a new one each time, that will do.
        await type('');
        await tap(page, 'dice');
        const lot = await page.inputValue('#opname');
        ok(lot && !five.includes(lot), 'by lot: ' + lot);
        eq(await page.textContent('.op-why'), '', 'and nothing against it');
        // The looks come with the name typed so far.
        await type('Łucja');
        await tap(page, 'looks');
        await page.waitForSelector('#atelier[open]');
        const before = await page.evaluate(() => JSON.stringify(S.opening.five[1].look));
        await page.tap('#atelier [data-do=shuffle]');
        await page.tap('#atelier .apply');
        await page.waitForSelector('#atelier', { state: 'detached' });
        const kept = await page.evaluate(() => {
          const c = JSON.parse(localStorage.getItem('skyhold')).opening.five[1];
          return [c.name, JSON.stringify(c.look)];
        });
        eq(kept[0], 'Łucja', 'the name is kept');
        ok(kept[1] !== before, 'and the new look');
        // Out to the first page and back: the same five, one of them with a new name.
        await page.tap('.op-lobby');
        eq(await page.evaluate(() => UI.view), 'lobby', 'the ✕ leads out');
        await page.tap('#town');
        eq(await step(page), 'choose', 'and the game goes on there');
        await tap(page, 'named');
        await tap(page, 'take');
        eq(
          await page.evaluate(() => [
            S.heroName,
            S.champs.map(c => [c.name, JSON.stringify(c.look)]),
            S.bench.map(c => c.name),
          ]),
          ['Łucja', [kept], five.filter((_, i) => i !== 1)],
          'who steps out of the portal',
        );
      }),

  'whoever has played before on this phone may skip the lines and the fight, never the choice':
    () =>
      withPage(flat(LARGE), async page => {
        await no3d(page);
        await page.evaluate(() => (foundPlain('Aria'), (UI.view = 'game'), draw()));
        await page.evaluate(() => ((UI.view = 'lobby'), foundTown(), draw()));
        await page.reload();
        await started(page);
        await no3d(page);
        await page.evaluate(() => (setS(fresh()), draw()));
        await page.tap('#town');
        await mode(page);
        await tap(page, 'skipLines');
        eq(await step(page), 'choose', 'the choice stays');
        await page.tap('.op-cast button:nth-child(3)');
        await tap(page, 'take');
        await tap(page, 'line');
        await tap(page, 'gift');
        eq(await wrong(page), [], 'both buttons fit');
        await tap(page, 'fight');
        await page.waitForFunction(() => R?.street);
        await page.tap('#rret');
        await leave(page);
        eq(await step(page), 'out', 'past the fight');
        eq(await page.evaluate(() => S.champs[0].lv), 1, 'nothing gained by it');
      }),

  'a main character who falls in the street stays dead, and the other four carry on': () =>
    withPage(flat(), async page => {
      await no3d(page);
      await page.evaluate(() => {
        openingStep();
        openingChoose();
        openingTake(4);
        openingOn();
        draw();
      });
      await page.tap('#town');
      await tap(page, 'fight');
      await page.waitForFunction(() => R?.street);
      const name = await page.evaluate(() => R.units[0].name);
      await page.evaluate(() => {
        const g = R.gobs[0];
        g.atk = 1e6;
        Object.assign(g, { x: R.units[0].x + 20, y: R.units[0].y, tgt: null });
        g.threat = new Map([[R.units[0], 1e9]]);
        g.aggro = true;
        R.units[0].spd = 0; // (cornered: a shooter with room would back away and never be struck)
        for (let i = 0; i < 4000 && !R.over; i++) raidStep(0.025);
        raidHud(true);
      });
      ok((await page.textContent('#rres')).includes(name), 'their name is said');
      eq(await wrong(page, '#rres'), [], 'and fits');
      eq(await page.evaluate(() => allC().map(c => c.star)), [1, 1, 1, 1], 'four are left');
      await page.tap('#rdone');
      await leave(page);
      await page.evaluate(() => draw());
      eq(await page.evaluate(() => allC().some(c => c.hero)), false, 'the fallen stay dead');
    }),

  'in 3D the five stand before the portal, the crowd cheers, and the guards hold the street': () =>
    withPage({ viewport: WIDE, seed: 'opening3d', touch: true }, async page => {
      await page.evaluate(() => {
        SET.t3d = true;
        t3Ensure();
        openingStep();
        openingChoose();
      });
      await wait3d(page);
      await page.tap('#town');
      await page.waitForFunction(() => stageNow()?.figs.length === 5, null, { timeout: 60000 });
      ok(!(await page.$('.op-cast.flat')), 'figures, not drawn faces');
      eq(await wrong(page), [], 'the choice fits');
      await page.tap('.op-cast button:nth-child(1)');
      await tap(page, 'take');
      await page.waitForSelector('#opening [data-op=line]', { timeout: 60000 });
      await page.waitForFunction(() => crowdSize() > 4, null, { timeout: 60000 }); // a crowd
      await tap(page, 'line');
      await tap(page, 'gift');
      await tap(page, 'fight');
      await page.waitForFunction(() => D3 && R?.street && D3.figs.has(R.units[0]), null, {
        timeout: 60000,
      });
      const r = await page.evaluate(() => ({
        guards: R.clones.filter(k => k.guard && D3.figs.has(k)).length,
        beyond: R.beyond.filter(o => D3.figs.has(o)).length,
        why: t3Why,
      }));
      eq(r, { guards: 2, beyond: 4, why: '' }, 'everyone in the street is drawn');
    }),
};
