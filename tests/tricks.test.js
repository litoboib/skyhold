// What the player does about three goblins’ tricks (docs/proposals/FIGHTS_NEXT.md, section 4): the
// thumb that aims an area skill (js/aimview.js), the Stay close button (js/gatherview.js), and the marks
// on the ground. The rules themselves are in tests/rules/tricks.test.js.
const { withPage, restThumb, eq, ok } = require('./lib');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;
const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
];
const phone = ([width, height] = SIZES[0]) => ({
  seed: 'tricks',
  viewport: { width, height },
  touch: true,
});

// An archer with Volley leads, on open ground; two goblins stand near, two more further off to the
// right. Nobody strikes, and time stands still unless a case lets it run.
function start(flat) {
  if (flat) SET.t3d = false;
  SET.taught = { 'raid.teach.lead': 1 };
  S.heroAsked = true;
  while (S.champs.length < 3) summon();
  const c = S.champs[2];
  Object.assign(c, { role: 'damage', cls: 'Archer', el: undefined, dskills: ['volley'] });
  fight(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  R.speed = 0;
  R.lead = R.units[2];
  R.gobs.length = 4;
  R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 26, y: 1960, cd: 1e9 }));
  const L = R.lead;
  [
    [0, -60],
    [14, -70],
    [140, -20],
    [150, -34],
  ].forEach(([x, y], i) =>
    Object.assign(R.gobs[i], {
      ...{ k: 'goblin', x: L.x + x, y: L.y + y, hp: 1e6, max: 1e6, atk: 0, cd: 1e9, spd: 0 },
      ...{ agi: -100, aggro: true, spawnAt: 0, captain: false, warned: true, boss: false },
    }),
  );
  // (One step, so that the fog lifts round them.)
  raidStep(0.01);
  L.scd = 0;
  raidHud();
}
const hit = () => R.gobs.map(g => g.hp < 1e6);
async function touch(page, id = 'd:volley') {
  const input = await page.context().newCDPSession(page),
    send = (type, ...at) =>
      input.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at.map(([x, y, id = 0]) => ({ x, y, id })),
      }),
    b = await page.locator(`#rwheel [data-ra="${id}"]`).boundingBox(),
    at = [b.x + b.width / 2, b.y + b.height / 2];
  return { send, at };
}

