// How a case's pages draw the 3D. Without a graphics chip, drawing takes most of a run's time, so
// only cases that need the full picture have it. What a case checks stays the same.
//   FULL   these judge the picture, its speed or memory, or the graphics settings: as players see it.
//   FLAT   these only check panels, rules and saved games, and never visit the 3D town, a room or a
//          battle's 3D view: 3D is off, as in Settings (the town's map, battles drawn flat). A case
//          here that needs 3D fails, waiting for it: then its file does not belong in this list.
//   any other file (a new one too) draws at Low: the same 3D, places, figures and taps, with no
//          shadows and one pixel for each of the page's.
// On the built file (TEST_DIST, half of GitHub's machines) every case draws in full, so before a
// merge each has also run as players see it.
const { AsyncLocalStorage } = require('async_hooks');
const FULL = [
  'app.test.js', // the built app, as players get it
  'atelier.test.js', // how a champion looks
  'budget.test.js', // speed and draw calls
  'elf.test.js', // how a champion looks
  'fallback.test.js', // what happens when the picture fails
  'homelights.test.js', // light at night
  'memory.test.js', // graphics memory
  'night.test.js', // light at night
  'packs.test.js', // the models themselves
  'pictures.test.js', // the picture, pixel by pixel
  'ready.test.js', // which shaders the picture needs
  'shade.test.js', // shadows, dot by dot
  'streetlabels.test.js', // what is drawn over the street
  'view3d.test.js', // the 3D views and the graphics settings
];
const FLAT = [
  'clock.test.js',
  'commands.test.js',
  'contracts.test.js',
  'decisions.test.js',
  'dev.test.js',
  'district.test.js',
  'doubletap.test.js',
  'faces.test.js',
  'gear.test.js',
  'inn.test.js',
  'many.test.js',
  'mapguide.test.js',
  'onlyone.test.js',
  'memories.test.js',
  'mistcamp.test.js',
  'mistreturn.test.js',
  'modes.test.js',
  'money.test.js',
  'node.test.js',
  'pack.test.js',
  'rooms.test.js',
  'recovery.test.js',
  'rules.test.js',
  'stickhold.test.js',
  'tactics.test.js',
  'tax.test.js',
  'townmonth.test.js',
  'trip.test.js',
  'units.test.js',
  'wheelpreview.test.js',
];
/** @type {AsyncLocalStorage<string>} */
const file = new AsyncLocalStorage();

module.exports = {
  /** Runs a case of file f; the pages it opens know which file they are for. */
  during: (f, fn) => file.run(f, fn),
  // For the page opened now: 'full', 'low' or 'flat'. (Outside a run, as in scripts/: full. The
  // rules, on the built file, have no screens to look at.)
  level() {
    const f = file.getStore();
    if (!f || FULL.includes(f)) return 'full';
    if (f.startsWith('rules/')) return 'flat';
    if (process.env.TEST_DIST) return 'full';
    return FLAT.includes(f) ? 'flat' : 'low';
  },
  // Runs in the page, before the game: once the game's files have run, and before any 3D starts.
  // Low is the game's own step down for slow phones. Neither replaces what a case has set itself.
  set: level =>
    addEventListener('DOMContentLoaded', () => {
      if (typeof UI !== 'object') return; // the game did not start (a crash test)
      if (level === 'flat') SET.t3d ??= false;
      else {
        UI.gfxDown = 2;
        gfxApply();
      }
    }),
};
