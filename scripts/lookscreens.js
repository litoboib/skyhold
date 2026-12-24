// The screens that the menus' looks and drawn pictures are judged on (scripts/looks.js photographs
// them; tests/pictos.test.js measures them). Each is a function the page runs, with what it is
// given; they are shown in this order in one game, so a later one may count on an earlier one.
// `setup` first: a town with something of everything.

const setup = () => {
  while (S.champs.length + S.bench.length < 8) summonOne();
  townGain(4000);
  S.heroAsked = true;
  Object.assign(S.res, {
    wood: 120,
    stone: 80,
    food: 60,
    herbs: 24,
    ore: 12,
    essence: 40,
    potion: 3,
  });
  S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
  S.plots[1] = { k: 'farm', l: 1, hp: 70, w: [] };
  Object.assign(SET, { anim: false });
  save();
  draw();
};
/** @param {string} tab @param {object} more */
const at = (tab, more = {}) => [
  ([tab, more]) => {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    Object.assign(UI, { view: 'game', tab, msel: null, ugrid: true, utab: 'combat', ...more });
    draw();
  },
  [tab, more],
];
const map = (/** @type {string | number | null} */ msel) => [
  msel => {
    SET.town = 'map';
    Object.assign(UI, { view: 'game', tab: 'town', msel });
    draw();
  },
  msel,
];
const page = (/** @type {string} */ utab) => at('units', { ugrid: false, usel: 0, utab });

// The first sheet: where a player spends their time.
const MAIN = {
  town: at('town'),
  units: at('units'),
  champion: page('combat'),
  inventory: at('inv'),
  party: at('party'),
  store: at('store'),
  inn: at('lodge'),
  settings: [
    () => {
      UI.view = 'lobby'; // (where the gear is)
      draw();
      openSet(true);
    },
  ],
  question: [
    () => {
      openSet(false);
      Object.assign(UI, { view: 'game', tab: 'units', ugrid: true });
      draw();
      askDissolve([S.champs[1].name], () => {});
    },
  ],
};
// The rest: pages opened now and then, and the end of a battle.
const MORE = {
  skills: page('skills'),
  gear: page('gear'),
  social: page('social'),
  chamber: at('recruit'),
  guild: at('wild'),
  portal: map('portal'),
  smithy: map(0),
  free: map(3),
  townhall: map('guard'),
  defense: [
    () => {
      SET.town = 'walk';
      Object.assign(UI, { view: 'game', tab: 'def', msel: null, jail: false });
      draw();
    },
  ],
  jail: [
    () => {
      // One in jail, one out who works a debt off.
      const [, , , , , a, b] = allC();
      a.tax = { at: worldNow(), told: worldNow() - 864e5, hours: 1 };
      resident(a).coin = 400;
      taxHour(worldNow());
      if (a.jail) a.jail.at = worldNow() + 5.5 * 864e5;
      delete b.tax;
      b.owes = 90;
      Object.assign(UI, { tab: 'def', jail: true });
      draw();
    },
  ],
  tax: [
    () => {
      for (const c of allC().slice(1, 4)) {
        resident(c).coin = 0;
        c.tax = { at: worldNow() + 20 * 36e5 };
      }
      UI.jail = false;
      UI.tab = 'units';
      draw(); // (the question comes by itself a moment later)
    },
  ],
  ...Object.fromEntries(
    ['Gazette', 'Quests', 'Market', 'Heroes'].map(k => [
      'journal ' + k,
      [
        k => {
          for (const d of document.querySelectorAll('dialog[open]')) d.close();
          for (const c of allC()) delete c.tax; // (or the question comes back)
          byId('journal-open').click();
          qs(byId('journal'), `[data-j="tab"][data-value="${k}"]`).click();
        },
        k,
      ],
    ]),
  ),
  'room, furnishing': [
    () => {
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      enterRoom('lodge');
      byId('ibuild').click();
    },
  ],
  battle: [
    () => {
      byId('ileave').click();
      startDungeon(1);
      R.speed = 0;
      raidSelect(R.units[0]);
      raidHud();
    },
  ],
  'battle, a monster': [
    () => {
      infoShow(R.gobs.find(g => !g.dead));
      Object.assign(R.units[0], { hp: R.units[0].max * 0.6, mp: R.units[0].mmax * 0.45 });
      R.units[1].hp *= 0.35;
      raidHud();
    },
  ],
  'battle, the map': [
    () => {
      infoShow(null);
      byId('rmapb').click();
      raidHud();
    },
  ],
  result: [
    () => {
      miniToggle(false);
      R.won = true;
      raidFinish(true);
      raidHud(true);
    },
  ],
  'defense, before it': [
    () => {
      raidClose();
      S.breakQ = 1;
      startDefense();
      raidHud(true);
    },
  ],
  mist: [
    () => {
      S.breakQ = 0; // (the defense is dropped, not fought)
      raidClose();
      RUN.busy = false;
      S.res.food = 60;
      fight(1, {});
      R.speed = 0;
      raidSelect(R.units[0]);
      raidHud(true);
    },
  ],
  'mist, the pack': [
    () => {
      byId('rpack').click();
    },
  ],
  trip: [
    () => {
      byId('rpackx').click();
      tripLeave();
      openTrip();
    },
  ],
  'trip report': [
    () => {
      tripLook();
      raidFinish(true);
      raidClose();
      openTrip();
    },
  ],
};
module.exports = { setup, MAIN, MORE };
