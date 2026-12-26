// The start screen, Settings and the question before something that cannot be undone.
const lobby = () => {
  UI.view = 'lobby';
  draw();
  window.lobbyState = () => ({
    res: { wood: S.res.wood, stone: S.res.stone, crystals: townMoney(), people: S.pop },
    weather: wxNow().w.e + ' ' + wxNow().w.n,
    break: S.started && S.clearedAt ? t('lobby.breakIn', { left: left() }) : t('lobby.begin'),
    say: byId('lsay').textContent,
    journal: !!S.started,
    dot: !byId('ldot').hidden,
  });
  return lobbyState();
};
module.exports = {
  'lobby first': {
    page: 'lobby',
    state: () => ({
      res: { wood: 0, stone: 0, crystals: 0, people: 10 },
      weather: '☀️ Clear',
      break: t('lobby.begin'),
      say: t('tip.welcome'),
    }),
  },
  lobby: { page: 'lobby', state: lobby },
  'lobby, a new version': {
    page: 'lobby',
    state: () => ({ ...lobbyState(), update: true }),
  },
  settings: {
    page: 'lobby',
    over: 'settings',
    state: () => [
      lobbyState(),
      { set: { ...SET, ts: SET.ts || 1 }, gfxHere: 'Medium', version: buildName(), errors: 2 },
    ],
  },
  question: {
    page: 'lobby',
    over: 'ask',
    state: () => {
      askDissolve([S.champs[1].name], () => {});
      const d = byId('ask'),
        of = s => words(d.querySelector(s).innerHTML);
      const got = {
        title: of('h2'),
        text: of('p'),
        yes: of('[data-ask=yes]'),
        no: of('[data-ask=no]'),
      };
      d.close();
      return [lobbyState(), got];
    },
  },
};
