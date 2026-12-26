// A battle of today's game as godot/ui/pages/battle.gd is given it.
const look = require('../../../../scripts/lookscreens.js');
// (Each view of the battle is set up as scripts/lookscreens.js does it: its first step is a function.)
const step = name => look.MORE[name][0].toString();
const setUp = () => {
  // Drawings are named as tools/godot-check/ui/art.mjs names them.
  window.itemOf = it => (it?.b ? 'item:' + it.b : 'kind:' + it.k);
  const pics = names => names.map(n => ({ pic: 'icon:' + n }));
  const skillOf = (u, a) => {
    const w = a.wait(),
      dry = w <= 0.05 && u.mp < a.mp,
      ring = a.ring || {};
    return {
      id: a.id,
      ...(skillPic(a.id) ? { pic: 'skill:' + a.id } : { sign: a.e }),
      name: a.n,
      aim: ring.arc ? 'arc' : ring.spot ? 'spot' : '',
      reach: !!ring.r,
      wait: w > 0.05 ? Math.min(1, w / a.cd) : 0,
      say: w > 0.05 ? w.toFixed(1) + 's' : dry ? t('raid.needs', { n: a.mp }) : '',
      off: w > 0.05 || dry,
      dry,
    };
  };
  const potOf = (u, k) => ({
    k,
    pic: 'kind:' + k,
    name: POTION[k].n,
    size: t('potion.' + POTION[k].size),
    count: bagCount(u.c, k),
    mana: !POTION[k].heal,
  });
  // The strip along the top, from the words today's game puts there.
  const strip = () =>
    [...byId('rtop').children].map(e => ({
      t: e.textContent.trim(),
      ...(e.tagName === 'B' ? { kind: 'b' } : {}),
      ...(e.style.color === 'rgb(135, 232, 255)' ? { col: '87e8ff' } : {}),
    }));
  window.battleState = () => {
    raidHud(true);
    const u = raidWheelUnit(),
      ab = u ? raidAbilities(u) : [],
      now = u && potionReady(u.c, u.pot),
      hidden = id => byId(id).hidden,
      bar = (k, id, more) =>
        hidden(id)
          ? []
          : [
              {
                k,
                t: byId(id).textContent,
                on: byId(id).classList.contains('on'),
                off: !!byId(id).disabled,
                ...more,
              },
            ],
      g = R.info;
    return {
      units: R.units.map(x => ({
        c: who(x.c),
        hp: x.hp,
        max: x.max,
        mp: x.mp,
        mmax: x.mmax,
        dead: !!x.dead,
        sel: x === u,
        lead: x === R.lead && R.ex,
        lv: x.c.lv || 1,
        ...(R.mist ? { fed: (x.hunger ?? 100) / 100 } : {}),
      })),
      main: Math.max(0, R.units.indexOf(u)),
      switch: !!u && R.ex && R.units.length > 1,
      top: strip(),
      news: R.msgT > 0 ? R.msg : '',
      map_on: miniOn(),
      wheel: u && {
        big: {
          pic: u.c.eq?.main ? itemOf(u.c.eq.main) : null,
          name: t(shoots(u) ? 'raid.fire' : 'raid.swing'),
        },
        skills: ab.slice(0, 4).map(a => skillOf(u, a)),
        more: ab.slice(4).map(a => skillOf(u, a)),
        potion: now ? potOf(u, now) : null,
        potions: POTIONS.filter(k => bagCount(u.c, k)).map(k => potOf(u, k)),
        dash: 'ready',
        full: 1,
      },
      bar: [
        ...bar('pack', 'rpack'),
        ...bar('camp', 'rcamp'),
        ...bar('auto', 'rauto'),
        ...bar('rest', 'rrest', { mid: !R.mist }),
        ...bar('gather', 'rgather', { right: true }),
        ...bar('leave', 'rret', { right: true, ...(R.won ? { look: 'go' } : {}) }),
      ],
      ...(R.ex ? {} : { speeds: SET.bspeed || 1 }),
      ...(g
        ? {
            foe: {
              title: words(document.querySelector('#rinfo b').innerHTML),
              sub: words(document.querySelector('#rinfo small')?.innerHTML || ''),
              hp: g.hp,
              max: g.max,
              rows: [...document.querySelectorAll('#rinfo tr')].map(r =>
                [...r.children].map(d => d.textContent.trim()),
              ),
            },
          }
        : {}),
      ...(R.brief
        ? {
            brief: {
              title: t('raid.broke'),
              text: words(R.brief),
              hint: words(byId('rhint').innerHTML),
              button: t('raid.defend'),
            },
          }
        : {}),
    };
  };
  window.mapState = () => {
    const m = R.map,
      F = R.fog,
      bits = f => Array.from(f, x => (x ? '1' : '0')).join(''),
      r1 = n => Math.round(n * 10) / 10,
      xy = o => [r1(o.x), r1(o.y)];
    return {
      title: byId('rmapt').textContent || R.name || '',
      w: m.w,
      h: m.h,
      cols: F.cols,
      rows: F.rows,
      seen: bits(F.seen),
      vis: bits(F.vis),
      open: m.rooms && m.grid ? bits(m.grid) : '',
      divide: m.divide || 0,
      roads: [m.road, m.eastRoad].filter(x => x?.length).map(x => x.map(xy)),
      trees: (m.trees || []).slice(0, 400).map(o => [...xy(o), r1(o.s || 1)]),
      houses: (m.houses || []).map(o => [...xy(o), o.w, o.h, o.rot || 0]),
      doors: (m.doors || []).map(o => [...xy(o), !!o.vert]),
      chests: (m.chests || []).filter(c => !c.open).map(xy),
      places: (m.camps || []).filter(k => k.name).map(k => ({ name: k.name, x: k.x, y: k.y })),
      foes: R.gobs.filter(g => !g.dead && delveVis(g)).map(g => [...xy(g), !!g.boss]),
      units: R.units
        .filter(u => !u.dead)
        .map(u => ({ x: r1(u.x), y: r1(u.y), role: u.c.role, lead: u === R.lead })),
      ...(R.mist ? { far: howFar(R) } : {}),
      words: { woods: t('raid.map.woods'), frost: t('raid.map.frost') },
    };
  };
  window.badges = pics;
};
// Runs one of lookscreens' steps, then `after`.
const after = (name, fn) =>
  new Function(`${name ? `(${step(name)})();` : ''} return (${fn.toString()})();`);
