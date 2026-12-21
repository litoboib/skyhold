# Skyhold — Project Handoff

A short guide for another developer or AI. It gives the main facts and points to the full
detail in `README.md`, `CLAUDE.md`, `LIVING_HOLD.md` and `docs/PORTING.md`. Snapshot of
19 December 2026 (evening).

**Where things stand**

- `main` holds everything. Merged pull requests, newest last:
  - #14: Phases 2, 6 and 5 plus fixes (notes: [PHASE_2_HANDOFF.md](PHASE_2_HANDOFF.md),
    [PHASE_6_HANDOFF.md](PHASE_6_HANDOFF.md), [PHASE_5_HANDOFF.md](PHASE_5_HANDOFF.md)).
  - #15: two builds for art, the Meshy tank (`tank-meshy`) with idle, walk, run, sword slash
    and death, and weapons and shields in rigged models' hands.
  - #16 (merge commit 1df8241):
    1. **Living Hold** (read [LIVING_HOLD.md](LIVING_HOLD.md) for its systems): `js/hold.js`,
       `js/journal.js`, `js/regalia.js`. Buildings now stop at level 10.
    2. **Battle control fixes:** while exploring with no one picked, the skill wheel shows the
       leader's skills (`raidWheelUnit()` in `js/raidcontrol.js`); the camera no longer moves
       off centre when a champion is picked; moving a picked champion while exploring makes
       them the leader, so the party follows.
    3. **Appearance editor** (`js/atelier.js`): a champion's look is saved as `c.look`
       (wording keys `look.*` in `js/text.js`).
- Branch `claude/epic-cray-07hgh8` holds a new batch on top of `main`, **with no pull request
  open yet**: Codex's checkpoint (below), merged and checked.
- **Codex checkpoint (merged 19 December):**
  - Appearance editor: shuffle per tab, trim colours, hide headgear, a sharper preview.
    Changing only the build keeps an imported model (the Meshy tank); other look changes use the
    standard figure (`rigCompatible`, `applyBuild` in `js/atelier.js`).
  - **Elf healer on the standard figure:** healers get the female figure, blonde hair, elf ears,
    a circlet and a white and green robe (`js/regalia.js`, `t3Arm` in `js/town3dfig.js`).
  - Heal effects (`js/healcast.js`): a cast ring, sparkles on each healed champion, and a heal
    pose in the dungeon (a `heal` clip if the model has one, else `shoot`).
  - Holding the joystick still keeps the party walking (`js/stick.js`); the leader can aim
    from the wheel with no one picked.
  - Tests added: `atelier`, `elf`, `stickhold`, `wheelpreview`.
- Every check passes: lint, types, format, `npm test` (150), `npm run test:dist` (150), soak
  (120 days), and the balance check.
- **Owner's rule: tests stay on dungeon level 1 (the goblin town).** No test, balance case or
  soak run enters a deeper level until the owner says otherwise.

**Open questions for the owner**

- Answered by the Codex checkpoint: a tank whose build only was changed keeps the Meshy model;
  other look changes use the standard figure.
- Still waiting on the owner: town economy Phase 0 audit; port prep 3 (plan doc, data export).

**Next planned: a Meshy healer (female elf)**

- The owner has a concept sheet (white and green robe, gold trim, long blonde hair) and may
  make the model in Meshy, then put the file in the shared Drive folder. Until then healers use
  the elf look on the standard figure. `T3ROLE.healer = 'healer-meshy'` is already mapped and
  takes over once that pack exists.
- Asked for: front view only for image-to-3D, solid (not see-through) cloth, about 5,000
  triangles, rigged, with **idle, walking, running, dead and one heal cast**. The sheet's
  "Revive" pose is **dropped**: permadeath means nothing revives.
- To add it, follow "Adding a generated model" in section 7: put it in `art/custom/healer-meshy.glb`,
  run `node scripts/packs.mjs`, and add its `T3CLIPS` entry in `js/town3dfig.js`. Mixamo-style hands get weapons through `t3Arm` as the tank does.
- Biggest risk: automatic rigging of the long skirt and sleeves (stretching, cutting through
  legs). Check it walking in the 3D town and battle before committing.

**Art and speed check (19 December, read-only, before the healer)**

Measured with `node scripts/perf.js` on this machine (software drawing):

