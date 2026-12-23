const { withPage, newGame, started, wait3d, eq, ok } = require('./lib');
const phone = { seed: 'style', viewport: { width: 680, height: 360 } };
module.exports = {
  'appearance changes are local to the champion and survive reload': () =>
    withPage(phone, async page => {
      // Generous: the editor's 3D preview can take a while to open when it is the first test run
      // on a cold machine (as on GitHub, where a 6 s limit once ran out).
      const click = s => page.click(s, { timeout: 30000 });
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        UI.view = 'main';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      const before = await page.evaluate(() => JSON.stringify(stats(S.champs[0])));
      await click('#units .tailor');
      await click('[data-key=cut][data-n="3"]');
      await click('[data-tab=Outfit]');
      await click('[data-do=shuffle]');
      ok(
        await page.evaluate(() =>
          [...document.querySelectorAll('#atelier [data-key][aria-pressed=true]')].some(
            b => b.dataset.n !== '0',
          ),
        ),
        'shuffle changes an outfit choice',
      );
      await click('[data-tab=Hair]');
      eq(
        await page.getAttribute('[data-key=cut][data-n="3"]', 'aria-pressed'),
        'true',
        'shuffle changes only the active tab',
      );
      ok(await page.evaluate(() => !S.champs[0].look), 'shuffling only changes the preview');
      await click('[data-do=cancel]:visible');
      await page.waitForSelector('#atelier', { state: 'detached' });
      ok(await page.evaluate(() => !S.champs[0].look), 'cancel');
      await click('#units .tailor');
      for (const [tab, key, n] of [
        ['Hair', 'cut', 2],
        ['Face', 'face', 1],
        ['Build', 'build', 3],
        ['Outfit', 'dye', 4],
      ]) {
        await click('[data-tab="' + tab + '"]');
        await click('[data-key="' + key + '"][data-n="' + n + '"]');
      }
      await click('[data-key=trim][data-n="1"]');
      await click('[data-key=hideHead][data-n="1"]');
      await click('#atelier .apply');
      await page.waitForSelector('#atelier', { state: 'detached' });
      eq(await page.evaluate(() => JSON.stringify(stats(S.champs[0]))), before, 'stats');
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [S.champs[0].look, !!S.champs[1].look]),
        [{ cut: 2, face: 1, build: 3, dye: 4, trim: 1, hideHead: 1 }, false],
        'saved',
      );
      await page.evaluate(() => {
        UI.view = 'main';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      await click('#units .tailor');
      await click('[data-do=reset]');
      await click('#atelier .apply');
      await page.reload();
      await started(page);
      ok(await page.evaluate(() => !S.champs[0].look), 'reset');
    }),
  'a double-density phone keeps the appearance preview framed through zoom and redraw': () =>
    withPage({ ...phone, scale: 2, touch: true }, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        SET.t3d = true;
        S.heroAsked = true;
        summon();
        t3Ensure();
      });
      await wait3d(page);
      await page.evaluate(() => {
        UI.view = 'main';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      await page.tap('#units .tailor');
      await page.waitForSelector('#atelier .stage canvas');
      const checkFrame = async zoomed => {
        const frame = await page.evaluate(() => {
          const stage = document.querySelector('#atelier[open] .stage');
          const canvas = stage?.querySelector('canvas');
          if (!canvas) return null;
          const a = stage.getBoundingClientRect(),
            b = canvas.getBoundingClientRect();
          return {
            zoomed: stage.closest('.mirror').classList.contains('zoom'),
            fits:
              b.width > 0 &&
              b.height > 0 &&
              ['left', 'top', 'width', 'height'].every(k => Math.abs(a[k] - b[k]) < 1),
          };
        });
        eq(frame, { zoomed, fits: true }, 'canvas fills the editor stage');
      };
      await checkFrame(true);
      await page.tap('#atelier [data-do=zoom]');
      await checkFrame(false);
      // A town clock redraw also tries to mount the champion sheet's live figure.
      await page.evaluate(() => draw());
      await checkFrame(false);
      await page.tap('#atelier [data-do=zoom]');
      await checkFrame(true);
    }),
  'new hero preview, town rig and Goblin Town share a style': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        SET.t3d = true;
        t3Ensure();
        heroOpen('new');
      });
      await wait3d(page);
      const click = s => page.click(s, { timeout: 30000 });
      await click('#hero .tailor');
      await click('[data-key=cut][data-n="4"]');
      await click('[data-tab=Face]');
      await click('[data-key=face][data-n="2"]');
      await click('[data-tab=Build]');
      await click('[data-key=frame][data-n="2"]');
      await click('[data-key=build][data-n="1"]');
      await click('[data-tab=Outfit]');
      await click('[data-key=dye][data-n="4"]');
      ok(await page.evaluate(() => document.querySelector('#atelier canvas').width > 0), 'preview');
      await click('#atelier .apply');
      await click('[data-h=go]');
      eq(
        await page.evaluate(() => {
          const c = S.champs[0],
            f = t3Man({ c, x: 0, y: 0 });
          const body = t3Body(c),
            width = f.o.children[0].scale.x;
          T3.scene.remove(f.g);
          t3Free(f.g);
          fight(1);
          return [body, width, R.units[0].c.look.cut];
        }),
        ['q-female-peasant', 0.84, 4],
        'in game',
      );
      await page.waitForFunction(() => D3 && D3.figs?.has(R.units[0]), null, { timeout: 30000 });
      ok(
        await page.evaluate(() => {
          const hero = R.units[0],
            fig = D3.figs.get(hero);
          const shirt = fig.o.getObjectByName('MI_Shirt');
          return hero.c.look.dye === 4 && !!shirt && fig.mats.includes(shirt.material);
        }),
        'hit flashes and fades target the equipped dyed shirt',
      );
    }),
  'on a sideways phone the figure and the choices show together': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      const r = await page.evaluate(() => {
        UI.view = 'game';
        appearance(allC()[0]);
        const box = q => document.querySelector('#atelier ' + q).getBoundingClientRect(),
          last = [...document.querySelectorAll('#atelier [data-key=cut]')]
            .pop()
            .getBoundingClientRect();
        return [
          box('.mirror').right <= box('.options').left + 1,
          last.bottom <= box('footer').top,
          box('.mirror').height > 128,
        ];
      });
      eq(r, [true, true, true], 'side by side, every hairstyle in view, a bigger figure');
    }),
  'the editor follows the text size, and every choice can still be reached': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      const r = await page.evaluate(async () => {
        UI.view = 'game';
        const parts = ['header strong', 'nav button', '.dye-label', '.rack button', '.apply'],
          open = ts => {
            document.querySelector('#atelier')?.remove();
            SET.ts = ts;
            applyTextSize();
            appearance(allC()[0]);
            return parts.map(q =>
              parseFloat(getComputedStyle(document.querySelector('#atelier ' + q)).fontSize),
            );
          };
        const usual = open(1),
          grown = open(1.3).map((px, i) => +(px / usual[i]).toFixed(2));
        // Down to the last of the longest list, then to another tab.
        const lost = [],
          tab = k => document.querySelector(`#atelier [data-tab=${k}]`).click(),
          options = document.querySelector('#atelier .options');
        for (const k of ['Hair', 'Face', 'Build', 'Outfit']) {
          tab(k);
          for (const b of options.querySelectorAll('button')) {
            b.scrollIntoView({ block: 'nearest' });
            const q = b.getBoundingClientRect(),
              hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
            if (!b.contains(hit)) lost.push(b.dataset.key + b.dataset.n);
          }
        }
        const down = options.scrollTop;
        tab('Hair');
        return { grown, lost, down: down > 0, top: options.scrollTop };
      });
      eq(r, { grown: [1.3, 1.3, 1.3, 1.3, 1.3], lost: [], down: true, top: 0 }, 'the editor');
    }),
};