module.exports = {
  battle: {
    page: 'battle',
    bare: true,
    state: new Function(`(${setUp.toString()})(); enterRoom('lodge'); (${step('battle')})();
      return battleState();`),
  },
  'battle, the potions': {
    page: 'battle',
    bare: true,
    state: after('battle, the potions', () => {
      const s = battleState();
      s.bar = [];
      return s;
    }),
  },
  'battle, a monster': {
    page: 'battle',
    bare: true,
    state: after('battle, a monster', () => {
      const s = battleState();
      // (what a busy fight shows: spells at work, ailments, a skill to use now, one short of mana)
      Object.assign(s.units[0], { good: badges(['haste', 'shield']), bad: badges(['poison']) });
      Object.assign(s.units[2], { good: badges(['heal-over-time']), cast: 0.4 });
      const [a, b, c] = s.wheel.skills;
      if (a) Object.assign(a, { now: true, off: false, wait: 0, say: '' });
      if (b) Object.assign(b, { dry: true, off: true, say: t('raid.needs', { n: 45 }) });
      if (c) Object.assign(c, { ripe: true });
      Object.assign(s.wheel, { dash: 'wait', full: 0.6 });
      return s;
    }),
  },
  'battle, the map': {
    page: 'battle',
    bare: true,
    state: after('battle, the map', () => ({ ...battleState(), map: mapState() })),
  },
  'battle, few skills': {
    page: 'battle',
    bare: true,
    state: () => {
      miniToggle(false);
      const s = battleState();
      Object.assign(s.wheel, {
        skills: s.wheel.skills.slice(0, 1),
        more: [],
        potion: null,
        potions: [],
      });
      return {
        ...s,
        lesson: t('open.lesson.walk'),
        near: { icon: '🚪', verb: t('near.open'), name: '' },
        bar: [
          { k: 'rest', t: t('raid.rest', { n: 24 }), mid: true },
          { k: 'leave', t: t('raid.leave'), look: 'go', right: true },
        ],
      };
    },
  },
  'battle, won': {
    page: 'battle',
    bare: true,
    over: 'told',
    state: after('result', () => [
      battleState(),
      {
        title: words(document.querySelector('#rres h2').innerHTML),
        text: words(document.querySelector('#rres p').innerHTML),
        button: t('raid.end.return'),
      },
    ]),
  },
  'defense, before it': {
    page: 'battle',
    bare: true,
    state: after('defense, before it', () => battleState()),
  },
  'defense under way': {
    page: 'battle',
    bare: true,
    state: () => {
      R.brief = '';
      raidSelect(R.units[0]);
      infoShow(R.gobs[0]);
      return battleState();
    },
  },
  mist: { page: 'battle', bare: true, state: after('mist', () => battleState()) },
  'mist, a find': {
    page: 'battle',
    bare: true,
    state: () => ({
      ...battleState(),
      job: { title: 'Sworn hunt', hint: 'Bring down the marked beast, west of here' },
      find: {
        kind: 'vein',
        title: 'A crystal vein',
        text: 'Crystals in the rock. Each blow rings far through the mist.',
        answers: [
          { k: 'a', label: 'Strike it: ◆ 20', sub: 'one blow brings nobody' },
          {
            k: 'b',
            label: 'Dig it all out: ◆ 60',
            sub: 'what hunts here will hear it',
            danger: true,
          },
        ],
        wait: 0.7,
        say: t('find.waits', { n: 2 }),
      },
    }),
  },
  'mist, a find put aside': {
    page: 'battle',
    bare: true,
    state: () => ({
      ...battleState(),
      again: true,
      job: { title: 'Sworn hunt', hint: 'Bring down the marked beast, west of here' },
    }),
  },
  'mist, the map': {
    page: 'battle',
    bare: true,
    state: () => {
      byId('rmapb').click();
      const s = { ...battleState(), map: mapState() };
      miniToggle(false);
      return s;
    },
  },
};
