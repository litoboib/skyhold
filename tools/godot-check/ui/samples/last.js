// A battle lost, trips into the Mist and their pack, the small moments of the story, a room, the homes of the Inn
// Quarter, the hero creator, and a town where nobody is left. After samples/battle.js; the town is gone after it.
const { MORE } = require('../../../../scripts/lookscreens.js');
const run = (step, fn, ...given) =>
  new Function(`(${step.toString()})(); return (${fn.toString()})(...${JSON.stringify(given)});`);
const sheet = id => ({ tab: 'town', say: say(), parts: parts(byId(id)) });
const pack = tab => {
  document.querySelector(`#rrecipes [data-ptab="${tab}"]`).click();
  raidHud(true);
  const el = byId('rrecipes'),
    u = R.units[0],
    slots = [...el.querySelectorAll('.dcol .sl')].map(b => {
      const it = u.c.eq?.[b.dataset.q];
      return { ...slot(b), ...(it ? { pic: itemOf(it) } : {}) };
    }),
    PICS = { bag: 'slot:head', found: 'slot:main', made: 'slot:belt' };
  return [
    battleState(),
    {
      who: R.units.map(x => who(x.c)),
      at: 0,
      sub: wordsIn(el.querySelector('.dname small')),
      stats: wordsIn(el.querySelector('.dstat')),
      left: slots.slice(0, 6),
      right: slots.slice(6),
      purse: [...el.querySelectorAll('.dpurse span')].map(wordsIn).join('   '),
      cells: [...el.querySelectorAll('.dgrid .sl')].map((b, i) => {
        const it = (tab === 'found' ? R.mist.gear : u.c.inv)[i];
        return { ...slot(b), ...(it ? { pic: itemOf(it) } : {}) };
      }),
      tabs: [...el.querySelectorAll('[data-ptab]')].map(b => ({
        k: b.dataset.ptab,
        t: wordsIn(b),
        pic: PICS[b.dataset.ptab],
        on: b.dataset.ptab === tab,
      })),
      parts:
        tab === 'made'
          ? [
              { k: 'words', t: [...el.querySelectorAll('.psup span')].map(wordsIn).join('   ') },
              ...parts(el.querySelector('.recipeList')).filter(p => p.k === 'many'),
              {
                k: 'go',
                two: true,
                list: [...el.querySelectorAll('[data-craft]')].map(b => ({
                  ...tap(b),
                  t: [...b.children].map(wordsIn).join('\n'),
                  kind: 'btn',
                })),
              },
              { k: 'words', t: wordsIn(el.querySelector('[role=status]')), mute: true },
            ]
          : [
              ...parts(el.querySelector('.dact')),
              { k: 'words', t: wordsIn(el.querySelector('[role=status]')), mute: true },
            ],
    },
  ];
};
const tripPage = () => {
  const d = byId('tripdlg'),
    h = d.querySelector('header'),
    cols = d.querySelectorAll('.tcol'),
    bare = list => list.map(p => (p.k === 'people' ? { ...p, look: 'none' } : p));
  return [
    behind(),
    {
      title: h ? wordsIn(h.querySelector('b')) : wordsIn(d.querySelector('h2')),
      side: h ? wordsIn(h.querySelector('span')) : '',
      small: true,
      wide: h ? 760 : 520,
      parts: cols.length
        ? bare(parts(cols[0]))
        : parts(d.querySelector('main')).filter(p => p.k !== 'title'),
      ...(cols.length ? { right: parts(cols[1]) } : {}),
      foot: [...d.querySelectorAll('footer button')].map(b => ({
        ...tap(b),
        ...(b.classList.contains('go') ? { kind: 'go' } : {}),
      })),
    },
  ];
};
const room = () => {
  const el = byId('ipan');
  return {
    name: wordsIn(byId('iname')),
    build: !!IN.build,
    ...(el.innerText.trim() ? { panel: { parts: roomParts(el) } } : {}),
    ...(IN.build ? {} : { near: { t: allC()[3].name, sign: '💬', talk: true }, y: 150 }),
    names: IN.build
      ? []
      : [
          { t: allC()[0].name, x: 420, y: 150, you: true },
          { t: allC()[3].name, x: 520, y: 170 },
        ],
  };
};
const begin = () => {
  // How the room's panel is told as parts: the furniture is a grid of cards.
  window.roomParts = el => {
    const f = el.querySelector('.ifurs');
    if (!f) {
      const d = el.cloneNode(true),
        acts = d.querySelector('.irow');
      acts?.remove();
      return [
        { k: 'words', t: rich(d) },
        ...(acts
          ? [{ k: 'go', list: [...acts.children].map(b => ({ ...tap(b), kind: 'go' })) }]
          : []),
      ];
    }
    return [
      { k: 'words', t: rich(el.querySelector('.ibh')) },
      {
        k: 'cards',
        least: 78,
        list: [...f.children].map(b => ({
          ic: wordsIn(b.querySelector('b')),
          lines: [wordsIn(b.querySelector('small'))],
          ...tap(b),
          t: wordsIn(b.querySelector('span')),
        })),
      },
    ];
  };
};
const creator = (role, cls) => {
  heroOpen();
  const click = (k, v) =>
    document.querySelector(`#hero [data-h="${k}"]${v ? `[data-v="${v}"]` : ''}`).click();
  click('role', role);
  if (cls) click('cls', cls);
  const el = document.querySelector('#hero .hcard'),
    prev = el.querySelector('.hprev'),
    out = [];
  for (const n of [...el.children].slice(4)) {
    if (n.matches('.hfoot, .hlater')) continue;
    if (n.matches('.hname'))
      out.push({
        k: 'input',
        t: t('hero.name'),
        text: n.querySelector('input').value,
        most: HERO.nameMax,
        what: 'name',
        dice: 'dice',
      });
    else if (n.matches('.hops'))
      out.push(
        n.querySelector('.hsw')
          ? {
              k: 'colours',
              list: [...n.children].map(b => ({ ...tap(b), t: b.title, col: b.dataset.v })),
            }
          : { k: 'chips', list: [...n.children].map(b => ({ ...tap(b), t: tidyOf(b) })) },
      );
    else if (n.tagName === 'H3') out.push({ k: 'title', t: wordsIn(n), size: 14 });
    else out.push({ k: 'words', t: rich(n), mute: true });
  }
  const got = {
    c: { col: rgb(prev.querySelector('.hav i')), crest: wordsIn(prev.querySelector('.hav i')) },
    sign: wordsIn(prev.querySelector('.hav span')),
    name: wordsIn(prev.querySelector('b')),
    sub: wordsIn(prev.querySelector('small')),
    intro: wordsIn(el.querySelector('.hsub')),
    parts: out,
    why: wordsIn(el.querySelector('.herr')),
  };
  byId('hero').hidden = true;
  return [behind(), got];
};
const heroStep = () => {
  window.tidyOf = b => [...b.children].map(wordsIn).join(' ');
  window.rgb = e =>
    getComputedStyle(e)
      .backgroundColor.match(/\d+/g)
      .slice(0, 3)
      .map(x => (+x).toString(16).padStart(2, '0'))
      .join('');
};
const lost = () => {
  const o = document.querySelector('#lost .lostc'),
    ps = [...o.querySelectorAll('p')],
    b = o.querySelector('button');
  return {
    sign: wordsIn(o.querySelector('.lostp')),
    title: wordsIn(o.querySelector('h2')),
    text: wordsIn(ps[0]),
    parts: o.querySelector('.mr') ? parts(o).filter(p => p.k === 'mats') : [],
    note: ps[1] ? wordsIn(ps[1]) : '',
    ...(b ? { button: wordsIn(b) } : {}),
  };
};
const over = (page, name, step, fn, ...given) => ({
  page,
  ...(page === 'battle' ? { bare: true } : {}),
  over: name,
  state: run(step, fn, ...given),
});
module.exports = {
  'pack, the bag': over(
    'battle',
    'inventory',
    () => {
      Object.assign(R.mist, { wood: 40, stone: 20, herbs: 6, ore: 3 });
      R.mist.gear = [{ ...R.units[0].c.eq.main }, { ...R.units[0].c.eq.chest }];
      byId('rpack').click();
      raidHud(true);
    },
    pack,
    'bag',
  ),
  'pack, what was found': over('battle', 'inventory', () => {}, pack, 'found'),
  'pack, supplies': over('battle', 'inventory', () => {}, pack, 'made'),
  trip: over('units', 'notice', MORE.trip[0], tripPage),
  'trip, a find': over('units', 'find', MORE['trip, a find'][0], () => {
    const d = byId('finddlg'),
      w = e => (e ? wordsIn(e) : '');
    return [
      { ...behind(), trip: t('trip.chipAsk'), tripAsks: true },
      {
        kind: 'vein',
        title: w(d.querySelector('h2, h3')),
        text: w(d.querySelector('p')),
        answers: [...d.querySelectorAll('[data-ans]')]
          .filter(b => b.querySelector('small'))
          .map(b => ({
            k: b.dataset.ans,
            label: w(b.querySelector('b')),
            sub: w(b.querySelector('small')).replace(/^⚠ \S+ /, ''),
            ...(b.querySelector('em') ? { danger: true } : {}),
            ...(b.disabled ? { off: true } : {}),
          })),
        wait: 1,
        say: t('find.waits', { n: 2 }),
        ownway: true,
      },
    ];
  }),
  'trip, what came of it': over(
    'units',
    'find',
    () => {},
    () => [
      { ...behind(), trip: t('trip.chip', { day: 1 }) + '\n6d 20h' },
      {
        kind: 'vein',
        title: wordsIn(byId('finddlg').querySelector('h2, h3')),
        told: t('trip.job') + '. ' + t('trip.jobDone'),
      },
    ],
  ),
  'trip report': over('units', 'notice', MORE['trip report'][0], tripPage),
  'the thirty names': { page: 'sheet', state: run(MORE['the thirty names'][0], sheet, 'wild') },
  'the bowl': { page: 'sheet', state: run(MORE['the bowl'][0], sheet, 'lodge') },
  'champions, the fallen': {
    page: 'units',
    state: () => (
      (S.fallen = [{ n: 'Garen', r: ROLE.tank, L: 1 }]),
      {
        ...behind(),
        cards: behind().cards.slice(0, 3),
        fallen: S.fallen.map(
          f =>
            words(`<i>${fallenHtml()}</i>`)
              .split('🪦')
              .slice(1)
              .map(x => '🪦' + x)[S.fallen.indexOf(f)] || f.n,
        ),
        open: true,
        legends: Object.values(LEG).map(L => ({
          name: L.name,
          sub: `${'★'.repeat(6)} · ${ROLE[L.role]} · ${L.title}`,
          now: t('units.notYet'),
          text: L.bio,
          kit: L.kit.map(k => [k[0], k[1]]),
          lines: L.lines,
          note: t('units.legendChance'),
          pic: L.img.split('/').pop(),
        })),
      }
    ),
  },
  homes: {
    page: 'sheet',
    state: run(
      () => {
        S.bowl = undefined;
        S.quarter = { day: 0, homes: Array(HOMES.count).fill(null) };
        S.quarter.homes[0] = { who: [S.champs[0].name] };
        Object.assign(UI, { tab: 'homes', hsel: 1 });
        draw();
      },
      sheet,
      'homes',
    ),
  },
  room: {
    page: 'room',
    bare: true,
    state: run(
      new Function(`(${begin.toString()})(); Object.assign(UI, { tab: 'town', msel: null }); draw();
        enterRoom('lodge');
        IN.msg = '<b>' + allC()[3].name + ' ★</b> · 🙂 Content<br>' + t('in.posing') +
          '<div class="irow"><button class="cta" data-ia="chat">' + t('walk.chat') + '</button><button class="cta" data-ia="swap">' +
          t('in.control', { name: allC()[3].name }) + '</button></div>';
        inPanel();`),
      room,
    ),
  },
  'room, furnishing': { page: 'room', bare: true, state: run(() => byId('ibuild').click(), room) },
  'the hero, a tank': over(
    'units',
    'creator',
    new Function(`byId('ileave').click(); (${heroStep.toString()})();`),
    creator,
    'tank',
  ),
  'the hero, a mage': over('units', 'creator', () => {}, creator, 'damage', 'Mage'),
  'battle, lost': over(
    'battle',
    'told',
    () => {
      delete S.wild;
      Object.assign(UI, { view: 'game', tab: 'town' });
      for (const c of allC()) delete c.rest;
      startDungeon(1);
      R.speed = 0;
      raidHud(true);
      window.before = battleState();
      for (const u of R.units) Object.assign(u, { hp: 0, dead: true });
      raidFinish(false);
      raidHud(true);
    },
    () => [
      { ...window.before, units: window.before.units.map(u => ({ ...u, hp: 0, dead: true })) },
      {
        title: wordsIn(document.querySelector('#rres h2')),
        text: wordsIn(document.querySelector('#rres p')),
        button: t('raid.end.return'),
      },
    ],
  ),
  'nobody left': {
    page: 'fallen',
    state: run(() => {
      raidClose();
      S.champs = [];
      S.bench = [];
      draw();
      lostCheck();
    }, lost),
  },
  'the town has fallen': {
    page: 'fallen',
    state: () => ({
      sign: '🏚️',
      title: t('lost.title'),
      text: t('lost.many', { n: 9, level: 1 }),
      note: t('lost.past', { n: 2, deepest: 1 }),
      button: t('lost.found'),
      parts: [],
    }),
  },
  'the road to the goblin town': {
    page: 'road',
    state: () => ({
      gate: t('sbm.gate.180'),
      title: t('field.road.path'),
      stops: [
        {
          i: 0,
          name: t('field.road.fields'),
          state: 'reached',
          say: t('field.road.travel'),
          jump: true,
        },
        { i: 1, name: t('field.road.woods'), state: 'here', say: t('field.road.here') },
        { i: 2, name: t('field.road.unknown'), state: 'unknown', say: '' },
      ],
      line: t('field.road.jump'),
      go: [
        { t: t('field.road.walk'), what: 'walk', with: { circle: true, east: false } },
        { t: t('field.road.west'), what: 'walk', with: { circle: false, east: false } },
        { t: t('field.road.east'), what: 'walk', with: { circle: false, east: true } },
      ],
    }),
  },
};
