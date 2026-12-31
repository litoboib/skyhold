// A small change on a battle's page (a badge on a portrait, new words along the top) is restyled by
// the browser where it is, not over the whole page. One rule of css/battle.css, for what the open
// map hides, had the whole page styled anew for each such change, several times a picture: the
// costliest thing in a crowded fight on a phone.
const { withPage, newGame, eq, ok } = require('./lib');

// A battle in the goblin town, standing still, its page up to date.
async function battle(page) {
  await newGame(page);
  await page.evaluate(() => startDungeon(1));
  await page.waitForFunction(() => window.R && R.fog && !byId('rmapb').hidden);
  await page.evaluate(() => {
    cancelAnimationFrame(R.raf);
    raidHud();
    byId('rcv').getBoundingClientRect(); // (the page is styled up to here)
  });
}
// How many elements the browser styles anew for what `change` does to the page (as its own
// developer tools count them: "Recalculate style"). The recording holds a mark before the change and
// one after it: without both, the browser did not record that moment, and it is measured again.
// (`change` may come more than once, each time after `before`.)
async function restyled(page, before, change) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate(before);
    const { marks, count } = await recorded(page, change);
    if (marks === 2) return count;
  }
  throw new Error('the browser recorded nothing, three times over');
}
async function recorded(page, change) {
  const tools = await page.context().newCDPSession(page),
    seen = [];
  tools.on('Tracing.dataCollected', e => seen.push(...e.value));
  await tools.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: { includedCategories: ['devtools.timeline'] },
  });
  await page.evaluate(`console.timeStamp('restyle'); (${change})(); console.timeStamp('restyle');`);
  const done = new Promise(ok => tools.once('Tracing.tracingComplete', ok));
  await tools.send('Tracing.end');
  await done;
  await tools.detach();
  return {
    marks: seen.filter(e => e.name === 'TimeStamp' && e.args.data.message === 'restyle').length,
    count: seen
      .filter(e => e.name === 'UpdateLayoutTree')
      .reduce((n, e) => n + (e.args.elementCount || 0), 0),
  };
}

module.exports = {
  'a badge that shows on a portrait, or new words along the top, restyle a few elements': () =>
    withPage(
      { viewport: { width: 640, height: 360 }, touch: true, seed: 'restyle' },
      async page => {
        await battle(page);
        const all = await page.evaluate(() => document.querySelectorAll('*').length);
        // Someone starts a cast: their bar shows.
        const noBar = () => {
          R.units[0].cast = null;
          partyHud();
          byId('rcv').getBoundingClientRect();
        };
        const bar = await restyled(page, noBar, () => {
          R.units[0].cast = { left: 1, full: 2 };
          partyHud();
          byId('rcv').getBoundingClientRect();
        });
        eq(await page.isVisible('#rparty .rpm .rcast'), true, 'the bar shows');
        // The strip along the top is written anew.
        const nothing = () => {};
        const top = await restyled(page, nothing, () => {
          R.killed++;
          raidHud();
          byId('rcv').getBoundingClientRect();
        });
        ok(bar > 0 && top > 0, `the browser counts what it styles: ${bar}, ${top}`);
        ok(all > 300, `the page has ${all} elements`);
        ok(bar < 60, `a cast bar showing restyled ${bar} of the page's ${all} elements`);
        ok(top < 60, `new words along the top restyled ${top} of the page's ${all} elements`);
      },
    ),
  'under the open map nothing else of the battle shows or takes a tap; closed, all of it does':
    () =>
      withPage(
        { viewport: { width: 640, height: 360 }, touch: true, seed: 'restyle' },
        async page => {
          await battle(page);
          await page.evaluate(() => {
            R.lead = R.units[0];
            raidHud();
          });
          const shown = () =>
            page.evaluate(() => {
              const sees = sel => {
                const e = document.querySelector(sel);
                return (
                  !!e &&
                  e.getClientRects().length > 0 &&
                  getComputedStyle(e).visibility === 'visible'
                );
              };
              return {
                map: sees('#rmini'),
                picture: [...document.querySelectorAll('.rwrap > canvas')].every(
                  c => getComputedStyle(c).visibility === 'visible',
                ),
                rest: [
                  '#rtop',
                  '#rparty',
                  '#rparty .rpm',
                  '#rwheel',
                  '#rwheel .rwb',
                  '.rbar',
                  '#rmapb',
                ]
                  .filter(sees)
                  .join(' '),
              };
            });
          const all = '#rtop #rparty #rparty .rpm #rwheel #rwheel .rwb .rbar #rmapb';
          eq(await shown(), { map: false, picture: true, rest: all }, 'before the map opens');
          await page.click('#rmapb');
          eq(await shown(), { map: true, picture: true, rest: '' }, 'under the open map');
          // A tap where the big attack button lies goes to the map, not to the button.
          const hit = await page.evaluate(() => {
            const r = document.querySelector('#rwheel .rwb.big').getBoundingClientRect(),
              at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !!at && !!at.closest('#rmini');
          });
          eq(hit, true, 'the map takes the tap');
          await page.click('#rmapx');
          eq(await shown(), { map: false, picture: true, rest: all }, 'once it is closed');
        },
      ),
  'the 3D picture asks the page for its size once, and again when the screen changes': () =>
    withPage(
      { viewport: { width: 640, height: 360 }, touch: true, seed: 'restyle' },
      async page => {
        await newGame(page);
        await page.evaluate(() => startDungeon(1));
        await page.waitForFunction(
          () => window.D3 && D3.R === R && D3.scr && T3.ren.info.render.frame,
        );
        // How often five pictures ask how wide the battle's box is, and what the picture measures then.
        const drawn = () =>
          page.evaluate(() => {
            const was = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
            let asked = 0;
            Object.defineProperty(Element.prototype, 'clientWidth', {
              ...was,
              get() {
                if (this.matches('#raid .rwrap')) asked++;
                return was.get.call(this);
              },
            });
            try {
              for (let i = 0; i < 5; i++) d3Draw();
            } finally {
              Object.defineProperty(Element.prototype, 'clientWidth', was);
            }
            const box = document.querySelector('#raid .rwrap'),
              cv = T3.ren.domElement;
            return {
              asked,
              fits: cv.clientWidth === box.clientWidth && cv.clientHeight === box.clientHeight,
              wide: box.clientWidth,
            };
          });
        await page.evaluate(() => {
          cancelAnimationFrame(R.raf);
          d3Draw();
        });
        eq(await drawn(), { asked: 0, fits: true, wide: 640 }, 'five pictures at the same size');
        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForFunction(
          () => innerWidth === 844 && document.querySelector('#raid .rwrap').clientWidth === 844,
        );
        // (The browser has told the page of the new size: that comes with its next picture.)
        await page.evaluate(
          () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))),
        );
        eq(
          await drawn(),
          { asked: 1, fits: true, wide: 844 },
          'the first picture on the bigger screen',
        );
        eq(await drawn(), { asked: 0, fits: true, wide: 844 }, 'and the ones after it');
      },
    ),
};
