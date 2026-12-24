// Trying a look for the menus before one is chosen (docs/proposals/MENU_LOOKS.md): only when the
// game runs from source (npm start), with ?look=iron, ?look=leather or ?look=ember in the address.
// The built game (npm run build) sets __DEV__ to false, so all of this is dropped from it, and its
// style sheets are not in index.html, so they are not built in either.
const LOOKS = ['iron', 'leather', 'ember'];

/** @param {string} name */
function wear(name) {
  document.documentElement.dataset.look = name;
  // The shared shapes, then the look's own colours and frames, after the game's own sheets.
  for (const file of ['frame', 'fight', name]) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `css/looks/${file}.css`;
    document.head.appendChild(link);
  }
}
// Written out in full here (as in js/dev.js) so the build can see it is never true.
if (typeof __DEV__ === 'undefined' || __DEV__) {
  const asked = new URLSearchParams(location.search).get('look');
  if (asked && LOOKS.includes(asked)) wear(asked);
}
