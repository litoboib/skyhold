// The game's files in three layers (docs/PORTING.md). Data and rules are plain logic: they never
// touch the page, sounds or 3D, so they can move to another engine as one piece, and a test can
// run them without a browser. Everything else in js/ shows the game (screens, 3D, sound, input).
// eslint.config.js holds data and rules files to that.
module.exports = {
  // The one file the rules use to reach the device (storage, test switches).
  platform: ['platform.js'],
  // Tables of numbers, names and wording.
  data: [
    'buildings.js',
    'champions.js',
    'dungeons.js',
    'gear.js',
    'icons.js',
    'ingredients.js',
    'life.js',
    'monsters.js',
    'skills.js',
    'text.js',
  ],
  // What happens: the save, battles, the town, champions, items.
  rules: [
    'combat.js',
    'core.js',
    'defenses.js',
    'delve.js',
    'hooks.js',
    'inventory.js',
    'lodge.js',
    'raid.js',
    'raidfight.js',
    'raidorders.js',
    'raidskills.js',
    'relationships.js',
    'settings.js',
    'town.js',
    'units.js',
    'wander.js',
    'weather.js',
    'wildgate.js',
  ],
  // Data and rules files that still reach the screens, each with what is left to move out.
  // This list only ever shrinks.
  todo: {
    'combat.js': 'relic and fight-report lines are built as HTML; reads UI.busy',
    'defenses.js': 'reads UI.busy',
    'inventory.js': 'the bag and stash screens (HTML, UI selection) live here',
    'lodge.js': 'the upgrade card is HTML; uses wishes from interior.js and matsHtml from map.js',
    'relationships.js': 'bond lines are built as HTML with champion icons (unitsview.js)',
    'units.js': 'the "all lost" screen; synthesis and promotion read and write UI',
    'wander.js': 'moves walker figures on the island page; HTML lines; reads UI',
    'wildgate.js': 'expedition log lines are HTML; reads UI selections',
  },
};
