// Signals from the game's rules to whatever shows them. A rule never calls a screen, a sound or
// a 3D view itself: it sends a signal by name (emit), and the screens listen (on). So the rules
// can be lifted out whole into another engine (docs/PORTING.md), where these become Godot
// signals or C# events, and a test can run the rules with nothing listening.
//
// The signals:
//   'save:warning', reason  show a storage warning, or clear it when reason is null
//   'save:done'           the town is saved (js/deathnote.js)
//   'death:unsaved', names  the phone cannot write down who fell: the fight waits ('' when it has)
//   'redraw'              the save changed: redraw the open screen
//   'sound', key          play a sound ('win', 'lose', 'tap', ...)
//   'raid:hud', full      a battle's numbers changed: refresh its buttons and bars
//   'raid:open'           a battle (or dungeon) begins: show its screen
//   'raid:close'          it is over: take its screen and 3D view down
//   'fx', kind, ...args   a flourish in a battle ('hit', 'lunge', 'burst', 'slam',
//                         'shake'; js/fx.js, js/hitfx.js)
//   'mist:step'           one step of a trip into the Mist is over (js/mistrecovery.js saves it)
//   'trip:home'           a trip into the Mist has ended (its report is S.tripReport)
//   'trip:answered'       the player has answered what the party asked (js/findsview.js)
/** @type {Record<string, Function[]>} */
const L = {};
// Listen for signal name.
/** @param {string} name @param {Function} fn */
export function on(name, fn) {
  (L[name] || (L[name] = [])).push(fn);
}
// Signals about how a battle looks and sounds. A trip into the Mist that runs while the player is
// elsewhere sends none of them (hush).
const SHOW = new Set(['sound', 'fx', 'raid:hud', 'raid:open', 'raid:close']);
let quiet = false;
// Runs fn with a battle's looks and sounds held back.
/** @param {() => void} fn */
export function hush(fn) {
  const was = quiet;
  quiet = true;
  try {
    fn();
  } finally {
    quiet = was;
  }
}
// Send signal name to everyone listening (nobody may be).
/** @param {string} name @param {...any} args */
export function emit(name, ...args) {
  if (quiet && SHOW.has(name)) return;
  (L[name] || []).forEach(fn => fn(...args));
}
