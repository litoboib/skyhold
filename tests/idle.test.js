// A hidden screen must not keep moving its models or updating walker positions.
const { withPage, newGame, eq, ok, wait3d, inStreets, drawn, frames } = require('./lib');

module.exports = {
  'town and map animations pause in the lobby and resume on return': () =>
    withPage({ seed: 'idle' }, async page => {
      await page.evaluate(() => {
        SET.town = 'walk';
        S.heroAsked = true;
        summon();
        byId('town').click();
      });
      await page.waitForFunction(() => TW && TW.last);
      await page.evaluate(() => byId('tl').click());
      await page.waitForFunction(() => !TW.raf);
      eq(await page.evaluate(() => TW.last), 0, 'no town frame pending');
      await page.evaluate(() => byId('town').click());
      await page.waitForFunction(() => TW.raf && TW.last);
      await page.evaluate(() => {
        SET.town = 'map';
        SET.anim = true;
        summonOne();
        S.bench[0].idle = { k: 'wander', h: 3 };
        draw();
        const w = WALK[S.bench[0].name];
        w.wait = 100;
      });
      await page.waitForFunction(() => WALK[S.bench[0].name].wait < 100);
      const paused = await page.evaluate(() => {
        byId('tl').click();
        return WALK[S.bench[0].name].wait;
      });
      await frames(page, 15);
      eq(await page.evaluate(() => WALK[S.bench[0].name].wait), paused, 'walkers stay still');
      await page.evaluate(() => byId('town').click());
      await page.waitForFunction(last => WALK[S.bench[0].name].wait < last, paused);
    }),
  'a hidden portrait stops rendering and can be opened again': () =>
    withPage({ seed: 'stage' }, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        t3Ensure();
      });
      await wait3d(page);
      await page.evaluate(() => document.querySelector('[data-go="inv"]').click());
      const cv = await page.waitForSelector('#stashv canvas.fig3d');
      const size = await cv.evaluate(c => [c.width, c.height]);
      await page.evaluate(() => byId('ts').click());
      await page.waitForFunction(c => c.width === 180 && c.height === 270, cv);
      ok(await cv.isHidden(), 'preview has returned to card size');
      await page.evaluate(() => {
        byId('tl').click();
        document.querySelector('[data-go="inv"]').click();
        document.querySelector('[data-dp="1"]').click();
      });
      const again = await page.waitForSelector('#stashv canvas.fig3d');
      eq(await again.evaluate(c => [c.width, c.height]), size, 'live stage remounted');
    }),
  'nothing is drawn under the page asking to turn the phone, and little behind a window': () =>
    withPage({ seed: 'turned', touch: true, viewport: { width: 640, height: 360 } }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await inStreets(page);
      await page.setViewportSize({ width: 360, height: 640 });
      // Six passes of the town's loop (they go on), counted and not timed.
      const pictures = await page.evaluate(async () => {
        const pass = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
        while (!turnShown()) await pass();
        await pass();
        const was = T3.ren.info.render.frame;
        for (let i = 0; i < 6; i++) await pass();
        return T3.ren.info.render.frame - was;
      });
      eq(pictures, 0, 'pictures of the town drawn while upright');
      await page.setViewportSize({ width: 640, height: 360 });
      await drawn(page, 2);
      const r = await page.evaluate(() => {
        const free = windowOver();
        byId('journal-open').onclick();
        const journal = windowOver();
        byId('journal').close();
        byId('settings').hidden = false;
        const settings = windowOver();
        byId('settings').hidden = true;
        return {
          over: [free, journal, settings, windowOver()],
          skips: [behindSkip(1000, 0), behindSkip(1050, 1000), behindSkip(1100, 1000)],
        };
      });
      eq(r.over, [false, true, true, false], 'a window lies over the town');
      eq(r.skips, [false, true, false], 'ten pictures a second behind it');
    }),
  'the page is not drawn anew by itself while nothing in the town has changed': () =>
    withPage({ seed: 'many', clock: true }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        UI.view = 'game';
        UI.tab = 'units';
        UI.ugrid = true;
        draw();
        window.card = document.querySelector('#units .ccard');
      });
      await page.clock.runFor(31000);
      ok(await page.evaluate(() => window.card.isConnected), 'the card under a finger stays');
    }),
  'a big town opens its champions at once, and their pictures fill in where they are': () =>
    withPage({ seed: 'many', clock: true }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        // (The town's clock stands still. An hour of the game lasts 150 seconds, and when one has
        // passed the page is drawn anew, as it should be: a slow machine takes long enough over
        // these pictures to meet one, and the cards the test holds would be gone. It begins in the
        // morning: an evening that fell before this would still be answered, half a minute in.)
        clockHeld(() => true);
        SET.town = 'map';
        const c = S.bench[0] || S.champs[1];
        for (let i = 0; i < 9; i++)
          S.bench.push({ ...structuredClone(c), name: 'Twin' + i, id: 'twin' + i });
        t3Ensure();
      });
      await wait3d(page);
      const first = await page.evaluate(() => {
        // A card drawn before the 3D art is here asks for the page to be drawn again once it is.
        T3.ready = false;
        cardPic(S.champs[0]);
        T3.ready = true;
        window.began = performance.now();
        UI.view = 'game';
        UI.tab = 'units';
        UI.ugrid = true;
        draw();
        window.cards = [...document.querySelectorAll('#units .ccard')];
        const src = window.cards.map(b => b.querySelector('img').src);
        return { all: src.length, now: src.filter(s => s.startsWith('blob:')).length };
      });
      ok(first.all > 9 && first.now === 4, 'four are drawn at once: ' + JSON.stringify(first));
      // (It looks once a second. By then these cards have their pictures or are getting them, and stay.)
      await page.waitForFunction(
        () =>
          performance.now() - window.began > 1500 &&
          window.cards.every(b => b.querySelector('img').src.startsWith('blob:')),
        null,
        { timeout: 60000 },
      );
      ok(await page.evaluate(() => window.cards.every(b => b.isConnected)), 'the same cards');
      // The same on a page with a live figure, which stays as it was.
      const cv = await page.evaluate(async () => {
        for (const c of S.bench) c.eq.main = { ...c.eq.main, b: 'mace', k: 'weapon1h' };
        UI.tab = 'inv';
        draw();
        const c = document.querySelector('#stashv canvas.fig3d'),
          was = [c.width, c.height];
        while (document.querySelector('[src*="#fig-"], [style*="#fig-"]'))
          await new Promise(r => requestAnimationFrame(r));
        return { was, now: [c.width, c.height], on: c.isConnected };
      });
      eq(cv.now, cv.was, 'the size of the live figure');
      ok(cv.on, 'the live figure is still there');
      const again = await page.evaluate(() => {
        draw();
        return document.querySelectorAll('[src*="#fig-"], [style*="#fig-"]').length;
      });
      eq(again, 0, 'pictures drawn before are kept');
    }),
  'in a long list every champion gets their own picture': () =>
    withPage({ seed: 'many' }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        SET.town = 'map';
        t3Ensure();
      });
      await wait3d(page);
      const wrong = await page.evaluate(async () => {
        // (each looks different: a name of their own is enough)
        const all = Array.from({ length: 24 }, (_, i) => ({
            ...structuredClone(S.champs[0]),
            hero: false,
            name: 'Twin' + i,
          })),
          list = document.createElement('div');
        list.innerHTML = all.map(c => portrait(c)).join('');
        document.body.append(list);
        while (list.querySelector('[style*="#fig-"]'))
          await new Promise(r => requestAnimationFrame(r));
        const shown = [...list.querySelectorAll('.pfc')].map(e => e.style.backgroundImage);
        return all.filter((c, i) => shown[i] !== `url("${figPic(c)}")`).map(c => c.name);
      });
      eq(wrong, [], "champions with someone else's picture");
    }),
  'a picture drawn as the inventory closes is the size of all the others': () =>
    withPage({ seed: 'sizes' }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        SET.town = 'map';
        t3Ensure();
      });
      await wait3d(page);
      const sizes = await page.evaluate(async () => {
        UI.view = 'game';
        UI.tab = 'inv';
        draw();
        // The live figure stands there; its champion takes up something new, and the page is left.
        const live = document.querySelector('#stashv canvas.fig3d'),
          c = allC()[0];
        c.eq.main = { ...c.eq.main, b: 'mace', k: 'weapon1h' };
        draw();
        UI.tab = 'units';
        UI.ugrid = true;
        draw();
        const img = new Image();
        img.src = figPic(c);
        await img.decode();
        return [!!live, img.naturalWidth, img.naturalHeight];
      });
      eq(sizes, [true, 180, 270], 'the picture on their card');
    }),
};