module.exports = {
  'hold an area skill and slide: it lands there; back on the button it is called off; a tap aims itself':
    () =>
      withPage(phone(), async page => {
        await page.evaluate(start, true);
        const { send, at } = await touch(page),
          [x, y] = at,
          again = () =>
            page.evaluate(() => {
              R.gobs.forEach(g => (g.hp = 1e6));
              Object.assign(R.lead, { scd: 0, hcd: {} });
              raidHud();
            }),
          // (A page hears of a finger's move with its next picture.)
          area = shown => page.waitForFunction(on => R.pv?.aim?.out && !!R.pv.off === on, shown);
        // Up and to the left, about half as far as it goes: the area follows the thumb.
        await send('touchStart', at);
        await send('touchMove', [x - 20, y - 20]);
        await send('touchMove', [x - 50, y]);
        await page.waitForFunction(() => R.pv.off?.x < -80 && Math.abs(R.pv.off.y) < 5);
        // Where the two on the right stand.
        const to = await page.evaluate(() => [R.gobs[2].x - R.lead.x, R.gobs[2].y - R.lead.y]);
        await send('touchMove', [x + (to[0] / 230) * 62 + 20, y + (to[1] / 230) * 62 - 4]);
        await page.waitForFunction(() => R.pv.off?.x > 80);
        await send('touchEnd');
        eq(await page.evaluate(hit), [false, false, true, true], 'the two on the right');
        eq(
          await page.evaluate(() => [Object.values(R.lead.hcd).some(s => s > 0), R.pv]),
          [true, null],
          'cast once',
        );

        await again();
        await send('touchStart', at);
        await send('touchMove', [x - 60, y]);
        await area(true);
        await send('touchMove', [x - 4, y]);
        await area(false);
        ok(await page.locator('#rwheel .calloff').isVisible(), 'which shows a cross');
        // (The thumb rests before it lets go: the browser takes a quick flick for a throw, and the
        // next tap, a few hundredths of a second later, for the finger that stops it, with no click.)
        await restThumb(page, () => send('touchMove', [x - 4, y]));
        await send('touchEnd');
        eq(
          await page.evaluate(() => [
            Object.values(R.lead.hcd).some(s => s > 0),
            !R.pv,
            !document.querySelector('.calloff'),
          ]),
          [false, true, true],
          'called off: nothing spent',
        );

        await page.touchscreen.tap(x, y);
        await page.waitForFunction(() => Object.values(R.lead.hcd).some(s => s > 0));
        eq(await page.evaluate(hit), [true, true, false, false], 'a tap: the nearest');
        eq(
          await page.evaluate(() => [R.msg, !!SET.taught['raid.teach.aim']]),
          [await page.evaluate(() => t('raid.teach.aim')), true],
          'and how to aim it, once',
        );

        // On nobody: nothing spent, and it says so.
        await again();
        await send('touchStart', at);
        await send('touchMove', [x - 40, y]);
        await send('touchMove', [x - 90, y]);
        await send('touchEnd');
        eq(
          await page.evaluate(() => [
            Object.values(R.lead.hcd).some(s => s > 0),
            R.msg === t('raid.aim.none'),
          ]),
          [false, true],
          'nobody there',
        );
      }),

  'a spell for one monster and those beside it cannot be aimed, and says so when held': () =>
    withPage(phone(), async page => {
      await page.evaluate(start, true);
      for (const [el, name] of [
        ['water', 'Frost Shard'],
        ['earth', 'Stone Spike'],
      ]) {
        await page.evaluate(el => {
          Object.assign(R.lead.c, { cls: 'Mage', el, lv: 1, star: 1, dskills: [] });
          Object.assign(R.lead, { scd: 0, hcd: {} });
          R.msg = '';
          R.msgT = 0;
          raidHud();
        }, el);
        const { send, at } = await touch(page, 'm:' + name),
          said = () => page.evaluate(n => R.msg === t('raid.aim.self', { skill: n }), name);
        // A quick tap casts it, and says nothing of the sort.
        await page.touchscreen.tap(...at);
        await page.waitForFunction(() => Object.values(R.lead.hcd).some(s => s > 0));
        await page.waitForTimeout(500);
        eq(await said(), false, name + ' tapped');
        await page.evaluate(() => {
          Object.assign(R.lead, { scd: 0, hcd: {} });
          raidHud();
        });
        await send('touchStart', at);
        await page.waitForFunction(
          n => byId('rmsg').textContent === t('raid.aim.self', { skill: n }),
          name,
        );
        eq(await said(), true, name + ' held');
        ok(
          await page.evaluate(() => {
            const b = byId('rmsg').getBoundingClientRect();
            return b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0;
          }),
          'the line fits',
        );
        await send('touchEnd');
        eq(
          await page.evaluate(() => Object.values(R.lead.hcd).some(s => s > 0)),
          false,
          name + ': nothing spent',
        );
      }
    }),

  'a slide on the big attack button, or a call the phone takes away, aims nothing': () =>
    withPage(phone(), async page => {
      await page.evaluate(start, true);
      const { send, at } = await touch(page),
        big = await page.locator('#rwheel .rwb.big').boundingBox(),
        mid = [big.x + big.width / 2, big.y + big.height / 2];
      await send('touchStart', mid);
      await send('touchMove', [mid[0], mid[1] + 40]);
      eq(await page.evaluate(() => !!R.pv?.aim), false, 'the big button');
      await send('touchEnd');
      await send('touchStart', at);
      await send('touchMove', [at[0] - 60, at[1]]);
      await page.waitForFunction(() => R.pv?.off);
      await send('touchCancel');
      await page.waitForFunction(() => !R.pv);
      eq(
        await page.evaluate(() => Object.values(R.lead.hcd).some(s => s > 0)),
        false,
        'taken away',
      );
    }),

  'aiming works with the other thumb on the stick': () =>
    withPage(phone(), async page => {
      await page.evaluate(start, true);
      const { send, at } = await touch(page),
        [x, y] = at,
        stick = [90, 190, 1];
      await send('touchStart', stick);
      await send('touchMove', [90, 150, 1]);
      await send('touchStart', [90, 150, 1], [x, y, 2]);
      await send('touchMove', [90, 150, 1], [x - 30, y - 20, 2]);
      await send('touchMove', [90, 130, 1], [x + 45, y - 8, 2]);
      await page.waitForFunction(() => R.pv.off?.x > 0);
      await send('touchEnd', [x + 45, y - 8, 2]);
      eq(
        await page.evaluate(() => [Object.values(R.lead.hcd).some(s => s > 0), R.pv]),
        [true, null],
        'cast',
      );
      await send('touchEnd', [90, 130, 1]);
    }),

  'Stay close stands where Rest does while something is awake; a tap switches it on or off, G too':
    () =>
      withPage(phone(), async page => {
        await page.evaluate(start, true);
        await page.evaluate(() => {
          Object.assign(R.units[0], { x: 450, y: 2180, beh: 'healer' });
          raidHud();
        });
        const shown = () =>
          page.evaluate(() => ['rgather', 'rrest'].map(id => byId(id).checkVisibility()));
        eq(await shown(), [true, false], 'a fight');
        const b = await page.locator('#rgather').boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        await page.waitForFunction(() => closeOn() && byId('rgather').ariaPressed === 'true');
        await page.evaluate(() => (R.speed = 1));
        await page.waitForFunction(() => rdist(R.units[0], R.lead) < 80, null, {
          timeout: LONG,
        });
        eq(await page.evaluate(() => rdist(R.units[0], R.lead) < 80), true, 'they came');
        await page.evaluate(() => {
          R.speed = 0;
          R.close = false;
          raidHud();
        });
        await page.keyboard.press('g');
        eq(await page.evaluate(() => closeOn()), true, 'the key');
        await page.keyboard.press('g');
        eq(await page.evaluate(() => closeOn()), false, 'and again: off');
        await page.evaluate(() => {
          R.gobs.forEach(g => (g.aggro = false));
          R.units.forEach(u => (u.hp = u.max * 0.4));
          raidHud();
        });
        eq(await shown(), [false, true], 'quiet again');
      }),

  'the Stay close button fits, clear of every other, on each phone and with the largest text': () =>
    Promise.all(
      SIZES.map(size =>
        withPage(phone(size), async page => {
          await page.evaluate(start, true);
          for (const text of [1, 1.3]) {
            const bad = await page.evaluate(k => {
              document.documentElement.style.setProperty('--ts', String(k));
              const out = [];
              for (const on of [false, true]) {
                R.close = on;
                raidHud();
                const me = byId('rgather'),
                  r = me.getBoundingClientRect();
                if (r.height < 28 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight)
                  out.push('off the screen or small');
                if (me.scrollWidth > me.clientWidth + 1) out.push('words cut');
                for (const b of document.querySelectorAll(
                  '#raid .rbar button, #rwheel button, #rparty > *, #rmapb',
                )) {
                  const o = b.getBoundingClientRect();
                  if (
                    b !== me &&
                    b.checkVisibility() &&
                    o.left < r.right - 1 &&
                    o.right > r.left + 1 &&
                    o.top < r.bottom - 1 &&
                    o.bottom > r.top + 1
                  )
                    out.push('on ' + (b.id || b.className));
                }
              }
              return out;
            }, text);
            eq(bad, [], size + ' text ' + text);
          }
        }),
      ),
    ),

  'the tricks show in 3D: the shield before the knight, turned as it covers, and gone when it falls':
    () =>
      withPage(phone(), async page => {
        // (All in one go: a figure is built with the first picture that shows it, and a goblin made a
        // knight after that would never carry a shield.)
        await page.evaluate(start => {
          eval(`(${start})(false)`);
          const [k, , a] = R.gobs;
          Object.assign(k, { k: 'goblin_knight', guard: 0 });
          Object.assign(a, { k: 'goblin_archer', rng: 300, aimAt: 0, tgt: R.lead });
          R.snares = [{ x: k.x, y: k.y + 40, r: 24, from: 0, arm: 0, end: 1e9, see: 0 }];
          R.speed = 1;
        }, start.toString());
        await page.waitForFunction(() => D3?.figs?.get?.(R.gobs[0])?.shield, null, {
          timeout: LONG,
        });
        const seen = await page.evaluate(() => {
          const f = D3.figs.get(R.gobs[0]);
          return [f.shield.visible, typeof f.yaw];
        });
        eq(seen, [true, 'number'], 'carried');
        await page.waitForFunction(
          () => {
            const f = D3.figs.get(R.gobs[0]),
              a = Math.PI / 2 - R.gobs[0].guard - f.yaw;
            return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.2;
          },
          null,
          { timeout: LONG },
        );
        await page.waitForFunction(() => R.gobs[2].aim || R.gobs[2].aimAt > 0, null, {
          timeout: LONG,
        });
        await page.evaluate(() => raidHurtGob(R.gobs[0], 1e9, null, 'burst'));
        await page.waitForFunction(() => !D3.figs.get(R.gobs[0]).shield.visible, null, {
          timeout: LONG,
        });
      }),

  'one lesson at a time: a second trick met at once is explained the next time': () =>
    withPage(phone(), async page => {
      const r = await page.evaluate(start => {
        eval(`(${start})(true)`);
        R.msgT = 0;
        teach('raid.teach.aimed');
        teach('raid.teach.snare');
        const first = [R.msg === t('raid.teach.aimed'), !!SET.taught['raid.teach.snare']];
        R.msgT = 0;
        teach('raid.teach.aimed');
        const quiet = R.msgT === 0;
        teach('raid.teach.snare');
        return [...first, quiet, R.msg === t('raid.teach.snare')];
      }, start.toString());
      eq(r, [true, false, true, true], 'shown, waiting, never twice, then its turn');
    }),
};
