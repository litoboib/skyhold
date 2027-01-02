# Notes for working on Skyhold

Read this first. README.md has the full detail; this file is what matters most for a new session.

## What the game is

A phone-first fantasy auto-battler with island town management. The look aims at Diablo 4 /
Path of Exile 2: 3D, seen from a high tilted camera. Phones come first, **held sideways**: every
screen must fit 640x360 (and 844x390) and work by touch, with keyboard play as an extra.

**Decided by the owner (20 December 2026): phones will be played sideways (landscape), with the
camera zoom, angle and scale of Diablo Immortal**, everywhere in the game (26 December 2026: "game
wide including town perspective"). Measured from the owner's screenshots: a champion 15% of the
screen's height, looking down at 45 degrees. Town, battles, the Mist and rooms share one camera,
`CAM3` in `js/town3dcam.js`; in Stonebridge's streets people stand life-size (1.8, `GROWN`). **Sideways only (21 December 2026):** the screens are laid out for
landscape (`css/last.css`, "Sideways screens": tabs as a rail on the left, the town and battles
fill the screen); an upright touch phone is asked to turn, and the installed app opens sideways.
Tests that size a phone use sideways sizes. The town
then becomes Stonebridge, starting with the Great Square and a few empty lots; champions start
with no home and stay at an inn (details to design with the owner).

## The owner's rules (do not change without asking)

- **Two modes, chosen when a town is founded (the owner, 31 December 2026 and 1 January 2027;
  docs/proposals/MODES.md, `js/mode.js`).** **Hardcore: permadeath.** Fallen champions stay dead.
  **Normal:** whoever falls wakes at the inn, hurt for 3 days of the world (the whole party too, and
  the player's own hero; crystals they carried are lost, gear kept; one who fell in a won fight
  shares in the win). A Normal town may become Hardcore, never the other way; a town without a
  mode is Hardcore, and only Hardcore earns honours. In neither mode: save export/import, save
  slots, or anything else that would let a player undo a loss. What Normal does differently is one
  table (`NORMAL` in js/mode.js): change a line of it only at the owner's word.
- **Save versions are fine** as long as an upgrade never makes the game easier. (Four exceptions, by the
  owner's word: tanks of a kept town without a shield were handed a basic one, 31 December 2026; a game
  without mana may be easier for careless parties with a healer, 1 January 2027; and a kept town was paid the
  usual price for the mana potions it still had, found ones too, 2 January 2027; and a Gravewarden, a
  kept town's too, takes 90 of each 100 damage as the Vanguard does, 2 January 2027.)
- **No healing in combat.** A champion is in combat until they have gone RAID.calm (8) seconds
  without attacking, casting a spell, being hit, being a monster's target or standing within an
  awake monster's attack range, and nobody rests while the party has a fight on (25 December
  2026: while an awake monster is after any of them). In combat, health
  comes back only from a healer's spells (including heal-over-time spells; for a healer on a
  path also what the path gives, each heal with a limit: js/pathtables3.js, the owner's word), potions, and what a
  champion's own class skill or worn gear gives (all in the data tables: `TANK_SKILLS` and type
  `leech` in skills.js, `regen` in gear.js; js/selfheal.js), nothing else (24 December 2026: a party
  can venture without a healer). A healer must stay worth more than all of these. Out of combat,
  their health slowly refills (RAID.hpRest). Champions come back to full when they return to base, and
  every battle starts at full health.
- **No mana (1 January 2027).** Skills cost nothing and wait only their own time (`cd`). Mana potions
  went with it: their share of what is found is nothing (`BAG.none`), never more healing.
- **No retreat (25 December 2026).** A dungeon battle and a town's defense have no Retreat or Fall
  back button: the party wins or falls (Leave comes with the win). The goblin town is won once its
  warchief is slain, whatever goblins are left (30 December 2026).
