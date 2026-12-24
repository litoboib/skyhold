// Champions' faces on phones without 3D (js/flatface.js): drawn, each their own, wherever the 3D
// figures would show.
const { withPage, newGame, noErrors, ok, eq } = require('./lib');
// (3D off on the built file too, where every other case draws in full.)
const off = () => addEventListener('DOMContentLoaded', () => (SET.t3d = false));
const PHONE = { viewport: { width: 640, height: 360 }, touch: true, seed: 'faces', init: off };

// How many different colours each picture on the page (sel) shows, once drawn: a blank one has 1.
const colours = (page, sel) =>
  page.evaluate(
    sel =>
      Promise.all(
        [...document.querySelectorAll(sel)].map(async img => {
          await img.decode();
          const cv = document.createElement('canvas');
          cv.width = cv.height = 48;
          const x = cv.getContext('2d');
          x.drawImage(img, 0, 0, 48, 48);
          const d = x.getImageData(0, 0, 48, 48).data,
            seen = new Set();
          for (let i = 0; i < d.length; i += 4)
            seen.add([d[i] >> 5, d[i + 1] >> 5, d[i + 2] >> 5, d[i + 3] >> 6].join());
          return seen.size;
        }),
      ),
    sel,
  );
const sources = (page, sel) =>
  page.evaluate(sel => [...document.querySelectorAll(sel)].map(i => i.src), sel);

module.exports = {
  'without 3D the party in battle has drawn faces, each their own, kept when one falls': () =>
    withPage(PHONE, async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
        R.speed = 0;
      });
      const face = '#rparty .por > img',
        before = await sources(page, face);
      eq(new Set(before).size, 3, 'three different faces');
      ok(
        (await colours(page, face)).every(n => n > 8),
        'a face is blank',
      );
      const same = await page.evaluate(face => {
        const was = [...document.querySelectorAll(face)];
        Object.assign(R.units[2], { hp: 0, dead: true });
        raidHud();
        raidHud();
        const now = [...document.querySelectorAll(face)];
        return [
          was.every((x, i) => x === now[i]),
          document.querySelectorAll('#rparty .rpm.dead').length,
          document.querySelectorAll('#rparty .rhp').length,
        ];
      }, face);
      eq(same, [true, 1, 3], 'the same pictures stay, the fallen one marked');
      noErrors(page);
    }),
  'without 3D cards, the inventory, the map and the Appearance page show faces': () =>
    withPage(PHONE, async page => {
      await newGame(page, 3);
      const show = async (set, sel, n) => {
        await page.evaluate(set => {
          Object.assign(UI, { view: 'game', busy: false }, set);
          draw();
        }, set);
        eq(new Set(await sources(page, sel)).size, n, 'different faces: ' + sel);
        ok(
          (await colours(page, sel)).every(n => n > 8),
          'a blank face: ' + sel,
        );
      };
      const all = await page.evaluate(() => allC().length);
      await show({ tab: 'units', ugrid: true }, '#units .ccard > img.flat', all);
      await show({ tab: 'inv', usel: 0 }, '.dp img.flat', all);
      await show({ tab: 'inv', usel: 0 }, '.cfb img.flat', 1);
      // Health, attack and defense lie over the shirt, which may be white: on a dark strip.
      const strip = await page.evaluate(
        () => getComputedStyle(document.querySelector('.dstat')).backgroundColor,
      );
      const [red, green, blue, solid = 1] = strip.match(/[\d.]+/g).map(Number);
      ok(Math.max(red, green, blue) < 40 && solid > 0.7, 'numbers over a pale shirt: ' + strip);
      await page.evaluate(() => allC().forEach(c => (c.skin = 'default')));
      const walking = await page.evaluate(() => wanderers().length);
      await show({ tab: 'town' }, '.wkr img.pic', walking);
      // A new haircut shows at once in the Appearance page.
      await show({ tab: 'units', ugrid: false, usel: 0 }, '.cfb img.flat', 1);
      await page.click('.tailor');
      const [was] = await sources(page, '#atelier .stage img');
      await page.click('#atelier [data-key="cut"][data-n="5"]');
      const [now] = await sources(page, '#atelier .stage img');
      ok(was && now && was !== now, 'the picture did not follow the choice');
      noErrors(page);
    }),
  'champions of one role differ, a champion keeps their face, and 3D never uses it': () =>
    withPage(PHONE, async page => {
      const r = await page.evaluate(() => {
        const all = {};
        for (const role of Object.keys(ROLE)) {
          const names = SYL1.slice(0, 8).map(a => a + SYL2[0]);
          all[role] = new Set(names.map(name => flatFace({ name, role }).replace(name, ''))).size;
        }
        const c = { name: 'Aria', role: 'tank' },
          same = flatFace(c) === flatFace({ ...c }) && !!flatFace(c);
        SET.t3d = true;
        return { all, same, on: [flatFace(c), portrait({ ...c, star: 1 }).includes('<img')] };
      });
      for (const role in r.all) ok(r.all[role] >= 6, `${role}: only ${r.all[role]} of 8 differ`);
      ok(r.same, 'the same champion, the same face');
      eq(r.on, ['', false], 'nothing drawn while 3D is on');
    }),
};