| Scene                    | Draw calls | Limit | Triangles |
| ------------------------ | ---------- | ----- | --------- |
| Town in 3D               | 45         | 65    | 49,497    |
| Goblin town battle in 3D | 51         | 75    | 56,232    |
| Room in 3D               | 32         | 45    | 4,854     |

- The Meshy tank is one mesh, one material, one 1024 texture, 24 joints, 6 clips, 388 KB:
  one draw call, against four for a Quaternius figure.
- Estimates for a Meshy healer: draw calls slightly down (replaces a four-part figure), about
  5,000 more triangles in a battle, about 400 KB more for the phone app only (the single file
  is unchanged at 2.79 MB), about 5 MB of graphics memory for its texture. No budget needs
  raising.

---

## 1. Project overview

**What it is:** a phone-first fantasy auto-battler with island town management. You summon
champions, build a town and send a party of up to 3 into dungeons. The look aims at Diablo 4 /
Path of Exile 2: 3D, seen from a high tilted camera. Every screen must fit 360×640 and work by
touch; keyboard play is an extra.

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
  `raiddraw.js`, and the 3D files `town3d*`, `delve3d*`, `inside3d*`, `fig3d.js`, `fx.js`, and so on.
- `todo` in `scripts/layers.js` is empty: no rules file builds HTML or reads `UI`. Keep it
  that way.

### Main gameplay systems

| System                                          | Data                                          | Rules                                                                                               | Screens                                               |
| ----------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Champions (summon, stars, synthesis, promotion) | `champions.js`                                | `units.js`                                                                                          | `unitsview.js`, `lobbymenu.js`, `hero.js`             |
| Gear, inventory, equipment                      | `gear.js` (`STARTER_CLOTHES`)                 | `inventory.js`                                                                                      | `invview.js` (paper doll)                             |
| Skills                                          | `skills.js`                                   | `raidskills.js`, `raidorders.js`                                                                    | `raidcontrol.js` (wheel, aim rings)                   |
| Combat (real-time, auto plus orders)            | `dungeons.js` (`RAID` numbers), `monsters.js` | `raid.js` (start/close, state `R`), `raidfight.js` (each tick), `combat.js` (levels, relics, entry) | `raidscreen.js`, `raiddraw.js`, `fx.js`               |
| Dungeon exploring (fog, rooms, chests)          | `dungeons.js`                                 | `delve.js`                                                                                          | `delvedraw.js`, `delve3d*.js`, `minimap.js`           |
| Town (plots, jobs, upkeep)                      | `buildings.js`                                | `town.js`                                                                                           | `map.js`, `townview.js`, `town3d*.js`, `townwalk*.js` |
| Lodge, happiness, wishes                        | `buildings.js`, `life.js`                     | `lodge.js`                                                                                          | `lodgeview.js`, `interior.js`, `inside3d*.js`         |
| Relationships                                   | `life.js`                                     | `relationships.js`                                                                                  | `unitsview.js`                                        |
| Wandering                                       | `life.js` (`WANDER`)                          | `wander.js`                                                                                         | `wanderview.js`                                       |
| Wildgate expeditions, seasons, ingredients      | `life.js`, `ingredients.js`                   | `wildgate.js`                                                                                       | `wildgateview.js`                                     |
| Dungeon breaks (town defense)                   | `dungeons.js` (`BREAK`)                       | `defenses.js`                                                                                       | `defensesview.js`                                     |
| Weather and time of day                         | `life.js`                                     | `weather.js`                                                                                        | `townfx.js`                                           |

### Player data, save and load (`js/core.js`)

- **`S` is the whole save:** party `S.champs`, reserve `S.bench`, resources, plots, lodge, items
  and so on. Its shape is in `types/save.d.ts`. Change it with `setS()` or by changing its fields.
- **Saving** uses `platform.js` to store the main island under `skyhold` and mirror
  committed progress under `skyhold-good`. A stale tab checks its last observed value
  before writing. Simultaneous writes can still race.
- **Loading** validates the island with `savecheck.js` before migration and defers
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
- **Island life:** relationships and bonds; island wandering; Wildgate expeditions with seasons
  and ingredients.
