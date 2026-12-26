// Rules of today's game that live in files made for the web page (rooms, who is out in town): play.js
// takes their text out of those files, unchanged, and runs them without the page. Nothing is copied by
// hand, so a change there is seen here.
const fs = require('fs'),
  path = require('path');
const JS = path.join(__dirname, '../../../js');
const plain = name =>
  fs
    .readFileSync(path.join(JS, name + '.js'), 'utf8')
    .replace(/^import [^;]*;$/gm, '')
    .replace(/^export (?=const|let|function)/gm, '');
/** From one piece of text to the next, or to the end of the file. */
function part(name, from, to = '') {
  const s = plain(name),
    a = s.indexOf(from),
    b = to ? s.indexOf(to, a) : s.length;
  if (a < 0 || b < 0) throw new Error(`js/${name}.js has changed: no "${a < 0 ? from : to}"`);
  return s.slice(a, b);
}
module.exports = () => `
  const UI = { get busy() { return RUN.busy; } },
    IN = {}, inPanel = () => {}, TW = {},
    folkDoor = (key, side = 0) => [String(key), side];
  ${plain('interiorroom')}
  ${plain('interiorwalk')}
  ${part('interiorbuild', 'const furnOwned', 'function buildHtml')}
  ${part('interiorbuild', 'function fitWhy')}
  ${part('townsfolk', 'const beside', '/** Sets someone already')}
  ${part('townsfolk', 'function folkPeople', '// A home')}
  const FOLK = { wander: 12 }, randomSpot = () => ['open'],
    // (Everyone is where they are going at once: only where that is, is asked.)
    folkBack = m => Object.assign(m, folkRole(m.c), { path: [], shift: null, home: undefined, stall: undefined,
      browsed: undefined, off: undefined }),
    ROWS = Array(20).fill([0, 0, 0, 1]), busy = () => false, blocked = () => false,
    at = (deg, r) => ['spot', deg, r],
    SBP = { list: ['fruit', 'cloth', 'herbs'].map(k => ({ pr: { n: k + ' stall', k }, door: ['stall'],
      box: { min: { x: 0, z: 0 }, max: { x: 0, z: 0 } } })) },
    send = (m, to, then = () => {}) => { m.path = []; m.to = to; then(true); };
  ${part('townsfolk', 'const HAUNTS', '// Where a place')}
  ${part('townsfolk', 'function homeward', '// Walks m along')}
  /** Where someone goes and what they do there, through these phases of the day. */
  const folkDay = (c, phases) => {
    const m = { c, x: 0, z: 0, path: [], wait: 0, ...folkRole(c) }, random = Math.random;
    Object.assign(TW, { t: 0, men: [m] });
    if (m.work) m.shift = null;
    Math.random = () => 0.5;
    try {
      return phases.map(phase => {
        TW.phase = phase;
        if (homeward(m)) return ['home', m.home.i, m.home.side, m.duty, m.pose];
        // (folkStep in js/townsfolk.js)
        if (m.r === 'wander' && m.phase !== phase)
          Object.assign(m, { stall: undefined, browsed: undefined, errand: false, phase });
        schedule(m);
        if (m.r === 'work' || m.r === 'post') return [...m.to, m.duty, m.pose || ''];
        if (phase === 'night' && m.errand && m.r === 'wander') return ['stay', m.duty, m.pose || ''];
        next(m);
        schedule(m);
        if (m.r === 'patrol') return [...(m.to[0] === 'spot' ? m.to : [m.to[0]]), m.duty];
        return m.errand ? [m.to[0], m.duty, m.pose || ''] : m.to;
      });
    } finally {
      Math.random = random;
    }
  };
  ${part('hero', 'const heroOf', '// Names that are spoken')}
  ${part('hero', 'const heroLostText', '// Called from draw')}
  const noChange = c => {
    ${part('invview', 'const away = () =>', 'UI.isel = null')} };
    UI.imsg = '';
    away();
    return UI.imsg;
  };
  // (Stonebridge's own six rows of homes: the list above is only for where people walk.)
  const looks = (ROWS => {
    ${part('square3dworks', 'const sigNow', '/** Keeps')}
    ${part('square3dworks', 'function homeFronts', 'const boarded')}
    ${part('square3dnight', 'function ruined', '// A painted')}
    return { built: () => sigNow().split(',').filter(Boolean), fronts: homeFronts, dark: () => [...ruined()] };
  })(a.rows);
  Object.assign(UI, { view: 'game', tab: 'town' });
  globalThis.lifted = { IN, TW, roomProps, roomPeople, iSpot, iBlocked, iPath, buildTap, buildAct, folkRole, folkPeople, folkDay, heroNews, noChange, looks };
`;
