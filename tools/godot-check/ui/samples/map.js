// The town: its map with what stands on it (js/map.js), and the streets you walk (js/townwalk.js).
const { MAIN, MORE } = require('../../../../scripts/lookscreens.js');
const at = (step, fn, ...given) =>
  new Function(
    `(${step[0].toString()})(${JSON.stringify(step[1] ?? null)}); return (${fn.toString()})(...${JSON.stringify(given)});`,
  );
const map = find => {
  const el = byId('island'),
    q = s => el.querySelector(s),
    W = 1105,
    pct = (b, k) => (parseFloat(b.style[k]) / 100) * W,
    ip = q('.ip'),
    bb = q('.bb');
  const panel = () => {
    const h = q('.ip h3'),
      all = [...ip.children],
      last = all.map(x => x.matches('.pb')).lastIndexOf(true),
      firstGo = all.findIndex(x => x.matches('.pb')),
      box = list => {
        const d = document.createElement('div');
        for (const x of list) d.append(x.cloneNode(true));
        ip.append(d);
        const out = parts(d);
        d.remove();
        return out;
      },
      // What to do comes last but for what is only told after it.
      gos = all.filter((x, i) => x.matches('.pb') && i >= firstGo && i <= last);
    return {
      title: wordsIn(h),
      left: ip.classList.contains('l'),
      parts: box(all.slice(2, gos.length ? firstGo : undefined)),
      go: gos.map(b => ({ ...tap(b), kind: 'go' })),
      after: gos.length ? box(all.slice(last + 1)) : [],
    };
  };
  const slim = bb?.classList.contains('slim'),
    walk = q('.bb .walk'),
    loaf = q('#sbloaf');
  return {
    tab: 'town',
    say: say(),
    hud: [...el.querySelectorAll('.hc')].map(h => [
      wordsIn(h).replace(/[ \d]+$/, ''),
      +wordsIn(h.querySelector('b')),
      h.title,
    ]),
    pins: [...el.querySelectorAll('.sbp')].map(b => {
      const hp = b.querySelector('.hpb i'),
        l = b.querySelector('.sbb');
      return {
        k: b.dataset.sel,
        x: Math.round(pct(b, 'left')),
        y: Math.round(pct(b, 'top')),
        sign: wordsIn(b.querySelector('.sbi')),
        name: b.getAttribute('aria-label'),
        ...(l ? { label: wordsIn(l) } : {}),
        kind: b.classList.contains('fx') ? 'fx' : b.classList.contains('lot') ? 'lot' : '',
        ...(b.classList.contains('wreck') ? { dim: true } : {}),
        ...(b.classList.contains('on') ? { on: true } : {}),
        ...(hp ? { hp: parseFloat(hp.style.width) / 100 } : {}),
      };
    }),
    folk: [...el.querySelectorAll('.wkr')].map(b => ({
      k: b.dataset.sel,
      x: Math.round(pct(b, 'left')),
      y: Math.round(pct(b, 'top')),
      c: who(allC().find(c => c.name === b.dataset.sel.slice(2))),
      name: b.getAttribute('aria-label'),
      ...(b.classList.contains('found') ? { found: true } : {}),
    })),
    ...(ip ? { panel: panel() } : {}),
    ...(slim
      ? {
          foot: {
            weather: wordsIn(q('.bb .wx')),
            words: rich(bb).replace(/^.*?(?=⏳|\S+ [A-Z])/, ''),
            walk: walk ? wordsIn(walk) : t('bar.walk'),
          },
        }
      : {
          build: [...el.querySelectorAll('.bc')].map(b => ({
            k: b.dataset.bk,
            t: wordsIn(b),
            pic: 'bld:' + b.dataset.bk,
            ...(b.classList.contains('on') ? { on: true } : {}),
            ...(b.classList.contains('dim') ? { dim: true } : {}),
          })),
        }),
    ...(loaf
      ? {
          tale: {
            title: wordsIn(loaf.querySelector('h3')),
            lines: [...loaf.querySelectorAll('.pd')].map(wordsIn),
            next: wordsIn(loaf.querySelector('button')),
          },
        }
      : {}),
    find: {
      list: [['', t('sbm.find')], ...LANDMARKS.map(p => [p.key, t(p.key)])],
      at: find || '',
      ...(find ? { go: { t: t('sbm.walk', { seconds: 24 }) } } : {}),
    },
    ...(find
      ? (() => {
          const p = LANDMARKS.find(p => p.key === find),
            to = ([x, z]) => mapPct(x, z).map(v => Math.round((v / 100) * W));
          standing(S.plots);
          return {
            goal: to(p.door),
            here: to([0, 9]),
            line: [[0, 9], ...route(0, 9, ...p.door)].map(to),
          };
        })()
      : {}),
  };
};
const page = (msel, extra = '', ...given) => ({
  page: 'town',
  state: at(
    [
      new Function(
        'msel',
        `for (const d of document.querySelectorAll('dialog[open]')) d.close();
        SET.town = 'map'; UI.jail = false; ${extra};
        Object.assign(UI, { view: 'game', tab: 'town', msel, bk: UI.bk }); draw();`,
      ),
      msel,
    ],
    map,
    ...given,
  ),
});
const street = what => {
  const h = {
      hud: [...document.querySelectorAll('#island .hc')].map(h => [
        wordsIn(h).replace(/[ \d]+$/, ''),
        +wordsIn(h.querySelector('b')),
        h.title,
      ]),
      bar: { weather: `${wxNow().w.e} ${wxNow().w.n}` },
    },
    c = S.bench[1],
    you = S.champs[0],
    pell = KEEPERS.find(k => k.name === 'sq.name.inn') || KEEPERS[0],
    names = [
      { t: you.name, x: 420, y: 150, you: true },
      { t: c.name, x: 520, y: 170, ...(what === 'near' ? { lit: true } : {}) },
      { t: S.bench[2].name, post: t('sq.title.patrol'), x: 250, y: 120 },
      { t: t(pell.name || 'sq.name.guild'), post: t(pell.title), x: 640, y: 110 },
      { t: t('sq.place.lodge'), x: 640, y: 70, door: true },
      { t: t('sq.place.guard'), x: 260, y: 60, door: true },
    ],
    act = (t, what, k) => ({ t, what, with: { k } }),
    town = who_ => ({ ...who(townsman(who_)), name: '' });
  if (what === 'near')
    return { ...h, names, near: { t: c.name, sign: '💬', talk: true }, x: 560, y: 150 };
  if (what === 'door')
    return { ...h, names, near: { t: t('walk.enter').replace(/^\S+ /, ''), sign: '🚪' } };
  if (what === 'call')
    return { ...h, names, call: { c: town(3), name: t(pell.title), words: t(pell.says) } };
  if (what === 'talk')
    return {
      ...h,
      names,
      talk: {
        c: who(c),
        name: c.name,
        stars: c.star,
        line: hello(c, you),
        note: about(c, t('walk.with', { rel: '🙂 Acquaintances', name: you.name })),
        acts: [act(t('walk.chat'), 'chat'), act(t('walk.as', { name: c.name }), 'as', c.name)],
      },
    };
  if (what === 'keeper')
    return {
      ...h,
      names,
      talk: {
        c: town(3),
        name: t(pell.name || 'sq.name.guild'),
        post: t(pell.title),
        line: t(pell.line) + ' ' + t('work.note'),
        note: t('sq.place.lodge') + ' · ' + t('walk.lv', { l: 1 }),
        acts: [
          act(t('walk.enter'), 'in', 'lodge'),
          act(t('walk.lodge'), 'lg'),
          act(t('walk.details'), 'to', 'lodge'),
        ],
      },
    };
  if (what === 'who')
    return {
      ...h,
      names: [],
      panel: {
        parts: [
          { k: 'words', t: `[b]${t('walk.pick')}[/b]` },
          {
            k: 'cards',
            least: 84,
            list: allC().map((x, i) => ({
              c: who(x),
              t: x.name,
              stars: x.star,
              what: 'who',
              with: { k: x.name },
              ...(i === 0 ? { on: true } : {}),
            })),
          },
        ],
      },
    };
  if (what === 'places')
    return {
      ...h,
      names: [],
      guide: {
        near: true,
        open: true,
        marks: LANDMARKS.slice(0, 6).map(p => act(t(p.key), 'landmark', p.key)),
        places: ['portal', 'lodge', 'guard', 'wild', 'chamber', 'synth'].map(k =>
          act(t('map.' + k), 'visit', k),
        ),
      },
    };
  return {
    ...h,
    names,
    panel: {
      parts: [
        {
          k: 'words',
          t: t('walk.portal', { level: 1, left: '5d 0h 0m' })
            .replace(/<br>/g, '\n')
            .replace(/<\/?b[^>]*>/g, ''),
        },
        { k: 'go', list: [{ ...act(t('walk.chooseLevel'), 'to', 'portal'), kind: 'go' }] },
      ],
    },
  };
};
const walk = what => ({
  page: 'street',
  bare: true,
  state: new Function(`return (${street.toString()})(${JSON.stringify(what)})`),
});
module.exports = {
  town: page(null),
  'town, a landmark': page(null, '', 'sbm.gate.0'),
  'town, the portal': page('portal'),
  'town, the hall': page('guard'),
  'town, the summoning hall': page('chamber'),
  'town, the inn hurt': page('lodge', 'S.lodge.hp = Math.round(S.lodge.hp * 0.4)'),
  'town, the forge': page(0, 'S.lodge.hp = 1e9; S.lodge.hp = lodgeMax(S.lodge)'),
  'town, the farm wrecked': page(1, 'S.plots[1].hp = 0'),
  'town, a free lot': page(3, "S.plots[1].hp = 70; UI.bk = 'farm'"),
  'town, the weather': page('weather', 'UI.bk = null'),
  'town, the baker': page(null, 'S.wt = new Date(worldNow()).setHours(8, 0, 0, 0); S.loaf = true'),
  street: walk('door'),
  'street, someone near': walk('near'),
  'street, someone calls': walk('call'),
  'street, a champion talks': walk('talk'),
  'street, a shopkeeper talks': walk('keeper'),
  'street, places': walk('places'),
  'street, who to walk as': walk('who'),
  'street, the portal': walk('portal'),
};
