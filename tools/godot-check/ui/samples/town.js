// The town's pages (js/townview.js and the others): the inn, the summoning hall, the guild, the jobs, the
// defenses, the jail, the houses; the journal, tax day and the trips. After samples/champions.js.
const { MAIN, MORE } = require('../../../../scripts/lookscreens.js');
const at = (step, fn, ...given) =>
  new Function(
    `(${step[0].toString()})(${JSON.stringify(step[1] ?? null)}); return (${fn.toString()})(...${JSON.stringify(given)});`,
  );
// One of the town's pages: what element `id` says; `foot`, what stays at the bottom.
const sheet = (id, foot, rail) => {
  const el = byId(id),
    f = foot ? el.querySelector(foot) : null;
  return {
    tab: rail || 'town',
    say: say(),
    parts: parts(el, foot || ''),
    ...(f ? { foot: parts(f) } : {}),
  };
};
const page = (step, ...given) => ({ page: 'sheet', state: at(step, sheet, ...given) });
const over = (name, step, fn, ...given) => ({
  page: 'units',
  over: name,
  state: at(step, `async (...x) => [behind(), await (${fn.toString()})(...x)]`, ...given),
});
const journal = () => {
  const el = byId('journal');
  return {
    head: wordsIn(el.querySelector('header small')),
    title: wordsIn(el.querySelector('header h2')),
    tabs: [...el.querySelectorAll('nav button')].map(tap),
    parts: parts(el.querySelector('main')),
  };
};
const book = k => over('journal', [MORE['journal Gazette'][0], k], journal);
const inn = [
  () => {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    Object.assign(UI, { view: 'game', tab: 'lodge', msel: null });
    draw();
  },
];
module.exports = {
  inn: page(MAIN.inn, 'lodge'),
  chamber: page(MORE.chamber, 'recruitv'),
  guild: page(MORE.guild, 'wild', '.guildgo'),
  smithy: page(
    [
      () => {
        S.plots[0].w = [S.bench[0].name];
        Object.assign(UI, { view: 'game', tab: 'work', wk: 0, msel: null, wsel: 1 });
        draw();
      },
    ],
    'work',
  ),
  brewing: page(
    [
      () => {
        S.plots[0].w = [];
        UI.wsel = null;
        S.plots[2] = { k: 'apoth', l: 2, hp: 140, w: [S.bench[0].name] };
        Object.assign(UI, {
          view: 'game',
          tab: 'work',
          wk: 2,
          msel: null,
          brew: 'tonic',
          brewN: 2,
        });
        draw();
      },
    ],
    'work',
  ),
  'brewing, under way': page(
    [
      () => {
        brewStart(S.plots[2], 'tonic', 2);
        brewHour(S.plots[2], 5);
        draw();
      },
    ],
    'work',
  ),
  defense: page(
    [
      () => {
        S.plots[2] = null;
        S.def.guards = [{ n: S.bench[1].name, pat: false }];
        Object.assign(UI, { view: 'game', tab: 'def', msel: null, jail: false, dsel: 1 });
        draw();
      },
    ],
    'def',
  ),
  jail: page(
    [
      () => {
        S.def.guards = [];
        UI.dsel = null;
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
    'def',
  ),
  synthesis: page(
    [
      () => {
        UI.jail = false;
        Object.assign(UI, { tab: 'synth', syF: [S.bench[0].name] });
        draw();
      },
    ],
    'synth',
  ),
  tax: over('notice', MORE.tax, async () => {
    const el = byId('taxdlg');
    for (let i = 0; i < 60 && !el.open; i++) await new Promise(r => setTimeout(r, 100));
    return {
      title: wordsIn(el.querySelector('h2')),
      side: wordsIn(el.querySelector('header span')),
      parts: parts(el.querySelector('main')),
      foot: [...el.querySelectorAll('footer button')].map(tap),
    };
  }),
  journal: book('Gazette'),
  'journal, quests': book('Quests'),
  'journal, bonds': book('Bonds'),
  'journal, market': book('Market'),
  'journal, the square': book('Square'),
  'journal, heroes': book('Heroes'),
};
