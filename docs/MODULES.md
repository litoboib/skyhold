# The game's systems, and how its long files are to be cut

Written 25 December 2026, after the owner asked: "Can we keep architecture modular so systems can be
split into separate files next." Two things keep it so:

- **The layers** (`scripts/layers.js`, `docs/PORTING.md`): data, rules, showing. `npm run lint` stops a
  rules or data file that touches the page, sound or 3D.
- **The sizes** (`scripts/sizes.js`, new): `npm run lint` stops any file of `js/` over **600 lines**
  that is not a table. Its imports are not counted: a file that gives part of itself away gains a line
  for it. The ten that were already longer are listed there with the length they had, their ceiling.
  A ceiling only goes down: when a file shrinks, lint asks for its number to be lowered; at 600 its
  line goes. This paper says how each of the ten is to be cut.

Not guarded: `tests/` and `scripts/` (a test file may be long), and `js/assets3d.js` (packed art).

## The systems

"May import" is on top of the tables and `core.js`, `hooks.js`, `text.js`, which anyone may use.

| System                   | Files that own it                                                                                                                                                                                                                                                                                                                    | Layer   | May import                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------- |
| **Data tables**          | `text`, `monsters`, `gear`, `skills`, `classtables`, `pathtables`, `pathtables2`, `buildings`, `dungeons`, `ingredients`, `economy`, `champions`, `life`, `icons`, `packs`, `stonebridgemodels`, `stonebridgeplaces`, `stonebridgesolids`                                                                                            | data    | nothing but each other                                                                |
| **Saves**                | `core` (the save `S`, the dice), `savecheck`, `platform`, `settings`, `deathnote`, `mistrecovery`                                                                                                                                                                                                                                    | rules   | data; only `platform` touches the device                                              |
| **Battle rules**         | `raid` (start and end), `raidfight` (each step), `raidchampions`, `raidmonsters` (one's turn), `raidorders`, `raidrest`, `dash`, `follow`, `tactics`, `combat`, `fightkit`, `potions`, `delve` (halls, walking, sight)                                                                                                               | rules   | data, saves, the town's rules for what a win pays; never a screen                     |
| **Skills**               | `raidskills`, `raidheals`, `classskills`, `supportskills`, `selfheal`, `aim`, `gather`, `relearn`, `guardpath`, `pathfight`, `pathskills`, `pathspells`, `crumble`, `rains`, `tightline`, `setheels`, `shotwho`, `chains`, `stormname`                                                                                               | rules   | battle rules, data                                                                    |
| **Monsters' tricks**     | `raidcasts`, `goblintricks`, `troll`, `warchief`, `mistfoes`                                                                                                                                                                                                                                                                         | rules   | battle rules, skills, data                                                            |
| **A battle in 2D**       | `raiddraw`, `delvedraw`, `hitfx`, `castmarks`, `trickmarks`, `trollview`, `warchiefview`, `ownmoves`, `ownarms`, `supportmarks`, `classskillsfx`, `classskillsover`, `classskillskit`, `classskillsound`, `drawkit`, `fx`, `minimap`                                                                                                 | showing | battle rules (to read, never to change), data                                         |
| **A battle in 3D**       | `delve3d*`, `fig3d`, `beast3d*`, `regalia`, `shade3d`, `squeeze3d`, `gearmodels`, `wornmodels`                                                                                                                                                                                                                                       | showing | the 2D marks (drawn onto it), battle rules to read, `town3d` for the shared 3D set-up |
| **A battle's screen**    | `raidscreen`, `raidtaps`, `raidwheel`, `raidhudmist`, `raidloop`, `raidcontrol`, `raidparty`, `stick`, `slidedash`, `aimview`, `classpick`, `gatherview`, `restview`, `potionwheel`, `moninfo`, `healcast`, `keys`                                                                                                                   | showing | battle rules and skills (they give the orders), both views                            |
| **The town**             | rules: `town`, `homes`, `hold`, `lodge`, `market`, `tax`, `posts`, `jail`, `burial`, `mode`, `hurt`, `money`, `clock`, `weather`, `wander`, `units`, `inventory`, `wear`, `relationships`, `stonebridge*`; showing: `square3d*`, `town3d*`, `inside3d*`, `interior*`, `townsfolk`, `townwalk*`, `townview`, `sbmap`, `map*`, `*view` | both    | rules: data and saves only; showing: the town's rules                                 |
| **The Mist**             | rules: `mist`, `mistpack`, `trip`, `tripmind`, `tripgear`, `camping`, `pack`, `contracts`, `find*`; showing: `findsview`, `tripview`, `packview`, `contractmarker`                                                                                                                                                                   | both    | rules: battle rules, the town's rules for what comes home                             |
| **Screens and the rest** | `ui`, `dom`, `buttons`, `pages`, `unitspage`, `main`, `game`, `audio`, `settingsview`, `picto*`, `crash`, `opening*`, `hero`, `journal`, `dev*`                                                                                                                                                                                      | showing | anything                                                                              |

Two rules of thumb that the checks do not hold yet, to keep while cutting:

1. A **showing** file reads a battle (`R`) but does not change it; it asks a rules function to.
2. Each system is entered through few doors. The fight's are `raidStep`, `raidCast`, `raidOrder*`,
   `raidHurtGob`/`raidHurtUnit`, `raidMoveTo` and the helpers of `fightkit.js`.

## How to cut, so that every step stays green

For every cut, in this order:

0. `node scripts/movecode.js from.js to.js rules|showing "// header" name...` does steps 1 and 2.
1. Move whole functions, unchanged, into the new file. Add it to `js/game.js` (in loading order) and,
   if it is rules or data, to `scripts/layers.js`.
2. Mend the imports of every file that used them (lint's "not defined" finds each one). Leave no
   "export again from the old file" behind: one name, one home.
3. Where a piece is the inside of a long function, first make it a function **in place** with what it
   needs as arguments, run the proofs, and only then move it.
4. Lower the ceiling in `scripts/sizes.js` (lint says to what).
5. Proofs: `npm run lint && npm run types && npm run format:check`, `npm run test:rules`. For anything
   under "Battle rules", `node --no-warnings scripts/balanceprint.js` must print the same lines as
   before (99 fights compared at every step), and so must `npm run balance` and `npm run balance:mist`.
   For any rules file, also `node --no-warnings scripts/soakprint.js` (120 days of the game, a fingerprint of
   the save each day: it sees how days end, not each blow) and `npm run trips` (alone: it has a time limit).
   For a drawing file, its picture tests (`npm test -- pictures hitfx battle 3d`).
6. One file's cut is one commit. A module cannot assign another module's `let`: `R` is set only in
   `raid.js`, so `raidForget` and `raidClose` stay there.

Where the ten stand (25 December 2026): **all ten are cut.** No file has a ceiling left: every file of
`js/` that is not a table is under 600 lines, and lint keeps it so. `raidStep`,
once one function of about 500 lines, was opened on 26 December 2026 (section 10).

## The buttons: one answer per system (25 December 2026)

A screen whose buttons carry the name of what they do keeps a table in `js/buttons.js`
(`MAP_BUTTONS` for the Map's `data-act`, `WALK_BUTTONS` for the town walk's `data-ta`). Each system's
own file puts its answers in as it loads, at its foot: `MAP_BUTTONS.on('trip', ...)`. The screen only
looks the name up: `act` in `js/map.js` (8 lines, was 110) and `twAct` in `js/townwalk.js` (12 lines,
was 60). **A new button is its picture and its answer in its own system's file; neither `map.js` nor
`townwalk.js` is touched.** `buttons.js` imports nothing, so any file may fill a table while it loads
(the rule of `tests/rules/modules.test.js`); a name given twice stops the game as it loads.

| Button (the Map, `data-act`)     | Answered in                            |
| -------------------------------- | -------------------------------------- |
| `close`, `leave`                 | `map.js` (its own panel and build bar) |
| `build`, `up`, `repair`          | `mapbuild.js` (new)                    |
| `pack-...`, `mist`, `watchtower` | `mapmist.js` (the Mist's offer)        |
| `openwild`, `contracts`          | `guildview.js`                         |
| `trip`                           | `tripview.js`                          |
| `lvm`, `lvp`, `enter`            | `mappanel.js` (the Portal's panel)     |
| `openwk`                         | `townview.js` (the workers' page)      |
| `opendef`, `openjail`            | `defensesview.js`                      |
| `openlg`                         | `lodgeview.js`                         |
| `openhm`                         | `homesview.js`                         |
| `opensy`                         | `synthview.js`                         |
| `found`                          | `unitsview.js` (founding a new town)   |
| `summon5`                        | `openingview.js`                       |
| `inside`                         | `interior.js`                          |
| `walk`                           | `townwalk.js`                          |

| Button (the town walk, `data-ta`)                | Answered in                                       |
| ------------------------------------------------ | ------------------------------------------------- |
| `next`, `places`, `stop`                         | `townwalk.js`                                     |
| `nearest`, `landmark`, `visit`                   | `townwalkguide.js` (new: the list of places too)  |
| `pick`, `as`, `who`                              | `townwalkwho.js` (new)                            |
| `map`, `to`, `wk`, `lg`, `df`, `ex`, `contracts` | `townwalkout.js` (new: `twClose`, `twTo`)         |
| `journal`                                        | `journal.js`                                      |
| `in`                                             | `interior.js`                                     |
| anything else                                    | said to whoever you talk with (`interiortalk.js`) |

An answer on the Map that gives `false` has left nothing to draw again; after any other the Map is
drawn. On the town walk, an answer noted `'guide'` leaves the list of places open; any other closes it
first. `map.js` 261 → 135 lines, `townwalk.js` 266 → 211, `townwalkpanel.js` 180 → 124.

## Three more cuts (25 December 2026; code moved only)

- **`delve3dfig.js`** (600 → 319): three systems were in it. **`delve3dpose.js`** (207): how one
  figure stands and moves each frame (`d3Pose` and what it uses). **`delve3dflow.js`** (92): the green
  flow of a heal over time (`d3Flow`, `d3FlowStep`). **Stays**: making a figure (`d3MakeFig`), and each
  frame who has one and whether it is on screen (`d3Figures`, `d3OnScreen`, `d3Places`).
- **`raidscreen.js`** (547 → 323), as planned below: `raidOpen` went from 277 lines to 134.
  **`raidtaps.js`** (77): a finger on the battle's picture (`raidTapsBind`). **`raidwheel.js`** (113):
  the fingers on the wheel (`raidWheelBind`). **`raidhudmist.js`** (76): `mistHud`, `contractHud`,
  `packHud`. The two binders were first made functions in place (step 3), then moved.
- **`classskillsfx.js`** (590 → 247): it drew and it sounded. **`classskillsover.js`** (226): what
  stands or flies over the floor (`OVER`, `classFall`). **`classskillskit.js`** (85): the pen both draw
  with. **`classskillsound.js`** (71): `CLASS_SOUNDS`. **Stays**: the marks on the floor (`FLOOR`,
  `classMark`, `underfoot`) and the signs on a body (`classBody`).

## The ten files (in brackets: whole lines when the rule came; the guard counts without imports)

### 1. `delve.js` (720): done (code moved only; the 99 fights identical)

- **`delvewalk.js`** (126): the grid and walking: `DCELL`, `dWalk`, `dClear`, `dSnap`, `dPath`, `dMoveTo`.
- **`delvemap.js`** (268): building a level: `delveMap`.
- **Stays** (340): `delveInit`, the leader, `delveStep`, sight, chests, the party's places and taps.

### 2. `raid.js` (757): done (code moved only; the 99 fights identical)

- **`raidmap.js`** (110): `levelMap`, `packSizes`, `packSpots`.
- **`raiddefense.js`** (199): `startDefense`, `maybeDefend`, `raidBreach`, `defenseFinish`.
- **`raidresults.js`** (139): `raidFinish`, `raidUsedLine`, `winPays`, and what a level won or lost means.
- **Stays** (327): `R`, `withBattle`, `rdist`, `rclamp`, the colours, `startTown`, `startDungeon`,
  `startBattle`, `showBattle`, `raidForget`, `raidClose`.

### 3. `hitfx.js` (738 → 184): done, 25 December 2026

Cut as planned, by moving code only: `groundmarks.js` (324), `woundmarks.js` (168), `hitnumbers.js` (91).
The plan it was cut from:

- **`groundmarks.js`** (about 310): `cracks`, `dangerMark`, `slamMarks`, `ringMark`, `spellMark`,
  `fallMarks` (with `LAST`, `CAST`).
- **`woundmarks.js`** (about 155): `chillOf`, `woundMarks`, `buffMotes`, `selfHealGlow` and their helpers
  (`slowed`, `wearing`, `drop`, `flake`).
- **`hitnumbers.js`** (about 80): `hitNumbers`, `numberPic` and their stores.
- **Stays** (about 195): the listener for the fight's signals, `hitGlints`, `hitFlash`, `slashMark`,
  `clawMark`, `dustPuff`, `boltMark`. `mine()` (the marks kept per battle) becomes an export: the ground
  marks read it.

### 4. `town3d.js` (793 → 216): done, 25 December 2026

Cut by moving code only into `town3dart.js` (205), `town3dcam.js` (57), `town3dgfx.js` (122),
`town3dkit.js` (154), `town3dfree.js` (71); also `town3dfig.js` 536 → 274 with `town3drig.js` (272), and
`square3dtalk.js` 481 → 387 with `square3doutline.js` (101). The plan it was cut from:

- **`town3dart.js`** (about 270): loading the art: `artIn`, `artLoad`, `artBack`, `artAgain`,
  `ART_AGAIN`, `PACK_WAIT`, `packUrls`, `t3LoadAll`, `t3Sub`.
- **`gfx.js`** (about 115): graphics quality: `GFX`, `gfxAuto`, `gfxPace`, `paceRest`, `gfxSkip`,
  `gfxDpr`, `gfxLight`, `gfxApply`, `GFX_PACE`, `GFX_IDLE`, `GFX_VIEWS`.
- **`town3dmemory.js`** (about 105): freeing graphics memory: `t3Kept`, `t3Free`, `t3KeepPrograms`,
  `t3Merge`.
- **Stays** (about 300): `T3`, the camera (`CAM3`, `cam*`, `t3Fit`), start-up and its checks
  (`t3Ensure`, `t3Create`, `t3Verify`, `t3Safe`, `t3Why`), the building blocks (`t3Batch`, `t3Clean`).
- Order: gfx, memory, art (the art loader is the one most others wait on).

### 5. `delve3d.js` (885): done (code moved only), now 274

- **`delve3dhalls.js`** (178): `d3Halls`. **`delve3dtown.js`** (176): `d3GroundTex`, `d3Town`.
  **`delve3dfield.js`** (134): `d3Field`. **`delve3dprops.js`** (146): `d3Props`, `d3Flame`.
- **Stays**: `D3`, `LIGHT`, the textures, the fog (`d3Fogged`, `d3FogAll`, `d3FogUpdate`), `d3Build`
  (which calls the four), the decal, `d3Dispose`.

### 6. `delve3dframe.js` (760): done (code moved only), now 271

- **`delve3doverlay.js`** (357): what is drawn flat: `d3Decal` and how much of the floor needs drawing
  (`extent`, `floorSeen`), `d3Marks`, `urgentMarks`, `d3Overlay`.
- **`delve3dlight.js`** (128): `shadowKinds`, `d3Fires`, `d3Mood`.
- **Stays**: `d3Draw`, `d3Pick`, `d3Ground`, `drawCamp`.

### 7. `square3dplaces.js` (887 → 272): done, 25 December 2026

Cut on 25 December 2026 (`docs/proposals/MODULES_TOWN.md` has the detail). Its ceiling is gone.

- **`square3dlots.js`** (330): what stands on a lot: `ROOF`, `tradeFront`, `barracks`, `lotHouse`,
  `pavingTexture`, `lotGround`.
- **`square3dportal.js`** (142): `drawnRing`, `portal`.
- **`square3dnames.js`** (151): the names over places: `tag`, `nameOf`, `buildingTag`, `placeNames`,
  `claim`, `fits`, `sbDoorName`.
- **`square3dparts.js`** (22): `shade`, `painted`, `joined`, which the lots and the portal share.
- **Stays**: `placeMatrix`, `modelSpot`, `SBP`, `sbPlaces`, `sbPlacesStep`, `sbPick`.

### 8. `map.js` (614 → 261): done, 25 December 2026

Cut on 25 December 2026. Its ceiling is gone.

- **`mappanel.js`** (250): a place's panel: `matsHtml`, `chamberParts`, `panelHtml`, `matchupHtml`.
- **`mapmist.js`**: the one home of the Mist's offer: `mistOffer`, `mistGo`, `packing`, `posting`,
  `contractChoices` (`guildgo.js` was folded into it).
- **`mapart.js`** (35): the buildings' pictures.
- **Stays**: `barHtml`, `hudHtml`, `mapHtml`, `act`, `bindMap`.

Also: the rooms and furniture left `buildings.js` for the table `roomtables.js`, the jobs and their
skills for `jobtables.js`, and what a building does in numbers for `works.js`.

### 9. `raiddraw.js` (1023 → 410): done, 25 December 2026

Cut by moving code only:

- **`raidground.js`** (321): `raidGround` (also the 3D floor), the Mist's snow and leaf litter,
  `raidDrawDefense`.
- **`raidmonsterdraw.js`** (122): `raidMonster`, `raidShade`.
- **`raidunitmarks.js`** (140): `raidUnitMarks` (both views), `drawBivouac`.
- **`raidfxdraw.js`** (49): `raidDrawFx`, `flat`.
- **Stays** (410): `raidDraw`, still one long function. A later cut, if wanted: its scenery (wall and
  gate, ruined houses, pillars, town hall, fires, freed plazas) as `drawScenery(x, view)`, and the
  fallen, monsters, shadows and champions as four functions (step 3 above).

### 10. `raidfight.js` (978): done as far as whole functions go (code moved only; the 99 fights identical), now 541

- **`raidhits.js`** (265): who is hurt and by how much: `raidHurtGob`, `raidAfflict`, `raidAilMul`,
  `raidHurtUnit`, `raidFall`, `raidBuffMul`, `armorOf`, `raidShotLands`, `raidStrike`.
- **`raidmove.js`** (139): who stands where and who is near: `raidWake`, `raidMoveTo`, `raidNearestGob`,
  `raidPriorityTarget`, `dangerZones`, `raidDash`.
- **`raidStep` opened (26 December 2026):** it is 50 lines, was about 500: it says what happens in a step and
  in which order. **`raidmonsters.js`** (175): `monsterStep` and its parts (`bleedOn`, `invade`,
  `heavyBlow`, `chooseTarget`, `stepBack`, `closeOn`, `windUp`, `strike`). **`raidchampions.js`** (233):
  `championStep` and its parts (`tickChampion`, `march`, `tankTurn`, `meleeTurn`, `backTurn`). What all
  champions' turns go by is one object made in `raidStep` (`Step`); the list of awake monsters in it
  changes as they go (`refreshEnemies`), and only there.
- **Stays** (301): `raidAlive`, `raidAggro`, `raidToast`, `wider`, `reachOf`, `raidCamp`, `raidStep` and its
  other parts (`tickBattle`, `towerWarns`, `formUp`, `wakeStep`, `cloneStep`, `wavesEarly`, `spreadBodies`,
  `fadeMarks`, `endStep`).
- **Reorder nothing in it:** the order of the calls is the order the dice are thrown in. After any change,
  run `scripts/balanceprint.js`, `scripts/soakprint.js`, `npm run balance`, `npm run balance:mist` and
  `npm run trips` before and after.

## Four more, from the list above (26 December 2026; code moved only)

- **The pages** (`js/pages.js`, imports nothing): `tabs()` in `js/ui.js` was 240 lines, one `if` for
  each page. Each page's own file now says which part of the page it fills, which top button lights
  and how: `page('lodge', 'lodge', 'tt', el => ...)`; `tabs()` (18 lines) looks up the open one. In
  `lobbymenu.js` (party, recruit), `invview.js` (inv), `store.js`, `unitsview.js` (synth),
  `lodgeview.js`, `homesview.js`, `townview.js` (work), `defensesview.js` (def), `guildview.js` (wild).
  The Champions page's buttons, 190 lines of it, are **`unitspage.js`** (`showUnits`). `ui.js` 520 → 278.
- **A room's buttons**: `ROOM_BUTTONS` in `js/buttons.js`, filled in by `js/interior.js` (`pose...`,
  `swap`, `openwk`, `openlg`, `opendef`); `inAct` looks the name up. A pose on the furniture picked
  comes first, then anything said to the person picked, then the rest, as before.
- **`raidloop.js`** (70): the battle's every frame (`raidLoopStart`), out of `raidOpen`, which is now
  88 lines. `raidscreen.js` 323 → 272.
- **`beast3dshape.js`** (398): the beasts' bones and shape (`BONES`, `sculpt`, `beastGeo`).
  `beast3d.js` 580 → 201: one beast made of that shape, and how it moves.

## Four more again (26 December 2026; code moved only)

- **`inside3dpieces.js`** (565 → 74): its one list, cut where it stood into four, by the kind of room:
  **`inside3dcommon.js`** (107), **`inside3dworkroom.js`** (150), **`inside3dstores.js`** (160),
  **`inside3dsmall.js`** (113). Not one file for each building: a table stands in nine of them, a barrel
  or a bed in several. `i3Piece` goes through the four in that order, and the first entry that fits
  builds the piece, so an entry's place matters. **A new piece of furniture** goes in the list of its
  room, before any entry whose test would also fit its name.
- **`drawkit.js`** (31, now 36 with `clock`, below): `clamp`, `TAU`, `circle`, `line` and the scatter, which were
  written out again in `hitfx.js`, `classskillskit.js`, `trickmarks.js`, `castmarks.js` and
  `beast3dshape.js`. The scatters were never one and the same: each file has three numbers of its own
  (`scatterBy(127.1, 11.7, 43758.5453)`), and with others its marks would lie elsewhere.
- **`beast3dclay.js`** (133): the tools a shape is made with (`clay`, `facet`, `skin`, `tuft`, `eye`,
  `fired`), once the inside of `sculpt`. **`beast3dshape.js`** (398 → 334): `beastGeo` is now a list of
  parts: `spineOf`, `fourLegs`, `earsAndEyes`, `noseAndJaw`, `neckRuff`, `backCrest`, `backThorns`,
  `antlers`. Their order is the order of the corners and of the colours on the palette.
- **`raidStep`** is open (section 10).

## Six that held two systems (26 December 2026; code moved only)

- **`stonebridgelanes.js`** (388): the courtyards, the back lanes, the ring road and the places a walk can
  be sent to. `stonebridge.js` 543 → 161: the streets, levels and rows of houses. The lanes are worked out
  from the layout as they load, so `stonebridge.js` must never import them back.
- **`raidheals.js`** (138): `raidBubble`, `raidHealUnit`, `healReach`, `neediest`, `raidHeal`.
  `raidskills.js` 423 → 295.
- **`findask.js`** (265): the card's question: what can be answered (`askView`), what it does
  (`askChoose`), and the party choosing by itself (`chooseOwn`). `finds.js` 516 → 264: the finds, when the
  party asks, how far out it goes. The two call each other, but neither uses the other while loading.
- **`settingsview.js`** (122): the settings dialog and the text's size. `audio.js` 423 → 306: sounds only.
- **`pictobeasts.js`** (308): the drawings of beasts, what waits below and what cooks gather.
  `pictothings.js` 528 → 227: rooms, things to do, clothes, people.
- **`synthview.js`** (72): the Synthesis page. `unitsview.js` 489 → 429.
- **`clock`** (the battle's clock for things that sway and flicker) is in `drawkit.js` once; it was written
  out in `classskillskit.js`, `castmarks.js` and `supportmarks.js`. `drawkit.js` therefore imports `raid.js`
  and `fx.js`; neither may import a drawing file.

## Close to the limit, to watch

Counted without imports, no file that is not a table is over 500 lines. The longest: `fig3d.js` 478,
`sbmap.js` 474, `pictoart.js` 470, `square3dground.js` 437, `squeeze3d.js` 435.
