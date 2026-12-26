# Stonebridge | Camera and Great Square scenery

This pass was made while Stonebridge was still a preview; pull request #25 merged it. **Stonebridge is the town now** (22 December 2026): the Settings switch, the Stonebridge button and the old island town are gone. Phase 3 is still paused.

Open the game in a WebGL browser in landscape, create a hero if needed and choose Town (3D view must be on in Settings). Tap a place or a person to walk there, steer on the left, pinch or scroll to zoom, and use the upper right buttons for rotation, zoom and reset. The centre house button restores north and the default distance.

## For Claude

Choose just one source route. These supersede the previous filenames below.

- Stonebridge-Upgrade.patch applies after the first Stonebridge patch or ZIP.
- Stonebridge-Full.patch includes both Stonebridge passes and applies to public base 24657fa2c849103dad7ed2292fc5750341cb187d or Phase 2. It leaves unrelated gameplay alone.
- Stonebridge-Square-Changes.zip includes Phase 1, Phase 2 and both Stonebridge passes as changed files for the original public base. Preserve independent edits before overlaying. The project assets and unchanged files come from the repository.

For a patch run git apply --check with its filename and then git apply with the same filename. Build with npm ci and STONEBRIDGE=1 npm run build in Bash. Use dist/stonebridge.html for the edition with embedded models. The app build still downloads models and the standard compact HTML still uses stand-ins.

Camera and effects are in js/square3d.js. js/stick.js releases steering on a second pointer in this view. css/square.css and js/text.js cover controls. Occlusion uses bounding boxes and can fade a little early. Flowers, tubs and foliage are decorative. Water uses animated droplets and ripples. Existing assets, collision data, hero movement speed, saves and expedition rules remain intact. Check real phone pinch, low-end frame rate, night lighting and awkward occlusion angles next. Keep dungeon testing within Level 1.

---

# Stonebridge | Great Square

