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

| System                   | Files that own it                                                                                                                                                                                                                                                                                                  | Layer   | May import                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------- |
| **Data tables**          | `text`, `monsters`, `gear`, `skills`, `classtables`, `buildings`, `dungeons`, `ingredients`, `economy`, `champions`, `life`, `icons`, `packs`, `stonebridgeplaces`, `stonebridgesolids`                                                                                                                            | data    | nothing but each other                                                                |
| **Saves**                | `core` (the save `S`, the dice), `savecheck`, `platform`, `settings`, `deathnote`, `mistrecovery`                                                                                                                                                                                                                  | rules   | data; only `platform` touches the device                                              |
| **Battle rules**         | `raid` (start and end), `raidfight` (each step), `raidorders`, `raidrest`, `dash`, `follow`, `tactics`, `combat`, `fightkit`, `potions`, `delve` (halls, walking, sight)                                                                                                                                           | rules   | data, saves, the town's rules for what a win pays; never a screen                     |
| **Skills**               | `raidskills`, `classskills`, `supportskills`, `selfheal`, `aim`, `gather`, `relearn`                                                                                                                                                                                                                               | rules   | battle rules, data                                                                    |
| **Monsters' tricks**     | `raidcasts`, `goblintricks`, `mistfoes`                                                                                                                                                                                                                                                                            | rules   | battle rules, skills, data                                                            |
| **A battle in 2D**       | `raiddraw`, `delvedraw`, `hitfx`, `castmarks`, `trickmarks`, `supportmarks`, `classskillsfx`, `fx`, `minimap`                                                                                                                                                                                                      | showing | battle rules (to read, never to change), data                                         |
| **A battle in 3D**       | `delve3d*`, `fig3d`, `beast3d`, `regalia`, `shade3d`, `squeeze3d`                                                                                                                                                                                                                                                  | showing | the 2D marks (drawn onto it), battle rules to read, `town3d` for the shared 3D set-up |
| **A battle's screen**    | `raidscreen`, `raidcontrol`, `raidparty`, `stick`, `slidedash`, `aimview`, `classpick`, `gatherview`, `restview`, `potionwheel`, `moninfo`, `healcast`, `keys`                                                                                                                                                     | showing | battle rules and skills (they give the orders), both views                            |
| **The town**             | rules: `town`, `homes`, `hold`, `lodge`, `market`, `tax`, `posts`, `jail`, `burial`, `money`, `clock`, `weather`, `wander`, `units`, `inventory`, `wear`, `relationships`, `stonebridge*`; showing: `square3d*`, `town3d*`, `inside3d*`, `interior*`, `townsfolk`, `townwalk`, `townview`, `sbmap`, `map`, `*view` | both    | rules: data and saves only; showing: the town's rules                                 |
| **The Mist**             | rules: `mist`, `mistpack`, `trip`, `tripmind`, `tripgear`, `camping`, `pack`, `contracts`; showing: `tripview`, `packview`, `contractmarker`                                                                                                                                                                       | both    | rules: battle rules, the town's rules for what comes home                             |
| **Screens and the rest** | `ui`, `dom`, `main`, `game`, `audio`, `crash`, `opening*`, `hero`, `journal`, `dev*`                                                                                                                                                                                                                               | showing | anything                                                                              |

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
   For a drawing file, its picture tests (`npm test -- pictures hitfx battle 3d`).
6. One file's cut is one commit. A module cannot assign another module's `let`: `R` is set only in
   `raid.js`, so `raidForget` and `raidClose` stay there.

Where the ten stand (25 December 2026): **done and joined** 1, 2, 3, 4, 7, 8, 9. **Still to cut** 5
and 6 (3D), and 10, which opens a long function. Three files still have a ceiling: `raidfight.js` 937,
`delve3d.js` 867, `delve3dframe.js` 723.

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

### 5. `delve3d.js` (885; ceiling 867) → 5 files, all showing

- **`delve3dhalls.js`** (about 170): `d3Halls`. **`delve3dtown.js`** (about 160): `d3GroundTex`, `d3Town`.
  **`delve3dfield.js`** (about 125): `d3Field`. **`delve3dprops.js`** (about 140): `d3Props`, `d3Flame`.
- **Stays** (about 290): `D3`, `LIGHT`, the textures, the fog (`d3Fogged`, `d3FogAll`, `d3FogUpdate`),
  `d3Build` (which calls the four), the decal, `d3Dispose`.
- Order: props, field, town, halls. Each is one function `d3Build` calls.

### 6. `delve3dframe.js` (760; ceiling 723) → 3 files, all showing

- **`delve3doverlay.js`** (about 240): what is drawn flat over the 3D picture: `d3Decal`, `d3Marks`,
  `urgentMarks`, `d3Overlay`.
- **`delve3dlight.js`** (about 210): `shadowKinds`, `d3Fires`, `floorSeen` and its helpers, `d3Mood`.
- **Stays** (about 300): `d3Draw`, `d3Pick`, `d3Ground`, `drawCamp`.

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

### 10. `raidfight.js` (978; ceiling 937) → 5 files, all rules. The last, and the one to take most care with

`raidStep` alone is 517 lines (465 to 981). Every other fight file calls into this one.

- **`raidhits.js`** (about 300): who is hurt and by how much: `raidHurtGob`, `raidAfflict`,
  `raidAilMul`, `raidHurtUnit`, `raidFall`, `raidBuffMul`, `armorOf`, `raidShotLands`, `raidStrike`.
- **`raidmove.js`** (about 200): who stands where and who is near: `raidWake`, `raidMoveTo`,
  `raidNearestGob`, `raidPriorityTarget`, `intercept`, `dangerZones`, `raidDash`, `wider`, `reachOf`,
  `inReachOf`, `raidCamp`.
- **`raidmonsters.js`** (about 150): out of `raidStep`, one monster's turn (the inside of the loop at
  lines 776 to 906) as `monsterStep(g, now)`, and the waking of camps (737 to 747).
- **`raidchampions.js`** (about 200): out of `raidStep`, one champion's turn (the inside of the loop at
  lines 543 to 736) as `championStep(u, idx, now)`.
- **Stays** (about 280): `raidAlive`, `raidAggro`, `raidToast`, and `raidStep` itself: the clocks, hunger,
  where the party is heading, the shadows, bodies kept apart, how a battle ends.
- `now` is one object made at the top of the step with what both turns read: `{ dt, aggro, alive, tank,
lead, goal, away, fighting }`. Nothing in it is written by a turn.
- Order: hits, move (both pure moves), then the monster's turn, then the champion's. The dice are
  thrown in the same order only if the loops and what they call stay in the same order: do not
  reorder anything, and run `scripts/balanceprint.js` after each of the four.

## Close to the limit, to watch

Counted without imports: `classskillsfx.js` 588, `delve3dfig.js` 579, `beast3d.js` 575, `map.js` 563,
`inside3dpieces.js` 560, `raidscreen.js` 508. In `raidscreen.js`, `raidOpen` is 277 lines: the wheel's finger handlers can go to a
`raidwheel.js` (`wheelBind(wheel)`), and `mistHud`, `contractHud`, `packHud` to a `raidhudmist.js`.