- **Every champion is summoned with one weapon** (common, low grade, chosen by class; a tank with
  sword and shield, 31 December 2026: Shield Bash needs the shield) **and basic
  clothes**: cloth shirt, cloth pants, basic shoes, basic gloves and basic belt, with very little
  defense (STARTER_CLOTHES in gear.js).
- Free art is fine for now; there is no art budget yet.
- **Portraits grow with stars (planned, for when the owner adds unit pictures).** Each star
  promotion should make a champion's portrait look more impressive: a "cooler" version per star,
  not only more stars under it. Plan picture slots per class and star (`portrait()` in hero.js).
- **Before starting on new 3D art** (new models, textures or lighting), remind the owner of the
  read-only art and speed check in `docs/proposals/ART_DIRECTION.md` (section 16) and offer to run
  it first. The owner asked to be reminded then, not before.
- Deferred until the owner decides: difficulty curve, taverns, furniture crafting, bounties,
  Magic Tower wings, multiple parties, kitchen/recipes, a rigged model for Mara.

## How the code is laid out

- `index.html` + `css/*.css` (one per screen, in index.html's order) + `js/*.js` (ES modules). `js/game.js` imports every module in
  load order and exposes each export on `window` (read-only) for tests and the console.
- `vendor/three.min.js` (only the parts of three.js used; rebuild with `scripts/vendor3d.js`)
  and `js/assets3d.js` (the 3D art) are plain scripts that set the globals `THREE` and `A3D`.
- **How the menus look (the owner's choice, 25 December 2026: iron and gold, with our own drawn
  pictures in place of emoji):** `css/looks/*.css`, loaded last, over the screens' own sheets. A new
  emoji in the wording needs a drawing in `js/pictoart.js` and a line in `js/pictomap.js` (a test names those without one).
- Game data tables: `monsters.js`, `gear.js`, `buildings.js`, `ingredients.js`, `skills.js`.
- All player-facing wording belongs in `js/text.js` (`t('key', {parts})`); lint stops at a sentence elsewhere.
- **Layers (docs/PORTING.md, for a future move to Godot or Unity):** data and rules files
  (`scripts/layers.js`) never touch the page, sound or 3D. They tell screens what happened with
  signals (`emit()` in `js/hooks.js`), reach the device only through `js/platform.js`, and do not
  read `UI` or build HTML. `npm run lint` enforces it; `todo` in layers.js is empty and must
  stay empty. **No file of `js/` that is not a table grows past 600 lines** (`scripts/sizes.js`, also in
  lint; the systems and how the ten longer files are to be cut: `docs/MODULES.md`). Screen state and page helpers (`UI`, `byId`, `qs`, `ctx2d`) are in
  `js/dom.js`; settings (`SET`) in `js/settings.js`.
- `S` (core.js) is the save (shape in `types/save.d.ts`; add new fields there): change it with
  `setS()`. Screen state lives in the `UI` object (dom.js).
  A module cannot assign another module's `let`; use an object field or a setter.
- 3D views: `town3d*.js`, `delve3d*.js`, `inside3d*.js`; their shapes are typed in
  `types/view3d.d.ts`.
- **Two builds for art:** new models (`art/custom/*.glb`) are never packed into the game file.
  `node scripts/packs.mjs` shrinks them into `assets/packs/`; the phone app (`dist/app`) downloads
  them, the single file goes without (those champions keep the usual body). README: "3D art".
- **Stonebridge (the new town):** its layout is `js/stonebridge.js`, its walking rules the `js/stonebridge*.js` beside it; the grey
  box (`tools/greybox/`) is where buildings are placed. After moving a building or changing a
  model there, run `node scripts/stonebridgedata.mjs` (what blocks walking and where each model
  stands) then `node scripts/townpacks.mjs` (the game's lighter copies, `assets/packs/town-*`).
  Stonebridge is the Town whenever 3D runs (`js/square3d.js`, its places and lots in
  `js/square3dplaces.js`, the people in it `js/townsfolk.js`, drawn by
  `js/square3dfolk.js`); phones without 3D get its map (`js/sbmap.js`). The old island town is
  gone (docs/proposals/TOWN_IN_GAME.md, section 7).
- Randomness that changes what happens goes through `rand()` in core.js (visual touches may use
  Math.random, only in the files lint allows), so a seed (`SKYHOLD_SEED`) replays a game.

## Commands

```bash
npm start            # serve the game at http://localhost:8080 (modules need http)
                     # add ?dev for the developer panel (source only, never in the build)
npm run test:rules   # the rules alone, in plain Node (seconds): run it while working on a rule
npm test             # all tests: the rules, then the browser (minutes); npm test -- gear 3d for some
npm run test:dist    # build dist/skyhold.html and test that
npm run lint && npm run types && npm run format:check   # types: a value that may be missing must be checked first
npm run balance      # seeded level 1 balance report; --save to update scripts/balance.json
npm run road         # the goblin road by the rules alone: how often somebody falls in each area
npm run paths        # a Guardian's three paths beside each other, on level 1's goblins (-- mage, -- archer, -- assassin, -- healer: theirs)
npm run trips        # whole trips into the Mist by the rules alone: who comes home, with what
npm run balance:mist # seeded report of single fights in the Mist; --save to update scripts/balancemist.json
npm run soak         # the game plays itself for 120 days (fighting level 1), checking nothing impossible happens
npm run coverage     # which lines no test runs (coverage/index.html)
npm run art -- <dir> # rebuild all 3D art from the unzipped Quaternius packs (README: 3D art)
npm run build        # dist/skyhold.html (one file, opens from disk) and dist/app (installable)
npm run trace -- report.txt   # turn a crash report from the built file into source lines
```

**Tests stay on dungeon level 1 (the goblin town)** until the owner says otherwise: no test, balance
case or soak run enters a deeper level.

Run lint, types, format and the related tests while working. Run everything before a commit.
GitHub runs it all on every pull request and on main (`.github/workflows/check.yml`).

## Habits that keep things working

- New wording: add a key to `js/text.js`; tests fail on raw keys showing on screen.
- Values that may be missing (null/undefined) must be checked before use (`npm run types`).
  For one that must be there (the 3D view while it draws, the lodge once loaded) write
  `have(x)` (core.js): it stops with a clear error if it is not. Page elements always there:
  `byId('id')`, `qs(root, '#sel')`; a canvas's 2D surface: `ctx2d(cv)` (dom.js).
- New THREE.Name: run `scripts/vendor3d.js` (a test checks the bundle has every part used).
- A test that only asks what the rules do goes in `tests/rules/` (`withGame`, no browser); one that
  needs a screen, 3D, sound or a reload goes in `tests/` (`withPage`).
- Tests: a new file that judges the 3D picture goes in `FULL` in `tests/quality.js` (others draw at Low
  or, in `FLAT`, not at all).
- Tests: every case opens its own page or game; never rely on another case. Use `started(page)` and
  `reloadWith(page, raw)` from `tests/lib.js` instead of fixed pauses. Give a wait or a tap no time limit
  of its own: the usual one is a minute, and `npm run lint` stops at a shorter one (`scripts/waitrule.js`).
- Changing the save layout: add a SAVE_STEPS step and `node scripts/oldsave.js <commit before>`.
- Picture baselines (`tests/pictures/`): only update them (`npm run pictures`) for an intended
  look change.
- Changing battle numbers: run `npm run balance` and compare with `scripts/balance.json`.

## Working with the owner

- Explain in plain words; the owner is not a programmer.
- If the owner interrupts or says stop, stop and wait.
- Do not open pull requests unless asked.
- Changes are batched: while a pull request is open, add new work to it rather than opening
  another. The owner merges when happy with the lot (after trying it in the preview), and
  merging is what puts it on the phone app (GitHub Pages, `.github/workflows/site.yml`). After a
  merge, start the next batch from the new main.
