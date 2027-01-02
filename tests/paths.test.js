// The Skills panel of a Guardian, a Mage, an Archer and an Assassin (js/pathview.js): a path is taken, a skill put in another's place, a
// mastery chosen, all by touch, on a phone held sideways. Which choices are allowed is judged in
// tests/rules/guardpath.test.js.
const { withPage, newGame, reloadWith, ok, eq } = require('./lib');
const phone = (width, height) => ({ viewport: { width, height }, touch: true, seed: 'paths' });
const SHOW = { view: 'game', tab: 'units', ugrid: false, usel: 0, utab: 'skills' };

// The hero as a Guardian of this level, their Skills page open.
const guardian = (page, lv, path = '', ts = 1) =>
  page.evaluate(
    ([lv, path, ts, show]) => {
      const c = S.champs[0];
      Object.assign(c, { role: 'tank', tskills: ['wind'], lv, fl: lv - 1 });
      delete c.cls;
      c.eq.off = { k: 'shield', b: 'buckler', p: 2, n: 'Buckler' };
      document.documentElement.style.setProperty('--ts', String(ts));
      if (path) choosePath(c, path);
      Object.assign(UI, show);
      draw();
    },
    [lv, path, ts, SHOW],
  );
// Run in the page: makes the hero a Mage of fire (or an Archer, or an Assassin), of this level and path.
const asMage = ([lv, path, cls = 'Mage']) => {
  const c = S.champs[0];
  Object.assign(c, { role: 'damage', cls, dskills: [], lv, fl: lv - 1 });
  c.eq.off = null;
  delete c.path;
  delete c.el;
  if (cls === 'Mage') c.el = 'fire';
  if (path) choosePath(c, path);
};
// Run in the page: makes the hero a healer of this level and path.
const asHealer = ([lv, path]) => {
  const c = S.champs[0];
  Object.assign(c, { role: 'healer', heals: ['mend', 'renew'], lv, fl: lv - 1 });
  for (const k of ['cls', 'el', 'dskills', 'tskills', 'path']) delete c[k];
  c.eq.off = null;
  if (path) choosePath(c, path);
};
// (Two taps on one spot within half a second are a double tap, and the second does nothing: js/dom.js.)
const tap = async (page, sel) => {
  await page.waitForTimeout(550);
  await page.tap('#pathdlg ' + sel);
};
const slots = page => page.evaluate(() => S.champs[0].path?.slots.map(s => s.split('_')[1]));
const text = (page, sel) => page.textContent('#pathdlg ' + sel);

