# Skyhold

A phone-friendly fantasy game: summon champions, fight through 100 dungeon levels, and build up the walled town of Stonebridge.

## Play / preview

**Easiest:** open the built `dist/skyhold.html` (or the shared artifact) in a browser. It is one
file and opens straight from disk.

**While working on the code**, run the local server (needs [Node.js](https://nodejs.org), no
packages to install). The game's code is split into modules, and browsers load modules only from a
server, so `index.html` opened by double-click shows a note pointing here instead of the game:

```bash
npm start
```

Then open http://localhost:8080. Set `PORT` to use a different port.

**Developer panel:** open http://localhost:8080/?dev for a small 🛠 panel in the corner with test
shortcuts: add resources, summon, win the current battle, unlock the next level, start a dungeon
break, and the 3D draw-call count. It exists only when running from source; the built game leaves
it out completely (`js/dev.js`, `tests/dev.test.js`).

**How the menus look:** iron and gold, in `css/looks/` (`frame.css` says which parts are a plate, a
slab or a button, `fight.css` does the same for a fight, `iron.css` holds the colours). The wording in
`js/text.js` has emoji; `js/pictos.js` covers each with our own drawing from `js/pictoart.js` and
`js/pictothings.js` and `js/pictobeasts.js` (`js/pictomap.js` says which stands for which), and
`css/looks/pictos.css` says where the ground is pale. An emoji new to the game needs a drawing:
`tests/pictos.test.js` names those without one. See `docs/proposals/MENU_LOOKS.md`.

**Single-file version:** to get one self-contained HTML file (like the original `skyhold.html`) for sharing or hosting:

```bash
npm run build
```

This writes `dist/skyhold.html` with all CSS, JavaScript and images inlined.

### Install as an app

`npm run build` also writes `dist/app/`: the same game as an app players can add to their phone's
home screen, which then opens full screen and plays with no connection. Put everything in that
folder on any website with https (free hosts such as Netlify or Cloudflare Pages work), open it on
the phone, and choose **Add to Home Screen** (Safari's Share menu, or Chrome's menu). Updates reach
players by themselves the next time they open it online. A game left open asks the website as well,
each time the player comes back to it and every half hour, and downloads a new version in the
background. The start screen then says **New version ready** (a dot on the **‹ Lobby** tab leads
there) and restarts with a tap: never by itself, and never during a battle or a trip into the Mist (`js/newest.js`).

The repository does this itself: `.github/workflows/site.yml` builds the game and puts `dist/app`
on GitHub Pages each time main changes, at https://litoboib.github.io/skyhold/. It needs the
repository to be public (Pages is free for public ones) and Settings → Pages → Source set to
**GitHub Actions**.

`scripts/sw.js` is the offline helper, and `assets/icon.svg` is the icon (redraw the PNGs from it
if it changes). Try it locally with `npm run build && npm start`, then open
http://localhost:8080/dist/app/.

**What the app loads, in this order** (so a slow connection waits as little as it can): the page,
which is the start screen and the game; the packed 3D art (`art.<hash>.js`, nearly half of what the
page used to be; an update downloads it only when it changed); your champions' own models; the
town's models, six at a time, the nearest to your champion first (`js/square3dbuild.js`), already
from the start screen; and last, on a first visit, the offline helper, which keeps what is there.
The town's loading screen waits only for the models that can be seen as the town opens
(`SQV.near`); those further off take the places of their grey shapes as they come.

## Code formatting

The code is formatted with [Prettier](https://prettier.io) (settings in `.prettierrc.json`). Install it once, then reformat after editing:

```bash
npm install
```

```bash
npm run format
```

ESLint checks the code for mistakes Prettier does not look at: a name that does not exist (a
misspelled function or table, or a name used without importing it), an import or variable that is
never used, a repeated key:

```bash
npm run lint
```

The type check reads the same JavaScript (nothing is rewritten) and reports what ESLint cannot
see: a misspelled field (`GRADE.rare.coll`, it suggests `col`), a wrong value in a table (a
monster that shoots `'arow'`), a function called with the wrong number of arguments. The shapes of
the main tables (gear, grades, monsters, ingredients) are described in `types/data.d.ts`; add a
field there when you add one to a table. The 3D views are checked too: every three.js call against
three's own descriptions (`@types/three`, matching the bundled r170), and the views' state objects
(the town's `T3`, a dungeon's `D3`, a room's `I3`) against `types/view3d.d.ts`; add a field there
when you add one to a view. The save (`S`) and its champions, buildings, items and
lodge are described in `types/save.d.ts`, so a misspelled save field (`S.champz`, `c.nmae`) fails
the check; functions that take a champion say so with `/** @param {Champion} c */`. Add a field
there when you add one to the save.

```bash
npm run types
```

`npm run format:check` reports files that need formatting without changing them. Many editors (VS Code with the Prettier extension, for example) can also format on save using the same settings.

`npm install` also turns on a quick check before every commit (`.githooks/pre-commit`): lint,
types and formatting, a few seconds in all. A commit that fails them stops with the reason; fix it
and commit again (`git commit --no-verify` skips it once).

## Version

Settings and crash reports show which build is running: the version in `package.json`, the git
commit it was built from and the build date (filled in by `npm run build`). Run from source
(`npm start`), it shows `dev`. Raise the version in `package.json` when you share a new build
with testers.

A crash report from the built file points into that one long file (`skyhold.html:6802:30`).
`npm run build` also writes `dist/skyhold.map.json`, a map back to the source files (kept beside
the build, not part of the game). Save a tester's report as a text file, then:

```bash
npm run trace -- report.txt
```

Each place becomes `skyhold.html:6802:30 → js/core.js:169:35`. Build from the commit the report's
`Version:` line names, so the lines match (the script warns when they differ).

## Tests

`tests/` checks the game in two ways. `tests/rules/` runs the rules alone (battles, gear, the town's
work), in plain Node with no browser: a few seconds for all of them. The rest plays the game in a
real (headless) browser. Together they check: the data tables only point at
things that exist, gear rules and drop chances, starting a town, battles (the goblin town, a
dungeon break), trips and the pantry, the
3D town, dungeons, breaks and rooms (including tapping), and the fallbacks to 2D when 3D fails.
**Only dungeon level 1 (the goblin town) is tested for now**, by the owner's choice: deeper levels
stay in the game but are not tuned yet, so no test, balance run or long play test enters them.
Run them after every change (the rules first, then the browser):

```bash
npm test
```

While working on a rule, the rules alone (add names for some: `npm run test:rules -- gear`):

```bash
npm run test:rules
```

To play only Goblin Town, run `npm run test:level1`. This uses an isolated
save, checks the victory and stops after the first battle. It never
enters the next dungeon. `npm run test:tactics` checks party choices, marching,
target selection and orders in isolated saves. `npm run balance:level1` plays
20 seeded Goblin Town runs each with one-star and two-star teams.
The general test and balance commands cover other levels.

Run only some files by name (for example the gear and 3D tests), or test the built single file:

```bash
npm test -- gear view3d
```

```bash
npm run test:dist
```

The browser tests need Playwright and its Chromium once (the rules tests need neither):

```bash
npm i -D playwright && npx playwright install chromium
```

Run the storage and hidden-screen checks with `npm test -- recovery idle.test saves`.
For a longer simulation without 3D rendering, run
`SOAK_2D=1 SOAK_DAYS=30 npm test -- soak` in a POSIX shell. This also checks for
storage warnings and compares the two copies after each simulated step.

To add a test, add a case to a `*.test.js` file: each exports named async functions that
fail by throwing (`ok` and `eq` help). If the case only asks what the rules do, put it in
`tests/rules/`: `withGame` (`tests/rules/lib.js`) starts a new game with no page and fails the case
if the rules log an error. If it needs a screen, 3D, sound, touch or a reload, put it in `tests/`:
`withPage` (`tests/lib.js`) opens a fresh game page and fails the case if the page logs an error.
The two read alike, and `npm run test:dist` runs both on the built file in the browser.
`tests/rules/world.js` starts the game in the page's place, and `tests/node.test.js` checks that
both arrive at the same save.

On a machine with four or more cores, four browser cases run at once (one at a time on fewer), each on a fresh page of its own, so a case must never rely on
another having run first. `TEST_JOBS=1 npm test` runs them one at a time, and
`TEST_PART=2/8 npm test` only the second of eight parts (how GitHub shares them out; there the rules
and the browser's cases also have machines of their own: `npm run test:rules`, `npm run test:pages`, and
`npm run test:dist -- --rules` or `-- --pages` for the built file). The few files that
time things or rebuild `dist/` run alone at the end, the picture checks two at once (`ALONE` and `PAIRS` in `tests/run.js`). Wait for the game
with `started(page)` rather than a fixed pause, and put a save in place with `reloadWith`: a busy
machine is slower than yours. A tap or a wait may take a minute before it counts as failed; `npm run lint`
stops at a test that gives one less (`scripts/waitrule.js`).

**As slow as GitHub.** GitHub's machines run four cases at once on two slow cores, and a test that
passes here every time can fail there. To run the same way here (Linux):
`taskset -c 0,1 env TEST_JOBS=4 npm test -- <words>` (add `TEST_DIST=1` after `npm run build` for the
built file; `TEST_PART=1/2` and `2/2` on two pairs of cores run the whole suite in half the time).
`taskset -c 0` (one core) is harsher still and shows most of what GitHub will sooner or later.
`TEST_SLOW=4` slows only the page's own code four times, which finds less. What these runs have
taught: the game goes on by itself while a test works (the party walks and fights, an hour of the
game passes every 150 seconds, the dice roll on), so a case fixes what it counts on: it holds the
fight (`R.speed = 0`) or the town's clock (`clockHeld(() => true)`, `stopClock(page)`), puts
monsters and weather where it needs them, has a seed, and gives its touches their own times
(`tapsAt` in `tests/lib.js`: a finger down for 0.4 s is a long press, however quick the test meant
it). A failed tap or wait prints what the browser saw (what was in the way, what was made anew).
Nor may a case pass by its seed's luck: on the built file the rules cases run in a page, where the
dice have rolled further on a slow machine. It makes the monsters, heals and names it counts on
(the dice deal archers, powder goblins and legends too), or takes dice of its own
(`withDice(n, () => ...)`), and reads in one look what belongs to one moment.

Lint also stops a file of `js/` that grows too long (600 lines, tables apart; `scripts/sizes.js`).
The game's systems, which files own each, and how the ten files that were already longer are to be
cut: `docs/MODULES.md`. `node --no-warnings scripts/balanceprint.js` proves a change to the fight's
code changed no fight (99 seeded battles compared at every step), and
`node --no-warnings scripts/soakprint.js` that it changed nothing in a long game (120 days that repeat
to the last digit, each day with a fingerprint of the save, in about three minutes): keep what they
print before the change and compare it with what they print after.
`node scripts/movecode.js` moves whole functions into a new file and mends every import.

Drawing 3D without a graphics chip takes most of a run's time, so `tests/quality.js` says how each
test file has it: in full (files that judge the picture, its speed or memory), off (files that only
check panels, rules and saves) or, for every other file, at Low. On the built file every case
draws in full, as players see it. Put a new file that judges the
picture in `FULL`. The longest cases start first, by the times `tests/times.js` keeps: each run
notes this computer's own, and `npm run times` measures the ones in `tests/times.json`. GitHub's
machines share the cases out by what each took there (`tests/timesci.json`, written by
`node scripts/citimes.js owner/repo <run id>` from a finished Check run: worth doing after adding
many or long cases); a case not yet timed there goes by `tests/times.json`.

To see where each frame's time goes in the main scenes (the 3D town, a dungeon, the goblin town
battle, a room, the town's map):

```bash
node scripts/perf.js
node scripts/perffight.js   # one crowded battle with every effect, on a processor slowed 4 and 6 times
```

For each scene: frames drawn, the game's own work per frame, drawing time, draw calls (the main
cost on a phone: how many separate things its graphics chip is asked to draw), triangles, and the
geometries and textures held in graphics memory. The test browser draws 3D in software, so compare
drawing times only between runs of the script. `tests/memory.test.js` opens and closes rooms and
dungeons again and again and fails if graphics memory keeps growing: when a view closes,
`t3Free` (js/town3dfree.js) frees what it made for itself and keeps what the town shares.

To see which lines of the game no test ever runs:

```bash
npm run coverage
```

It runs the tests, lists each file's share of lines run (least first), and writes
`coverage/index.html`, which shows every file with its lines in green (run) or red (never run).
Add tests where the red is in game rules; `npm run coverage -- gear` covers only some files.

The long play test lets the game play itself: each game day the town is given some money (the portal
summons by itself), it fills the party from the reserve, repairs, builds or upgrades, promotes,
fights dungeon level 1 (and the town's defense when a break comes), then advances the clock by 24
hours. After every step it checks nothing impossible happened: no resource or money below zero,
nobody in two places or back from the dead, every champion armed with sound numbers, no building
past its health. The normal run plays 4 days; this plays 120:

```bash
npm run soak
```

`SOAK_DAYS=300` plays longer and `SOAK_SEED=anything` plays a different game; a failure names the
day, and the same seed plays the same days again (to compare two versions of the code digit by digit, use
`scripts/soakprint.js`: there the clock stands still too). GitHub plays 300 days with a new seed every Monday
(`.github/workflows/soak.yml`, once it is on the main branch) and can be started by hand from the
Actions tab.

`node scripts/townlife.js` plays seeded towns for 90 days, with and without a sensible player, and
reports each month of town life: crystals in and out, moods, the tax, the jail and what was built when
(`node scripts/townlife.js 6 S5` for 6 towns of one case). Its head says what it leaves out.

`npm run balance` plays dungeon level 1 many times and reports wins, deaths, time and how much was
cleared, for two kinds of player (`scripts/balanceplayer.js`). The computer lets a standard party
march on by itself, at 1★, 2★ and 3★. A person leads a 1★ party as a player would, with each class in
turn as the third champion: they rest between packs, leave red circles and lines, go round shields and snares, use the leader's skills when
it makes sense and break casts, all a little late. The `careless` rows are the same person not looking out for
any of these, so the gap between the two shows what looking out is worth. `npm run balance -- 40 1:1 1:3`
plays 40 battles each of level 1 at 1★ and at 3★, `npm run balance -- 200 1:1:Mage:person` 200 of one row.
Run it after changing monsters or battle numbers. It plays 60 battles a row (`npm run balance -- 20`
for a quick look) and each line says how far luck alone may take it.
Its dice are seeded, so the same game plays the same battles; but nearly every change to the game
makes it throw its dice in another order, which deals other battles, and the numbers then move by
luck alone. For a row that wins 65% of the time (a careless player's), one sample is off by about
11 points at 20 battles, 6 at 60, 3.6 at 180 and 2.4 at 400 (one standard deviation; rows near 100%
far less). So judge a change by several hundred battles of that row, on the game before and after
(`game=<dir>` plays another copy of the game, `seed=other` other dice). GitHub runs
`npm run balance -- --check` with the other checks, on seven machines with a share of the rows each:
it puts a table of wins, deaths and battle length in the run's summary, comparing 60 battles a row
with the 180 a row saved in `scripts/balance.json`, and warns (without failing) when a row moves past
its limit (15 points of wins, half a death a battle, 30% of the length) and also past three times
what luck does to the gap between the two samples: 21 points of wins for a 65% row. A true move of
15 points in such a row is caught only now and then. (The report and the long play test stay in the browser: Node's sines and powers differ
from Chromium's in the last digit, which over a whole battle can change who hits whom, so the same
seed would not give the same numbers; and Node plays the battles no faster.) After a balance change you meant, save the new numbers and commit them:

```bash
npm run balance -- --save
```

`npm run balance -- rules=1` plays the same rows by the rules alone, with no browser, and about twice as
fast: other battles than the browser's, the same on average, so never compare one with the saved numbers
battle for battle. `npm run answers` writes small questions to the rules with their exact answers
(`dist/answers.json`). Both are for a rewrite in another engine (`docs/PORTING.md`), as is
`scripts/plainmodels.mjs`, which writes the shrunk models without their compression.

`npm run trips` does the same for trips into the Mist: whole seven-day trips of a few set parties, played
by the rules alone, telling who came home, with how much, where the time went and what they found
(`npm run trips -- 12 own --answer=wise --far=near`; every option is at the top of `scripts/trips.js`).
`-- --check` compares with `scripts/trips.json`, `-- --save` saves the new numbers. Few trips tell little:
with 16 of a kind, a gap under about 30 in 100 can be luck.

What a healer is worth (`docs/proposals/HEALER_WORTH.md`): both reports play a party without one, and
dress it with none (`plain`) or all (`full`) of the other healing: Second Wind, Blood Thirst, gear of
renewal and five potions. `npm run balance -- 100 kit=full 1:1:Mage+Archer:person` puts an Archer in the
healer's place; `npm run trips -- 12 --kit=full tank+Mage+Archer:1` sends the same three into the Mist.

`npm run odds` plays 1,080 trips of all sorts of parties and fits the guild's warning to whether anyone
died (several hours on four processors). All its numbers are one small table, `ODDS` in
`js/tripodds.js`, which it fills in by itself. Do it again after a change to fights, monsters or trips.

`npm run potions` measures what potions are worth: parties of three with and without a healer, each with
no potions, a few and many, in the goblin town and on whole trips into the Mist that the game plays by
itself. It prints how many came home, who died, what they drank, what that cost and what they brought
(options at the top of `scripts/potionworth.js`). It is a report, not a test.

`npm run balance:mist` is the same report for the Mist: single fights as a party meets them on a trip,
in the woods and on the ice, against a pack of each of the four zones, the boss, and the hunters an
ambush sends by day and by night. A new town's own three go, a 1★ party with each class in turn as the
third champion, one with no healer, and a 2★ party, led by the same person (and four of them by the
careless one too). It says who won, deaths, health left, how long it took, what killed whom and
which third champion does best. `npm run balance:mist -- 60 own two` plays 60 of each row for two parties,
`--rows` prints every row, `--round=0.5` tries bosses with half their walk (`TRIP.round`), and `--save` and `--check` work on `scripts/balancemist.json`. It needs no
browser: all of it with 20 fights a row (3,920 fights) takes about a minute and a half to two minutes on four processors.
Every fight starts rested and stands alone, so it does not show a trip's tiredness, hunger or one fight
after another.

`tests/phone.test.js` plays on a small and a large sideways phone, by touch: no screen may
run past the sides, and every button must take taps from a finger-sized area. `tests/budget.test.js`
holds size and speed limits (the game file, three.js, the 3D art, startup, the 3D town); passing
one means something grew a lot, so look at what changed before raising it.

Crash reports are kept on the device too (the last five, in `skyhold-errors`), and Settings shows
**Saved error reports** with Copy and Clear once there is one, so a tester can send them later.

### Picture checks

`tests/pictures.test.js` photographs key screens (the start screen, Settings, the town in 3D and
as a map, a champion's gear, a dungeon and a room in 3D) and compares them with the saved pictures
in `tests/pictures/`. Runs are steady (a fixed clock with clear weather, repeating randomness), so
even a small change fails: a missing piece of a building, a black screen, a broken layout. A
failing check saves the new picture as `<name>.new.png` beside the old one.

After a change you meant to make, save new pictures, look at them, and commit them:

```bash
npm run pictures
```

## Tuning the game

**Wording.** The fairy's tips, the Settings dialog, the tabs, the save notices and the crash screen
read their lines from `TEXT` in `js/text.js`: change a line there and it changes everywhere.
`npm run lint` stops at a sentence written in any other file (`scripts/wordrule.js`; the tables of data keep
their names and descriptions). Most
other wording sits with its data (building, gear, monster, skill and ingredient tables). A test
checks that every line the code asks for exists and every line is used. A translation would be one
more table like `TEXT`.

Game data lives in table files, one per topic, separate from the code that uses them. Adding
content (a monster, an item, an ingredient) is usually one new entry in one table. More tables
cost nothing in speed; they are there so everything has one place to find and balance it.

**`js/champions.js`**: who your champions are

- `STAR`, `MULT`: base stat multiplier for each star tier and potential
- `MAX_LV`, `LV_BONUS`: level cap, and stat gain per level
- `PARTY_MAX`: the most champions in a party (any smaller party may still enter the dungeon)
- `SUMMON_ODDS`: summon chances per star (and the dungeon level that unlocks 4★, 5★ and 6★)
- `SUMMON`: the portal's price, what it draws while too few are alive, and what an empty town
  suffers (see "Money and the portal")
- `CLASSES`, `CLS`, `ELS`, `ROLE`: classes, their stat shapes, the five elements, the roles
- `PROMOTE`, `PROMO_SHARE`: star promotion milestones, costs, failure and death chances
- `HERO`: your hero (starting stars and potential, name length, crests and colours)
- `SKINS`, `LEG`: store skins and the legendary champions
- `PORTRAIT`: pictures for the small round character portraits in battle, by class (Archer,
  Mage, ...) or role (tank, healer, ...); a legend shows their own picture. Empty for now, so the
  circles show only the role's colour and icon. Put a picture in `assets/portraits/` and list it,
  e.g. `Archer: 'assets/portraits/archer.webp'`

**`js/skills.js`**: what champions can do

- `SKILLS`, `DESC`: role skills. An enhancer or sabotager knows 1 to 4 (`SUPPORT_LEARN`, by stars; kept
  in `sskills`). `SUPPORT`: how strong each is; `SUPPORT_USE`: how often, how long, how wide
- `HEAL_SKILLS`, `HEAL_LEARN`: healer spells (instant, heal over time, long cast, group)
- `DPS_SKILLS`, `DPS_LEARN`: damage dealer skills. Each class learns its own (`for`); the Shoulder
  Charge, Grit, Finish, Pinning Arrow, Long Shot, Blink, Repel, Raise, Bone Burst, Grave Hands and
  Wither Touch are in `js/classtables.js` (`CLASS_SKILLS`), what they do in `js/classskills.js`
- `TANK_SKILLS`: what a tank learns beside Taunt, Sweeping Slash, Shield Bash and Shield Wall, and from which
  star: Second Wind. Tanks from older saves learn it with their next star
- `MAGE_SPELLS`, `MAGE_HEADSTART`: mage spells along each elemental path. One thing only each does:
  fire leaves the ground burning (`ground`), water slows, earth dazes (`daze`), wind moves monsters
  (`push`, `pull`), lightning jumps

**`js/gear.js`**: equipment and items (the rules are in `js/inventory.js`)

- `GEAR`: every kind of equipment: icon, wield group, hands, slots, stats per point of power,
  ranged attack profile, drop weight
- `BASES`: the named item types each kind drops as: swords, maces, staves, greataxes;
  bucklers and tower shields; robes, leather, chain and plate for every armor slot; talismans,
  rings, bracers and belts. A type can change its kind's stats; armor types have a weight
  (light, medium or heavy). The Ring, Pendant and Belt of renewal have `regen`: health that comes
  back every 5 seconds (`GEAR_REGEN`), fights included. Only the strongest piece worn works.
  A type with `drop: 0` comes only from a monster's own loot table (`loot` in `js/monsters.js`)
- `SETS`: gear that belongs together (the ragged, the powder goblin's and the warchief's set, five
  pieces each: head, shoulders, legs, boots, belt). Wearing 3 (`SET_SOME`) gives a small share of
  health or attack, all 5 a little more. A monster leaves a random piece of a set (`set` in its
  loot table); the troll and the warchief also have some among their sure pieces (`hoard`)
- `WIELD`: the weapons (by item type) and armor weights each class or role can use, who dual wields,
  and the common, low-grade weapon each starts with (Worn Bow, Worn Staff, Worn Sword, ...).
  Champions from older saves who had no weapon get theirs once
- `STARTER_CLOTHES`: the clothes every new champion is summoned wearing (Cloth shirt, Cloth pants,
  Basic shoes, Basic gloves, Basic belt: +1 health each, the shirt +1 defense). They never drop,
  and champions from saves made before them get none
- `QUALITY`: the words drops are named with (Worn ... Gleaming), which set their power
- `GRADE`: rarity grades: Common, Uncommon (+15% stats), Rare (+30%, from dungeon level 3),
  Epic (+50%, from level 8) and Legendary (+80%, from level 15), each with its colour and
  drop chance. Graded items show a coloured border and name; victory reports list the gear
  found
- `SLOTS`: the equipment slots and their order on screen
- `ENCHANT`: runes from the tower's Enchanting wing (cost by item power, success chance,
  what each element's rune adds, bonus damage for weapon runes)
- `POTION`: healing potions, Minor, Regular and Large, with every amount about them:
  what they heal, what the Apothecary takes for one (at the market's prices about 150, 400 and
  1,000 crystals' worth), how long it brews, the Apothecary level it needs, how often it is found, and
  under what share of health a champion drinks one that large by themselves
- `CONSUMABLE`, `BAG`: all items champions carry into battle (the potions, stoneskin draughts,
  fire flasks), stack size and how often they drop

**`js/monsters.js`**: what lives in the dungeon (the rules are in `js/raid.js`, `js/raidfight.js` and
`js/combat.js`)

- `MONSTER`: every monster kind (goblin, kobold, goblin archer, goblin shaman, powder goblin, hobgoblin,
  goblin knight, dire wolf, zombie, ghoul, ogre, banshee, trolls, gnolls, lizardfolk,
  golems, demons...): health, attack, armor, speed and attack rate next to its family's,
  attack range for archers and casters, size, colour and 3D look (`beast`: how a wolf, hound or
  hyena differs from a plain wolf, drawn by `js/beast3d.js`)
- `FAMILY`: the monster families: elemental weakness and resistance, look, base speed,
  attack rate and toughness, boss, and the roster of kinds that turn up (with weights)
- `DEPTHS`: which family holds which dungeon levels, and the relic its boss gives

**`js/dungeons.js`**: how battles and levels play

- `RAID`: the real-time battle engine (party AI distances, attack speed, heal power) and
  dungeon level 1, the goblin-held town (goblin camps, goblin strength, loot). `through`: the
  share of a monster's blow that always gets past a champion's armor
- `DUNGEON`: dungeon levels (monster health, attack and armour multipliers, boss strength,
  monsters per room). Raise `monHp`/`monAtk` to make climbing harder
- `DELVE`: exploring a level (the grid of spaces, room sizes, how often the way turns and
  branches, chest loot, how close the camera is,
  how far champions see, darkness and torchlight, how far holding champions may stray)
- `BREAK`: dungeon breaks (share of the level's monsters that invade, wave size and timing,
  damage when they reach the gate, guard bonus)

**`js/buildings.js`**: the town

- `BLD`, `BLD_CAT`: the buildings, by category (military, production, civic, arcane), with
  costs. The build menu lists them by category
- `BLD_IDEAS`: buildings planned for later (tavern, kitchen, market, library, chapel,
  stables, sky dock, ...), not buildable yet
- `JOB`, `JSK`, `SKL`: town jobs and their skills; `WORKS`: what buildings do, in numbers;
  `MEALS`: the inn's menu
- `ROOMS`, `FURNITURE` (in `js/roomtables.js`): building interiors (built-in furniture of each room, furniture the
  player can build)
- `TOWER`: the Magic Tower blueprint (dungeon level needed to build it, which classes may
  study, spell power per Arcane study level, and its list of wings)

**`js/ingredients.js`**: the pantry

- `INGREDIENTS`: 43 ingredients by how they are found (foraging, woodcutting, mining,
  hunting, farming), the land (forest, cave, plains) and seasons they turn up in, how
  common they are, and what they are for (cooking, brewing, crafting)
- `ING_RATE`: how many turn up at the farms

**`js/life.js`**: town life

- `LEISURE`, `WANDER`: where champions spend free time, and town wandering (walking speed,
  hourly chances of finds, consumables and meetings)
- `WISH`, `ROOMTALK`: what champions wish for inside buildings, and chat lines
- `WX`: weather; `PERS`, `CLASH`, `RESI`: personalities, clashes, resource icons and names

For balance testing (`npm run balance` does this), set `window.skyAuto = true` before starting
a level: the party then plays itself (every door open, each champion engaging, marching room to
room), so `raidStep(dt)` can run a whole level headless.

Champions level up by climbing: each victory on a dungeon level a champion hasn't cleared yet raises them one level. A party can only go one level past what its least-climbed member has cleared.

## Your hero

A new town begins with the opening (docs/proposals/OPENING.md): the barrier has failed, goblins are
in the streets, and the Council's last crystals call five champions, a tank, a healer, an assassin, an
archer and a mage with other names and faces every time. You choose one. They are the main character,
the hero, with 4 stars; the other four have 1. Name and looks can be changed there. Then come the
cheering at the portal, the weapon handed over, a fight in one street where guards help and five goblins
teach walking, attacking, a skill and leaving a red circle, and the first journey into the goblin town
with two of the other four. After it a guard sends you to the Explorers' Guild.

- The last word's button to the Explorers' Guild puts you in front of the Guild Master (`twSee()` in
  `js/townwalk.js`). The first time you talk to them, they show the page with the names of the thirty
  who left, and yours under them (`js/thirty.js`, on its own; `S.thirty` until it is heard to
  the end). Only in towns that began with the opening. Without 3D the Explorers' Guild's page tells it.
- On an evening after the first champion of such a town has died, the innkeeper has set a bowl for
  them: three lines from the innkeeper, once (`js/bowl.js`, on its own; `S.bowl` until then). The innkeeper
  stands before the Budget Inn, drawn as a townsperson (`KEEPERS` in `js/square3dkeepers.js`); on the
  town's map the inn's page shows the lines.
- On a morning once the opening is over, Orrin the baker stands on the Great Square and tells of the
  loaf that was in the oven that night, as you come up to him: three lines, once (`js/doorstop.js`,
  `S.loaf` until then; his figure and the card on the town's map: `js/doorstopview.js`).
- Every amount is in `js/openingdata.js`; the steps and rules are in `js/opening.js` and
  `js/openingstreet.js`, the screens in `js/openingview.js`.
- `S.opening` says where the player is, so closing the game at any point comes back to it. It is gone
  once the opening is over. Older towns never see it.
- Who has played before on the same device (a mark outside the save, `playedBefore()`) can skip the
  lines and the street, never the choice.
- The main character can die in the street, as anywhere. `node scripts/openingplay.js` measures how
  often, and `node scripts/openingjourney.js goblins | mist | days` what comes after.
- Tests start past it with `foundPlain('Aria')` (`newGame(page)` in `tests/lib.js` does).

The hero is who you walk as in town, and they lead the party in dungeons. They level and wear
gear like any champion, and can fall like one. A fallen hero is gone for good: the town carries on
without a main character, and the other champions keep climbing the dungeon, with another
champion leading. Only a newly founded town gets a new hero. The hero can't be dissolved in the
synthesizer. Towns founded before heroes existed are offered one once,
made in the character creator (`js/hero.js`).

## Battle controls

Dungeon levels are fought in real time, at your own pace. Level 1 is the goblin-held town: 100
goblins in 8 districts to liberate, with their warchief at the town hall (`js/warchief.js`: a wide
sweep to get behind, a war horn to break, a rage at the end). The Granary Troll, a mini boss (`js/troll.js`), keeps
the Granary: slay him and win, and he pays a second piece of gear and more crystals. Deeper levels are
stone halls laid out on a grid: the main way winds up from the entrance to the deepest chamber,
turning left and right, with a door at each room; side branches of one or two rooms split off it
and end in dead ends with a chest (often guarded). Nothing happens until you act:

- **Party setup.** Before entering, open Party. Choose Ranks for two rows,
  Wedge for a single point with two trailing pairs, or Arc for a wider spread.
  Front, Middle and Rear badges show where each champion marches. Survivors
  regroup after a loss. Changing formation preserves portrait and hotkey order.
- **Attack priority.** Assist helps the tank, Finish picks the nearby enemy
  with the least health, and Guard protects healers first and ranged allies
  second. These rules guide melee and ranged damage dealers' automatic attacks.
  Direct orders take precedence. Tanks still intercept threats and healers
  still decide when to heal. Older saves default to Ranks and Assist.
- **Leading**: drag a thumb on the left half of the map and a stick appears under it (as in
  Diablo Immortal); the party leader walks that way, the rest following in
  formation (tank in front, healers at the back). Tap a door to go through it, or a chest to
  open it. The leader is the champion you walk as in town (👣 in the party list), else the tank.
- **Hold and Engage**: champions on 🛡️ Hold (the default) fight from their spot: the tank
  protects, the wounded fall back, archers step away, but nobody strays far. Once only archers and
  casters are left shooting, the fighters who follow go after them and come back (`hunting()` in
  `js/delve.js`), but not where that would wake others; walk the leader away and everyone comes
  along. Set a champion to ⚔️ Engage and they go after monsters on their own.
- Monsters sleep until the party comes into sight of them, and closed doors keep a room's
  monsters from noticing you. When a fight breaks out on the march, the party halts.
- Tap a monster and the whole party turns on it.
- **The leader's skills are yours**: the champion you lead attacks by themselves and drinks their own
  potion, but casts nothing until you tap a skill. The others go on alone, and a new leader waits in
  turn. Settings turn it back ("Leader uses skills: By themselves"). In a battle on auto, a defense
  where nobody is picked and a trip left to itself, everyone casts.
- **Red circles** (captains and bosses): 1.25 seconds, then a blow worth about two and a half
  ordinary ones (`RAID.circle`; a boss's in proportion, `RAID.bossBlow`). Walk your leader out. The
  others step out by themselves, a little late, so a slow one is sometimes caught. A leader's short
  step in a fight (`DELVE.aside`) is theirs alone: the others fight on. A longer walk takes everyone.
  So is a Blink, however far. A Blink or a Shoulder Charge ends a walk the leader was on, as a dash does.
- **Casts**: a monster that casts stops and glows while a bar fills over its head. Shield Bash (every
  tank has it), Shadow Step and Spark break it if they land in time; their buttons pulse
  while a caster is near. Bash also dazes for a moment (not a boss). Out of reach, the tank runs up first.
- **The goblin shaman** chants, and then the goblins round it hit 30% harder for 8 seconds: break
  the chant or kill it first. **The powder goblin** lights its keg, runs at you and bursts after 3
  seconds, on goblins too: shoot it early or lead it into its friends. No monster heals another.
- **Enhancers and Sabotagers** learn a skill at 1★, another at 2★, 4★ and 6★ (`js/supportskills.js`). By
  themselves they wait for a real fight: 3 monsters, a captain or a boss
  (`RAID.real`). Led by you, each skill is one tap. No skill of theirs heals.
  - Most work on the whole party, or on every monster in the fight, for 10 seconds. Vigor shields everyone. Focus
    never misses. Pierce goes through armor. Slow makes a boss strike slower too.
  - **War Banner** is planted on the ground: whoever stands in its ring attacks 30% faster.
  - **Snare** is a trap on the ground: the first 3 monsters in it are held for 2.5 seconds (a boss
    only cannot walk).
  - **Silence** breaks every cast and blocks new ones for 3 seconds.
  - Small pictures beside a health bar show what works on whom: gold helps, violet hinders
    (`js/supportmarks.js`). A picture flickers in its last second.
- **Rest**: after a fight a button shows the seconds until everyone is full. Tap it and the party sits
  down; a monster waking, a step or a second tap has them up. It changes nothing about how fast they mend.
- Each of these is taught in one line, once, when it first happens.
- Halls are dark: you see what torches and the party's light show, and rooms you have left stay
  dimly remembered. Chests hold mana crystals (to the town, with the win) and sometimes a consumable (to the stash).
- A level is won once every room on the way is cleared. Side rooms are optional: explore them,
  or tap 🏁 Leave. There is no retreat from a dungeon, nor falling back from a
  town's defense: the party wins or falls.
- The champion you play stands large at the top left: a round portrait in a frame, their stars on it,
  and beside it their name and level, health (with the numbers), badges, and a thin line
  while they cast (in the Mist another shows how well fed they are). The others are small below them,
  down the left edge; tap one and the two change places (`js/raidparty.js`). Hold or hover for a
  champion's name and what they are doing. A green badge means something helpful works on them (a
  number: how many things; hold or hover for which, and the seconds left), a red one something
  harmful. The frame and the bars are pictures that can be replaced: `docs/looks/PORTRAIT_FRAME.md`.
  Tap a champion (on the map or their portrait) and they lead the party at once, with the camera on
  them. The button wheel at the bottom right is theirs, as in Diablo Immortal: a big button attacks
  from where they stand: a swing in front of whoever fights hand to hand, a shot from the others, with a
  monster near or none, and never a run at one (`js/freeshot.js`); four or five ability circles sit round it (a dark sweep shows one
  coming back; a black circle has no skill learned for it yet) and the potion to drink above, with its size and how many are
  left; ⇄ beside it opens the other potions to choose from. The
  fifth circle shows only for a skill (`RAID.wheel` in `js/dungeons.js`: 4 goes back to a row beside
  the wheel); past it come any other skills and bag items. No skill is under 48 pixels (`--rw` in
  `css/battle.css`).
  - **A tank's combo** (`TANK_SWINGS` in `js/skills.js`, `js/tankswings.js`): the plain attack is a cut
    from the right, a punch with the shield and a finish from over the head, then the first again; 2.5
    seconds without one and it starts over. Without a shield the second is a cut back from the left. Each
    is a plain blow in all but looks (the owner: the same damage for all three). On the move each
    carries them half a metre the way they walk, never into a wall or a monster.
  - **A Guardian's paths** (from level 15, `PATH_LV` in `js/pathtables.js`): Vanguard, Revenant or
    Gravewarden, chosen on their Skills page (`js/pathview.js`). A path gives nine skills: the attack,
    its taunt, three places to fill as one likes, and Second Wind or, later, the ultimate; a passive;
    and one of two masteries from level 40. What was decided and what waits for the owner:
    `docs/proposals/SKILLS_FIT.md`. The code serves any class (`PATH_CLASSES`). A **Mage** has three
    too: Hellbinder chains a pack together, so that a shot at one echoes on the others; under
    a Veilweaver every third hit on a monster bursts; and a Storm Thief's lightning seeks its prey. Until the ultimate they keep the strongest
    spell of their element. An **Archer** has three: the Rainwright (arrows fall twice on a place, the second time harder on whoever stayed), the
    Gatekite (catches, pins and drives off whatever reaches a friend) and the Stillstring (stands firm, and brings down the greatest monster from afar). An **Assassin** has three: the Stitchknife (sews a wound into
    one monster and chooses when to pull it shut), the Hushsteel (strikes in the moment after a monster has
    struck, and breaks casts) and the Gloamstep (hides, comes round behind and strikes from there)
    (`docs/proposals/ARCHER_ASSASSIN_FIT.md`).
    A **healer** has three. Sun Cantor: a quick heal that leaves a short barrier on
    the friend, a circle of candles, a march (`js/pathheals.js`). Briarsage: buds that sleep on friends and
    open at the next wound (`js/buds.js`). Red Doctor: part of the harm they do heals the most hurt friend
    (`js/reddoctor.js`). Choir of Dawn stays until the ultimate. How they
    were fitted and measured: `docs/proposals/MAGE_HEALER_FIT.md`.
  - **💨 Dash**: hold the big attack button and slide the thumb down (`js/slidedash.js`): the champion
    dashes at once the way the other thumb pushes the stick (or away from the nearest threat, or the way
    they face), and walks on if the stick is still held. Blocked, they go as far as is free, or slip along the
    wall. While it lasts no blow lands on them; a red circle hits only if they land in it. It breaks off
    their own spell. The next comes after 4 seconds (`DASH` in `js/dash.js`): the ring round the button
    fills up until then. One slide is one dash. The small arrow under the button glows while they stand
    in a red circle; for whoever cannot slide it is a button too (screen readers and the Tab key find it).
  - **The tank is called the Guardian on screen** (the owner, 31 December 2026); the code and saves keep
    `tank`. Their Taunt is a roar: its picture is a man shouting (the owner's).
  - **Tank: 🗡️ Sweeping Slash** (RAID.sweep): hold the bubble and a blue half circle shows in
    front of the tank; slide the thumb to turn it, let go to slash. Every monster inside is hit
    and turns on the tank. Free, 1.5 second cooldown. A quick tap (or the keyboard) aims at the
    nearest monster. Only by hand: the tank's own fighting does not use it.
  - **Tank: 💚 Second Wind** (`TANK_SKILLS`): 2% of their full health comes back every second for 8
    seconds. 40 second cooldown. On their own, tanks use it below 55% of their health and
    only in a real fight.
  - **Brawler or Assassin: 🩸 Blood Thirst**, one of the skills they may know (`DPS_SKILLS`): a
    blow of 1.5 times their attack, and for 8 seconds 35% of the damage their blows do comes back to them as health. 15 second
    cooldown. It keeps the fighter going; measured, it does not make the party safer. While either works, the champion glows (green, or red) and their portrait shows it.
  - **Healer: 💠 Shield Bubble** (RAID.bubble): tap the bubble and a ring shows round the healer;
    tap an ally inside it (on the map or their portrait) to wrap them in a faint bubble that
    soaks damage (30% of their max health) for 5 seconds. 10 second cooldown. Tap the
    button again, or open ground, to give up. Only by hand as well.
  - In a town defense nobody leads: the champion tapped waits for orders (the stick moves them, a tap
    on a monster sends them at it), and a second tap lets them act on their own again.
- **Monster card**: tap a monster (the party attacks it) or hold a finger on it (no order) to
  see its card: health, attack, armour, agility, its elemental weakness and resistance, and how
  often your shots hit it. Tap the card to close it.
- **Camera**: it stays on the leader (or the champion selected in a town defense, else the whole party). There is
  no dragging to look around. Where champions walk is not marked on the ground (no flags or
  rings); a dashed line still shows who is attacking which monster.
- **🗺️ Map** (under the top bar) opens a small map of the whole level, but only the parts the
  party has explored: at first just where they stand, then more as they go. Champions, open
  doors, unopened chests and monsters in sight show as dots. Tap the map to close it.
- **Accuracy and agility**: a ranged champion's shot (arrows, bolts, volleys, spells) hits with their
  accuracy minus the monster's agility, in percent (never below `RAID.hitMin`); a dodged shot
  shows "Miss" (a dodged spell leaves no burn or slow). Champions have 90 accuracy (archers 100, Focus +10; `RAID.acc`), monsters an
  agility by family and kind (`agi` in js/monsters.js: wraiths and imps are hard to hit,
  golems and trolls easy). Melee blows always land.
- **Healers wait for the wounded**: a healer's own spells wait until an ally is really hurt (a quick heal
  at half health, heal over time at three quarters; `RAID.healAt`), rather than topping up a
  scratch.
- **Health** never comes back by itself in combat: only from a healer's
  spells, potions and what a champion's own class skill or worn gear gives (`js/selfheal.js`). A champion is out of combat once they have
  gone 8 seconds (`RAID.calm`) without attacking, casting a spell, being hit or standing within an
  awake monster's attack range, and without any awake monster being after anyone of the party
  (nobody rests while the party has a fight on, however far behind it they stand); then their health slowly refills (`RAID.hpRest`).
- **There is no mana** (since 1 January 2027): a skill costs nothing and waits only its own time (`cd`).
- **Packs**: a room's monsters stand in packs of random size (1 to 6) spread across it. A monster that notices the
  party (or is hit) wakes only its own pack and any monster right beside it, so you can pull one
  pack at a time instead of the whole room (`RAID.aggroR`, `packMin`, `packMax`, `packGap`, `packCall`).
- **Abilities**: tap one to cast it now. Greyed out means it is cooling down.
  Press and hold an ability (or hover with a mouse) to see its range on the ground without
  casting: for heals, allies in reach glow and the rest fade. Each heal's reach is its `range`
  in `HEAL_SKILLS`.
- **Aiming with the thumb** (`js/aimview.js`, rules in `js/aim.js`): hold an area skill's circle and
  slide, and its area moves over the ground, further the further the thumb goes (never beyond the
  skill's reach). Letting go casts it there; sliding back onto the button first (it shows a cross)
  calls it off, and so does letting go over empty ground, at no cost. A quick tap aims itself, as
  before. A skill can be aimed when its row in `js/skills.js` says `aim: true` (it needs a monster in
  the area) or `aim: 'ground'` (open ground will do); its code asks `aimedAt(u)` for the spot. Today:
  Volley, Barrage, and the mages' Fireball, Inferno, Tidal Crash, Maelstrom, Quake, Landslide,
  Cyclone and Thunderstorm, and the Necromancer’s Grave Hands. Sliding on the big attack button aims nothing.
  Spells for one monster and those right beside it (Frost Shard, Stone Spike, and those that jump, like
  Spark) are only tapped; held, they say so.
- **The goblin town's houses are solid** (`js/townwalls.js`; the owner, 25 December 2026): the
  town has the same grid of open and closed cells as a dungeon's halls, with its ruined houses closed.
  Nobody walks through one or is placed in one, and no arrow, spell or monster's shot passes. Houses
  that stood on the road from camp to camp are moved aside. A hall is told from the town by
  `map.rooms`, no longer by `map.grid`. The Mist keeps the land without the houses, so it has no
  grid. A test whose scene is about something else gives itself open ground (`R.map.grid.fill(1)`)
- **What a held skill shows** (`js/classpick.js`): held still, a class's own skill marks whom a quick
  tap would take: a ring round each monster, the way Long Shot flies (to the first wall: neither it nor Pinning Arrow goes through one), the spot Blink jumps to. The
  screen and the skill ask the same function, so what is shown is what is struck. Slide to choose:
  Pinning Arrow, Shoulder Charge, Shadow Step and Wither Touch take the monster nearest the thumb's
  spot (`aim: 'one'`), Long Shot flies that way (`'line'`), Blink goes there, or as far as there is
  open ground (`'way'`). Of equal choices a tap takes the boss, then the nearest
- **How the buttons look**: held by a thumb (or waiting for an ally to be tapped) a skill's button is
  pressed in with a bright ring (`js/heldbutton.js`); one that covers an awake monster turns half
  see-through and works as ever (`js/seethrough.js`)
- **What the buttons say**: seconds until a skill is ready; grey while it has nothing to do (Raise with nobody fallen, Bone Burst with none of
  the dead beside a monster, Cleanse with nobody ailing); a red glow on Finish when a monster below 30%
  health is in reach
- **Stay close** (`js/gather.js`, the button in `js/gatherview.js`, G on a keyboard): a switch, shown
  while something is awake, where Rest stands otherwise. On (gold, with a tick), everyone runs to the
  leader and fights beside them, in this fight and every later one, until it is tapped again or the level
  or trip ends. Orders the player gives come first, and everyone still steps out of red circles. Every
  5 seconds they are let go for a quarter of a second (`GATHER.every`, `breath`), to step away or fall
  back as they would alone: held without a break they did worse than left alone.
- **Goblins with a trick** (`js/goblintricks.js`, their numbers in `TRICK`; their marks in
  `js/trickmarks.js`). Each has one answer, and pays for its trick with a little less health or attack:
  - The **knight**'s shield stops 70% of a blow from the front. It turns slowly: go round behind.
    Dazed, it lowers the shield.
  - The **kobold** lays a snare, a ring of teeth on the ground, and waits behind it. The first
    champion to step in is held for 2 seconds: walk round. A dash tears loose.
  - The **archer** aims along a red line for a little over a second, then shoots hard down it: step
    off the line. It hits whoever stands there, not only its target.

  Champions nobody steers do all of this by themselves, a little late (`TRICK.late`). The first time
  the player meets a trick (and the first time an area skill is tapped) one short line says what to
  do, once per game and one at a time (`SET.taught`).

- **Potions** are a costly second lifeline (`POTION` in gear.js, rules in potions.js). Order them at the
  Apothecary (up to 5 at a time, paid whole when ordered; stopping gives back what the unfinished ones
  cost; nothing is ever brewed that was not ordered), then pack them from the town's store in the
  Inventory. In a fight one button drinks the potion it shows; one that would do nothing is refused.
  Champions left to themselves drink below 30% health, the larger sizes only below 20% and 10% unless
  they have nothing smaller. Other consumables drop from wins into the stash and sit after the abilities.
- **🤖 Auto / 🎮 Manual**: on Manual, that champion only casts abilities and drinks potions when
  you tap them. On a trip into the Mist, everyone is back on Auto once you return to the town.
- Nothing pauses a battle (a phone held upright does: it shows only the page asking to turn it). A
  town defense waits for you to start it: a slim bar at the top has the button, and meanwhile you
  can tap a champion and slide the stick to mark where they go first (they walk once it starts, and stay
  there until told otherwise; a second tap lets them act on their own).
- **They found something**: about three times a day a party in the Mist comes upon a crystal vein, a
  strongbox, a cold camp, a sleeping pack, a hungry traveler, a standing stone or a bank of thick mist,
  stops, and asks (`js/finds.js`, the answers `js/findask.js`; the last three: `js/findmore.js`). In the field the card
  opens by itself; in town the Mist button lights up and opens it. They wait 2 minutes
  of play, then take the careful answer by themselves (`OWNWAY` in `js/findkinds.js`: never a
  dangerous one, nor one that gives something away), or walk on where there is none. The job is asked
  about again the next day; only the last time do they choose. A fight puts the question away until it
  is over; then it comes back, with the whole wait before it (`js/findwait.js`). An answer that can bring a
  fight says "Dangerous"; no other can. The job from the notice board asks on the same card.
  What each find pays and how often they ask is a table in `js/findkinds.js`. A new kind of find
  is a row there, its answers in `findmore.js`, its words in `text.js` and its picture in `findart.js`.
  Sharing a day's food may starve someone later: the card then says so, and on which day.
- **How far out**: near the wall, halfway or to the far edge, chosen at the guild and changed on the
  trip's page or on the map in the field. The party keeps to it when it leads itself. The guild
  says how such a trip looks for these champions: "Safe", "Dangerous" or "They will likely die".
- **🎒 The pack**, on a trip into the Mist, is the town's Inventory screen for the champions on it.
  Between fights they change gear from their own bags and from the gear found on the way, which is
  on the second tab with the supplies and what can be made of them. It counts at once and never
  heals. The party stands still while it is open, and when monsters come it shuts.

### The stick

On a phone, the streets, building interiors and battles are walked with an on-screen stick
(`js/stick.js`): put a thumb down on the left half of the view and slide it. A plain tap on open
ground does nothing; taps on people, buildings, doors, chests and monsters still work. While no
thumb is on it, a faint outline of the stick rests at the bottom left of each view (right of
the small portraits in a battle), and it jumps to the thumb when one lands.

When your champion (or, exploring, the party's leader) comes near a person, a building, a piece
of furniture, a chest or a door, it lights up with a blue ring and its name, and a round button
shows on the right to talk, enter, look or open (`js/nearby.js`; the keyboard's Enter uses the
same search).

In the 3D town, names stand over people's heads, with their post under them (`js/square3dtalk.js`).
People speak in three ways: short lines over the heads of those close by; a small box low in the
middle when someone calls to you (`callOut()` in `js/callbox.js`, which any 3D screen can use); and
the conversation box once you press talk (`js/talkbox.js`).

### Playing with a keyboard

On a computer, the town streets and building interiors are walked with the arrow keys or WASD;
Enter (or Space) goes to whoever or whatever is nearest and opens its panel, and Escape closes it.
In battles and dungeons, keys 1 to 5 pick a champion, the arrow keys send them a step that way (with
no one picked, they move the party's leader), Shift dashes the way the arrow keys are held, and Escape
lets go. Each canvas view carries a short
description for screen readers (where you are, who is near, the state of a battle), kept up to
date. All of it is in `js/keys.js`; the wording is in `js/text.js` under `say.*`.

## Dungeon breaks

If the next level isn't cleared in time, the dungeon breaks: 25% of that level's monsters (never
its boss) march on the town in waves. Every champion in town defends it (not chefs, workers or
explorers), and guards fight harder. The battle waits for you to start it, so you can place champions first.
Monsters that reach the gate kill residents and damage buildings. These fights give no levels,
loot or drops, and champions who fall are gone, though their gear is saved to the stash. Breaks
that happened while the game was closed are fought one after another when you return. In a break,
champions still act on their own, as defenders rushing to the gate.

## Death and fallen towns

A party holds up to `PARTY_MAX` champions (3), and any party from one champion up may
enter the dungeon, though every empty spot makes it harder.

Death comes easy. Champions who fall in battle are gone for good, and even dungeon level 1
often costs one. Every death is written down the moment it happens, so closing the game never
brings anyone back (`js/burial.js`, `docs/proposals/DEATH_RECORD.md`). Only the five who answer a new town's call are free; everyone after that
comes through the portal. With too few champions to fill a party, the Units screen offers to found a new town.
With nobody left the town does not fall: the days fly by (about a minute until the portal calls
someone), the pantry spoils and every building needs repair. The dead stay dead. A town that had
already fallen before this rule stays fallen (`S.fell`), and the player must found a new one.
Past towns are remembered (`S.towns`).

### Normal and Hardcore

A town has a mode, chosen when it is founded and shown first of all (`js/mode.js`, `js/modeview.js`).
**Hardcore** is all of the above: the fallen never return. In a **Normal** town whoever falls is
carried home and wakes at the inn, hurt (`js/hurt.js`): three days in bed (about three hours with the
game open), no fights, no work, their gear kept. A fight is the same in both; only what follows a fall
differs, at one place, `bury()` in `js/burial.js`. What a Normal town does differently is one table,
`NORMAL` in `js/mode.js`, one line for each decision.

Whoever falls in a fight that is won shares in the win: the level climbed, the win counted, bonds and
mood. They get the same share of a trip's crystals as those who walked home, unless it was
hunger that brought them down: then they come home empty-handed.

The hurt take up no bed as far as the portal counts (`freeBeds()` in `js/lodge.js`): with the crystals
for it, the portal brings a newcomer although the inn is full of them. Once they are well and there are
more guests than beds, somebody sleeps in the stable until the inn grows.

A Normal town can become Hardcore (the journal, Heroes), never the other way: the change is written
down as a death is, so an older copy of the save does not undo it. Every town from before there were
modes is Hardcore. Hardcore earns honor only: its black pennant, and records of its own.

## Money and the portal

Mana crystals (◆) are the only money. The rules are in `js/money.js`: the town's crystals are
`S.manaCrystals`, and each champion has a purse of their own. What the town receives always goes
through `townGain()`: half fills the portal, half is the town's to spend. A price is an object
such as `{ wood: 20, crystals: 75 }`, checked with `afford()` and paid with `spend()`. The amounts
are the owner's (docs/proposals/ECONOMY.md); those with no table of their own are in `js/economy.js`:
a day's work pays 60 (`PAY.day`), half at noon and half at 5 pm.

- **Trips into the mist** are the main income: monsters there carry crystals (`TRIP.crystals` in
  `js/dungeons.js`, about 3,750 for a normal first seven-day trip of three, and a fifth more if you answer what they ask). A third goes to the
  survivors' purses in equal parts, the rest to the town. A lost party brings nothing.
- **Dungeon wins** pay 60 crystals for the first of a day and half as much for each further one
  (`winPays()` in `js/raid.js`, `DUNGEON.crystals`); chests hold a share of that, paid with the win.
  Small finds pay a little. Practice bouts pay nothing, and patrols and strollers find goods, never
  money.
- **The market** (`js/market.js`, the journal's Market tab; numbers: `MARKET` in `js/economy.js`)
  buys any amount of food, wood, stone and herbs. Each sale lowers that good's price by a fixed
  share, so a hoard sold at once brings little, and each day the price wins back half of what it
  lost: one champion working for the market earns the town about a day's pay (60). Buying always
  costs more than selling can bring.
- **The portal** (`js/portal.js`) calls a champion by itself once it holds the price (750 for each
  champion living in town, never less than 1,500) and the inn has a free bed. The Recruit screen
  shows what it waits for. With fewer than three champions free (`freeChampions()`) it draws 150
  crystals a day from the mist.

## The Budget Inn

The rules are in `js/lodge.js` (`INN`), and the screen is `js/lodgeview.js`.

- **A night costs 20 crystals** from the champion's own purse, meals included. The innkeeper keeps
  it. Everyone at home is asked at 8 in the evening, once a night (`life.night` remembers which).
  Whoever comes home later that night is asked on arrival, and whoever comes home by day that
  evening. Nobody pays while out in the Mist, and their bed goes to someone else meanwhile.
- **Order:** guests who pay keep their bed. A free one goes to whoever has slept longest in the
  stable, then to the party, then to the reserve.
- **The stable** is free and mood sinks there toward 40. It is for those who cannot pay, those whom
  a bed would put behind with the tax (`keepForTax()`), and those who find the inn full.
- **Cooks**, one a level, sleep in the kitchen for free. There are 5 beds a level, up to level 5.
  Whoever sleeps neither at the inn nor in its stable is named in one place, `elsewhere()`.
- **Each new level** asks for three more trips brought home (`S.tripsHome`) and its price.

Anyone at home may hold a job: the party too, and those resting after a trip. They leave it when
they go out on a trip or into a battle, and go back to it by themselves once home (`js/posts.js`).
Until then the post shows who it waits for, and the player may give it to someone else. Guards who
defend the town keep their post.

## Homes

The rules are in `js/homes.js`, the plan in `docs/proposals/INN_QUARTER.md`. The first party home
after all 7 days brings a page from a lost diary, which opens the Inn Quarter for good
(`S.quarter`, missing until then). From then on the Summoning Hall has a page (`js/homesview.js`) with its six
houses. The player chooses a house and who moves in, answers a clear question, and the town pays
1,500 crystals. Nobody buys by themselves. A married couple moves in together. A home costs nothing
a night; those who live in one still eat from the pantry. It is theirs for life: after a death the
husband or wife keeps it, and with nobody left it stays the town's, to give to someone else for
nothing. Whoever has a home pays no night at the inn (`elsewhere()`), leaves their bed there to
someone else, and their mood moves toward 100, as good as the best bed at the inn.

## The tax and the jail

The rules are `js/tax.js` (`TAX`) and `js/jail.js` (`JAIL`); the screens are `js/taxview.js` and
`js/jailview.js`. Nobody is ever lost over it, and nothing in it may come as a surprise.

- **Every champion owes the town 1,000 crystals every 30 days**, from their own purse. The first
  bill comes 30 days after they arrive (or after an older save is opened).
- **On pace** (`taxPace()`): a thirtieth for each day of the month that has begun. Nobody buys a bed
  or furniture with what they should have put aside by now.
- **Seven days before**, whoever will not make it is marked on their card. Someone at work whose
  wages will cover it by the day is not. **One day before**, the world stops and asks: find them
  work, or pay what is missing from the town's crystals. One question covers everyone whose bill
  falls on that day.
- **On the day** they pay all of it or go to jail, and what they had saved goes towards the debt.
  Nobody is jailed before a full day has passed since the player answered, both on the world clock
  and in hours the town has lived. Whoever is out on a trip settles when they are home, with a day
  to do it.
- **In jail** (`c.jail`) a champion does nothing, pays nothing, eats nothing and needs no bed.
  `isOut()` counts them among those nobody can call on; `isAway()` means only a trip. The town can
  pay the debt at any time (the jail's page at the Town Hall) and they walk free, with their next
  bill 30 days later.
- **After 30 days** they are released and work off what they still owe (`c.owes`), the main
  character too: half of each wage (`wage()` in `js/jail.js`) goes to the debt and reaches the town
  as the tax does. Trips, sales and gifts are theirs. The debt never grows, nobody goes back to jail
  for it, and without work it waits. The town can pay it at any time. No tax falls due meanwhile (they
  have no `c.tax`); once it is paid, a new month of 30 days begins.
- With **everyone in jail** the portal calls someone at once, whatever it holds.

## Town wandering

Champions with nothing to do (nobody's cook, guard or worker)
spend their free time either wandering the town or relaxing at the lodge, switching every few
hours (Curious champions like to roam; Loners, Shy and Calm ones prefer the lodge). Relaxing
lifts mood faster and brings everyone at the lodge closer; a wrecked lodge sends them all out
walking. Taverns, restaurants and other amenities can be added later as new `LEISURE` spots.
Wanderers stroll the town and its map. Tap one to see their mood and what they've been up to, and to talk. Each hour a
wanderer may find a few resources or a consumable (Curious champions twice as often) and cheers
up a little, and wanderers who run into each other grow closer, or quarrel if their
personalities clash. A ✨ marks a wanderer who found something in the last few hours.

## Walking the town

The Town tab opens on **Stonebridge**: the Great Square round its fountain, with the buildings on
its streets, eight building lots facing the square and the dungeon portal on its west side.
(Before your first summon, with **🗺️ Map**, and where 3D cannot run, it shows the town's map seen
from above instead.) New champions are called at the Summoning Hall, champions live at the Budget Inn, the guard
is at the Town Hall, trips are planned at the Explorers' Guild and the synthesizer is at the
Enchanter.
You walk as a champion you choose (**Walk as…**, remembered). Drag the left side to walk (the
stick), tap a building to go to its door (Enter, Manage workers, Details), an empty lot to build
there, the portal to choose a level, or a champion to walk up and chat with them or walk as them.
Wanderers stroll the square and run errands by the hour, workers keep their shifts, guards patrol
from the Town Hall to the Explorers' Guild or stand by the portal, and those without a house turn in at the
Budget Inn for the night. Homeowners can meet at their own door for supper. Occupied houses
show boots and laundry and light up at dusk. The map shares the six house locations with the
street view. Phones draw the eight nearest residents (`js/townsfolk.js`). What you build in the
Town Journal (herb garden, paved lane, fountain, pennants), a festival's bunting and a vigil's
candles show in the square (`js/square3dworks.js`). Places that need the map (Details, Build here,
Choose a level) open it with their panel, and closing the panel brings you back. On the map, tap a
wanderer to talk to them there. Planned: bounties on the notice board.

You can walk as far as the ground is drawn, where the mist closes in (`DRAWN` in
`js/stonebridgeground.js`: a circle of 58 round the fountain, less one step), and only what is drawn is in
the way: the rest of the town's layout, out to its wall at 88, is so far only in the grey box
(`WHOLE`). A part of town that opens later adds its own circle to `DRAWN`, and its models to
`js/stonebridgemodels.js` (by `scripts/stonebridgedata.mjs`).

### The town in 3D

The town is drawn in 3D in the style of an action RPG (Diablo IV, Path of Exile 2): a high,
tilted camera follows your champion. Its buildings are the owner's models, which the phone app
downloads (`assets/packs/town-*`); the single file shows grey shapes in their places. Champions
are Quaternius'
Universal Base Characters in the Fantasy outfits' peasant clothes, with a shirt in their role's
colour (your hero's own colour for the hero) and hair coloured by name; they move with the
Universal Animation Library (walk, run, idle, sword swing, spell, death). Goblins are the
Bestiary's Puglin and imps its Imp; other monsters are still Kenney's Animated Characters
Retro, repainted. Gameplay stays on the ground plane, exactly as in 2D.
Buildings between the camera and you turn see-through. The light follows the hour and the
weather, and the lamps burn brighter at night. At dusk the windows light up and pools of light
fall from the lamps and the doors (`js/square3dnight.js`); after 11 most homes go dark, while the
inns, the tavern and the shops stay lit; a wrecked building is dark all night. Turn **3D view** off in Settings for the town's map
and flat dungeons and rooms. Phones without WebGL get those automatically.

**Graphics quality** in Settings trades sharpness for speed: Low draws at normal resolution with no
shadows, Medium at 1.5× with soft shadows, High at full screen sharpness with sharper shadows. Auto
picks Medium on touch screens and High elsewhere. The levels are `GFX` in `js/town3dgfx.js`.

To save battery, Low draws at most 30 frames a second, and the town and rooms (never battles)
drop to 20 after a minute without a touch; the next touch brings them back (`GFX_IDLE`). The
browser itself stops drawing while the game is in the background.

### Dungeons in 3D

Dungeon runs you lead yourself are in 3D too, with the same camera over your leader. Levels are
built from the map: stone floors and walls, pillars, plank doors that swing open, chests whose
lids lift, and torches that flicker and light the halls. The fog of war is painted onto the stone:
unexplored halls are black, places you have seen stay dim, and what the party can see is lit.
The lighting is moody: warm orange pools around torches and the party's lantern, a cool blue
light from behind that outlines champions and monsters, a soft glow over each torch, and deep
dark corners (strengths in `LIGHT`, js/delve3d.js; the glow and corners in `d3Mood`). A
wall between the camera and your leader opens a hole so you never lose sight of them. Level 1 is
the goblin town: burnt corners of houses, hide tents and yards with a cooking pot and stolen goods (the
owner's models, `js/goblinprops.js`; plain broken walls until they have come), camp fires that go out as you free each camp, the town hall at the
north end, and the broken town wall behind you.

Monsters are the same animated bodies in monster skins, tinted and sized by kind (`look` in
`js/monsters.js`; wraiths are see-through), and wolves, hyenas and hellhounds are built from
shapes in their kind's colour. Archers and casters among them shoot arrows and bolts from range. Everyone runs, attacks, shoots and falls with real
animations. Health bars, damage numbers, arrows, spells and rings are drawn over the 3D view. In a crowd
(more than five monsters awake) plain blows and ordinary monsters' bars fade, and a cast, a lit fuse and
the boss's gold-framed health are drawn last, over the rest (`js/castmarks.js`; pictures before and after
in `docs/looks/crowd-*.jpg`). What hinders all monsters alike then shows only on the boss and on your
target, and a War Banner's cloth is see-through. On the ground the party's own marks (a banner's ring,
a Snare, grave hands) lie under everything that warns of a blow, and the necromancer's risen glow green
under a green bar (`docs/looks/meet-*.jpg`). In both views,
tapping works as in 2D: tap a champion to lead with them, a monster to focus the party on it, or the
ground to lead. Auto-run delves stay in 2D.

Town defenses (dungeon breaks) are in 3D as well, in daylight: the broken portal, a ring of
shattered columns round a pulsing violet pool, at the top of the field; the road winding down to
the town wall, with braziers at the gate; the town's houses behind it. There is no fog of war.

Kenney's art is in `art/` (CC0, licence included). Quaternius' art is used under the Quaternius
Asset License (`art/quaternius-chars/License.txt`): a game may use it freely, but the art files
themselves may not be handed on, so they are not in this repository (see below). `js/assets3d.js` holds it packed for the game,
squeezed to keep the download small: models quantized and compressed (meshopt; the bundled
three.js unpacks them as they load), character skins as WebP, animation clips
as 16-bit numbers, and kit pieces the game never builds with left out (`KIT_SKIP` in the script).
Run this after changing `art/`:

```
npm i --no-save three@0.170.0 sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4
node scripts/pack3d.mjs
```

To rebuild everything from the Quaternius packs (unzipped into one folder), in order, run
`npm run art -- <folder>`: it runs `props3d` and `chars3d` (skipping a pack that is
not there), then `pack3d`. The art scripts share their model and texture helpers in
`scripts/glb.mjs`.

The Quaternius packs are downloaded from quaternius.com (Dungeon Monsters Bestiary, Universal Base
Characters, Modular Character Outfits, Universal Animation Library 1 and 2, Fantasy Props
MegaKit). Neither the packs nor what the scripts make of them (`art/quaternius-chars`,
`art/quaternius-props`) are kept in the repository: their licence lets a game use them, not hand
the files on. Only `js/assets3d.js`, the game's own packed file, holds them. To change that art,
download the packs and run `npm run art -- <folder>` first. `art/quaternius-chars`
holds the figures and clips, made by `scripts/chars3d.mjs` from the character packs: heads, hair
and outfits joined on one skeleton (only the base body's head and hands are kept), finger bones folded into the hands, simplified to about 2,200
triangles; in the game they are `q-<name>` (figures) and `q-<clip>` (animations).
`art/quaternius-props` holds the room furniture (beds, tables, benches, anvils, barrels, crates,
bookcases...), made by `scripts/props3d.mjs` from the props pack, about 400 triangles each; in the
game they are `p:<piece>`, placed by `i3Kit` in `js/inside3dparts.js`, which fits each piece to the
space the furniture takes up. Furniture with no fitting piece is still drawn from simple shapes.

New art has folders waiting, each with a README on what belongs there and how many triangles a
model may have: `art/scenery` (trees, bushes, grass, rocks), `art/dungeon` (bones, mushrooms,
rubble), `art/props` (crates, barrels, carts, furniture), `art/monsters` and `art/custom`
(champions). Only `art/custom` is packed so far; a folder's packing and the code that places its
models are added when its first models arrive.

A champion can have a model of their own: `T3CUSTOM` in `js/town3drig.js` maps a name to a model in
`art/custom/` (none are set up right now).

- **Rigged models** (`art/custom/<name>.glb`, with a skeleton, a texture and animations) play
  their own animations. Clips are matched by name: idle, walk, run, attack (or slash, swing,
  melee), shoot (or cast, spell, bow) and death (or die); a missing one borrows a close one. The
  model is sized to the other champions and stands on the ground; animations that move the hips
  across the ground are kept in place. Sizes (the art check, December 2026): a champion about
  4,000-6,000 triangles, one colour texture of 1024, facing +z, with "in place" walk and run.
  A monster wears one too: `pack` (its name) and `tall` in its look in `js/monsters.js`, its clips in
  `T3CLIPS`; until the file has come it has the body its look names (the Granary Troll, the
  warchief, the goblin, the archer, the shaman, the knight
  and the powder goblin; how they step, strike and fall:
  `js/trollview.js`, `js/warchiefview.js`, `js/ownmoves.js`; what they carry: `js/ownarms.js`).
  Gear won from goblins looks the same on a champion, and large in the inventory: one line for each
  kind in `js/gearmodels.js` (put on by `js/wornmodels.js`); a kind without a model shows a usual piece.
  **These are not packed into the game.** `node scripts/packs.mjs` shrinks each one (only the
  colour texture, at most 1024, as WebP; the shape compressed) into `assets/packs/<name>.glb`
  and lists them in `js/packs.js`. The two builds:
  - the installable app (`dist/app`, the phone app) carries them as files of their own, with a
    fingerprint of their content in the name (`packs/<name>.<hash>.glb`, listed in
    `window.SKYHOLD_PACKS`), and its offline helper keeps them in a store that outlasts updates;
  - `npm start` loads them from `assets/packs/`;
  - the single file (`dist/skyhold.html`) leaves them out, and those champions keep the usual body.
    A model that fails to arrive (or takes over 20 seconds) is skipped the same way. Each must be
    under 400 KB (`tests/budget.test.js`); `tests/packs.test.js` checks all of the above.
  - Stonebridge's buildings, stalls, trees and lamps travel the same way, as
    `assets/packs/town-<name>.glb`: `node scripts/townpacks.mjs` makes them from the grey box's
    models (`tools/greybox/`), lighter for a phone (buildings about 8,000 triangles, or up to
    14,000 where fewer would bend them, houses 3,600, stalls 3,200, props 2,000), for the models `js/stonebridgeplaces.js` places in the Great Square district.
    The town (`js/square3dbuild.js`) shows a loading screen while the nearest ones download; the single file
    shows grey shapes of the same size in their places.
  - Each picture is packed for the graphics chip as it comes (`js/squeeze3d.js`), to a quarter of
    the memory: into ASTC, which nearly every phone made since about 2015 reads. The chip does the
    packing itself, so there is no decoder and nothing more to download (KTX2 files would be larger
    than these WebP ones, and need a decoder of some 500 KB). A device without ASTC, as most
    computers are, uses the pictures unpacked. `tests/budget.test.js` limits the town's total. Do not
    pack a see-through picture that is stretched wide (the street wear): it smears.
  - A building's file carries a second picture with only its lit windows, for the evening. Where
    they are is measured in `scripts/townwindows.mjs`: add a new building's windows there.
  - Tripo's full downloads have about a million triangles. Shrinking one hundreds of times the
    usual way joins triangles across the cuts in its picture, which scrambles it into veins and
    stripes. Make the grey box's copy with `scripts/bake3d.py` instead: a new light shape with the
    picture painted on afresh. Which settings to download with: `docs/MODEL_SETTINGS.md`.
  - The shopkeepers (`KEEPERS` in `js/square3dkeepers.js`, such as the Blacksmith at the smithy) are
    rigged models of their own: `node scripts/packs.mjs --one art/custom/npc-<who>-source.glb
assets/packs/town-npc-<who>.glb` shrinks one. Each stands in its building's open front, as
    tall as your champion, plays its idle animation and greets you as you come up.
- **Bare shapes** (a big sculpt with no skeleton) move as a puppet: breathing, a bob and lean when
  walking, a swing when casting, a fall; tinted in the champion's colour. Shrink one first:

```
npm i --no-save meshoptimizer@0.22.0 && node scripts/custom3d.mjs <model.glb> <name> 8000
```

three.js is bundled into `vendor/three.min.js` with
`npm i --no-save three@0.170.0 esbuild && node scripts/vendor3d.js`. Only the parts the game uses
go in (every `THREE.Name` in `js/`), so rebuild it after using a new part of three.js; a test fails
until you do.

## Icons

Small pictures live in `assets/icons/`, each under a plain name listed in `js/icons.js`, in four
groups (one folder each):

- **Spells** (`spells/`, `ICONS.spells`): a spell's own picture, for its button. A spell names it
  as `icon` in `js/skills.js`; for the skill circles and the Skills page `PAINTED` in
  `js/skillart.js` names it, and the rest show their drawing. So far:
  - `taunt`: a bearded man shouting, the Guardian's Taunt (the owner's picture, 256 pixels across).
  - `shield-bash`: a red shield with a golden sun, striking sparks (the owner's picture).
  - `sweeping-slash`, `shield-wall`, `second-wind` and `guardian-strike` (the Guardian's attack button, in
    place of the weapon in their hand): the owner's too. Here they are 160 pixels across; Godot has its
    own copies of 256 in `godot/ui/icons/skills/`.
    A painted one fills its round button to the ring; the drawn ones are shown larger than before too.
- **Buffs** (`buffs/`, `ICONS.buffs`): something helpful working on a champion, shown on the
  **right** of their portrait (for the champion you play: under the health bar), outlined **green**. A
  spell names it as `buff`.
  - `heal-over-time`: a glowing leaf. Verdant Renewal and Spring Bloom.
  - The enhancers' party skills, on every champion while they last (`BUFF_ICON` in
    `js/skills.js`; stand-in pictures): `fury` a flame, `haste` a lightning bolt, `ward` a blue
    shield, `focus` an eye, `edge` a gleaming blade, `pierce` an arrow through armor, `shield` a
    glowing bubble (Vigor's shield, until it is used up; also a Shield Bubble while it lasts). `shield-wall`: a tower shield, on a
    tank while their Shield Wall lasts. `second-wind` and `blood-thirst`: while that skill works.
- **Debuffs** (`debuffs/`, `ICONS.debuffs`): something harmful on a champion, shown on the
  **left** of their portrait, outlined **red**. An ailment names it as `icon` (`AILMENTS` in
  `js/monsters.js`).
  - `bleed`: drops of blood (a stand-in picture). Bleed: loses 15% of the monster's attack in
    health every second for 4 seconds, which armor does not lessen. Dire wolves' bites cause it
    (30% of their hits); a new bleed starts the 4 seconds over rather than stacking.
  - `poison`: a green drop (stand-in). Poison: loses 6% of the monster's attack every second
    for 8 seconds, through armor. Ghouls (30%) and lizardfolk hunters (25%).
  - `chill`: a snowflake (stand-in). Chill: moves and attacks 30% slower for 4 seconds.
    Goblin shamans (10%, so it shows from level 1) and specters (30%).
- **Curses** (`curses/`, `ICONS.curses`): harmful dark magic, shown like debuffs.
  - `weakness`: a pale sword on a purple glow (stand-in). Weakness: the champion's hits do 25%
    less damage for 6 seconds. Banshees (25%) and troll shamans (30%).

An ailment's `eff` says what it does: `dot` (health lost every second), `slow` or `weak`, with
`pow` its strength. The monster card shows what a monster's hits may leave, and how often.

Badges blink in their last 3 seconds and show a count when there are several. To add an icon: a
small WebP (about 128 pixels across) in the right folder, its name in `js/icons.js`, and the
name where it is used. To give a monster an ailment, add `inflict: ['<ailment>', <chance>]` to
it in `js/monsters.js`. A test checks every picture exists and every name used is listed.

## Building interiors

Walk up to a building in town, or tap it on the map, and press **🚪 Enter** to walk inside (every plot building, the
Budget Inn and the Town Hall). You walk in as a champion who is there, or one with free time.

- Tap the floor to walk; champions path around furniture.
- Tap furniture to use it: some open the building's screen (Manage workers, Open the inn, Open
  defenses), others tell you about the place. The memorial lists the fallen.
- Tap a champion to chat (once a visit it nudges your bond, or sours it for clashing
  personalities) or to take control of them.
- Workers, chefs, guards, the party (training in the barracks), grieving champions (at the
  memorial) and champions relaxing at the lodge go about their business inside.
- **🔨 Build** shows the grid and a furniture catalog. Tap a piece, then the grid, to build it
  with materials. Tap your own furniture to move it or put it in storage, and pieces in storage
  are placed for free. The door must stay clear and nothing may block the way to the room's own
  furniture. Champions relaxing there use chairs, tables, couches and rugs.

Rooms are in 3D when **3D view** is on: a cutaway with the front wall down to a sill, stone walls,
plank floors, lit windows that follow the time of day, and the same animated champions as the
town. Furniture is built from shapes by what it is: hearths and braziers with flickering fire
light, bunks, tables set with plates, shelves of books or bottles, weapon racks, barrels, crates,
a cow in its stall, a glowing scrying orb and rune circle. The camera follows you a little closer
in, and pulls back to the whole room in Build mode, where the grid lies on the floor.

Champions have **wishes** (Units > Social): one or two pieces of furniture, picked by
personality, that they want in their own building (their workplace, the Town Hall for guards,
the lodge for everyone else). Each wish placed there raises their happiness (`WISH`).

Planned: furniture from crafting and the store.

## Magic Tower (work in progress)

Once the party reaches dungeon level 5, a Magic Tower can be built on any plot. Mages
work there as apprentices: every hour of study raises their Arcane study skill (a level every 24
hours, up to 10), and each level adds 2% spell power in battle. Study never raises a champion's
level.
**Enchanting** (tower level 6) puts an elemental rune on gear from the stash. 🔥 Fire adds
attack, ⛰️ earth defense, 💧 water health (all by item power), 🌪️ wind 4% move speed and 🌩️
lightning 3% critical chance. A rune on a weapon also deals 25% more damage to monsters weak to
its element. An apprentice must be studying there. Each try costs crystals and ore and can fail
(60% base, +3% per Arcane study level of the best apprentice, +10% when they walk that
element's path, up to 95%); a failure spends the materials but never harms the gear.

The tower screen also lists planned wings (spell research, elemental attunement,
scrying orb, grand library). To add one, give its `TOWER.wings` entry
`live: true` and write its feature.

## Project layout

```
index.html          Page markup (lobby, settings dialog, game screens)
css/*.css           Styles, one file per screen (base, town, battle, ...), loaded in the order
                    index.html lists them; the build joins them
assets/             Images (Emberlyn's portrait, the app icon) and fonts (fonts/, SIL Open Font License)
                    The fonts are trimmed to what the game can show, from the downloaded ones in
                    art/fonts: after wording with a new letter or sign, `pip install fonttools brotli`
                    and `python3 scripts/fonts.py` (a test says when)
js/                 Game code, loaded in this order. Data and rules files never touch the page (see
                    docs/PORTING.md and scripts/layers.js; npm run lint checks it):
  champions.js      Data: roles, stars, classes, elements, names, summoning, skins, legends, hero
  skills.js         Data: role, support, healer and damage skills, mage spells
  works.js          Data: what the buildings do, in numbers
  buildings.js      Data: buildings and planned ones, the inn's menu, the Magic Tower
  jobtables.js      Data: the town's jobs and the skills they train
  roomtables.js     Data: the rooms inside the buildings and the furniture to place there
  gear.js           Data: gear kinds, item types, who wields what, quality, grades, slots, runes,
                    consumables
  monsters.js       Data: monster kinds, families, depths, boss relics
  dungeons.js       Data: battle engine numbers, the goblin town, dungeon levels, breaks, exploring
  economy.js        Data: what work pays and what things cost (docs/proposals/ECONOMY.md)
  life.js           Data: leisure, wandering, wishes, weather, personalities
  ingredients.js    Data: ingredients from the farms, and those once brought back from the wilds
  game.js           Entry: loads every module in order; exposes their names to tests and the console
  platform.js       What the rules need from the device: storage, test switches (docs/PORTING.md)
  hooks.js          Signals from the rules to the screens: redraw, sound, battle HUD, effects
  core.js           Rules: the dice, the save and loading it, resource checks, RUN (a battle runs)
  clock.js          Rules: the world clock (a game day is one real hour of play; stops while away)
  tax.js            Rules: the tax: each champion's bill, who is on pace, the question a day before
  jail.js           Rules: the jail, the release after 30 days, and working off the debt
  taxview.js        Tax and debts on screen: the mark on a card, the question that stops the world
  jailview.js       The page of the jail and the debts at the Town Hall
  savecheck.js      Checks a save is sound before migration and writing
  mistpack.js       The trip into the Mist as it lies in the save, and whether it fits the town
  dom.js            Screen state (UI), page helpers (byId, qs, ctx2d), filling in the page's wording
  buttons.js        Which function answers which button: the Map's, the town walk's and a room's tables, filled in by each system's own file
  pages.js          Which file fills which page beside the Town: each page's own file says so
  settings.js       The player's settings (SET), kept between visits
  anim.js           Character animation: mood-based idle motion, legend glow
  weather.js        Daily forecast and current weather
  market.js         The open market: prices that fall with every sale and come back by the day
  money.js          Mana crystals: the town's money, the champions' purses, prices, a trip's pay
  portal.js         The portal: calling champions by itself, and a town with nobody left
  posts.js          Work that waits for whoever goes out on a trip or into a battle
  doorstop.js       Rules: the baker's loaf, a small moment on a morning, told once
  bowl.js           Rules: the innkeeper's bowl for the first to fall, a small moment, told once
  thirty.js         Rules: the page with thirty names, the Guild Master's small moment, told once
  homes.js          The Inn Quarter: how it opens, giving someone one of its six homes, who keeps it
  units.js          Champions: summoning and odds, stats, dungeon climb levels,
                    synthesizer (star essence), legends
  unitsview.js      The Units screen: a tall card per champion, a champion's page (figure left,
                    status right, tabs below), skins, fallen, codex
  pathview.js       A Guardian's Skills panel: the path, the six places, the passive and the mastery
  pathart2.js       The pictures of an Archer's paths' skills, until painted ones come (the others' are painted)
  synthview.js      The Synthesis page: whom to dissolve, and what it gives
  packview.js       The pack on a trip into the Mist: the same page as the Inventory screen
  tripgear.js       Its rules: changing gear between fights, taking what was found
  invview.js        The Inventory screen, over the whole screen: the figure with jewellery to its
                    left, armour and weapons to its right, then the bag or stash in a framed panel
                    with its tabs; the gear buttons and what tapping them does
  itemart.js        Pictures of every kind of gear, drawn as small SVGs (stand-ins for painted ones)
  skillart.js       Pictures of every skill (skill circles, Skills page), drawn the same way
  fig3d.js          A champion's 3D figure on its own little stage: still pictures for the cards,
                    a live figure (turned with a finger) on their page
  flatface.js       A champion's drawn face, for phones without 3D: portraits, cards, the map
  inventory.js      Gear rules: drops, equipping, the bag and stash
  potions.js        Potions: ordering, packing, which one is drunk
  relationships.js  Bonds, rivalries, grief, friendship events
  lodge.js          The Budget Inn: beds, the stable, chefs, happiness, upgrades
  lodgeview.js      The inn's screen: who sleeps where, chefs, upgrades and repairs
  homesview.js      The homes page: the six houses, and giving someone one
  farstart.js       How far out a party starts when the player has not said: halfway for a first trip and for 1★
  findkinds.js      Data: what a party finds in the Mist, what it pays, how often they ask, how far out
  finds.js          Rules: "They found something": the finds, when the party asks, how far out it goes
  findask.js        Rules: that question: what the card can answer, and what each answer does
  findmore.js       Rules: the traveler, the stone and the thick mist: when they ask, what each answer does
  findlast.js       Rules: what a find leaves for some hours (harder hits, less sight, more hunters)
  findwait.js       Rules: a question put aside by a fight, and what they choose when nobody answers
  findsview.js      The card with their question, in town and in the field; the how far out buttons
  findart.js        The card's pictures, drawn as small SVGs
  tripodds.js       Rules: the guild's warning, fitted to measured trips (scripts/tripodds.js)
  triptick.js       Rules: what a trip does at each step of a battle (camp, finds, the party's own mind)
  town.js           Buildings, workers, hourly production, building health and repairs
  townview.js       A workplace's page (workers, tower wings, enchanting), health bars
  brewview.js       The Apothecary's order on that page
  wildgate.js       Who is out of the town, busy or free; the seasons, finding ingredients
  gatehome.js       The closed Wildgate: a team still out in an old save comes home, once
  doorstopview.js   The baker on the Great Square, and what he says on the town's map
  bowlview.js       The innkeeper's bowl on the Budget Inn's page
  thirtyview.js     The page with thirty names on the guild's page, where nobody stands to tell it
  guildview.js      The Explorers' Guild: planning trips into the Mist, the pantry
  defenses.js       Walls, guards, patrols, the dungeon breaking open
  defensesview.js   The defenses screen: walls, guards, patrols
  combat.js         Which family holds each level, monster kinds, elemental matchups, battle results,
                    relics, level climbs
  burial.js         Rules: every death passes through here (battles, trips, hunger, the promotion
                    rite); a death in a battle is saved at once, and buried even if the app is closed
  mode.js           Rules: Normal or Hardcore, chosen once; the table of what Normal does differently
  hurt.js           Rules: in a Normal town, who fell and lies in bed, and for how long
  modeview.js       The choice of a mode, the mark of a Hardcore town, its records, who is hurt
  deathnote.js      Rules: a line written down at each death, in two places, and read as the game opens,
                    so the fallen stay dead even when the save was refused or came too late
  raid.js           Real-time battles: the battle in progress, and starting one (party, monsters)
  raidmap.js        Rules: the ground a battle is fought on, and where the packs stand
  raiddefense.js    Rules: a dungeon break: the town's ground, the waves, how the defense ends
  raidresults.js    Rules: how a battle ends: what a win pays, loot, what was used up
  lobbymenu.js      The lobby's menu bar (Champions, Party, Inventory, Recruit): the Party (five
                    cards, three above two, with ⓘ and ⇄) and Recruit screens (Inventory is in invview.js)
  raidscreen.js     The battle screen: opening it, its bar's buttons, each frame, and the HUD
  raidtaps.js       A finger on the battle's picture: tap to select and order, hold for a monster's card
  raidwheel.js      The fingers on the wheel of abilities and the belt: tap, hold to see the range, slide to aim
  raidloop.js       The battle's every frame: the fight moves on, the picture is drawn, the HUD written
  raidhudmist.js    The HUD's parts in the Mist: the top line, the job's note, the pack's button
  raidparty.js      The party on it: the champion you play large at the top left with their bars, the
                    others small below, badges, changing places (css/raidparty.css)
  ahead.js          What a battle needs, made ready on the portal's or the Guild's page: the party's
                    portraits and the battle's shaders, in small steps while no finger is down
  fingers.js        The fingers (and mouse buttons) on the screen now, for what must wait until they lift:
                    the half-minute timer's drawing of the whole page anew (main.js), the work ahead
  tactics.js        Saved party choices, roles and shared formation positions
  raidfight.js      The fight itself: each step: the clocks, whose turn it is, bodies kept apart, how it ends
  raidchampions.js  Rules: one champion's turn: their clocks, their orders, the march, how each kind fights
  raidmonsters.js   Rules: one monster's turn: its wounds, whom it goes for, its red circle, its hit
  tankswings.js     Rules: which of a tank's three swings is next, and the short step each takes on the move
  raidhits.js       Rules: who is hurt and by how much: blows, ailments, armour, whether a shot lands, falling
  raidmove.js       Rules: waking a pack, walking to a spot, the nearest monster and the one to go for first
  dash.js           Rules: dashing out of harm's way, how far and where to
  raidcasts.js      Rules: whose skills wait for the player, stepping out of red circles, casts and breaking
                    them, Shield Bash, and the goblins with a trick (shaman, powder goblin)
  raidrest.js       Rules: resting after a fight, how long it takes and what ends it
  supportskills.js  Rules: enhancers' and sabotagers' skills, when they use them, banners and snares
  supportmarks.js   How those look: the pictures beside health bars, the banner, the snare
  castmarks.js      How casts, dazes, a chant's fury and the powder goblin's keg look
  restview.js       The Rest button, and champions sitting down
  raidskills.js     What champions do in a fight: skills, spells, wall and taunt
  raidheals.js      Healers' heals: the bubble, whom a heal reaches and what it gives
  classskills.js    Rules: each class's own skills, what one element alone does, the necromancer's dead, Cleanse
  goblinprops.js    The goblin town's props in 3D: what stands on each closed spot, its fires, which are drawn
  townwalls.js      Rules: the goblin town's houses as closed ground; where one of a pack may stand
  classpick.js      Rules: whom such a skill would take now, asked by the skill and by its held button
  classtables.js    Data: the numbers of those skills
  pathtables.js     Data: who has paths, their skills, passives and masteries
  pathtables3.js    Data: the healer's rows of those tables
  pathtables2.js    Data: the same for whoever shoots (so far the Archer's three)
  guardpath.js      Rules: choosing a path, which skill may stand where, the mastery
  pathfight.js      Rules: the passives in a fight, barriers, wounds put off, who takes what of a blow
  pathspells.js     Rules: what paths that cast from afar share: later strikes, fans, a ward's burst
  crumble.js        Rules: the Veilweaver's every third hit on a monster, which bursts
  rains.js          Rules: a Rainwright's second fall of arrows, and when one who acts by themselves shoots what
  tightline.js      Rules: a Gatekite's cord, pushing a monster off whom it hunts, arrows round a friend
  setheels.js       Rules: a Stillstring's settled shots, red feather and range stake
  shotwho.js        Rules: whom an Archer's single shot is for
  pathtables4.js    Data: the same for the Assassin's three paths
  seams.js          Rules: a Stitchknife's Seam: six stitches on one monster and its last pull
  openings.js       Rules: when a monster is open to a Hushsteel, and the blow that uses it
  backs.js          Rules: a monster's back, a Gloamstep's hiding, walk round behind and step there
  blades.js         Rules: what the Assassin's three paths share: a blow's strength, and the moment for each skill
  pathart4.js       The pictures of their skills, until painted ones come
  chains.js         Rules: the Hellbinder's pact: who is in chains, and what echoes in them
  stormname.js      Rules: the Storm Thief's False Name: the bolts that seek, and their sparks
  buds.js           Rules: the Briarsage's buds: who gets one, when it opens, what it heals
  reddoctor.js      Rules: the Red Doctor: what harm gives back to a friend, its limits, and open veins
  pathheals.js      Rules: what a healer's paths do for friends: the heals, Held Note, the circle, the march
  pathskills.js     Rules: the paths' skills with a button (`npm run paths` sets the paths side by side)
  classskillsfx.js  How they look, in both views: the marks on the ground and the signs on a body
  classskillsover.js What stands or flies over those marks
  classskillskit.js The pen both draw with: spokes, streaks, inked lines
  classskillsound.js How they sound
  classskillart.js  Their pictures
  relearn.js        Rules: which skills a class can learn; an old save's champions trade, once, a skill that
                    left their class
  selfheal.js       Health of their own in a fight: Second Wind, Blood Thirst, regenerating gear
  raidorders.js     Rules: a healer's long heal, carrying out orders, bag items, abilities and casting
  raidcontrol.js    The player's controls on screen: the panel and button wheel, rings, taps
  potionwheel.js    The potion button in a fight, and choosing another
  raiddraw.js       Drawing battles on the flat map: the camera and the order of the layers
  raidground.js     The ground of a battle on the flat map (the 3D floor is painted from it too) and a defense's scenery
  raidscenery.js    What stands on that ground: wall and gate, trees, ruins, pillars, fires, freed plazas
  raidfigures.js    Everyone on the flat map: the fallen, monsters with their bars and signs, clones, champions
  raidmonsterdraw.js  One monster on the flat map, by its kind or family
  raidunitmarks.js  The marks on the ground round a champion (both views) and the Mist's camp
  raidfxdraw.js     What flies and flashes on the flat map: arrows, bolts, slashes, rings, heals, puffs
  hero.js           The character creator: a hero for a town that has none, and what a name may be
  openingdata.js    The opening of a new town: every amount in it (who the five are, the street, its goblins)
  opening.js        Rules: the opening's steps, the five, choosing one, the weapon, who comes along
  openingstreet.js  Rules: the street fight, its guards, waves and lessons
  openingview.js    The opening on screen: bells, the choice, the arrival, setting out, the last word
  openingstage.js   The five in 3D before the portal
  openingtown.js    The crowd that cheers at the portal in the town, and the smith with the weapon
  openingstreetview.js  The street's lessons and last words over the battle, and the street on the flat map
  openingstreet3d.js    The street in 3D: the town's own houses, evening light, the barricade
  drawkit.js        What every drawing file shares: the battle's clock, a number kept from 0 to 1, a scatter, a circle, a line
  fx.js             Battle polish: lunges, knockback, sparks, screen shake, dust and floor details (visual only)
  hitfx.js          How a blow reads: glints, slashes, claws, bolts and dust (visual only)
  groundmarks.js    What a blow leaves on the ground: warnings, cracks, each skill's own mark and what falls on it
  woundmarks.js     What shows on someone: blood, fire, poison and frost, an enhancer's sparks, a self-heal's glow
  hitnumbers.js     Damage numbers that keep clear of each other
  delve.js          Exploring a level: doors, chests, sight, leading the party,
                    Hold and Engage, what the party can see
  delvemap.js       Rules: building a level of stone halls: rooms, corridors, doors, what stands in them
  delvewalk.js      Rules: the halls' walkable grid, a clear way between two spots, walking round corners
  follow.js         How the party walks behind its leader between fights: their trail, making way, single file
  delvedraw.js      Drawing an explored level on the flat map: halls, props, darkness and torchlight
  loot.js           Crystals on the ground where a monster fell, until a champion walks by (looks only)
  minimap.js        The map in a battle: dragged and zoomed, only as far as the party has explored
  moninfo.js        The monster card in a battle: tap or hold a monster to see its numbers
  newest.js         Newer versions: the start screen offers to restart into one that came while playing, and
                    a town saved by one waits until it is here
  onewindow.js      One window plays at a time: an older one stops when the game is opened again
  store.js          Skin store
  map.js            The Map screen: the town from above, its stores and build bar; a tap on a button goes to whoever answers it (buttons.js)
  mapbuild.js       What the Map's Build, Upgrade and Repair buttons do
  mappanel.js       The panel of a place on the map: what it is, what it costs, its buttons
  mapmist.js        The Mist's offer at the Guild: the trip under way, or what to pack, how far and which posting; the way out with the guild's warning; what its buttons do
  mapart.js         The pictures of the town's buildings on the map and in the build bar
  sbmap.js          Drawing the map: Stonebridge from above, with its places to tap
  wander.js         Town wandering (rules): who has free time, hourly finds and meetings
  wanderview.js     Wanderers walking the map's streets, and their panel (and talk) when tapped
  interior.js       Building interiors: walking in and out, taps, the panel, each frame
  interiorroom.js   A building's room in numbers: its size, its furniture and who is inside
  roomsay.js        What each piece of furniture tells you, with the town's numbers of that moment
  interiorwalk.js   Ways round the furniture, and where the people inside head for next
  interiortalk.js   Talking with a champion, inside or in the streets
  interiorbuild.js  Build mode: placing, moving and storing furniture
  interiordraw.js   The room drawn flat, without 3D, and small drawing helpers
  wishview.js       Champion wishes for furniture, shown in Units > Social
  townplaces.js     The places of the town you walk: lots, fixed places and the square's things
  townwalk.js       The town you walk: opening it, who is out in it, where a tap on the panel's buttons goes (buttons.js), each frame
  townwalkpanel.js  What the panel there says: a place, a thing, a person, who to walk as
  townwalkguide.js  Its list of places to go to, and what a tap on it does
  townwalkwho.js    Who you walk as: the Walk as buttons
  townwalkout.js    Leaving the streets for the map, a place's panel or a town screen
  townsfolk.js      Who is out in Stonebridge and where they go: errands, shifts, patrols
  townfx.js         Small visual helpers the views share: motion on or off, dark edges, rain and snow
  ../vendor/three.min.js  three.js (MIT), bundled by scripts/vendor3d.js
  assets3d.js       The 3D models, textures and animations, packed from art/ by scripts/pack3d.mjs
  packs.js          The models kept as files of their own (assets/packs), listed by scripts/packs.mjs
  stonebridge.js    Stonebridge, the new town: its layout as numbers (streets, levels, rows of houses)
  stonebridgelanes.js  Its courtyards, back lanes, ring road and the places a walk can be sent to, as numbers
  stonebridgedress.js  The streets' dressing as numbers: lamps, trees, benches, barrels, signs, pennants, a fence and stones along the streets and at the doors
  stonebridgeground.js  Its ground: how far the game draws it, heights, stairs and the canal
  stonebridgespots.js   Where each building, lot and the portal stands, and the spot before its door
  stonebridgeblock.js   What blocks walking there: buildings, stakes and what the player has built
  stonebridgebuilt.js   What the player has built on the lots, and the portal, as boxes for walking (from the save alone)
  stonebridgewalk.js    Walking step by step, and slipping round small things by the stick
  stonebridgeroute.js   Finding a way from one point to another
  stonebridgesolids.js  Where in Stonebridge a champion cannot stand (made by scripts/stonebridgedata.mjs)
  stonebridgemodels.js  Which model stands where in the Great Square district, in few letters (made by scripts/stonebridgedata.mjs)
  stonebridgeplaces.js  The same written out in full (PLACES): what everything else reads
  square3d.js       Stonebridge, the town in 3D: the Great Square, walked in the Town's street view
  square3dramp.js    The streets that slope between levels (stairs of kind 'ramp'): the ring road onto the terrace
  stonebridgetrim.js The terrace's grass banks, the hanging signs and the washing lines: where they are, what blocks walking
  stonebridgeclutter.js  Grass tufts, wildflowers, mossy stones and damp at the walls all over town: where each is, by rule from the houses, lanes and walls
  square3dtrim.js    Draws those, as one mesh
  square3droofs.js   The houses' roofs in different colours, by where each stands
  square3dsmoke.js   Smoke from the chimneys near your champion
  square3dbridge.js  Covered bridges between houses: House B's upper floor, cut off and hung over a lane
  square3dbuild.js  Building its scene once: terrace, stairs, grey shapes, and the models as they come
  squeeze3d.js      Packs pictures to a quarter of the graphics memory, on phones that can read them so
  square3dground.js Its paving, street wear, the square's inlay and the mist at the edge
  square3dclutter.js  The grass tufts and wildflowers along Stonebridge's walls, all in view drawn in two goes
  square3dlife.js   The square's flower tubs, lamplight and fountain water
  square3dkeepers.js The shopkeepers: who stands where, and their greeting
  square3dsight.js  Many copies drawn as one, and buildings that fade out of your way
  shade3d.js        Shadows and people out of view are left out, with the same picture
  square3dview.js   Its camera: the turn and zoom buttons, the wheel, a pinch, and what counts as a tap
  square3dplaces.js Stonebridge's places: where each building, lot and the portal stands, picked by a tap
  square3dparts.js  Helpers for what Stonebridge builds by hand: shadows, flat-coloured shapes joined into one
  square3dlots.js   What stands on a building lot: its paved ground and the house of a building without a model
  square3dportal.js The dungeon portal on the Great Square: its ring, glow and the light on the ground
  square3dnames.js  The names over Stonebridge's places, and which of them have room on the view
  square3dfolk.js   The people of Stonebridge: their figures, names and speech bubbles, and taps on them
  square3dtalk.js   Over people's heads: names and posts, the "..." bubble, short lines nearby
  square3doutline.js The outline round whoever you can talk to, and the view moved up while you talk
  callbox.js        The small box for someone who speaks to you unasked; any view can use it
  talkbox.js        The conversation box in the streets: a face, a name and words on parchment, in pages
  square3dworks.js  What the town has built (garden, lane, fountain, pennants), bunting and candles
  square3dnight.js  Stonebridge after dark: lit windows and pools of light under lamps and doors
  town3d.js         What every 3D view shares: the one renderer, made once, and the checks that turn 3D off
  town3dart.js      Unpacking the 3D art: the kit, materials, figures, their moves, champions' own models
  town3dcam.js      The camera every 3D view looks through (CAM3), and the size of the picture
  town3dgfx.js      Graphics quality: the levels (GFX), stepping Auto down, the battery saver, shadows
  town3dkit.js      Building blocks: kit pieces merged into few meshes, roofs that take a colour, drawn textures
  town3dfree.js     Freeing graphics memory when a view closes, and keeping the shaders built so far
  town3dfig.js      Champion figures for every 3D view, what they hold, how they move
  town3drig.js      Champions with a model of their own (T3CUSTOM): which is theirs, rigged or a puppet
  delve3d.js        Dungeons in 3D, part 1: building the scene, its light and textures, fog of war
  delve3dhalls.js   Dungeons in 3D: stone halls, their floors and walls
  delve3dtown.js    Dungeons in 3D: the goblin town's ruins, and the painted ground of every open map
  delve3dfield.js   Dungeons in 3D: the field of a town's defense
  delve3dprops.js   Dungeons in 3D: doors, chests, torches and fires, which change as a level is explored
  delve3dfig.js     Dungeons in 3D, part 2: monsters and champions in the halls: making a figure, who has one each frame
  swingpose.js      How a tank's three swings look on the figure: the stretch of the clip and the body of each
  delve3dpose.js    Dungeons in 3D: how one figure stands and moves each frame, and how the fallen come to rest
  delve3dflow.js    Dungeons in 3D: the green flow of a heal over time around a champion
  delve3dpaint.js   Dungeons in 3D, what is drawn as one: champions' clothes, the party's rings, one palette for all
  beast3d.js        Dungeons in 3D, four-legged beasts: the shape of wolves, hounds and the hart, and how it moves
  beast3dshape.js   The beasts' bones and shape, made from numbers, part by part
  beast3dclay.js    What a shape is made with: skins round rings, tufts, single faces
  battleshaders.js  Every shader a battle can need, asked for in one place: on the page before it, or as it opens
  delve3dready.js   The figures of monsters not yet in sight, made ahead one a picture, so that none is built as it appears
  delve3dframe.js   Dungeons in 3D, part 3: camera, each frame, taps
  delve3doverlay.js Dungeons in 3D: rings and warnings on the floor, health bars and numbers over the screen
  delve3dlight.js   Dungeons in 3D: who casts a shadow, the fires' flicker, the glow and dark corners
  inside3d.js       Building interiors in 3D, part 1: the room, its furniture and Build mode's grid
  inside3dparts.js  Building interiors in 3D, what they are made from: shapes, flames, light, fitted furniture
  inside3dpieces.js Building interiors in 3D, one piece of furniture: finds in the four lists below what it looks like
  inside3dcommon.js  Rugs, hearths, beds, couches, benches, chairs
  inside3dworkroom.js Anvils, tables, racks, shelves, armor stands, dummies
  inside3dstores.js  Cauldrons, barrels, coal, crates, hay, sacks, the stall, the ladder
  inside3dsmall.js   Candles, plants, statues, the orb and the rune circle, the kitchen, lamps
  inside3dframe.js  Building interiors in 3D, part 2: camera, each frame, taps
  ui.js             Screen switching, lobby, fairy tips, draw()
  unitspage.js      The Champions page's buttons: swap into the party, promote, retrain, skins
  text.js           The game's wording (tips, Settings, building panels, Units, trips): t('key') looks a line up
  crash.js          The crash screen: an unexpected error shows a message and a report to copy
  audio.js          Sound effects (the rules ask for sounds with a signal)
  settingsview.js   The settings dialog, and the text's size
  goblintricks.js   Three goblins' tricks: the knight's shield, the kobold's snare, the archer's red line
  trickmarks.js     How those look, on the flat map and in 3D
  fightkit.js       Rules: what every part of a fight asks: lines and angles, red marks, how hard a blow is
  gather.js         Stay close: the switch that keeps everyone by the leader (its button: gatherview.js)
  aim.js            Area skills aimed by hand: which, how far, and who stands in the area
  aimview.js        The thumb that aims them, and the tank's Sweeping Slash
  stick.js          The on-screen stick: a thumb on the left half walks (town, rooms, battles)
  slidedash.js      Sliding down on the big attack button to dash, its ring and arrow
  nearby.js         What is near you: lit up with its name, and a button to talk, enter or open
  keys.js           Keyboard play (walk, talk, command in battle) and spoken descriptions of the 3D views
  main.js           Startup: save migration, buttons, the 30-second game tick
scripts/serve.js    Local preview server
scripts/build.js    Bundles everything into dist/skyhold.html
scripts/artpack.js  How the build writes the 3D art in fewer letters (and checks it unpacks the same)
scripts/packgrid.js  How the map of where nobody can walk in Stonebridge is written in few signs
scripts/packplaces.js  The same for where its models stand
scripts/fonts.py    Trims the fonts in art/fonts into assets/fonts
scripts/appdownloads.js  What the phone app downloads: first visit, opened again, an update (KB)
scripts/balance.js  Balance sweep: plays levels headless many times (npm run balance)
scripts/road.js     The goblin road walked many times by the rules alone (npm run road)
scripts/trips.js    Whole trips into the Mist, played by the rules alone (npm run trips)
scripts/kits.js     What a party brings besides a healer, for those two reports
scripts/tripodds.js Plays many trips and fits the guild's warning to them
scripts/openingplay.js     Plays the opening's street many times with each of the five
scripts/openingjourney.js  Plays what follows it: the goblin town, the first trip, the first month
scripts/potionworth.js  What potions are worth, with and without a healer (npm run potions)
scripts/balancemist.js  The same for single fights in the Mist (npm run balance:mist)
tests/              The test suite (npm test): run.js, lib.js helpers, *.test.js cases in a browser
tests/rules/        The rules' own cases, in plain Node (npm run test:rules): lib.js, world.js
art/                3D art: Kenney's Retro Fantasy Kit and Animated Characters Retro (CC0),
                    Quaternius' figures and clips (quaternius-chars);
                    art/fonts holds the fonts as downloaded (scripts/fonts.py trims them);
                    art/custom holds champions' own models; art/scenery, art/dungeon,
                    art/props and art/monsters are ready for new models (each has a README
                    on what goes in it and how big a model may be)
```

Each file is an ES module: it `export`s what it declares and `import`s what it uses from the
others. `js/game.js` loads them all (`main.js` last, which starts the game), and `npm run build`
joins them into one plain script with [esbuild](https://esbuild.github.io). three.js and the 3D art
stay plain scripts loaded before the game (`THREE` and `A3D`).

Things modules ask of the code:

- A module cannot assign another module's variable. Shared state lives in objects that any file
  can change: the save `S` (replaced whole only with `setS()`), the screen state `UI`, the settings
  `SET`.
- Two modules may import each other, but then neither may use the other's names while loading
  (outside a function): the load order between them is not fixed. `tests/rules/modules.test.js`
  checks this.
- The tests and the browser console reach every exported name from the page (`S`, `draw()`, ...),
  read-only; `js/game.js` sets that up.

Saves live in the browser's `localStorage` under `skyhold` and `skyhold-settings`, same as before. Browsers keep saves per site, so progress carries over only when the new version is opened from the same address as the old one.

### Automatic recovery

Skyhold keeps one playable town per browser origin. A successful save also updates
a hidden recovery copy. If the main save is missing or damaged, Skyhold tries that
copy automatically and tells you what happened. Deaths and confirmed resets update
the copy too. There are no selectable restore points, manual imports or exports.

- If saving fails, keep this tab open. Enable site storage or free space **without
  clearing Skyhold's site data**, then choose **Retry save**.
- If only the recovery copy fails, the main save succeeded. Retry to restore
  backup protection. Skyhold tries to discard the outdated copy to avoid reviving
  fallen champions.
- One window plays at a time (`js/onewindow.js`). When the game is opened again,
  the older window stops and saves nothing more; **Play here instead** loads the
  town there and stops the other one.
- Every death is written down the moment it happens (`js/deathnote.js`): in room
  kept free beside the save, and in a second storage that confirms each write.
  The one beside the save is crossed out only once the save and its backup show the death and
  the second storage has answered. The notes are read as the game opens, and whoever is named
  in one is buried. A Normal town that becomes Hardcore is written down the same way.
  If nothing at all accepts the note, the fight stops until **Try again** works.
- After an error at the start, **Keep playing anyway** saves nothing, and a message says so. Deaths
  are written down all the same, so whoever falls then stays dead.
- A town saved by a newer version does not open in an older one: the start screen offers **Get
  the newest version** (`js/newest.js`) and nothing else, and the saved town is left alone.
- Both copies live on this device. Clearing site data or losing the device can
  remove both. Automatic recovery cannot undo that.

**Start over** asks a clear yes or no first (`js/ask.js`), so a double tap never erases a
town. Yes replaces the town only if the browser accepts the write.

Every save carries its layout version (`S.v`). A change that needs old saves reshaped adds a step
to `SAVE_STEPS` in `js/core.js`; steps only reshape, they never give or take anything.
`tests/saves/` holds real saves made by older versions of the game, and a test loads each one:
nobody is lost, no resource changes, everyone holds a weapon, every tab draws. When you add a
step, add a save from the commit before your change:

```bash
node scripts/oldsave.js <commit>
```