- **Magic Tower:** apprentices and enchanting.
- **Shop:** a store.
- **Custom 3D champions:** tanks use the Meshy model `tank-meshy` (5,000 triangles,
  388 KB) with idle, walk, run, a sword slash and death, holding their equipped weapon and
  shield. Mage champions use one of two Meshy models, `battlemage` (383 KB) or `battlemage-petite`
  (349 KB), picked from their name (5,000 triangles each), with idle,
  walk, run, a spell cast and death. Mapping: `T3CUSTOM` (by champion name), then `T3CLASS` (by
  class), then `T3ROLE` (by role) in `js/town3dfig.js`;
  clip choices by name in `T3CLIPS`.
- **App and quality:** keyboard controls and screen-reader labels; installable PWA, offline,
  battery saver; friendly crash screen with source-mapped reports (`npm run trace`).

**Partly implemented**

- **Magic Tower wings:** listed in `TOWER.wings` but not live.
- **Ingredients:** collected (pantry) but there is no cooking or recipes. Cooking is deferred.
- **Separating rules from screens:** done for every rules file.
  The Node-only rules test runner and `npm run export-data` are planned (`docs/PORTING.md`).
- **New art folders:** `art/scenery`, `art/dungeon`, `art/props` and `art/monsters` exist, but
  nothing packs or places their models yet. Only champions (`art/custom`) have a pipeline.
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
- real portraits, and generated 3D art for the other roles, monsters and scenery

**Biggest technical limits**

- **Build file near its size limit:** `dist/skyhold.html` is about 2.88 MB, against a test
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

- All behaviour tests run in headless Chromium through Playwright (`tests/run.js`).
  - Every test case opens its own page; four run at a time.
  - Helpers in `tests/lib.js`: `started(page)`, `reloadWith(page, raw)`, `newGame(page, n)`.
- Tests include:
  - **Picture tests:** `tests/pictures/*.png`, strict. Update only for an intended look change.
  - **Phone-size checks** at 360×640.
  - **Wording:** no raw keys on screen, and every text key used.
  - **Saves:** old saves still load.
  - **Speed:** size and timing budgets, frame-rate and memory checks.
  - **Soak:** 120 simulated days.
  - **Balance:** `npm run balance -- --check` against `scripts/balance.json`.

**Commands**

```bash
npm start                      # http://localhost:8080 (modules need http); ?dev for the dev panel
npm test                       # all 127 browser tests (~4.5 min here)
npm test -- gear 3d            # only test files whose names match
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

- **Every test starts a browser page,** even rule tests that never draw anything, which is about
  3–5 seconds each. The full suite runs twice per PR (source, then the built file).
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

1. **Run rules tests in plain Node:** a Node runner for rules-only tests (planned in
   `docs/PORTING.md`) would take milliseconds, not seconds.
   - The rules no longer touch the page, so most can be imported in Node.
   - `npm run balance` and `soak` could also run without a browser.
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

1. **Add the Meshy healer** when the owner sends the model (section "Next planned" at the top).
2. **The preview artifact shows the single file,** so it cannot show the tank model. Switching it
   to the multi-file `dist/app` (with `packs/`) is planned but untested.
3. **Count the shadow pass in the draw-call check:** three.js resets `renderer.info` after the
   shadow pass, so `tests/budget.test.js` and `scripts/perf.js` undercount on Medium/High.
4. **More generated models** (other roles, monsters, scenery): same pipeline; see
   `art/custom/README.md` for sizes. Before new 3D art, offer the owner the art check in
   `docs/proposals/ART_DIRECTION.md` section 16 (done once on 19 December 2026).
5. **Add the Node rules test runner and `npm run export-data`** (`docs/PORTING.md`).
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
- **Text keys:** `tests/text.test.js` only recognises keys with known prefixes (`PREFIX`); use
  an existing prefix.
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
  - `tests/battle.test.js`
- **Champions, gear:** `js/champions.js`, `js/units.js`, `js/gear.js`, `js/inventory.js`,
  `js/invview.js`, `tests/gear.test.js`.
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
4. Look at it in the town, a level 1 battle and the champion page at 360×640; commit
   `assets/packs/` and `js/packs.js` (never the original).

**Testing procedure**

1. While working, run lint, types, format and the related tests (`npm test -- <name>`).
2. Before a commit, run the full `npm test`. Before a PR, also run `npm run test:dist`.
3. If battle numbers changed, run `npm run balance` and compare with `scripts/balance.json`.
4. Update picture baselines only for an intended look change.
5. Every test case stands alone. Use `started()` / `reloadWith()`, never fixed pauses.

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
