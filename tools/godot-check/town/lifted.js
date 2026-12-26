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
  const FOLK = { wander: 12 }, randomSpot = () => [0, 0], folkBack = () => {};
  globalThis.lifted = { IN, TW, roomProps, roomPeople, iSpot, iBlocked, iPath, buildTap, buildAct, folkRole, folkPeople };
`;
