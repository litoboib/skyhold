// How a new town begins (js/openingview.js), in a game of its own; and changing how a champion looks.
const { START } = require('../../../../scripts/lookscreens.js');
const at = (step, fn, ...given) =>
  new Function(
    `(${step[0].toString()})(${JSON.stringify(step[1] ?? null)}); return (${fn.toString()})(...${JSON.stringify(given)});`,
  );
const shows = (look, who) => {
  const o = byId('opening'),
    q = s => o.querySelector(s),
    five = S.opening?.five || openingFriends(),
    label = q('.op-say label'),
    gift = q('.op-gift');
  return {
    look,
    top: q('.op-top h2') ? wordsIn(q('.op-top h2')) : '',
    away: !!q('.op-lobby'),
    cast:
      look === 'cast'
        ? [...o.querySelectorAll('.op-cast button')].map((b, i) => ({
            c: window.who(five[i]),
            kind: wordsIn(b.querySelector('i')),
            on: b.classList.contains('on'),
          }))
        : [],
    ...(look === 'town'
      ? {
          you: window.who(arrived()),
          crowd: crowdFaces().map(c => ({ ...window.who(c), name: '' })),
        }
      : {}),
    ...(who
      ? { who: window.who(who === 'guard' ? guardLook(0) : townsman(who === 'smith' ? 1 : 0)) }
      : {}),
    name: q('.op-words > b') ? wordsIn(q('.op-words > b')) : '',
    words: q('.op-say p') ? wordsIn(q('.op-say p')) : '',
    more: !gift && q('.op-say small') ? wordsIn(q('.op-say small')) : '',
    ...(gift ? { gift: { pic: itemOf(S.opening.gift), t: wordsIn(gift) } } : {}),
    ...(label ? { input: { label: wordsIn(label), text: q('#opname').value, why: '' } } : {}),
    acts: [...o.querySelectorAll('.op-acts button')].map(b => ({
      ...tap(b),
      kind: b.classList.contains('op-go') ? 'go' : 'btn',
    })),
  };
};
const page = (step, ...given) => ({ page: 'opening', state: at(step, shows, ...given) });
const looks = tab => {
  const c = arrived() || S.opening?.five?.[0] || S.champs[0],
    keys = {
      Hair: ['cut', 'hair'],
      Face: ['face', 'skin'],
      Build: ['frame', 'build'],
      Outfit: ['dye', 'trim', 'hideHead'],
    },
    many = { cut: 7, face: 4, build: 4, frame: 3, hair: 8, dye: 8, skin: 5, trim: 8, hideHead: 2 },
    tones = {
      hair: ['', '39201a', '77402d', 'c85927', 'f5bd68', 'e7e6e2', '22203e', 'c66080'],
      dye: ['', '17c8bf', '467bff', 'ad63e3', 'e93354', '50ab57', 'ffc549', 'fff1d7'],
      trim: ['', 'ffce60', 'd9e5fe', 'ef815f', '6edcaf', '78baff', 'cf9afe', '343048'],
      skin: ['', 'cd9677', '965f49', '633b32', 'ffcfac'],
    };
  return {
    c: who(c),
    name: c.name,
    near: tab === 'Hair',
    tab,
    tabs: Object.keys(keys).map(k => [k, t('look.tab.' + k)]),
    racks: keys[tab].map(k => ({
      k,
      t: t('look.part.' + k),
      now: t(`look.${k}.${c.look?.[k] || 0}`),
      list: Array.from({ length: many[k] }, (_, n) => ({
        n,
        t: t(`look.${k}.${n}`),
        ...(tones[k] ? { col: tones[k][n] || '8a7a60' } : {}),
        ...((c.look?.[k] || 0) === n ? { on: true } : {}),
      })),
    })),
    note: tab === 'Outfit' ? t('look.outfitNote') : '',
  };
};
const atelier = tab => ({
  page: 'looks',
  state: new Function(`return (${looks.toString()})(${JSON.stringify(tab)})`),
});
module.exports = {
  bells: page(START.bells, 'bells'),
  'the five': page(START['the five'], 'cast'),
  'the choice': page(START['the choice'], 'cast'),
  'the name': page(START['the name'], 'cast'),
  'looks, hair': atelier('Hair'),
  'looks, outfit': atelier('Outfit'),
  'the crowd': page(START['the crowd'], 'town', 'crowd'),
  'the gift': page(START['the gift'], 'town', 'smith'),
  'the guard': page(START['the guard'], 'town', 'guard'),
  // (The street fight itself is a battle: samples/battle.js.)
  'who comes along': page(
    [
      () => {
        for (const f of ['the street', 'the street, held', 'who comes along'])
          window.starts[f]('fight');
      },
    ],
    'cast',
    'guard',
  ),
};
