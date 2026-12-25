// Everything that can be tapped inside a building does or says something true (js/roomsay.js), and
// what is only for looks cannot be tapped. Walks over every piece of furniture in every room.
const { withPage, newGame, ok, eq } = require('./lib');

const SIZES = [
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 840, height: 640 },
];
// A town on a phone with the largest text. busy: people at work, on guard, grieving and in the
// party, stores filled, furniture placed; else as little of all that as there can be.
const town = async (page, busy) => {
  await newGame(page, 3);
  await page.evaluate(busy => {
    SET.ts = 1.3;
    applyTextSize();
    SET.town = 'map';
    const all = allC();
    if (busy) {
      for (const c of all) c.wish = ['chair', 'rug'];
      all[0].grief = { n: 'Old Friend', h: 9 };
      S.def = { wall: 2, guards: [{ n: all[1].name, pat: false }], found: {} };
      Object.assign(S.res, { wood: 1234, stone: 987, food: 456, herbs: 78, ore: 90, potion: 12 });
      S.decor = { lodge: Object.keys(FURNITURE).map(f => ({ f, x: 160, y: 340 })) };
      UI.busy = false;
    } else {
      S.def = { wall: 0, guards: [], found: {} };
      S.clearedAt = 0;
      Object.assign(S.res, { wood: 0, stone: 0, food: 0, herbs: 0, ore: 0, potion: 0 });
    }
  }, busy);
};
// Goes up to every piece of every room. Gives what is wrong, and how many there were of each sort.
const walk = page =>
  page.evaluate(() => {
    const bad = [],
      count = { tapped: 0, looks: [] };
    for (const k in ROOMS) {
      if (BLD[k]) S.plots[0] = { k, l: 3, hp: 900, w: [], made: 7.5 };
      calcB();
      enterRoom(BLD[k] ? 0 : k);
      if (!IN) {
        bad.push(k + ': closed');
        continue;
      }
      IN.men = [IN.you];
      IN.room.props.forEach(q => {
        const name = k + ' ' + q.n,
          spot = iSpot(q);
        // Only this piece, so that no other one lies over it.
        const all = IN.room.props;
        IN.room.props = [q];
        Object.assign(IN.you, { x: spot?.x ?? 180, y: spot?.y ?? 450, path: [] });
        IN.sel = null;
        IN.msg = '';
        const near = !!nearOf('inside', 1e4);
        inTap(q.x + q.w / 2, q.y + q.h / 2);
        const picked = !!IN.sel,
          pan = byId('ipan');
        if (near !== picked) bad.push(name + ': lit up ' + near + ', tapped ' + picked);
        if (picked) {
          count.tapped++;
          if (IN.arrive) bad.push(name + ': never reached');
          const says = document.createElement('div');
          says.innerHTML = IN.msg;
          says.querySelector('b')?.remove();
          const opens = [...says.querySelectorAll('button')].map(b => b.dataset.ia || '');
          says.querySelectorAll('button').forEach(b => b.remove());
          const line = says.textContent?.trim() || '';
          // Sitting down on something is not enough: it must say something or open something.
          if (line.length < 12 && !opens.some(a => !a.startsWith('pose')))
            bad.push(name + ': does nothing (' + line + ')');
          if (/[{}]|undefined|NaN|null|\b(room|in|walk)\.\w/.test(says.textContent || ''))
            bad.push(name + ': ' + line);
          for (const e of [pan, ...pan.querySelectorAll('*')]) {
            const r = e.getBoundingClientRect();
            if (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)
              bad.push(name + ': does not fit');
          }
        } else {
          count.looks.push(name);
          if (IN.msg) bad.push(name + ': only for looks, but answers');
        }
        IN.room.props = all;
      });
      inClose();
    }
    return { bad, count };
  });