module.exports = {
  'every skill of a path and of the Guardian has its picture, painted or drawn': () =>
    withPage(phone(640, 360), async page => {
      const r = await page.evaluate(() => {
        const ids = [
          ...['t:taunt', 'k:bash', 'c:sweep', 'w:wall', 'r:wind', 'hit:tank'],
          ...Object.keys(PATH_SKILLS).map(id => 'p:' + id),
        ];
        return [ids.length, ids.filter(id => !skillSrc(id) || !skillGlow(id))];
      });
      ok(r[0] > 100, r[0] + ' skills');
      eq(r[1], [], 'without a picture or its glow');
    }),

  'a healer takes the Sun Cantor’s path, with Choir of Dawn in the sixth place, and heals with it in a battle':
    () =>
      withPage(phone(640, 360), async page => {
        await newGame(page);
        await page.evaluate(asHealer, [22, '']);
        await page.evaluate(show => {
          Object.assign(UI, show);
          draw();
        }, SHOW);
        await page.tap('#units [data-paths]');
        await tap(page, '[data-path=sun_cantor]');
        eq(
          await page.$$eval('#pathdlg [data-place]', bs => bs.map(b => b.ariaLabel)),
          [
            ...['Brass Chime', 'Mercy Verse', 'Silence Break', 'Procession', 'Candle Circle'],
            'Choir of Dawn',
          ].map((n, i) => `${i + 1}: ${n}`),
        );
        await tap(page, '[data-place="6"]');
        ok(/Choir of Dawn.*Always in place 6/s.test(await text(page, '.pskill')));
        await tap(page, '[data-do=close]');
        await page.evaluate(() => {
          SET.lead = 'tap';
          startDungeon(1);
          R.units[0].hp = 20;
          raidHud();
        });
        const b = '#rwheel [data-ra="p:sun_cantor_mercy_verse"]';
        await page.waitForSelector(b);
        await page.tap(b);
        await page.waitForFunction(() => R.units[0].hp > 20 && R.units[0].bar > 0);
      }),

  'the owner’s first example: Shield Rush for Crushing Bash, Reprisal, and all of it there when the game opens again':
    () =>
      withPage(phone(640, 360), async page => {
        await newGame(page);
        await guardian(page, 40);
        const others = await page.evaluate(() =>
          JSON.stringify(S.champs.slice(1).map(c => c.path)),
        );
        await page.tap('#units [data-paths]');
        await tap(page, '[data-path=vanguard]');
        eq(await slots(page), ['shielded', 'commanding', 'crushing', 'whirlwind', 'iron']);
        // Looking at a skill changes nothing; only its place does.
        await tap(page, '[data-skill=vanguard_shield_rush]');
        ok(/110% damage/.test(await text(page, '.pskill')), 'what it does is told');
        await tap(page, '[data-do=place]');
        const lit = await page.$$eval('#pathdlg [data-place]', bs =>
          bs.map(b => !b.disabled && b.textContent.includes('Here')),
        );
        eq(lit, [false, false, true, true, true, false], 'only where it may stand is lit');
        await tap(page, '[data-place="3"]');
        eq(await slots(page), ['shielded', 'commanding', 'shield', 'whirlwind', 'iron']);
        await tap(page, '[data-view=passives]');
        await tap(page, '[data-mastery=vanguard_reprisal]');
        eq(await page.getAttribute('#pathdlg .glow', 'data-place'), '1', 'it changes the attack');
        await tap(page, '[data-do=close]');
        const kept = await page.evaluate(() => {
          save();
          return localStorage.getItem('skyhold');
        });
        await reloadWith(page, kept);
        const r = await page.evaluate(show => {
          Object.assign(UI, show);
          draw();
          const c = S.champs[0];
          startDungeon(1);
          const out = {
            page: [...document.querySelectorAll('#units td')].map(x => x.textContent).join(),
            battle: raidAbilities(R.units[0]).map(a => a.n),
            path: c.path,
            others: JSON.stringify(S.champs.slice(1).map(c => c.path)),
          };
          raidForget();
          return out;
        }, SHOW);
        eq(r.battle, [
          'Commanding Roar',
          'Shield Rush',
          'Whirlwind Slash',
          'Iron Fortress',
          'Unbreakable',
        ]);
        eq([r.path.id, r.path.mastery, r.others], ['vanguard', 'vanguard_reprisal', others]);
        for (const n of [...r.battle, 'Shielded Strike', 'Reprisal'])
          ok(r.page.includes(n), n + ' on their page');
        ok(!r.page.includes('Crushing Bash'), 'and not the one that left');
      }),

  'a Mage takes the Veilweaver’s path by touch: its skills, their own great spell until the ultimate':
    () =>
      withPage(phone(640, 360), async page => {
        await newGame(page);
        await page.evaluate(asMage, [22, '']);
        await page.evaluate(show => {
          Object.assign(UI, show);
          draw();
        }, SHOW);
        await page.tap('#units [data-paths]');
        await tap(page, '[data-path=veilweaver]');
        eq(
          await page.$$eval('#pathdlg [data-place]', bs => bs.map(b => b.ariaLabel)),
          ['Fray', 'Draw the Veil', 'Borrowed Time', 'Last Bloom', 'Sever', 'Fireball'].map(
            (n, i) => `${i + 1}: ${n}`,
          ),
        );
        // The spell in the sixth place can be looked at, and stays there.
        await tap(page, '[data-place="6"]');
        ok(/Fireball.*Always in place 6/s.test(await text(page, '.pskill')));
        await tap(page, '[data-skill=veilweaver_shroud]');
        await tap(page, '[data-do=place]');
        await tap(page, '[data-place="5"]');
        ok(
          /breaks a cast/.test(await text(page, '.pnote')) ||
            /place 5/.test(await text(page, '.pnote')),
        );
        await tap(page, '[data-do=close]');
        // (The page behind is drawn anew as the panel's "close" is told, a moment after the tap.)
        await page.waitForFunction(() => /Shroud/.test(byId('units').textContent));
        const r = await page.evaluate(() => {
          const shown = [...document.querySelectorAll('#units td')].map(x => x.textContent).join();
          startDungeon(1);
          const pics = raidAbilities(R.units[0]).map(a => [a.n, !!skillPic(a.id)]);
          raidForget();
          return { shown, pics };
        });
        const six = ['Draw the Veil', 'Borrowed Time', 'Last Bloom', 'Shroud', 'Fireball'];
        eq(
          r.pics,
          six.map(n => [n, true]),
        );
        for (const n of [...six, 'Fray', 'Crumble']) ok(r.shown.includes(n), n + ' on their page');
        ok(!/Ember Bolt|Inferno/.test(r.shown), 'not the spells the path took the place of');
      }),

  'a mastery whose skill leaves the bar says it is asleep, and brings the skill back': () =>
    withPage(phone(640, 360), async page => {
      await newGame(page);
      await guardian(page, 40, 'vanguard');
      await page.tap('#units [data-paths]');
      await tap(page, '[data-view=passives]');
      await tap(page, '[data-mastery=vanguard_bulwark]');
      await tap(page, '[data-view=skills]');
      await tap(page, '[data-skill=vanguard_shield_rush]');
      // Cancel leaves everything as it was.
      await tap(page, '[data-do=place]');
      await tap(page, '[data-do=stop]');
      eq((await slots(page))[4], 'iron');
      await tap(page, '[data-do=place]');
      await tap(page, '[data-place="5"]');
      ok(/asleep/.test(await text(page, '.pnote')) || /place 5/.test(await text(page, '.pnote')));
      await tap(page, '[data-view=passives]');
      ok(/asleep.*No guard/.test(await text(page, '.pnote')), 'both warnings');
      await tap(page, '[data-restore]');
      await tap(page, '[data-place="4"]');
      eq(await page.evaluate(() => masteryOf(S.champs[0])?.n), 'Bulwark');
      // Two of the bar change places.
      await tap(page, '[data-place="4"]');
      await tap(page, '[data-do=place]');
      await tap(page, '[data-place="3"]');
      eq(await slots(page), ['shielded', 'commanding', 'iron', 'crushing', 'shield']);
    }),

  'before its level a path can be looked at, not taken; nor is anything changed away from home':
    () =>
      withPage(phone(640, 360), async page => {
        await newGame(page);
        await guardian(page, 14);
        await page.tap('#units [data-paths]');
        const shut = () =>
          page.$$eval('#pathdlg :is([data-path], [data-do=place], [data-mastery])', bs => [
            bs.length > 0,
            bs.every(b => b.disabled),
          ]);
        eq(await shut(), [true, true]);
        ok(/level 15.*level 14/.test(await text(page, '.pnote')), await text(page, '.pnote'));
        await tap(page, '[data-do=close]');
        await guardian(page, 40, 'revenant');
        await page.evaluate(() => {
          S.trip = { team: [S.champs[0].name] };
          openPaths(S.champs[0]);
        });
        ok(/only at home/.test(await text(page, '.pnote')));
        eq(await shut(), [true, true]);
        await page.evaluate(() => delete S.trip);
      }),

  ...Object.fromEntries(
    [
      [640, 360, 1],
      [640, 360, 1.3],
      [844, 390, 1],
      [933, 704, 1],
      [933, 704, 1.3],
    ].map(([w, h, ts]) => [
      `the panel fits ${w}x${h}${ts > 1 ? ' with large text' : ''}: all six places in sight, every button a finger wide, no word cut off`,
      () =>
        withPage(phone(w, h), async page => {
          await newGame(page);
          await guardian(page, 40, '', ts);
          await page.evaluate(() => {
            S.manaCrystals = 0;
            openPaths(S.champs[0]);
          });
          const look = () =>
            page.evaluate(() => {
              const bad = [],
                d = byId('pathdlg');
              for (const b of d.querySelectorAll('button')) {
                const r = b.getBoundingClientRect();
                if (r.width < 44 || r.height < 44) bad.push('small: ' + b.textContent);
                if (r.left < 0 || r.right > innerWidth) bad.push('off the side: ' + b.textContent);
                if (b.closest('header, .pplaces') && (r.top < 0 || r.bottom > innerHeight))
                  bad.push('off the screen: ' + b.textContent);
              }
              for (const x of d.querySelectorAll('b, small, span, h3, p, em, button'))
                if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline')
                  bad.push('too wide: ' + x.textContent);
              const cards = [...d.querySelectorAll('.pgrid b')].map(x => {
                const r = document.createRange();
                r.selectNodeContents(x);
                const a = r.getBoundingClientRect(),
                  c = x.closest('button').getBoundingClientRect();
                return a.left >= c.left - 0.5 && a.right <= c.right + 0.5;
              });
              if (cards.includes(false)) bad.push('a name wider than its card');
              if (d.scrollHeight > d.clientHeight + 1) bad.push('the panel itself scrolls');
              const main = d.querySelector('.pmain').getBoundingClientRect();
              if (main.height < innerHeight * 0.45) bad.push('no room to read: ' + main.height);
              // With height to spare the nine skills fill it, with their role and wait, and the passive
              // stands beside them; nothing there needs a swipe.
              const grid = d.querySelector('.pgrid');
              if (grid && innerHeight > 560) {
                const low = Math.max(
                  ...[...grid.children].map(x => x.getBoundingClientRect().bottom),
                );
                if (low < main.bottom - 4) bad.push('room left under the skills');
                for (const x of d.querySelectorAll('.pmain.skills > *, .pmore'))
                  if (!x.checkVisibility() || x.scrollHeight > x.clientHeight + 1)
                    bad.push('hidden or cut: ' + x.className);
              }
              return bad;
            });
          const all = { paths: await look() };
          for (const path of ['vanguard', 'revenant', 'gravewarden']) {
            await page.evaluate(p => {
              choosePath(S.champs[0], p);
              openPaths(S.champs[0]);
            }, path);
            all[path] = await look();
            await tap(page, '[data-view=passives]');
            all[path + ' passives'] = await look();
            await tap(page, '[data-do=close]');
          }
          for (const cls of ['Mage', 'Archer', 'Assassin']) {
            await page.evaluate(asMage, [40, '', cls]);
            await page.evaluate(() => openPaths(S.champs[0]));
            all[cls] = await look();
            for (const path of await page.evaluate(() => pathsFor(S.champs[0]))) {
              await page.evaluate(p => {
                choosePath(S.champs[0], p);
                openPaths(S.champs[0]);
              }, path);
              all[path] = await look();
              await tap(page, '[data-view=passives]');
              all[path + ' passives'] = await look();
              await tap(page, '[data-do=close]');
            }
          }
          await page.evaluate(asHealer, [40, '']);
          await page.evaluate(() => openPaths(S.champs[0]));
          all.healer = await look();
          for (const path of await page.evaluate(() => pathsFor(S.champs[0]))) {
            await page.evaluate(p => {
              choosePath(S.champs[0], p);
              openPaths(S.champs[0]);
            }, path);
            all[path] = await look();
            await tap(page, '[data-view=passives]');
            all[path + ' passives'] = await look();
            await tap(page, '[data-do=close]');
          }
          for (const k in all) eq(all[k], [], k);
        }),
    ]),
  ),
};
