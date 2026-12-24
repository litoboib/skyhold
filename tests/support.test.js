// The enhancers' and sabotagers' skills on the screen: four circles on the wheel used with one tap,
// the signs on those who are helped or hindered, and the hero creator. The rules themselves are in
// tests/rules/support.test.js.
const { withPage, newGame, eq, ok } = require('./lib');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;
const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
];
const phone = ([width, height]) => ({
  seed: 'support',
  viewport: { width, height },
  touch: true,
});
// A 6★ of this role leads, with everyone and three goblins close together; nobody gets hurt.
function start([role, skills]) {
  S.heroAsked = true;
  while (S.champs.length < 3) summon();
  Object.assign(S.champs[1], { role, star: 6, sskills: skills });
  delete S.champs[1].cls;
  startDungeon(1);
  R.lead = R.units[1];
  R.gobs = R.gobs.filter(g => !g.boss).slice(0, 3);
  R.units.forEach((u, i) => Object.assign(u, { x: R.lead.x + (i - 1) * 24, y: R.lead.y }));
  R.gobs.forEach((g, i) =>
    Object.assign(g, {
      ...{ k: 'goblin', x: R.lead.x - 30 + i * 30, y: R.lead.y - 60, spawnAt: 0, aggro: true },
      ...{ hp: 1e6, max: 1e6, atk: 0, spd: 0, captain: false, warned: true },
    }),
  );
  R.speed = 1;
}
const FOUR = {
  enhancer: ['War Banner', 'Fury', 'Ward', 'Vigor'],
  sabotager: ['Snare', 'Hex', 'Silence', 'Wither'],
};

