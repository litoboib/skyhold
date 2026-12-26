// The menus about champions: all of them, one, the party, the inventory, the store.
const look = require('../../../../scripts/lookscreens.js');
// Shows one of lookscreens' pages, then `after` tells it.
const at = (step, fn) =>
  new Function(
    `(${step[0].toString()})(${JSON.stringify(step[1] ?? null)}); return (${fn.toString()})();`,
  );
const { MAIN, MORE } = look;

const champion = () => {
  const el = byId('units'),
    c = allUnits()[UI.usel].c,
    dt = el.querySelector('.dt'),
    tabs = [...el.querySelectorAll('.stb button')];
  const gear = UI.utab === 'gear',
    slots = [...el.querySelectorAll('.dt .sl')].map((b, i) => {
      const s = slot(b),
        k = b.dataset.q,
        it = k ? c.eq?.[k] : b.dataset.v ? c.inv[+b.dataset.v] : S.stash[+b.dataset.h];
      return {
        ...s,
        i,
        ...(it ? { pic: itemOf(it) } : {}),
        kind: k ? 'gear' : b.dataset.v ? 'bag' : 'stash',
      };
    }),
    of = k => slots.filter(s => s.kind === k);
  return {
    tab: 'units',
    say: say(),
    c: who(c),
    max: MAX_LV,
    role: rich(el.querySelector('.crole')),
    place: wordsIn(el.querySelector('.cloc')),
    here: el.querySelector('.cloc').classList.contains('in'),
    status: [...el.querySelectorAll('.cst')].map(r => {
      const [ic, ...n] = wordsIn(r.children[0]).split(' ');
      return [ic, n.join(' '), wordsIn(r.children[1])];
    }),
    tabs: tabs.map(b => [b.dataset.ut, wordsIn(b)]),
    ...(gear
      ? {
          gear: of('gear'),
          bag: of('bag'),
          stash: of('stash'),
          bagTitle: t('inv.title', { n: c.inv.filter(Boolean).length }),
        }
      : {}),
    parts: parts(dt, '.stb, #sw, .slots, .ppick, .manyRow, h2.sr, p:last-child').filter(
      p => !gear || (p.t !== t('inv.equipment') && p.t !== t('inv.title', { n: 0 })),
    ),
    swap: { t: wordsIn(byId('sw')), off: byId('sw').disabled },
    note: t('units.statsNote'),
  };
};
const one = step => {
  const f = at(step, champion);
  // (`tab` is both the rail's and the champion's: the page's own goes by its own name.)
  return new Function(
    `const s = (${f.toString()})(); return { ...s, tab: UI.utab, rail: 'units' };`,
  );
};
const inventory = () => {
  const el = byId('stashv').hidden ? document.querySelector('.dollv') : byId('stashv'),
    c = allUnits()[UI.usel].c,
    stash = UI.dbag === 'stash',
    slots = [...el.querySelectorAll('.dcol .sl')].map(b => {
      const it = c.eq?.[b.dataset.q];
      return { ...slot(b), ...(it ? { pic: itemOf(it) } : {}) };
    }),
    pots = [...el.querySelectorAll('.ppick button')],
    many = el.querySelectorAll('.many button');
  return {
    who: allUnits().map(u => who(u.c)),
    at: UI.usel,
    sub: wordsIn(el.querySelector('.dname small')),
    stats: wordsIn(el.querySelector('.dstat')),
    left: slots.slice(0, 6),
    right: slots.slice(6),
    purse: wordsIn(el.querySelector('.dpurse')),
    cells: [...el.querySelectorAll('.dgrid .sl')].map(b => {
      const it = b.dataset.v ? c.inv[+b.dataset.v] : b.dataset.h ? S.stash[+b.dataset.h] : null;
      return { ...slot(b), ...(it ? { pic: itemOf(it) } : {}) };
    }),
    tabs: [
      { k: 'bag', t: wordsIn(el.querySelector('[data-db=bag]')), pic: 'slot:head', on: !stash },
      { k: 'stash', t: wordsIn(el.querySelector('[data-db=stash]')), pic: 'slot:off', on: stash },
    ],
    ...(pots.length
      ? {
          pots: {
            list: pots.map(b => ({
              k: b.dataset.pk,
              n: +wordsIn(b),
              on: b.classList.contains('on'),
              off: b.disabled,
              name: b.getAttribute('aria-label'),
            })),
            t: rich(el.querySelector('.pwhat')),
          },
        }
      : {}),
    parts: [
      ...(many.length
        ? [
            {
              k: 'many',
              n: +wordsIn(el.querySelector('.many b')),
              most: +many[2].dataset.many,
              what: 'many',
            },
          ]
        : []),
      ...parts(el.querySelector('.dact'), '.ppick, .pwhat, .many'),
    ],
  };
};
module.exports = {
  champions: {
    page: 'units',
    state: at(MAIN.units, () => ({
      tab: 'units',
      say: say(),
      count: wordsIn(document.querySelector('#units .ghead span')),
      cards: allUnits().map(u => champ(u.c, u.loc === 'Party' ? { tag: t('units.partyTag') } : {})),
      legends: Object.values(LEG).map(L => ({
        name: L.name,
        title: L.title,
        text: L.kit.map(x => `[b]${x[0]}:[/b] ${x[1]}`).join('\n'),
      })),
    })),
  },
  'champions, a swap': {
    page: 'units',
    state: () => {
      const names = ['Bartholomew', 'Wilhelmina'],
        cards = allUnits().map((u, i) => ({
          ...champ(u.c, u.loc === 'Party' ? { tag: t('units.partyTag') } : {}),
          lit: i ? (u.loc === 'Party' ? '' : 'to') : 'from',
        }));
      cards.slice(-2).forEach((c, i) => Object.assign(c.c, { name: names[i], lv: 100, star: 6 }));
      cards[3].away = t('trip.awayLeft', { left: '6d 20h' });
      return {
        tab: 'units',
        say: say(),
        count: wordsIn(document.querySelector('#units .ghead span')),
        cards,
        swap: t('units.tapReserve'),
        fallen: ['🪦 Garen, tank, ' + t('units.fellOn', { level: 1 })],
      };
    },
  },
  champion: { page: 'champion', state: one(MAIN.champion) },
  'champion, skills': { page: 'champion', state: one(MORE.skills) },
  'champion, gear': { page: 'champion', state: one(MORE.gear) },
  'champion, social': { page: 'champion', state: one(MORE.social) },
  'champion, skins': {
    page: 'champion',
    state: one([MAIN.champion[0], ['units', { ugrid: false, usel: 0, utab: 'skins' }]]),
  },
  party: {
    page: 'party',
    state: at(MAIN.party, () => {
      const el = document.querySelector('.pwall'),
        notes = el.querySelectorAll('.tactics p'),
        tags = [...el.querySelectorAll('.pslot .ccp')].map(wordsIn);
      const u = allUnits();
      return {
        tab: 'units',
        say: say(),
        count: wordsIn(el.querySelector('.ghead span')),
        plans: [...el.querySelectorAll('.plan-options')].map((o, i) => ({
          t: wordsIn(el.querySelectorAll('.plan-label')[i]),
          note: wordsIn(notes[i]),
          list: [...o.children].map(b => ({
            ...tap(b),
            dots: [...b.querySelectorAll('circle')].map(d => {
              const v = d.ownerSVGElement.viewBox.baseVal,
                k = 29 / v.height;
              return [
                (+d.getAttribute('cx') - v.x - v.width / 2) * k,
                (+d.getAttribute('cy') - v.y) * k,
              ];
            }),
          })),
        })),
        party: u.filter(x => x.loc === 'Party').map((x, i) => champ(x.c, { tag: tags[i] })),
        free: 0,
        reserve: u.filter(x => x.loc !== 'Party').map(x => champ(x.c)),
        swaps: true,
      };
    }),
  },
  inventory: { page: 'inventory', state: at(MAIN.inventory, inventory) },
  'inventory, a piece picked': {
    page: 'inventory',
    state: new Function(`
      const c = allUnits()[0].c;
      c.inv[0] = { ...c.eq.main };
      UI.isel = { src: 'inv', i: 0 };
      draw();
      const s = (${inventory.toString()})();
      c.inv[0] = null;
      UI.isel = null;
      return s;`),
  },
  store: {
    page: 'store',
    state: at(MAIN.store, () => ({
      tab: 'store',
      say: say(),
      purse: '◆ ' + townMoney(),
      kinds: [...document.querySelectorAll('#store .chip')].map(b => ({
        k: b.dataset.sf,
        t: wordsIn(b),
        on: b.classList.contains('on'),
      })),
      list: SKINS.map((k, i) => ({
        k: k.id,
        ic: k.e,
        col: k.c,
        t: k.n,
        sub: t('store.roleSkin', { role: ROLE[k.r] }),
        buy: i === 1 ? t('store.owned') : i === 2 ? t('store.confirm') : t('store.buy', { p: k.p }),
        off: i === 1,
        sure: i === 2,
      })),
      note: t('store.note'),
    })),
  },
};
