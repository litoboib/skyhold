// Talking to people in Stonebridge: names and posts over heads, the "..." bubble and the round
// button as you come near, greetings in the small box, short lines from people close by, and the
// conversation box with its pages and buttons.
/* global men -- everyone but you, set by square() below */
const { withPage, newGame, inStreets, eq, ok } = require('./lib');

const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
];
// A town with a smithy (a champion works there) and a guard at the portal. Everyone stands still
// round your champion on the open square: the first right beside, and the rest a few steps off.
async function square(page, { quiet = true } = {}) {
  await newGame(page, 6);
  await page.evaluate(() => {
    SET.town = 'walk';
    S.heroAsked = true;
    S.res.food = 20;
    const [, , smith, ...rest] = allC();
    S.plots[0] = { k: 'smithy', l: 1, hp: 100, w: [smith.name] };
    S.def.guards.push({ n: rest[0].name, pat: false });
    draw();
  });
  await inStreets(page);
  await page.evaluate(quiet => {
    twStop();
    if (quiet) CALLS.next = HEADS.next = 1e9;
    sqStand(0, 11);
    SQ.look.set(0, 0, 11);
    const at = [
      [-1.6, -0.9],
      [-4, -3],
      [3.6, -3],
      [5.5, 1.2],
      [-6.5, 0.5],
      [1, -5.5],
      [-2.5, 4.5],
    ];
    // (Those out for a stroll first: the one beside you has no post.)
    const men = TW.men.filter(m => m !== TW.you).sort((a, b) => !!a.work - !!b.work);
    men.forEach((m, i) => {
      const [dx, dz] = at[i % at.length];
      Object.assign(m, { x: dx, z: 11 + dz, path: [], wait: 1e9, phase: TW.phase, browsed: true });
      if (m.work) Object.assign(m, { work: [m.x, m.z], shift: TW.phase, off: false });
    });
    /** @type {any} */ (window).men = men;
  }, quiet);
  // Everyone has a figure (one is made a frame).
  await page.waitForFunction(() => SQF.figs.size >= Math.min(SQF.most, men.length));
}
// Which of these boxes lie over one another, as "name / name".
// (In a picture drawn after this is asked: names keep clear of what was on the screen as it was drawn.)
const clashes = page =>
  page.evaluate(async () => {
    const last = HEADS.list;
    while (HEADS.list === last) await new Promise(r => requestAnimationFrame(r));
    const v = SQ.host.getBoundingClientRect(),
      own = b => [b.x, b.y, b.right, b.bottom],
      boxes = [
        ...HEADS.named.filter(n => n.h.key !== TW.you).map(n => [n.h.name + n.h.title, own(n.box)]),
        ...HEADS.said.map(s => [s.text, own(s.box)]),
      ],
      drawn = boxes.length;
    for (const e of document.querySelectorAll(
      '.tk-box, .tk-acts, .callbox:not(.off), #tpan:not(.tk), .sqLens, .nbub, #tbar, #thud .hud > *',
    )) {
      if (!e.checkVisibility({ visibilityProperty: true })) continue;
      const r = e.getBoundingClientRect();
      boxes.push([
        e.id || e.className,
        [r.left - v.left, r.top - v.top, r.right - v.left, r.bottom - v.top],
      ]);
    }
    const out = [];
    boxes.forEach(([a, p], i) =>
      boxes.slice(i + 1).forEach(([b, q]) => {
        if (i < drawn && p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1])
          out.push(a + ' / ' + b);
      }),
    );
    return out;
  });
// The panel's buttons that a finger cannot use: off the screen, under something, or too small.
const unusable = page =>
  page.evaluate(() =>
    [...document.querySelectorAll('#tpan button')]
      .filter(b => {
        const r = b.getBoundingClientRect(),
          hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return (
          r.left < 0 ||
          r.top < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight ||
          r.height < 39.5 ||
          r.width < 40 ||
          b.scrollWidth > b.clientWidth + 1 ||
          !b.contains(hit)
        );
      })
      .map(b => b.textContent || b.className),
  );
const talking = page => page.waitForFunction(() => twTalking() && !SQ.path.length);