This release targeted Stonebridge only, on top of Phase 2 (also merged in pull request #25). Phase 3 remains paused.

- Stonebridge.html contains the game, the Phase 1 and 2 features and all 29 Great Square model packs. Create a hero if needed, then enter Town. Use landscape and 3D.
- Use Stonebridge.patch for just the four Stonebridge changes. Run `git apply --check Stonebridge.patch` then `git apply Stonebridge.patch` from the repo root. The patch works with the public base 24657fa2c849103dad7ed2292fc5750341cb187d or with Phase 2 installed. It leaves any separate island changes intact.
- Alternatively Stonebridge-Changes.zip overlays the original public base and includes contracts, the survival economy and this pass. Preserve independent edits. The archive requires the base project and its assets/packs. Apply only one route.
- Run `npm ci` followed by `STONEBRIDGE=1 npm run build` in Bash. Open dist/stonebridge.html. Regular dist/skyhold.html still uses placeholders, while dist/app uses downloadable packs.

js/square3d.js widens this camera only, adds seeded weathered masonry, a radial stone and brass inlay, contact shadows and scattered leaves. css/square.css and js/text.js refine the overlay. scripts/build.js makes the optional offline edition. The models are the existing project assets. No new NPC schedules or building interiors. Keep the Level 1 limit, permanent deaths, automatic recovery, town-only food, and monster drops restricted to crystals and gear.

# Skyhold | Phase 2 expedition supplies and repairs

For Claude, choose one route from the repository root. The base is litoboib/skyhold at 24657fa2c849103dad7ed2292fc5750341cb187d. No GitHub changes were made.

- On the original base use Skyhold-Combined.patch, which includes both contracts and the economy.
- With the previous Skyhold-Contracts.patch already applied use Skyhold-Economy-Only.patch.
- Run `git apply --check <filename>` then `git apply <filename>` using the chosen file. If the check fails, review overlapping changes before merging. Alternatively Skyhold-Economy-Changes.zip contains the changed source files for both phases. Preserve any independent edits before overlaying those files. The ZIP needs the rest of the repo.
- Skyhold-Economy.html is a standalone build for playtesting. Keep automatic recovery, permadeath, town-only food, monster drops limited to gear and mana crystals, and Level 1 testing.

## How to play

Check load at the portal. The shared pack holds 8 plus 26 per starting champion. An optional frame adds 12 capacity for 3 town wood. Above 75% load, movement drops 15% and fatigue builds 25% faster. Excess materials remain at the gathering site. Leave and return after making space. Gear that cannot fit is lost. Crystals weigh nothing.

Tap the pack during an expedition. Time keeps moving. Outside combat, make a camp kit for 3 wood and 1 stone, mend equipped gear for 1 wood and 3 stone, or make a lantern for 2 wood, 2 stone and 1 crystal. Discard spare wood or stone to free space.

Equipped items lose one condition point per ten seconds or part thereof since departure or the last field repair, capped at 20 per trip. Retreat counts. Below 30 condition bonuses fall by up to 20%. Old equipment defaults to full condition. Town repairs cost one gold per 25 missing points rounded up. Repairs do not restore HP.

## Development

See js/pack.js and js/wear.js for rules, js/map.js for preparation, js/raidscreen.js for field actions and js/invview.js for repairs. Build with npm ci and npm run build. With Playwright Chromium installed run `TEST_DIST=1 TEST_JOBS=1 node tests/run.js pack.test.js contracts.test.js mist`.

Build, types, lint and formatting passed. Eight existing contract and Mist tests passed before the final armour weight and timer adjustments. Both new Level 1 pack tests passed on the final build. Checked the pack panel at 640 × 360. Next, play a normal expedition with light and heavy parties to tune the thresholds and repair costs. The automated tests set up controlled encounters and do not establish balance.

---

# Skyhold | Phase 1 expedition contracts

In town use the Notice board near the market or the level 1 portal. Select a region first. The board offers one rescue and two rotating jobs. Tap a job again to leave without a contract. Follow the diamond on the minimap and the bell near the target. The clock runs during choices. Return successfully for payment. The first two scouts rescued each add one crystal to future full rewards.

- Rescue a scout at the cost of 15 fatigue or salvage the ruins for stone and reduced pay.
- Hunt a named elite. Its marker follows the monster.
- Recover a relic by holding the site for six seconds against hunters or spend its power to reduce fatigue.
- Light a beacon and defend the outpost for twelve seconds. Moving away pauses progress.
- Trade three gathered wood for six stone or guide a traveler for a camp kit and reduced pay.

js/contracts.js owns contracts. The offer rotation advances on departure. Encounter progress is part of the existing expedition snapshot. Save totals are optional fields. js/contractmarker.js draws the location markers. The current encounters use markers and text choices. They do not add new character models, companion AI or explorable village interiors. Next playtest with regular parties, review difficulty and test additional branches. The focused tests position targets and accelerate combat to isolate the mechanics.

Build with npm ci and npm run build. With Playwright Chromium installed run TEST_DIST=1 TEST_JOBS=1 node tests/run.js contracts.test.js mist. Use npm run lint, npm run types and npm run format:check. This section supersedes older GitHub access notes below.

---

# Skyhold | Connected Level 1 wilderness

This update supersedes the earlier Mist proposal. Keep tests on level 1. Preserve automatic recovery, permadeath, landscape phones, town-only food and no GitHub. Monsters drop mana crystals and sometimes gear (8%). Wood and stone come from gathering sites.

Open the dungeon portal at level 1. Whispering Woods has a timber trail and Thornbound enemies weak to fire. Frozen Reach has a different trail, more stone, faster fatigue and Frostborn enemies weak to lightning. Each has three regular enemy types and a roaming northern boss worth 12 crystals. Existing model assets are reused. The two departure choices set the initial position on a single shared wilderness map. The western half is the Woods and the eastern half is the Reach. A pass links the central camps and you can cross anywhere. There is no other level involved. Older active saves retain their original map until the next departure. Wolves roam, guards disengage if drawn far away and hunters seek wounded targets. Each monster keeps its own family and elemental modifiers across the divide. Both bosses patrol. Check mistfoes.js, raid.js, mist.js, raidfight.js and raidskills.js.

Weather follows the party leader and battle clock. From second 18 to 38 of each minute, rain in the Woods increases fatigue gain by 25% and blizzards in the Reach increase it by 50%. The HUD and minimap distinguish regions. Camping now renders a tent, fire and sleep poses in both renderers. See delve3dframe.js, delve3dfig.js, raiddraw.js, camping.js and css/last.css.

At departure spend 3 food per champion for 90 seconds or 7 for 180. The party automatically eats every 25 seconds. Pack 0–3 camp kits for two wood each and an optional single-trip lantern for two crystals. Supplies are prepaid and unspent kits expire. Woods fatigue rises by 1.15 per second, frost by 1.4. At 75 fatigue basic attacks slow down. A kit allows four seconds of sleep away from threats, removing 65 fatigue on completion. Hunters may interrupt sleep. No camp healing bonus. Night begins at 45 seconds of each 90-second cycle. A lantern cuts night hunts from two enemies to one. The permanent watchtower costs 4 crystals and 6 wood and warns 4 seconds before hunts.

Core changes are in mist.js, mistfoes.js, camping.js, map.js, raid.js, raidfight.js and raidscreen.js. mistrecovery.js checkpoints in the same save as the town. Automatic recovery pauses the encounter, including deaths, remaining time and supplies. Abrupt crashes may lose up to the last checkpoint (normally two battle seconds). Use the same browser profile and origin. Check old snapshots whenever adding fields.

Workers follow shifts and return to the Budget Inn. Look for different duty labels and poses by time of day. Weapon details now vary by class using existing models. See townsfolk.js, square3dfolk.js and regalia.js. Review the square, the portal and The Inn on landscape phones. If using new three.js features verify them against the slim bundled library.

Build with npm ci and npm run build. Run TEST_DIST=1 TEST_JOBS=1 node tests/run.js mist with Playwright Chromium. Test deeper travel and normal-party difficulty on both routes before increasing the timer. The long-route automated check advances the clock to test transitions. Next assess late-run balance and test more combinations of equipment, weather, device sizes and travel distances. Consider bespoke meshes before adding more regions.

---

# Skyhold — Project Handoff

A short guide for another developer or AI (written for a hand-over to Codex). It gives the main
facts and points to the full detail in `README.md`, `CLAUDE.md`, `LIVING_HOLD.md`,
`docs/PORTING.md` and `docs/proposals/TOWN_IN_GAME.md`. Snapshot of 22 December 2026.

**Start here**

1. Read `CLAUDE.md` (the owner's rules and the project's habits). It is short and it overrides
   everything else. The owner is not a programmer: explain in plain words, and never open,
   merge or push to a pull request unless the owner asks.
2. `npm ci`, then `npm start` (http://localhost:8080; add `?dev` for the developer panel) and
   `npm test` (all tests, several minutes on a 4-core machine; Playwright's Chromium). The rules
   alone take seconds and need no browser: `npm run test:rules`.
3. Phones are played **sideways only** (640x360 and 844x390). Every screen must fit and work
   by touch.

**Where things stand**

- `main` holds everything up to pull request #25 (merge commit edcc848, 22 December). Each merge
  updates the phone app (GitHub Pages, `.github/workflows/site.yml`).
  Recent merged pull requests:
  - #18: port prep 3 (data export to JSON, rules load without a browser), the town plan.
  - #19: **sideways screens** (stages 1-3): tabs as a rail on the left, the town and battles
    fill the screen, an upright phone is asked to turn (`css/last.css`, "Sideways screens").
  - #20: **Stonebridge** (the new town) begins:
    1. Its layout and walking rules (`js/stonebridge.js`, rules layer): the Great Square, the
       ring road, the north terrace and its stairs, the Mage College's rise and the River
       Quay; `heightAt`, `blocked`, `walk` (sliding) and `route` (A* on a 0.5 grid).
    2. Buildings, stalls, trees and the canal block walking: `js/stonebridgesolids.js`
       (generated from the grey box by `scripts/stonebridgedata.mjs`).
    3. The **Great Square** in 3D (`js/square3d.js`), at first as a preview: tap a place or a
       person to walk there (routes round things), stick or arrow keys too. 28 kinds of model, 191
       placed (`js/stonebridgeplaces.js`, generated), loaded behind a loading screen.
    4. **Shopkeepers:** `KEEPERS` in `js/square3d.js`. The Blacksmith (owner's Tripo model,
       rigged, `assets/packs/town-npc-blacksmith.glb`, 367 KB) stands in the smithy, plays
       idle and nods ("agree") when your champion comes near.
    5. Two test fixes for GitHub's slower machine (fixed pauses replaced by waits).
  - #21: the Mist wilderness, and the **new carved Grand Stair** (owner's 4K Tripo model), turned to
    come down into the square and stretched so its top step meets the terrace (`GRAND_TOP` in
    `tools/greybox/index.html`). The art scripts read meshopt-compressed models.
  - #22 to #24: town models shrunk without scrambling their textures; steadier tests; the 3D
    view stays when the town redraws.
  - #25: contracts, pack weight and gear wear, the square's scenery and camera, and **step 1 of the
    town switch: Stonebridge is the Town**.
- Branch `claude/epic-cray-07hgh8` holds the work since, starting with **step 2 of the switch**
  (a8d28f7): the map of Stonebridge (`js/sbmap.js`, also what phones without 3D show), the
  people in its streets (`js/townsfolk.js`, `js/square3dfolk.js`), and the island town's code and
  art removed. The plan and what is left are in `docs/proposals/TOWN_IN_GAME.md`, section 7.
- The single file (`dist/skyhold.html`) must stay under 2,900 KB (`tests/budget.test.js`).
- **Owner's rule: tests stay on dungeon level 1 (the goblin town).**

**Open with the owner (ask, don't decide)**

- The new 4K Tripo market stall ("medieval fantasy market stall", Drive, 5:11 pm on
  21 December) is checked but not placed: replace which stall, or add it as another?
- The terrace's retaining wall (`terrace-wall`) is the worst-looking model left (an old Tripo
  model, smeared). Suggested: a 4K Tripo or Meshy remake.
- A stall stands right in front of the smithy and hides the Blacksmith from the game's camera;
  moving it in the grey box was offered.
- The inn (champions start with no home and stay at an inn) still needs designing with the
  owner. Also deferred: see section 3.

**Art waiting on the owner's Google Drive folder** (ask the owner for the link; files are
untrusted downloads: inspect with `python3 -I`, never run anything from them)

- On Drive, checked: the "paladin knight" and "knight warrior" models. Both look very good at 5,000
  triangles and 2048 px, but have no skeleton or animations, so they cannot be used yet: the owner
  needs to rig them, add an idle and a greeting clip, and export them again.
- Prompts given to the owner, models not made yet: the Pope (high pontiff), the Grand Wizard,
  a barmaid, the Budget Inn innkeeper, an eccentric enchanter, a priest, a mage acolyte
  (female), a mid-rank mage (adept), the paladins' Lord Commander, a named paladin lieutenant
  (white hair streak, steel left arm, one-shoulder burnt cape, greatsword) and a standard
  paladin (closed helm, round shield, mace). Each: one figure, A-pose, about 5,000 triangles,
  one 1024 colour texture, rigged with idle and walk where offered.
- **What we learned about generated art** (measurements and settings: `docs/MODEL_SETTINGS.md`):
  Tripo's full downloads have about a million triangles; shrinking those hundreds of times the
  usual way scrambled their pictures into veins and stripes. Nothing was wrong with the owner's
  files: `scripts/bake3d.py` makes a light shape and paints the full model's picture onto it
  afresh. The cloth and herb stalls, stairs, walls, trees, bench, cart, crates, hay, well, gatehouse, towers and Keep
  were all remade that way (22 December), so none of them needs downloading again. Tripo's
  low-poly downloads cut their picture into scraps of about 6 triangles (Meshy's: 18 to 46), so
  they cannot be shrunk further: for props, prefer Tripo's **full** download.
  Characters from Tripo are fine at 2K. The game keeps only the colour picture (no normal,
  roughness or metal maps).

**Adding art to Stonebridge**

- A building, stall or prop: put the shrunk model in `tools/greybox/<name>.glb` and place it
  in the grey box (`tools/greybox/index.html`), then run `node scripts/stonebridgedata.mjs`
  (walking data and places) and `node scripts/townpacks.mjs` (the game's lighter copies,
  `assets/packs/town-*.glb`; buildings 8,000 triangles or a little more, houses 3,600, stalls
  3,200, props 2,000, the Grand Stair 5,000; each under 400 KB). For a full Tripo download, make
  the grey box's copy with `scripts/bake3d.py`. A building's windows glow at night: measure
  where they are in `scripts/townwindows.mjs`. Needs
  `npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4`.
- A shopkeeper: `node scripts/packs.mjs --one art/custom/npc-<who>-source.glb
assets/packs/town-npc-<who>.glb`, then add an entry to `KEEPERS` in `js/square3d.js`
  (its building, where in its front, its idle and greeting clips). Unused clips go in
  `UNUSED` in `scripts/packs.mjs`.
- The originals (`art/custom/*-source.glb`, about 1.9 GB) are **not in git** and not in the
  zip; they were only on the previous machine and on the owner's Drive.

---

## 1. Project overview

**What it is:** a phone-first fantasy auto-battler with town management. You summon
champions, build a town and send a party of up to 3 into dungeons. The look aims at Diablo 4 /
Path of Exile 2: 3D, seen from a high tilted camera. Phones are held sideways: every screen must fit
640×360 and work by touch; keyboard play is an extra.

**Technologies**

- **No framework.** Plain JavaScript ES modules (`js/*.js`), plain HTML (`index.html`) and plain
  CSS (`css/*.css`, one file per screen). Screens are HTML strings set with `innerHTML`.
- **3D:** three.js r170, cut down to the parts the game uses:
  - `vendor/three.min.js` is rebuilt by `scripts/vendor3d.js`.
  - The art is packed as base64 into `js/assets3d.js` by `scripts/pack3d.mjs`, from CC0 Kenney
    and Quaternius packs in `art/`.
  - Both files are plain scripts that set the globals `THREE` and `A3D`.
- **Type checking:** TypeScript checks the JavaScript through JSDoc (`tsconfig.json`, `types/*.d.ts`).
  There is no TypeScript source.
- **Tools:** ESLint (with layer rules), Prettier, esbuild (only for the build and the three.js
  bundle), and Playwright with Chromium for tests.
- **No runtime dependencies and no server.** The save lives in the browser's `localStorage`.

**How the mobile app is structured**

- It is a web app, not native.
- `npm run build` (`scripts/build.js`) makes two things:
  - `dist/skyhold.html`: one self-contained file that opens from disk.
  - `dist/app`: an installable PWA with a service worker from `scripts/sw.js`.
- GitHub Pages serves the app (`.github/workflows/site.yml`). Merging to `main` is what
  updates the "phone app".
- **Two builds for art.** Models made since the original art (Meshy, Tripo and so on) are never
  packed into the game file:
  - Originals go in `art/custom/*.glb` and are **not** in git (too big: Meshy exports are about
    40 MB). `node scripts/packs.mjs` shrinks each into `assets/packs/<name>.glb` (in git) and
    lists it in `js/packs.js` (generated).
  - Shrinking keeps only the colour texture (1024, WebP quality 80), thins and compresses the
    animations (meshopt), and drops clips listed in `UNUSED`. Each model must stay under
    400 KB (`tests/budget.test.js`). A model whose original is absent keeps its shrunk copy.
  - The phone app (`dist/app`) downloads them as `packs/<name>.<hash>.glb`; the service worker
    keeps them in a cache that outlasts game versions. `npm start` loads them from
    `assets/packs/`. The single file (`dist/skyhold.html`) has none: those champions keep the
    usual body.
  - A model that fails or takes over 20 s (`PACK_WAIT`) is skipped; the game never waits on it.

**Entry points**

1. `index.html` loads, in order:
   1. `vendor/three.min.js`
   2. `js/assets3d.js`
   3. a source-only dev script
   4. `js/game.js` (as a module)
2. `js/game.js` imports every module in load order and puts each export on `window` (read-only),
   for tests and the console.
3. `js/main.js` starts the game: save migration, tab buttons and the 30-second game tick.
4. `js/ui.js` holds `draw()`, which re-renders the current screen.
5. Add `?dev` to the URL for the developer panel (`js/dev.js`; it is never in the build).

---

## 2. Code architecture

### Folders

| Path                 | What it holds                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `js/`                | All game code, about 75 modules and about 25k lines with CSS                                                      |
| `css/`               | One stylesheet per screen; the build joins them in `index.html` order                                             |
| `types/`             | `save.d.ts` (save shape), `view3d.d.ts` (3D view objects), `data.d.ts`, `globals.d.ts`                            |
| `tests/`             | Browser tests (`*.test.js`), runner `run.js`, helpers `lib.js`, picture baselines `pictures/`, old saves `saves/` |
| `tests/rules/`       | Rules tests in plain Node, no browser (`npm run test:rules`), helpers `lib.js`, the game they start `world.js`    |
| `scripts/`           | Build, dev server, balance sweep, art pipeline, layer list (`layers.js`), crash-report tracer                     |
| `art/`               | Source 3D art; `art/scenery`, `art/dungeon`, `art/props`, `art/monsters` are empty folders waiting for new models |
| `docs/PORTING.md`    | Plan for a later move to Godot or Unity, and the layer rules                                                      |
| `.github/workflows/` | `check.yml` (every PR and push to main), `site.yml` (Pages), `soak.yml` (long play test)                          |

### Layers (enforced by `npm run lint`, defined in `scripts/layers.js`)

- **Data:** plain tables, never touching the page:
  - `champions.js`, `skills.js`, `buildings.js`, `gear.js`, `monsters.js`
  - `dungeons.js`, `life.js`, `ingredients.js`, `icons.js`, `text.js`
- **Rules:** game logic with no page, sound or 3D access:
  - `core.js`, `combat.js`, `raid.js`, `raidfight.js`, `raidskills.js`, `raidorders.js`
  - `delve.js`, `town.js`, `units.js`, `inventory.js`, `lodge.js`, `relationships.js`
  - `wander.js`, `wildgate.js`, `defenses.js`, `weather.js`, `settings.js`, `hooks.js`
- **Platform:** `platform.js` is the only rules-side door to the device (`store.get/set`,
  `flag()`).
- **Views:** everything else: `ui.js`, `map.js`, `*view.js`, `raidscreen.js`, `raidcontrol.js`,
  `raiddraw.js`, and the 3D files `town3d*`, `square3d*`, `delve3d*`, `inside3d*`, `fig3d.js`, `fx.js`, and so on.
- `todo` in `scripts/layers.js` is empty: no rules file builds HTML or reads `UI`. Keep it
  that way.

### Main gameplay systems

| System                                          | Data                                          | Rules                                                                                               | Screens                                                                            |
| ----------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Champions (summon, stars, synthesis, promotion) | `champions.js`                                | `units.js`                                                                                          | `unitsview.js`, `lobbymenu.js`, `hero.js`                                          |
| Gear, inventory, equipment                      | `gear.js` (`STARTER_CLOTHES`)                 | `inventory.js`                                                                                      | `invview.js` (paper doll)                                                          |
| Skills                                          | `skills.js`                                   | `raidskills.js`, `raidorders.js`                                                                    | `raidcontrol.js` (wheel, aim rings)                                                |
| Combat (real-time, auto plus orders)            | `dungeons.js` (`RAID` numbers), `monsters.js` | `raid.js` (start/close, state `R`), `raidfight.js` (each tick), `combat.js` (levels, relics, entry) | `raidscreen.js`, `raiddraw.js`, `fx.js`                                            |
| Dungeon exploring (fog, rooms, chests)          | `dungeons.js`                                 | `delve.js`                                                                                          | `delvedraw.js`, `delve3d*.js`, `minimap.js`                                        |
| Town (plots, jobs, upkeep)                      | `buildings.js`                                | `town.js`                                                                                           | `map.js`, `sbmap.js`, `townview.js`, `townwalk.js`, `townsfolk.js`, `square3d*.js` |
| Lodge, happiness, wishes                        | `buildings.js`, `life.js`                     | `lodge.js`                                                                                          | `lodgeview.js`, `interior.js`, `inside3d*.js`                                      |
| Relationships                                   | `life.js`                                     | `relationships.js`                                                                                  | `unitsview.js`                                                                     |
| Wandering                                       | `life.js` (`WANDER`)                          | `wander.js`                                                                                         | `wanderview.js`                                                                    |
| Wildgate expeditions, seasons, ingredients      | `life.js`, `ingredients.js`                   | `wildgate.js`                                                                                       | `wildgateview.js`                                                                  |
| Dungeon breaks (town defense)                   | `dungeons.js` (`BREAK`)                       | `defenses.js`                                                                                       | `defensesview.js`                                                                  |
| Weather and time of day                         | `life.js`                                     | `weather.js`                                                                                        | `townfx.js`                                                                        |

### Player data, save and load (`js/core.js`)

- **`S` is the whole save:** party `S.champs`, reserve `S.bench`, resources, plots, lodge, items
  and so on. Its shape is in `types/save.d.ts`. Change it with `setS()` or by changing its fields.
- **Saving** uses `platform.js` to store the save under `skyhold` and mirror
  committed progress under `skyhold-good`. A stale tab checks its last observed value
  before writing. Simultaneous writes can still race.
- **Loading** validates the save with `savecheck.js` before migration and defers
  startup writes until `finishLoad()` after the first successful draw. Invalid data
  is kept under `skyhold-broken` before repair. A future format remains read-only.
- **Automatic recovery only.** Deaths and resets must carry over to the recovery copy.
  No save slots, imports, exports or user-selected rollbacks. Storage failures use
  the `save:warning` signal. See `tests/recovery.test.js` and `tests/saves.test.js`.
- **Save versions:** `SAVE_STEPS` (`core.js` ~line 72) upgrades old saves one step at a time;
  `SAVE_V` is the current version.
  - When you add a step, also run `node scripts/oldsave.js <commit before>`.
  - `tests/saves/` holds old saves that must still load.
- **Screen state** is not saved. It lives in `UI` (`js/dom.js`); settings live in `SET`
  (`js/settings.js`).
- **Randomness that changes what happens** goes through `rand()` (`core.js`), so a seed
  (`SKYHOLD_SEED`) replays a game. `Math.random` is allowed only in the visual files listed in
  `eslint.config.js`.

### How systems talk to each other

- Direct ES module imports. Cycles exist and work because modules call each other only at run
  time, not while loading.
- From rules to screens through signals: `emit()` / `on()` in `js/hooks.js`. The signals:
  - `redraw`
  - `sound`
  - `raid:open`, `raid:close`, `raid:hud`
  - `fx` (hit, lunge, burst, shake)
- Battle effects are queued in `R.fx` / `R.txt` by the rules and drawn by `raiddraw.js` / `fx.js`.
- Visible wording comes from `t('key', {parts})` in `js/text.js`.

---

## 3. Current game status

**Implemented**

- **Champions:** summoning; champions with roles, classes, elements, stars and personalities;
  synthesis and promotion; a player hero.
- **Gear:** item types, grades, quality, runes and consumables; a paper-doll inventory and
  stash.
- **Town:** building plots, jobs, production, repairs, weather and a day/night cycle; the 3D
  town with stick walking and nearby-object highlights.
- **Lodge:** rooms, happiness, wishes, chefs; 3D building interiors.
- **Dungeons:** exploring in 3D with fog of war and torch lighting; the goblin town as level 1;
  relics on first clears.
- **Battles:** real time, with an auto mode, a skill wheel and aimed skills (for example the
  tank's Sweeping Slash and the healer's Shield Bubble), potions, and speeds 1×/2×/4×.
- **Danger:** dungeon breaks (town defense); permadeath with fallen-town handling.
- **Town life:** relationships and bonds; town wandering; Wildgate expeditions with seasons
  and ingredients.
- **Magic Tower:** apprentices and enchanting.
- **Shop:** a store.
- **Custom 3D champions:** tanks use the Meshy model `tank-meshy` (5,000 triangles,
  388 KB) with idle, walk, run, a sword slash and death, holding their equipped weapon and
  shield. Mage champions use one of two Meshy models, `battlemage` (383 KB) or `battlemage-petite`
  (349 KB), picked from their name (5,000 triangles each), with idle,
  walk, run, a spell cast and death. Healers use `healer-meshy` (4,884 triangles, 301 KB; made in
  Tripo, rigged and animated in Meshy, 26 December 2026; which plan it was made on is not known
  yet), with the same five moves. A champion whose look was changed in the editor keeps the usual
  body. Mapping: `T3CUSTOM` (by champion name), then `T3CLASS` (by
  class), then `T3ROLE` (by role) in `js/town3dfig.js`;
  clip choices by name in `T3CLIPS`.
- **Stonebridge, the town:** the Great Square in 3D with the owner's models, eight building lots, the
  portal, walking rules, routes round obstacles, a loading screen, the Blacksmith, townsfolk on
  their errands and shifts, and a map of it all (see the top of this file).
- **Sideways screens:** every screen laid out for a phone held sideways.
- **App and quality:** keyboard controls and screen-reader labels; installable PWA, offline,
  battery saver; friendly crash screen with source-mapped reports (`npm run trace`).

**Partly implemented**

- **Magic Tower wings:** listed in `TOWER.wings` but not live.
- **Ingredients:** collected (pantry) but there is no cooking or recipes. Cooking is deferred.
- **Separating rules from screens:** done for every rules file.
  The Node-only rules test runner and `npm run export-data` are planned (`docs/PORTING.md`).
- **New art folders:** `art/scenery`, `art/dungeon`, `art/props` and `art/monsters` exist, but
  nothing packs or places their models yet. Champions (`art/custom`, `scripts/packs.mjs`) and
  Stonebridge (`tools/greybox`, `scripts/townpacks.mjs`) have pipelines.
- **Stonebridge:** only its first district, the Great Square, is in the game. Still to come: more
  districts (loaded one at a time), how the inn works, night lights and dungeon breaks shown in
  the town (`docs/proposals/TOWN_IN_GAME.md`).
- **Tank skills** have no animation of their own; the model's `Shield_Push_Left` clip is kept
  for that but not used yet.
- **Portraits:** planned to grow with star level (`portrait()` in `hero.js`), waiting for art.

**Missing or deferred (the owner decides when)**

- difficulty curve
- taverns
- furniture crafting
- bounties
- multiple parties
- kitchen and recipes
- a rigged model for Mara
- the inn's design (champions start homeless and stay at an inn)
- real portraits, and generated 3D art for the other roles, monsters and scenery

**Biggest technical limits**

- **Build file near its size limit:** `dist/skyhold.html` is about 2.80 MB, against a test
  limit of 2900 KB (`tests/budget.test.js`).
  - `js/assets3d.js` is 1.55 MB (limit 1650 KB). The art is base64 inside the JavaScript.
  - New models therefore go through the two-builds pipeline (section 1), not into this file.
- **Screens are full re-renders:** `draw()` rebuilds a screen's HTML as a string. That is
  simple, but it costs more on big lists and can reset scroll position.
- **One save in `localStorage`:** about 5 MB per site, with no cloud sync. This is by design:
  no export or import, so a death can't be undone.
- **Heavy repo history:** three art zips are tracked in git at the project root
  (two Kenney packs and an uploaded 1.5M-triangle sculpt), and `.git` is about 64 MB.

---

## 4. Development efficiency

**How changes are tested**

- `tests/run.js` runs two kinds of test, the quick one first:
  - **Rules** (`tests/rules/`): the data and rules files in plain Node, no browser. Each case
    gets a game of its own in a thread (`withGame` in `tests/rules/lib.js`), a tenth of a second
    each. `tests/node.test.js` checks that this game starts and plays as the page's does.
  - **The game on its page** (`tests/`): headless Chromium through Playwright. Every case opens
    its own page; four run at a time.
  - Helpers in `tests/lib.js`: `started(page)`, `reloadWith(page, raw)`, `newGame(page, n)`.
- Tests include:
  - **Picture tests:** `tests/pictures/*.png`, strict. Update only for an intended look change.
  - **Phone-size checks** at 640×360 and 844×390.
  - **Wording:** no raw keys on screen, and every text key used.
  - **Saves:** old saves still load.
  - **Speed:** size and timing budgets, frame-rate and memory checks.
  - **Soak:** 120 simulated days.
  - **Balance:** `npm run balance -- --check` against `scripts/balance.json`.

**Commands**

```bash
npm start                      # http://localhost:8080 (modules need http); ?dev for the dev panel
npm run test:rules             # the rules alone, in Node (seconds)
npm test                       # all tests: the rules, then the browser (minutes)
npm test -- gear 3d            # only test files whose names match, of both kinds
npm run test:dist              # build dist/skyhold.html and run the suite against it
npm run lint && npm run types && npm run format:check
npm run balance                # seeded battle report; --save to update scripts/balance.json
npm run soak                   # long self-play
npm run pictures               # rewrite picture baselines (intended look changes only)
npm run coverage               # coverage/index.html
```

GitHub runs lint, types, format, the full suite, the balance check and the built-file suite on
every PR and on pushes to `main`.

**Slow or repetitive parts**

- **Every browser test starts a page of its own,** which takes seconds. The full suite runs twice
  per PR (source, then the built file; there the rules tests run in the browser too).
- **Picture tests** sometimes need rebaselining after unrelated 3D changes.

**Big files worth splitting**

| File                                              | Lines     | Why                                          |
| ------------------------------------------------- | --------- | -------------------------------------------- |
| `js/inside3d.js`                                  | ~900      | room building and furniture fitting together |
| `js/text.js`                                      | ~850      | wording table (fine as data)                 |
| `js/delve3d.js`                                   | ~750      | dungeon scene building and lighting          |
| `js/monsters.js`                                  | ~730      | data (fine)                                  |
| `js/townfx.js`                                    | ~730      | weather and town effects                     |
| `js/interior.js`                                  | ~720      | interior screen and social chat              |
| `js/raiddraw.js`, `js/raidfight.js`, `js/raid.js` | ~650 each | battle; split by draw/tick/state already     |

Long one-line HTML template strings, for example in `map.js` around lines 200–215, are hard to
review.

**Ways to cut overhead**

1. ~~**Run rules tests in plain Node**~~ (done): `npm run test:rules`; 44 cases moved.
   - `npm run balance` and `soak` stay in the browser. Node's maths differs from Chromium's in the
     last digit, so seeded battles drift apart and the report would not match
     `scripts/balance.json`; Node was no faster at it either. `soak` also checks screens.
   - More cases could move if starting a game (now in `js/main.js`, with the screens) had a rules
     part of its own: reloading, repairing old saves.
2. **Skip the built-file run when nothing could differ:** in `check.yml`, run `test:dist` only
   when the build inputs changed, or only a smoke subset.
3. **Move the art zips out of git:** to the `art-quaternius` release, as the Quaternius packs
   already are.
4. **Use smaller template helpers:** a few tiny helpers (for example `row()`, `chip()`) would
   shorten the long template strings.

---

## 5. Performance (mobile)

**Possible bottlenecks**

- **Startup:** parsing a 1.5 MB base64 art script and decoding the GLBs. The art loads while the
  player is in the lobby (tested), but low-end phones will feel it.
- **3D scenes:**
  - dynamic lights (torch point lights, spot, rim)
  - the per-frame 2D overlay in `d3Mood` (`delve3dframe.js`: radial glows plus vignette)
  - shadows

  Quality steps down automatically when frames come slowly, and battery saver caps the frame
  rate (tested in `view3d.test.js`).

- **Always-on timers:**
  - Map walkers request frames only when the map has walkers. The town and live
    champion preview stop their loops when hidden. See `tests/idle.test.js`.
  - `setInterval` in `stick.js` (500 ms), `nearby.js` (`NEAR.every`), `keys.js` and `main.js`
    (game tick).

  These are cheap, but they add up; better to pause them when hidden or not on that screen.

**Repeated work**

- `draw()` rebuilds whole screens on every `redraw` signal. Several rules emit `redraw` after
  small changes.
- `allC().find(c => c.name === n)` name lookups appear in loops (`wildgate.js`, `wander.js`,
  `wanderview.js`, `lodge.js`). Fine at 20–50 champions; a name→champion map would help if the
  roster grows.
- Furniture and props: an instanced mesh per repeated piece would keep scenery cheap once
  foliage arrives.

**As the game grows**

- **Art size** is the first wall (see section 3).
- The full re-render UI and the `UI` object shared across screens get harder to reason about
  as screens grow.
- Cycles between modules (for example `interior.js` ↔ `map.js`, `ui.js` ↔ `map.js`) are fine
  at run time, but make load order delicate. Don't use imported values at load time.

---

## 6. Recommendations

**Next priorities**

1. **Ask the owner** about the open items at the top of this file (the new
   stall, the terrace wall, the stall in front of the smithy).
2. **Check and add the owner's new models** from Drive as they arrive (paladins, church and
   tower people, inn and tavern staff). Shopkeepers go in `KEEPERS`.
3. **Continue Stonebridge** (`docs/proposals/TOWN_IN_GAME.md`, section 7, step 3): night lights
   and dungeon breaks shown in the town; then more districts, loaded one at a time, and the inn.
4. **The preview artifact shows the single file,** so it cannot show the separate models.
5. **Count the shadow pass in the draw-call check:** three.js resets `renderer.info` after the
   shadow pass, so `tests/budget.test.js` and `scripts/perf.js` undercount on Medium/High.
6. **Town economy Phase 0 audit** (`TOWN_ECONOMY.md` section 21): queued, waiting for the owner.
7. **Balance and difficulty curve,** once the owner decides (it is deferred).

**Improve before adding more features**

- Inventory: finish separating rules from screens.
- Add a name→champion lookup.
- Pause timers on hidden screens.
- Make the GitHub check time shorter.

**Avoid changing without care**

- **Save shape (`S`):** needs a `SAVE_STEPS` step, an entry in `types/save.d.ts` and an old-save
  test. An upgrade must never make the game easier.
- **`rand()` order:** adding dice calls inside rules shifts seeded replays and the balance
  baseline (`scripts/balance.json`). Rerun `npm run balance`.
- **`RAID` numbers in `dungeons.js`:** these are battle balance. Rerun balance.
- **Text keys:** the tests only recognise keys with known prefixes (`PREFIX` in `tests/textkeys.js`);
  use an existing prefix.
- **`js/game.js` module order,** and the `THREE` parts used (rebuild with
  `scripts/vendor3d.js`; a test checks).
- **Owner rules** (`CLAUDE.md`):
  - permadeath
  - no save import or export
  - no healing in combat except healer spells and potions
  - champions start with one weapon plus `STARTER_CLOTHES`
  - full health and mana at the start of each battle

---

## 7. Instructions for AI agents

**Read before changing major systems**

- **Always:** `CLAUDE.md`, the relevant `README.md` section, `docs/PORTING.md`,
  `scripts/layers.js`.
- **Combat:**
  - `js/dungeons.js` (`RAID`)
  - `js/raid.js`, `js/raidfight.js`, `js/raidskills.js`, `js/raidorders.js`
  - `js/monsters.js`
  - `tests/rules/battle.test.js`, `tests/battle.test.js`
- **Champions, gear:** `js/champions.js`, `js/units.js`, `js/gear.js`, `js/inventory.js`,
  `js/invview.js`, `tests/rules/gear.test.js`, `tests/gear.test.js`.
- **Save:** `js/core.js` (`SAVE_STEPS`, `load`, `save`), `types/save.d.ts`,
  `tests/saves.test.js`.
- **3D:** the matching `*3d*.js` files, `types/view3d.d.ts`, `tests/view3d.test.js`,
  `tests/pictures.test.js`.
- **New models:** `art/custom/README.md`, `scripts/packs.mjs`, `js/town3dfig.js` (`T3ROLE`,
  `T3CUSTOM`, `T3CLIPS`, `t3Rigged`, `t3Arm`), `js/town3d.js` (`packUrls`, loading),
  `scripts/build.js` and `scripts/sw.js` (app copies and cache), `tests/packs.test.js`.
  Picture tests switch separate models off (`window.SKYHOLD_PACKS = {}`) so both builds match.

**Adding a generated model (the steps used for the tank)**

1. Put the GLB in `art/custom/<name>.glb` (lower case, dashes). Rigged: Meshy/Mixamo
   skeleton, "in place" animations, all clips in one file.
2. `node scripts/packs.mjs`; check the size line (under 400 KB, about 4,000–6,000 triangles
   for a champion). Add unused clips to `UNUSED` there if it is too big.
3. Map it in `js/town3dfig.js`: `T3ROLE` or `T3CUSTOM`, and `T3CLIPS` if the names would pick
   the wrong clip.
4. Look at it in the town, a level 1 battle and the champion page at 844×390 (sideways); commit
   `assets/packs/` and `js/packs.js` (never the original).

**Testing procedure**

1. While working, run lint, types, format, `npm run test:rules` and the related tests
   (`npm test -- <name>`).
2. Before a commit, run the full `npm test`. Before a PR, also run `npm run test:dist`.
3. If battle numbers changed, run `npm run balance` and compare with `scripts/balance.json`.
4. Update picture baselines only for an intended look change.
5. Every test case stands alone. Use `started()` / `reloadWith()` and wait for a condition,
   never a fixed pause: GitHub's machines are slower and fixed pauses fail there.
6. `TEST_DIST=1 node tests/run.js <name>` tests the built files as they are: run
   `npm run build` first (or use `npm run test:dist`, which builds).

**Conventions**

- **Wording:** all of it goes in `js/text.js`, called with `t('key', {parts})`.
- **Layers:**
  - Data and rules files never touch `document`, `window`, `UI`, sound or 3D, and never build
    HTML.
  - To tell screens something, use `emit()`; to reach the device, use `platform.js`.
- **Values that may be missing:** check them (`npm run types` enforces it). Use `have(x)` for a
  value that must be there; `byId('id')` / `qs()` / `ctx2d()` for page parts.
- **Modules:** a module can't assign another module's `let`; use an object field or a setter.
- **Format:** Prettier formatting, ES modules, JSDoc types; new save fields go in
  `types/save.d.ts`.
- **Git and PRs:**
  - Batch changes into the one open PR.
  - Don't open PRs unless asked.
  - Merging is the owner's call.
- **Talking to the owner:** explain things in plain, non-technical words; the owner is not a
  programmer.
- **Secrets:** none are in the repo; keep it that way.