module.exports = {
  'each of four skills works with one tap, on every size of phone, and shows on whom it works':
    () =>
      withPage(phone(SIZES[0]), async page => {
        for (const [i, role] of ['enhancer', 'sabotager', 'enhancer'].entries()) {
          const [width, height] = SIZES[i];
          await page.setViewportSize({ width, height });
          await page.evaluate(start, [role, FOUR[role]]);
          await page.waitForSelector('#rwheel [data-ra^="s:"]', { timeout: LONG });
          const wheel = await page.evaluate(() =>
            [...document.querySelectorAll('#rwheel [data-ra], #rwheel .none')].map(b => {
              const r = b.getBoundingClientRect();
              return [
                b.getAttribute('data-ra'),
                r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
                Math.min(r.width, r.height) >= 40,
              ];
            }),
          );
          eq(
            wheel,
            FOUR[role].map(k => ['s:' + k, true, true]),
            `the wheel at ${width}x${height}`,
          );
          for (const k of FOUR[role]) {
            await page.evaluate(() => Object.assign(R.lead, { mp: 150, scd: 0 }));
            await page.waitForSelector(`#rwheel [data-ra="s:${k}"]:not(.off)`, { timeout: LONG });
            const box = await page.locator(`#rwheel [data-ra="s:${k}"]`).boundingBox();
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await page.waitForFunction(k => R.lead.hcd[k] > 0, k, { timeout: LONG });
          }
          // Now stopped, so that what is on each can be read.
          const r = await page.evaluate(
            ([role, four]) => {
              R.speed = 0;
              for (const k of four)
                if (R.buff[k] !== undefined) R.buff[k] = 5;
                else if (R.debuff[k] !== undefined) R.debuff[k] = 5;
              R.gobs.forEach(g => (g.snared = role === 'sabotager' ? 2 : 0));
              if (role === 'enhancer') {
                R.units.forEach(u => (u.sh = 5));
                Object.assign(R.laid[0] || (R.laid[0] = {}), { k: 'War Banner', r: 200 });
                Object.assign(R.laid[0], { x: R.lead.x, y: R.lead.y, from: R.t - 1, end: R.t + 5 });
              }
              raidHud();
              const on = o =>
                supportOn(o)
                  .map(([k]) => k)
                  .sort();
              return {
                us: R.units.map(on),
                them: R.gobs.map(on),
                signs: [...document.querySelectorAll('#rparty .phot')].map(b => [
                  b instanceof HTMLElement && b.hidden,
                  qs(/** @type {HTMLElement} */ (b), 'b').textContent,
                ]),
              };
            },
            [role, FOUR[role]],
          );
          const all = [...FOUR[role]].sort(),
            three = v => [v, v, v];
          const help = role === 'enhancer';
          eq(r.us, three(help ? all : []), role + ': on the party');
          eq(r.them, three(help ? [] : all), role + ': on the monsters');
          eq(r.signs, three(help ? [false, '4'] : [true, '']), role + ': on the portraits');
          await page.evaluate(() => {
            raidFinish(false, true);
            raidClose();
            UI.busy = false;
          });
        }
      }),

  'Silence calls for a tap while a monster casts': () =>
    withPage(phone(SIZES[0]), async page => {
      await page.evaluate(start, ['sabotager', ['Silence', 'Hex']]);
      eq(await page.locator('#rwheel .now').count(), 0, 'nobody casts');
      await page.evaluate(() => {
        R.gobs[0].k = 'goblin_shaman';
        R.gobs[0].cast = { from: R.t, end: Infinity };
        R.lead.scd = 0;
      });
      await page.waitForSelector('#rwheel [data-ra="s:Silence"].now', { timeout: LONG });
      const box = await page.locator('#rwheel [data-ra="s:Silence"]').boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(() => !R.gobs[0].cast, null, { timeout: LONG });
      eq(await page.evaluate(() => R.broken), 1, 'broken');
    }),

  'the hero creator asks for as many skills as the hero’s stars allow': () =>
    withPage(phone(SIZES[0]), async page => {
      const r = await page.evaluate(() => {
        S.heroAsked = false;
        heroOpen('new');
        const tap = (k, v) =>
            /** @type {HTMLElement} */ (
              document.querySelector(`#hero [data-h="${k}"][data-v="${v}"]`)
            ).click(),
          go = () =>
            /** @type {HTMLButtonElement} */ (document.querySelector('#hero [data-h="go"]'));
        tap('role', 'enhancer');
        const why = [go().disabled];
        tap('skill', 'Fury');
        why.push(go().disabled);
        tap('skill', 'War Banner');
        why.push(go().disabled);
        // A third takes the first one's place; a second tap takes one back.
        tap('skill', 'Ward');
        const on = [...document.querySelectorAll('#hero [data-h="skill"].on')].map(b =>
          b.getAttribute('data-v'),
        );
        tap('skill', 'Ward');
        why.push(go().disabled);
        tap('skill', 'Haste');
        go().click();
        return { why, on, hero: allC().find(c => c.hero)?.sskills };
      });
      eq(
        r,
        {
          why: [true, true, false, true],
          on: ['Ward', 'War Banner'],
          hero: ['War Banner', 'Haste'],
        },
        'chosen',
      );
    }),

  'the wheel, the Skills page and one who plays alone agree on which skills a champion has': () =>
    withPage(phone(SIZES[0]), async page => {
      const wrong = await page.evaluate(start => {
        const go = eval(`(${start})`),
          out = [];
        const kinds = [
          ...CLASSES.map(cls => ({ role: 'damage', cls, el: 'wind', dskills: skillsOf(cls) })),
          ...['enhancer', 'sabotager'].map(role => ({ role, sskills: SKILLS[role] })),
          { role: 'tank', tskills: ['wind'] },
        ].map(k => ({
          ...k,
          star: 6,
          lv: 100,
          ...(k.dskills ? { dskills: k.dskills.slice(0, 4) } : {}),
          ...(k.sskills ? { sskills: k.sskills.slice(0, 4) } : {}),
        }));
        for (const k of kinds) {
          go(['enhancer', ['Fury']]);
          const u = R.lead,
            who = k.cls || k.role;
          for (const f of ['cls', 'el', 'dskills', 'sskills', 'tskills']) delete u.c[f];
          Object.assign(u.c, k);
          if (k.cls !== 'Mage') delete u.c.el;
          u.beh = k.role === 'tank' ? 'tank' : 'ranged';
          raidHud(true);
          const has = raidAbilities(u),
            on = [...document.querySelectorAll('#rwheel [data-ra]')].map(b => b.dataset.ra),
            page = skillsHtml(u.c),
            round = document.querySelectorAll('#rwheel > .rwb[data-ra]').length;
          if (on.join() !== has.map(a => a.id).join()) out.push(who + ' on the wheel: ' + on);
          if (round > 4) out.push(who + ' has ' + round + ' circles');
          // (A mage's spells and a tank's Shield Wall may stand in the row beside the circles.)
          if (k.cls !== 'Mage' && k.role !== 'tank' && has.length > 4)
            out.push(who + ' knows ' + has.length);
          for (const a of has) if (!page.includes(a.n)) out.push(who + ' has no page for ' + a.n);
          raidFinish(false, true);
          raidClose();
          UI.busy = false;
        }
        return out;
      }, start.toString());
      eq(wrong, [], 'what differs');
    }),

  'a champion’s page names all their skills, and the Skills page says there are more to learn':
    () =>
      withPage(phone(SIZES[0]), async page => {
        await newGame(page);
        const r = await page.evaluate(() => {
          Object.assign(S.champs[0], {
            role: 'sabotager',
            star: 6,
            sskills: SKILLS.sabotager.slice(1),
          });
          delete S.champs[0].cls;
          Object.assign(UI, { tab: 'units', ugrid: false, usel: 0, utab: 'combat' });
          draw();
          const text = () => byId('units').textContent || '',
            names = SKILLS.sabotager.slice(1).every(k => text().includes(k + ':'));
          UI.utab = 'skills';
          draw();
          const pics = document.querySelectorAll('#units td .iart').length;
          const all = /of up to 4 skills/.test(text());
          Object.assign(S.champs[0], { star: 2, sskills: ['Slow', 'Hex'] });
          draw();
          return [names, pics, all, /2 of up to 4 skills/.test(text())];
        });
        eq(r, [true, 4, false, true], 'named, pictured; more to learn only for one who knows 2');
        ok(await page.locator('#units').isVisible(), 'the page shows');
      }),
};