module.exports = Object.fromEntries(
  SIZES.map(([width, height]) => [
    `talking opens a framed face, a name and words that cover nobody (${width}x${height})`,
    () =>
      withPage({ viewport: { width, height }, touch: true, seed: 'talk' }, async page => {
        await square(page);
        // Near someone: the bubble over them, and the gold button to talk.
        await page.waitForFunction(() => HEADS.who === men[0]);
        const button = page.locator('#townwalk .nbub.talk');
        const b = await button.boundingBox();
        ok(b && b.width >= 48 && b.height >= 48, 'a button for a thumb');
        eq(
          await button.getAttribute('aria-label'),
          await page.evaluate(() => 'Talk: ' + men[0].c.name),
          'the button says who',
        );
        eq(await clashes(page), [], 'names clear of each other and the controls');
        // (The greeting names the time of day, which may turn between the tap and the look at the box:
        // theirs is the one of before or of after, no other.)
        const greeting = () => page.evaluate(() => hello(men[0].c, TW.you.c));
        const before = await greeting();
        await button.tap();
        await talking(page);
        const said = await page.evaluate(was => {
          const el = byId('tpan'),
            roll = qs(el, '.tk-roll').textContent;
          return {
            name: qs(el, '#tkname').textContent.startsWith(men[0].c.name),
            words: roll.includes(was) || roll.includes(hello(men[0].c, TW.you.c)),
            label: qs(el, '.tk-box').getAttribute('aria-labelledby'),
            live: el.getAttribute('aria-live'),
            acts: [...el.querySelectorAll('.tk-acts button')].map(b => b.dataset.ta),
            under: ['#tbar', '.stick-home', '.nbub'].filter(q =>
              document
                .querySelector('#townwalk ' + q)
                ?.checkVisibility({ visibilityProperty: true }),
            ),
          };
        }, before);
        eq(
          said,
          {
            name: true,
            words: true,
            label: 'tkname',
            live: 'polite',
            acts: ['chat', 'as'],
            under: [],
          },
          'the box',
        );
        await page.waitForSelector('.tk-face img');
        // At the largest text too, with every answer there is.
        await page.evaluate(() => {
          const m = TW.sel.m;
          remember(m.c, { kind: 'meal', who: TW.you.c.name });
          SET.ts = 1.3;
          applyTextSize();
          document.querySelector('[data-ta="chat"]').click();
        });
        eq(await unusable(page), [], 'buttons at the largest text');
        ok(
          await page.evaluate(() => {
            const a = document.querySelector('.tk-acts').getBoundingClientRect();
            return [...document.querySelectorAll('#thud .hud > *')].every(e => {
              const r = e.getBoundingClientRect();
              return r.bottom <= a.top + 0.5 || r.right <= a.left;
            });
          }),
          'the answers keep clear of the stores',
        );
        eq(
          await page.evaluate(() => {
            const n = document.querySelector('#tkname'),
              w = document.querySelector('.tk-words');
            return [n.scrollWidth <= n.clientWidth + 1, w.scrollWidth <= w.clientWidth];
          }),
          [true, true],
          'the words fit',
        );
        // The view has moved up: both of you stand clear of the box and the answers.
        await page.waitForFunction(() => {
          const v = SQ.host.getBoundingClientRect(),
            over = [...document.querySelectorAll('.tk-box, .tk-acts')].map(e =>
              e.getBoundingClientRect(),
            );
          const you = SQF.shown.filter(s => s.m === TW.you || s.m === TW.sel?.m);
          return (
            you.length === 2 &&
            you.every(s =>
              [s, s.foot].every(
                p =>
                  p.y > 0 &&
                  over.every(
                    r =>
                      p.x + v.left < r.left ||
                      p.x + v.left > r.right ||
                      p.y + v.top < r.top ||
                      p.y + v.top > r.bottom,
                  ),
              ),
            )
          );
        });
        eq(await clashes(page), [], 'names clear of the box');
      }),
  ]),
);
Object.assign(module.exports, {
  'long words turn page by page by tap and by Enter, and the last arrow ends the talk': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'talk' }, async page => {
      await square(page);
      await page.evaluate(() => sqMeet(men[0]));
      await talking(page);
      const long = () =>
        page.evaluate(() => {
          TW.msg = 'long';
          TW.talk = {
            ...TW.talk,
            msg: 'long',
            page: 0,
            note: '',
            line: 'The bread was warm and the night was long. '.repeat(7),
          };
          twPanel();
        });
      const at = () =>
        page.evaluate(() => [
          TW.talk.page,
          document.querySelector('.tk-next')?.getAttribute('aria-label'),
        ]);
      await long();
      eq(await at(), [0, 'Continue'], 'more to come');
      await page.tap('.tk-next');
      eq((await at())[0], 1, 'the arrow turns the page');
      await page.tap('.tk-roll');
      eq((await at())[0], 2, 'so does a tap on the words');
      // The same words drawn again (the town redraws now and then) stay on their page.
      await page.evaluate(() => draw());
      eq((await at())[0], 2, 'still on that page');
      for (let i = 0; i < 9 && (await at())[1] === 'Continue'; i++)
        await page.keyboard.press('Enter');
      eq((await at())[1], 'End the talk', 'the last page');
      await page.tap('.tk-next');
      eq(await page.evaluate(() => [byId('tpan').hidden, TW.sel]), [true, null], 'closed');
      await page.evaluate(() => sqMeet(men[0]));
      await talking(page);
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => [byId('tpan').hidden, TW.sel]), [true, null], 'Escape too');
      ok(await page.isVisible('#tbar'), 'the bar is back');
    }),
  'every answer still works from the conversation box, and a tap on the town ends it': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'talk' }, async page => {
      await square(page);
      await page.evaluate(() => sqMeet(men[0]));
      await talking(page);
      const says = () => page.evaluate(() => document.querySelector('.tk-roll').textContent);
      await page.tap('[data-ta="chat"]');
      const heard = [await says()];
      for (const a of ['plans', 'feel', 'rumor', 'askquest']) {
        await page.tap(`#tpan [data-ta="${a}"]`);
        heard.push(await says());
      }
      eq(new Set(heard).size, 5, 'five different answers');
      // (with a whole hour until the town eats by itself)
      const food = await page.evaluate(() => ((S.hapT = worldNow()), S.res.food));
      await page.tap('#tpan [data-ta="meal"]');
      eq(await page.evaluate(() => S.res.food), food - 2, 'a shared meal');
      await page.tap('#tpan [data-ta="recall"]');
      ok((await says()).includes('Memory 1 of 1'), 'a memory');
      // (with nobody else about whom the tap could be on)
      await page.evaluate(() => (TW.men = [TW.you, men[0]]));
      await page.waitForFunction(() => SQF.shown.length === 2);
      await page.touchscreen.tap(130, 200);
      eq(await page.evaluate(() => TW.sel), null, 'a tap beside it ends the talk');
      const name = await page.evaluate(() => (sqMeet(men[0]), men[0].c.name));
      await talking(page);
      await page.tap('#tpan [data-ta="as"]');
      eq(await page.evaluate(() => TW.you.c.name), name, 'walking as them');
    }),
  'the button to talk is written once, and left alone while the same person stands there': () =>
    withPage({ viewport: { width: 640, height: 360 }, seed: 'talk' }, async page => {
      await square(page);
      await page.waitForSelector('#townwalk .nbub.talk:not([hidden])');
      const [idle, other, says] = await page.evaluate(() => {
        const b = qs(document, '#townwalk .nbub'),
          eye = new MutationObserver(() => {}),
          writes = () => (nearHud('square'), eye.takeRecords().length);
        nearHud('square');
        const all = { subtree: true, childList: true, attributes: true, characterData: true };
        eye.observe(b, all);
        const idle = writes() + writes();
        // Someone else steps up: then it is written.
        Object.assign(men[0], { x: men[0].x + 60 });
        Object.assign(men[1], { x: SQ.x - 1.6, z: SQ.z - 0.9 });
        return [idle, writes(), b.title === 'Talk: ' + men[1].c.name && b.ariaLabel === b.title];
      });
      eq(idle, 0, 'writes to the page while nothing changed');
      ok(other > 0 && says, 'the button says who stands there now');
    }),
  'names stand over everyone with the post they really have, yours alone': () =>
    withPage({ viewport: { width: 840, height: 640 }, seed: 'talk' }, async page => {
      await square(page);
      const got = await page.evaluate(() => {
        const smith = S.plots[0].w[0],
          guard = S.def.guards[0].n,
          man = n => TW.men.find(m => m.c.name === n);
        return {
          smith: titleOf(man(smith)),
          guard: titleOf(man(guard)),
          stroller: titleOf(men[0]),
          you: HEADS.named.find(n => n.h.key === TW.you)?.h.title,
          few: HEADS.named.length <= HEADS.labels + 1,
        };
      });
      eq(
        got,
        { smith: 'Blacksmith', guard: 'Portal Guard', stroller: '', you: '', few: true },
        'posts',
      );
      eq(await clashes(page), [], 'none over another');
    }),
  'the shopkeepers show their name and post, greet you once as you come up, and talk for their shop':
    () =>
      withPage({ viewport: { width: 844, height: 390 }, touch: true, seed: 'talk' }, async page => {
        if (process.env.TEST_DIST) return; // (the single file has no shopkeepers)
        await square(page);
        await page.evaluate(() => {
          men.forEach((m, i) => Object.assign(m, { x: i - 3, z: 11, work: null, r: 'wander' }));
          const p = SBP.list.find(p => p.q?.key === 0);
          sqStand(...p.door);
          SQ.look.set(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
          // (No shop yet, no call.)
          /** @type {any} */ (window).shops = SBP.list;
          SBP.list = SBP.list.filter(p => p.q?.key !== 0);
          CALLS.next = 0;
        });
        const quiet = await page.evaluate(async () => {
          await new Promise(ok => setTimeout(ok, 1500));
          const said = document.querySelector('.callbox')?.textContent || '';
          callEnd();
          SBP.list = /** @type {any} */ (window).shops;
          CALLS.next = 0;
          return !said.includes(t('sq.call.smith'));
        });
        ok(quiet, 'nobody calls you into a shop that is not there');
        await page.waitForFunction(() => calling());
        const call = await page.evaluate(() => {
          const e = document.querySelector('.callbox');
          return {
            text: e.textContent,
            role: e.getAttribute('role'),
            taps: getComputedStyle(e).pointerEvents,
            post: HEADS.list.some(
              h => h.key.k && h.title === 'Blacksmith' && h.name === t('sq.name.smith'),
            ),
          };
        });
        eq(
          call,
          {
            text: await page.evaluate(() => t('sq.name.smith') + ': ' + t('sq.call.smith')),
            role: 'status',
            taps: 'none',
            post: true,
          },
          'the greeting',
        );
        eq(await clashes(page), [], 'clear of the controls');
        // Not again while you stay.
        eq(
          await page.evaluate(async () => {
            callEnd();
            CALLS.next = 0;
            await new Promise(ok => setTimeout(ok, 1500));
            return calling();
          }),
          false,
          'once',
        );
        await page.tap('#townwalk .nbub.talk');
        await talking(page);
        eq(
          await page.evaluate(() => [
            document.querySelector('#tkname').textContent,
            [...document.querySelectorAll('.tk-acts button')].map(b => b.dataset.ta),
            document.querySelector('.tk-roll').textContent.includes('Smithy'),
          ]),
          ['Brannoc Thorne [Blacksmith]', ['in', 'wk', 'to'], true],
          'the blacksmith speaks for the smithy',
        );
        await page.tap('#tpan [data-ta="in"]');
        ok(await page.evaluate(() => !!IN && !byId('inside').hidden), 'and lets you in');
      }),
  'a shopkeeper is called the same in the box they talk in as over their head: name, then post':
    () =>
      withPage({ viewport: { width: 844, height: 390 }, touch: true, seed: 'talk' }, async page => {
        if (process.env.TEST_DIST) return; // (the single file has no shopkeepers)
        await square(page);
        await page.evaluate(() => {
          men.forEach((m, i) => Object.assign(m, { x: i - 3, z: 11, work: null, r: 'wander' }));
          const p = SBP.list.find(p => p.q?.key === 0);
          sqStand(...p.door);
          SQ.look.set(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
        });
        await page.tap('#townwalk .nbub.talk');
        await talking(page);
        const [box, head] = await page.evaluate(() => {
          const h = HEADS.list.find(h => h.key === TW.talk.keeper);
          return [document.querySelector('#tkname').textContent, `${h.name} [${h.title}]`];
        });
        eq(box, head, 'the same words in both places');
        eq(box, 'Brannoc Thorne [Blacksmith]', 'the name first, the post as the title');
      }),
  'whoever you have just talked with does not call you over again as you turn away': () =>
    withPage({ viewport: { width: 840, height: 640 }, touch: true, seed: 'talk' }, async page => {
      if (process.env.TEST_DIST) return; // (the single file has no shopkeepers)
      await square(page);
      await page.evaluate(() => {
        men.forEach((m, i) => Object.assign(m, { x: i - 3, z: 11, work: null, r: 'wander' }));
        const p = SBP.list.find(p => p.q?.key === 0);
        sqStand(...p.door);
        SQ.look.set(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
      });
      await page.tap('#townwalk .nbub.talk');
      await talking(page);
      const called = await page.evaluate(async () => {
        const next = () => new Promise(r => requestAnimationFrame(r));
        await next();
        await next();
        const smith = HEADS.list.find(h => h.key === TW.talk.keeper);
        twStop();
        CALLS.next = 0;
        const from = TW.t;
        while (TW.t < from + 1.5) {
          await next();
          if (calling()) return document.querySelector('.callbox').textContent;
        }
        return smith.d < CALLS.near ? '' : 'too far off to call';
      });
      eq(called, '', 'nobody calls');
    }),
  'a greeting never shows with a panel open, and goes when one opens': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'talk' }, async page => {
      await square(page);
      await page.evaluate(() => (CALLS.next = 0));
      await page.waitForFunction(() => calling());
      eq(await clashes(page), [], 'clear of the controls and names');
      const over = await page.evaluate(() => {
        const a = document.querySelector('.callbox').getBoundingClientRect(),
          b = document.querySelector('.stick-home').getBoundingClientRect();
        return a.left < b.right && a.bottom > b.top;
      });
      eq(over, false, 'clear of the stick');
      await page.tap('[data-ta="pick"]');
      await page.waitForFunction(() => !calling());
      // (It fades out.)
      await page.waitForSelector('.callbox', { state: 'hidden' });
      ok(await page.evaluate(() => callTime('Hi.') < callTime('A much longer greeting.')), 'time');
    }),
  'only your own champion stands in a ring, also when you tap someone': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'talk' }, async page => {
      await square(page);
      const rings = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        TW.sel = { m: [...SQF.figs.keys()][0] };
        sqFrame(0.05);
        return [SQ.fig.ring.visible, [...SQF.figs.values()].filter(f => f.ring.visible).length];
      });
      eq(rings, [true, 0], 'yours, and nobody else’s');
    }),
  'people close by say short lines: two at most on a small phone, clear of everything': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, seed: 'talk' }, async page => {
      await square(page);
      const seen = await page.evaluate(async () => {
        cancelAnimationFrame(TW.raf); // (stepped by hand)
        // (Three of them where so low a screen has room over their heads, whatever the hour.)
        for (const [i, x, z] of [[2, 2.6, 0.9], [3, -3.4, 1.4], [4, 2.2, 2.4]]) Object.assign(men[i], { x, z: 11 + z }); // prettier-ignore
        CALLS.next = 1e9;
        HEADS.next = 0;
        // (What is asked is where the words stand. Five hundred pictures nobody looks at would keep a
        // slow machine drawing for a minute after the page has closed.)
        T3.ren.render = (sc, cam) => (sc.updateMatrixWorld(), cam.updateMatrixWorld());
        const out = { most: 0, far: 0, texts: new Set(), over: 0 };
        for (let i = 0; i < 500; i++) {
          if (i === 250) sqMeet(men[0]);
          sqFrame(0.05);
          out.most = Math.max(out.most, HEADS.said.length);
          const panel = [...document.querySelectorAll('.tk-box, .tk-acts')].map(e =>
              e.getBoundingClientRect(),
            ),
            v = SQ.host.getBoundingClientRect();
          HEADS.said.forEach((s, k) => {
            out.texts.add(s.text);
            const h = HEADS.list.find(h => h.key === s.key);
            if (h.d > HEADS.close + 2) out.far++;
            const hits = r =>
              s.box.x < r.right && s.box.right > r.x && s.box.y < r.bottom && s.box.bottom > r.y;
            if (
              HEADS.said.some((o, j) => j !== k && hits(o.box)) ||
              panel.some(r => hits(new DOMRect(r.x - v.x, r.y - v.y, r.width, r.height)))
            )
              out.over++;
          });
        }
        return { ...out, texts: [...out.texts] };
      });
      ok(seen.most >= 1 && seen.most <= 2, 'at most two: ' + seen.most);
      eq([seen.far, seen.over], [0, 0], 'near, and over nothing');
      ok(
        seen.texts.every(s => s.length <= 40 && !s.includes('sq.say')),
        seen.texts.join(' | '),
      );
    }),
});
