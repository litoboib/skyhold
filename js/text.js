// The game's wording, in one place: change a line here and it changes everywhere it is shown, and
// a translation would be one more table like this. t('key', { name: 'Aria' }) gives the line with
// each {name} filled in. Elements in index.html name their line with data-t (their text) or
// data-t-label (their aria-label), filled in by applyText() when the game starts.
// Most other wording lives with its data (buildings, gear, monsters, skills, ingredients).
const TEXT = {
  // ---------- the fairy's tips (tip() in js/ui.js) ----------
  'tip.fighting': 'Your champions are fighting. Watch their health bars.',
  'tip.welcome':
    'Welcome to Skyhold! Create your hero at the summoning chamber, and four champions answer their call. Up to {max} champions enter the portal together.',
  'tip.legend':
    '🔥 A legend answered your call! Emberlyn, the Cinder Bastion, joined your reserve. Meet her in the Units tab.',
  'tip.shortHanded':
    'Your champions are too few to fill a party, and gold is short. You can fight on short-handed, scrape together gold for summons, or found a new town from the summoning chamber.',
  'tip.smallParty':
    "Party 1 has {n} of {max} champions. You can still enter the portal, but it's harder short-handed. Add reserve champions from the Units tab, or summon new ones.",
  'tip.breakHeld':
    'Your champions held off the dungeon break. Clear the next level before the dungeon breaks again.',
  'tip.breakLost':
    'Oh no, monsters broke into town! Repair your damaged buildings and clear the next level before another break.',
  'tip.lost':
    'That was a tough fight. Upgrade the Forge or Barracks, or replay an easier level, then try again.',
  'tip.firstFloor':
    'Tap the dungeon portal on your island and step inside. No one knows what waits on the first floor.',
  'tip.hurry': 'Hurry! The dungeon breaks in {left}. Clear level {level} now.',
  'tip.wrecked':
    'Some buildings were wrecked and stopped working. Tap them on the map to repair them.',
  'tip.gatherersBack':
    'Your gatherers are back from the wilds. Open the Wildgate to see what they found.',
  'tip.hungry':
    'The lodge pantry is empty and residents are hungry. Build a farm and hire a farmer.',
  'tip.wildgate': 'The Wildgate is open! Send reserve champions to gather in the {zone}.',
  'tip.rooms': 'Your champions earned rooms in the lodge. Tap the lodge to move them in.',
  'tip.chef': 'Your lodge residents need a chef. Assign a reserve champion to the lodge kitchen.',
  'tip.build': 'You have enough loot to build or upgrade a {building}. Tap a plot on the island.',
  'tip.summon':
    'You have enough gold to summon another champion. Enhancers and sabotagers can turn a fight around.',
  'tip.firstBuild': 'Win battles for wood, stone and gold, then tap an empty plot to build.',
  'tip.keepSealed': 'Clear level {level} within {left} to keep the dungeon sealed.',

  // ---------- lobby and tabs (index.html) ----------
  'lobby.town': 'Town',
  'lobby.settings': 'Settings',
  'tab.lobby': '‹ Lobby',
  'tab.town': 'Town',
  'tab.units': 'Units',
  'tab.store': 'Store',

  // ---------- settings (index.html, js/audio.js) ----------
  'set.title': 'Settings',
  'set.close': 'Close settings',
  'set.master': 'Master volume',
  'set.music': 'Music',
  'set.sfx': 'Sound effects',
  'set.mute': 'Mute all sound',
  'set.anim': 'Animations',
  'set.3d': '3D view',
  'set.gfx': 'Graphics quality',
  'set.gfx.auto': 'Auto',
  'set.gfx.autoHere': 'Auto ({level} here)',
  'set.gfx.low': 'Low: fastest, no shadows',
  'set.gfx.medium': 'Medium',
  'set.gfx.high': 'High: sharpest',
  'set.text': 'Text size',
  'set.text.normal': 'Normal',
  'set.text.large': 'Large',
  'set.text.larger': 'Larger',
  'set.musicLater': 'Music will arrive in a later version.',
  'set.done': 'Done',

  // ---------- saves (js/core.js, js/main.js) ----------
  'save.newer':
    'This island was saved by a newer version of Skyhold. This copy will not save over it: open the newest version to keep playing.',
  'save.restored':
    'Your saved island was damaged, so it was brought back as it was when you last opened the game.',
  'save.broken':
    'Your saved island could not be read, so a new one was started. The old save was kept, untouched, in case it can be recovered.',

  // ---------- the crash screen (js/crash.js) ----------
  'crash.title': 'Something went wrong',
  'crash.what': 'Skyhold hit an error it did not expect. Your saved island is safe.',
  'crash.help':
    'Reloading usually fixes it. If it keeps happening, copy the report and send it along.',
  'crash.report': 'Crash report',
  'crash.copy': 'Copy report',
  'crash.copied': 'Copied',
  'crash.reload': 'Reload',
  'crash.keep': 'Keep playing anyway',

  // ---------- the 3D views ----------
  'load.3d': 'Loading 3D',
};
// A line of wording, with {name} parts filled in from vars. An unknown key shows as itself.
function t(key, vars) {
  const s = TEXT[key];
  if (s === undefined) return key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
// Fills in the page's own wording (data-t and data-t-label in index.html).
function applyText(root = document) {
  root.querySelectorAll('[data-t]').forEach(e => (e.textContent = t(e.dataset.t)));
  root
    .querySelectorAll('[data-t-label]')
    .forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
}
