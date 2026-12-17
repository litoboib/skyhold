// The game's wording, in one place: change a line here and it changes everywhere it is shown, and
// a translation would be one more table like this. t('key', { name: 'Aria' }) gives the line with
// each {name} filled in. Elements in index.html name their line with data-t (their text) or
// data-t-label (their aria-label), filled in by applyText() when the game starts.
// Names and descriptions still live with their data (buildings, gear, monsters, skills, zones).
export const TEXT = {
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
  'set.version': 'Version {v}',
  'set.done': 'Done',
  'set.errors': 'Saved error reports',
  'set.errors.copy': 'Copy reports',
  'set.errors.clear': 'Clear',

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

  // ---------- the island map and its building panels (js/map.js) ----------
  'map.plot': '{name}, level {lv}',
  'map.empty': 'Empty plot. Build here',
  'map.wrecked': '💥 Wrecked',
  'map.lv': 'Lv {lv}',
  'map.chamber': 'Summoning chamber',
  'map.synth': 'Unit synthesizer',
  'map.portal': 'Dungeon portal',
  'map.lodge': 'Champion lodge',
  'map.wild': 'Wildgate',
  'map.guard': 'Guardhouse',
  'bar.break': 'Break in {left}',
  'bar.tapPlot': 'Tap a plot to build.',
  'bar.walk': '🚶 Back to the streets',
  'panel.details': 'Details',
  'panel.close': 'Close',
  'mats.repair': 'Repair cost',
  'mats.need': 'Required materials',
  'mats.attempt': 'Cost per attempt',
  'bld.chamber': 'Summoning chamber',
  'bld.chamber.first':
    'Create your hero, and four champions answer their call. The party always includes a tank, a healer and a damage dealer.',
  'bld.chamber.hero': '👑 Create your hero',
  'bld.chamber.summon':
    'Call another champion. Any role can appear. New champions wait in your reserve.',
  'bld.chamber.legend': 'Featured legend: Emberlyn, the Cinder Bastion (6★, very rare).',
  'bld.chamber.odds': 'Odds:',
  'bld.chamber.reserve': 'Reserve {n}/10',
  'bld.chamber.full': 'Reserve full',
  'bld.chamber.call': 'Summon a champion',
  'bld.chamber.short':
    '⚠️ Too few champions to fill a party, and not enough gold to summon the rest. You can still fight short-handed, wait for wanderers and patrols to turn up gold, or let this town go.',
  'bld.chamber.abandon': 'Tap again: abandon this town',
  'bld.chamber.found': '🏚️ Found a new town',
  'bld.guard': 'Guardhouse',
  'bld.guard.about': 'Post guards and build walls to protect the island from dungeon breaks.',
  'bld.guard.state':
    'Guards: {n}/{max}, {patrol} on patrol<br>Walls: Lv {wall}<br>Break damage: −{cut}%',
  'bld.guard.open': 'Open defenses',
  'bld.enter': '🚪 Enter',
  'bld.wild': 'Wildgate',
  'bld.wild.open': 'Open now: {zone}. Closes in {left}.',
  'bld.wild.closed': 'Closed. Next opening: {zone} in {left}.',
  'bld.wild.out': 'Gatherers out: back in {left}.',
  'bld.wild.button': 'Open Wildgate',
  'bld.lodge': 'Champion lodge · Lv {lv}',
  'bld.lodge.about': 'Home for champions who have proven themselves in the dungeon.',
  'bld.lodge.state': 'Rooms filled: {rooms}/{max}<br>Chefs: {chefs}/{lv}<br>Menu: {menu}',
  'bld.lodge.relax': '🛋️ Relaxing here: {who}',
  'bld.lodge.nobody': 'nobody right now',
  'bld.lodge.open': 'Open lodge',
  'bld.lodge.wrecked': '<b>Wrecked:</b> residents have no beds and the kitchen is closed.',
  'bld.repair': 'Repair',
  'bld.synth': 'Unit synthesizer',
  'bld.synth.about': 'Dissolve spare champions into star essence.',
  'bld.synth.reserve': 'Reserve champions: {n}',
  'bld.synth.open': 'Open synthesizer',
  'bld.portal': 'Dungeon portal',
  'bld.plot': '{name} · Lv {lv}',
  'bld.max': 'Fully upgraded.',
  'bld.upgrade': 'Upgrade to Lv {lv}',
  'bld.workers': 'Workers: {n}/{max}',
  'bld.manage': 'Manage workers',
  'bld.grieving': 'Grieving now: {n}',
  'bld.remembered': 'Remembered: {names}',
  'bld.wrecked': '<b>Wrecked:</b> no bonuses or production until it is repaired.',
  'bld.repairFirst': 'Repair it before upgrading.',
  'bld.build': 'Build',
  'portal.short':
    '<b>Party 1 has {n} of {max} champions:</b> you can go in short-handed, but every empty spot makes it harder.',
  'portal.noHero': 'Create your hero and call your champions before you enter.',
  'portal.empty': 'Party 1 is empty. Add champions from the Units tab.',
  'portal.raid':
    'Level {level} of 100: 🏚️ The goblin-held town. A goblin warband holds the ruined town beyond the portal, {n} districts deep with their warchief at the town hall. Free it district by district. Fallen champions never return.',
  'portal.unknown':
    'Level {level} of 100: ❔ Unknown. No scout has returned from this floor. Its monsters, their numbers and any bosses are a mystery until your first attempt.',
  'portal.level': 'Level {level} of 100: {n} {foes} block the way. Fallen champions never return.',
  'portal.bottleneck': '<b>⚠️ Bottleneck:</b> stronger, armored foes. +50% loot.',
  'portal.prev': 'Previous level',
  'portal.next': 'Next level',
  'portal.levelN': 'Level {level}',
  'portal.claimed': '✓ First-clear relic claimed. Repeat runs still bring back materials.',
  'portal.reward': 'First-clear reward: {relic}',
  'portal.unknownRelic': '❔ an unknown relic',
  'portal.cap': 'This party can go up to level {level}: {name} has {done}.',
  'portal.cleared': 'cleared level {level}',
  'portal.none': 'not cleared any levels yet',
  'portal.growth': 'Champions gain a level each time they win on their next uncleared level.',
  'portal.breaks': 'Dungeon breaks in {left}',
  'portal.busy': 'Champions are fighting',
  'portal.liberate': '🏚️ Liberate the town',
  'portal.enterUnknown': 'Enter the unknown',
  'portal.breakthrough': 'Attempt breakthrough',
  'portal.enter': 'Enter portal',
  'wx.night': 'It is nighttime.',
  'wx.today': 'Today’s forecast',
  'wx.now': '(now)',
  'wx.about': 'The weather follows a 24-hour schedule that changes with the season.',
  'wx.forecast': 'Weather forecast',

  // ---------- the Wildgate (js/wildgate.js) ----------
  'wild.mats': 'Seasonal materials',
  'wild.undiscovered': 'Undiscovered',
  'wild.matsAbout':
    'Rare materials found only in each season’s terrain. They’re saved for special crafting later.',
  'wild.pantry': 'Pantry',
  'wild.lucky': 'Lucky find: a rich patch doubled their {what}!',
  'wild.shrine': 'They found a hidden shrine and came back with renewed courage.',
  'wild.traveler': 'They met a lost traveler, {name}, who joined your reserve.',
  'wild.back': '{team} returned from {zone} with {haul}.',
  'wild.ingredients': 'Ingredients: {list}.',
  'wild.title': '🌲 Wildgate',
  'wild.backToTown': '‹ Back to town',
  'wild.about':
    'Safe expeditions into the wilds around the dungeon. No one gets hurt out here. The gate opens every {every} hours for {open} hours, and each opening leads to a different area.',
  'wild.closed': 'Gate closed',
  'wild.openNow': 'Open now, closes in {left}. {about} Rare find: {rare}.',
  'wild.next': 'Next opening: {zone} in {left}.',
  'wild.season':
    '{season} season · {next} arrives in {left}. Each season brings its own terrain and rare materials.',
  'wild.out': 'Expedition in progress',
  'wild.gatheringMany': '{team} are gathering in the {zone}.',
  'wild.gatheringOne': '{team} is gathering in the {zone}.',
  'wild.backIn': 'Back in {left}.',
  'wild.comeBack': 'Come back when the gate opens to send a gathering team.',
  'wild.team': '1. Gathering team (up to 3)',
  'wild.noneFree': 'No free reserve champions. Party members, chefs and workers can’t go.',
  'wild.howLong': '2. How long',
  'wild.hour': '{n} hour',
  'wild.hours': '{n} hours',
  'wild.untilClose': 'Until it closes ({left})',
  'wild.haul': 'Expected haul',
  'wild.pick': 'Pick at least one champion.',
  'wild.send': 'Send expedition',
  'wild.skills': 'Gatherers build {skills} skills as they go, and each class has natural talents.',

  // ---------- the Units tab, the synthesizer and promotions (js/units.js) ----------
  'units.tab.combat': 'Combat',
  'units.tab.social': 'Social',
  'units.tab.skills': 'Skills',
  'units.tab.gear': 'Gear',
  'units.tab.skins': 'Skins',
  'units.party': 'Party 1 · main party',
  'units.empty': 'Empty',
  'units.reserve': 'Reserve',
  'units.noReserve': 'No reserve champions yet. Summon more from the Town tab.',
  'units.splash': '{name} splash art',
  'units.yourHero': 'Your hero',
  'units.cancelSwap': 'Cancel swap',
  'units.add': 'Add to Party 1',
  'units.swapIn': 'Swap into Party 1',
  'units.swapOut': 'Swap out of Party 1',
  'units.tapReserve': 'Now tap a reserve champion.',
  'units.tapParty': 'Now tap a party champion.',
  'units.statsNote': 'Stats include Forge, Barracks and gear bonuses.',
  'units.fallen': 'Fallen champions',
  'units.codex': '📜 Legends codex',
  'skin.on': 'Equipped',
  'skin.tap': 'Tap to equip',
  'skin.default': 'Default',
  'skin.more': 'Get more skins',
  'skin.store': 'Open the store',
  'skills.path': '{el} path',
  'skills.mana': '{n} mana',
  'skills.unlocks': 'Unlocks at Lv {lv}',
  'skills.combat': 'Combat skills',
  'skills.healing': 'Healing spells',
  'skills.radius': 'radius {n}',
  'skills.reach': 'reach {n}',
  'skills.gathering': 'Gathering',
  'skills.gatherAbout':
    'Trained on Wildgate expeditions, about a level per 6 hours gathered. Higher levels bring back more.',
  'skills.crafts': 'Crafts and duties',
  'skills.craftAbout':
    'Trained on the job: a level per 24 hours worked, up to level 10. Current job: {job}.',
  'synth.about':
    'Dissolve spare champions into ✨ star essence. Higher stars, better tiers and deeper climbs give more. Star essence will be used to promote champions in a later update.',
  'synth.have': 'You have {n} star essence.',
  'synth.pick': 'Champions to dissolve',
  'synth.only': 'Only reserve champions can be dissolved. Summon more from the summoning chamber.',
  'synth.gain': 'Essence gained: ✨ {n}',
  'synth.confirmMany': 'Tap again to dissolve {n} champions',
  'synth.confirmOne': 'Tap again to dissolve {n} champion',
  'synth.go': 'Synthesize',
  'synth.gone': 'Dissolved champions are gone for good. Their gear moves to your stash.',
  'promo.max': 'This champion is at the highest star tier.',
  'promo.needs':
    '{from}★ → {to}★. Needs dungeon level {level} cleared by {name} ({now}). A promoted champion gains half the stat boost a summoned {to}★ has.',
  'promo.done': '✓ done',
  'promo.now': 'now {level}',
  'promo.chances':
    'Chances: ✨ {ok}% success · {fail}% failure (cost lost) · 💀 {death}% the champion dies',
  'promo.confirm': "Tap again: risk {name}'s life",
  'promo.go': 'Attempt promotion',
  'promo.died':
    '💀 The promotion rite overwhelmed {name}. They did not survive. Their gear was moved to your stash.',
  'promo.failed': 'The rite failed. {name} stays {star}★, and the materials are spent.',
  'lost.title': 'The town has fallen',
  'lost.one':
    'Your last champion is gone, and there is not enough gold to call another. {n} champion died for this town, which reached dungeon level {level}.',
  'lost.many':
    'Your last champion is gone, and there is not enough gold to call another. {n} champions died for this town, which reached dungeon level {level}.',
  'lost.past': 'Towns before this one: {n}. Deepest level ever reached: {deepest}.',
  'lost.found': 'Found a new town',

  // ---------- spoken descriptions of the canvas views (js/keys.js) ----------
  'say.town': 'Town streets. You are walking as {name}.',
  'say.inside': 'Inside the {place}.',
  'say.near': 'Nearby: {names}.',
  'say.alone': 'Nobody is close by.',
  'say.keys':
    'Arrow keys or WASD walk, Enter goes to who or what is nearest, Escape closes its panel.',
  'say.battle':
    'Battle. {up} of {n} champions standing, {foes} monsters in sight. {sel} Keys 1 to 5 pick a champion, the arrow keys move them, Escape lets go.',
  'say.selected': '{name} is selected.',
  'say.noneSelected': 'No champion is selected.',

  // ---------- making a hero (js/hero.js) ----------
  'hero.yours': 'Your hero',
  'hero.create': 'Create your hero',
  'hero.introNew':
    'Every town is founded by someone. Your hero is the champion you walk as in town and the one who leads the party underground. Four champions will answer their call.',
  'hero.introJoin':
    'Your town has no hero yet. Your hero is the champion you walk as in town and the one who leads the party underground.',
  'hero.falls': 'A hero who falls is gone for good: your champions carry on without them.',
  'hero.name': 'Name',
  'hero.random': 'Random name',
  'hero.role': 'Role',
  'hero.role.tank': 'Stands in front and draws the monsters onto themselves.',
  'hero.role.healer': 'Keeps the party alive with heals.',
  'hero.role.damage': 'Brings the monsters down. Choose how they fight below.',
  'hero.role.enhancer': 'Strengthens the whole party with a support skill.',
  'hero.role.sabotager': 'Weakens the monsters with a curse.',
  'hero.class': 'Class',
  'hero.classNote': 'How your hero fights.',
  'hero.element': 'Element',
  'hero.elementNote': 'Their spells follow this element as they grow.',
  'hero.skill': 'Skill',
  'hero.skillNote': 'Their gift to the party.',
  'hero.pers': 'Personality',
  'hero.persNote': 'It shapes how they get along with others.',
  'hero.crest': 'Crest',
  'hero.colour': 'Colour',
  'hero.starts': 'Your hero starts at {star}★ with above-average potential.',
  'hero.found': 'Found the town',
  'hero.raise': 'Raise this hero',
  'hero.later': 'Not now',
  'hero.why.name': 'Give your hero a name.',
  'hero.why.long': 'Keep the name to {max} letters.',
  'hero.why.letters': 'Use letters only (a space or hyphen between words is fine).',
  'hero.why.taken': 'There is already a champion called {name}.',
  'hero.why.class': 'Choose a fighting class.',
  'hero.why.element': 'Choose an element.',
  'hero.why.skill': 'Choose a skill.',
  'hero.why.full': 'Your party and reserve are full. Make room first.',

  // ---------- the town streets (js/townwalk.js) ----------
  'walk.start':
    'You walk the streets as <b>{name}</b>. Tap the ground to walk, a building or a champion to go to them.',
  'walk.why.wander': 'Strolling the streets.',
  'walk.why.work': 'Taking a break outside work.',
  'walk.why.post': 'On watch at the gate.',
  'walk.with': '{rel} with {name}.',
  'walk.chat': '💬 Chat',
  'walk.as': '🚶 Walk as {name}',
  'walk.empty': '<b>Empty plot</b><br>Room for a new building.',
  'walk.emptyName': 'Empty plot',
  'walk.buildHere': '🔨 Build here',
  'walk.portal':
    '<b>🌀 Dungeon portal</b><br>Level {level} is the deepest you can reach. Monsters break out if it is not cleared in time: <b>{left}</b>.',
  'walk.chooseLevel': 'Choose a level',
  'walk.wrecked': '<b>{name}</b> · wrecked<br>No one can go in until it is repaired.',
  'walk.repair': 'Repair',
  'walk.workers': 'Manage workers',
  'walk.lodge': 'Open lodge',
  'walk.defenses': 'Open defenses',
  'walk.lv': 'Lv {l}',
  'walk.enter': '🚪 Enter',
  'walk.details': 'Details',
  'walk.youAre': 'You are now <b>{name}</b>.',
  'walk.clash': 'They don’t get along.',
  'walk.closer': 'They feel a little closer.',
  'walk.pick': 'Walk as',

  // ---------- the 3D views ----------
  'load.3d': 'Loading 3D',
};
// A line of wording, with {name} parts filled in from vars. An unknown key shows as itself.
export function t(key, vars) {
  const s = TEXT[key];
  if (s === undefined) return key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
// Fills in the page's own wording (data-t and data-t-label in index.html).
export function applyText(root = document) {
  root.querySelectorAll('[data-t]').forEach(e => (e.textContent = t(e.dataset.t)));
  root
    .querySelectorAll('[data-t-label]')
    .forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
}
