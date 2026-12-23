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
    'economy.js',
    'gear.js',
    'icons.js',
    'ingredients.js',
    'life.js',
    'monsters.js',
    'packs.js',
    'skills.js',
    'stonebridgeplaces.js',
    'stonebridgesolids.js',
    'text.js',
  ],
  // What happens: the save, battles, the town, champions, items.
  rules: [
    'burial.js',
    'clock.js',
    'combat.js',
    'core.js',
    'deathnote.js',
    'defenses.js',
    'delve.js',
    'hooks.js',
    'hold.js',
    'inventory.js',
    'lodge.js',
    'market.js',
    'raid.js',
    'mist.js',
    'money.js',
    'pack.js',
    'portal.js',
    'wear.js',
    'contracts.js',
    'camping.js',
    'mistfoes.js',
    'mistpack.js',
    'mistrecovery.js',
    'trip.js',
    'tripmind.js',
    'raidfight.js',
    'raidorders.js',
    'raidskills.js',
    'relationships.js',
    'savecheck.js',
    'settings.js',
    'stonebridge.js',
    'tactics.js',
    'town.js',
    'units.js',
    'wander.js',
    'weather.js',
    'wildgate.js',
  ],
  // Data and rules files that still reach the screens, each with what is left to move out.
  // This list only ever shrinks.
  todo: {},
};