module.exports = {
  ...Object.fromEntries(
    [...SIZES.map(viewport => ({ viewport, busy: true })), { viewport: SIZES[0], busy: false }].map(
      ({ viewport, busy }) => [
        `everything to tap in every room of ${busy ? 'a busy' : 'an empty'} town does something and fits ${viewport.width}x${viewport.height}`,
        () =>
          withPage({ viewport, touch: true, seed: 'rooms' }, async page => {
            await town(page, busy);
            const { bad, count } = await walk(page);
            eq(bad, [], 'what is wrong');
            ok(count.tapped >= 62, count.tapped + ' things to tap');
            eq(count.looks, ['garden Potted plants', 'garden Flower pots'], 'only for looks');
          }),
      ],
    ),
  ),

  'what stands behind the strip with the room’s name can be tapped, and its buttons still work':
    () =>
      withPage({ viewport: SIZES[0], touch: true, seed: 'rooms' }, async page => {
        await town(page, false);
        await page.evaluate(() => {
          SET.t3d = false;
          S.plots[0] = { k: 'forge', l: 1, hp: 900, w: [] };
          calcB();
          enterRoom(0);
          window.touched = null;
          byId('icv').addEventListener('pointerdown', () => (window.touched = 'the room'));
        });
        const strip = await page.evaluate(() => {
          const r = qs(byId('inside'), '.itop').getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        });
        await page.touchscreen.tap(strip.x, strip.y);
        eq(await page.evaluate(() => window.touched), 'the room', 'a tap on the strip');
        await page.tap('#ileave');
        eq(await page.evaluate(() => IN), null, 'left');
      }),

  'the buttons on the furniture open the page they name': () =>
    withPage({ viewport: SIZES[0], touch: true, seed: 'rooms' }, async page => {
      await town(page, true);
      for (const [k, act, view] of [
        ['farm', 'openwk', 'work'],
        ['lodge', 'openlg', 'lodge'],
        ['guard', 'opendef', 'def'],
      ]) {
        await page.evaluate(
          ([k, act]) => {
            if (BLD[k]) S.plots[0] = { k, l: 1, hp: 100, w: [] };
            enterRoom(BLD[k] ? 0 : k);
            const q = IN.room.props.find(q => q.act === act);
            IN.men = [IN.you];
            Object.assign(IN.you, iSpot(q), { path: [] });
            inTap(q.x + q.w / 2, q.y + q.h / 2);
          },
          [k, act],
        );
        await page.tap(`#ipan [data-ia="${act}"]`);
        eq(await page.evaluate(() => IN), null, k + ': out of the room');
        eq(await page.evaluate(() => UI.tab), view, k + ': its page');
        await page.evaluate(() => void (UI.tab = 'town'));
      }
    }),

  'every sentence of the rooms belongs to a piece of furniture': () =>
    withPage({ seed: 'rooms' }, async page => {
      const said = await page.evaluate(() => {
        const keys = new Set(
          Object.values(ROOMS).flatMap(r => r.props.flatMap(q => (q.say ? [q.say] : []))),
        );
        return {
          missing: [...keys].filter(k => !TEXT[k]),
          spare: Object.keys(TEXT).filter(
            k => /^room\.(?!own)/.test(k) && !keys.has(k.replace(/\.none$/, '')),
          ),
        };
      });
      eq(said, { missing: [], spare: [] }, 'sentences and furniture');
    }),

  'the smith offers gear only where gear is made': () =>
    withPage({ seed: 'rooms' }, async page => {
      await newGame(page, 1);
      const said = await page.evaluate(() => {
        const k = KEEPERS.find(k => k.at === 'blacksmith'),
          at = p => {
            S.plots = [p];
            calcB();
            return ['line', 'says'].map(what => keeperWords(k, what, { p }));
          };
        return {
          forge: at({ k: 'forge', l: 2, hp: 140, w: [] }),
          smithy: at({ k: 'smithy', l: 1, hp: 100, w: [] }),
          busy: at({ k: 'smithy', l: 1, hp: 100, w: ['Someone'] }),
          // (What they call out, as js/text.js has it: only the smithy's is about gear for you.)
          calls: [t('sq.call.smith.forge'), t('sq.call.smith')],
        };
      });
      ok(/\+12% attack/.test(said.forge[0]), said.forge[0]);
      ok(said.calls[0] !== said.calls[1], 'two different calls');
      eq(said.forge[1], said.calls[0], 'the forge’s own call');
      for (const words of [said.smithy, said.busy]) {
        ok(/3 ore and 2 wood/.test(words[0]), words[0]);
        eq(words[1], said.calls[1], 'the smithy’s call');
      }
    }),
};
