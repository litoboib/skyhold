# The game's systems, and how its long files are to be cut

Written 25 December 2026, after the owner asked: "Can we keep architecture modular so systems can be
split into separate files next." Two things keep it so:

- **The layers** (`scripts/layers.js`, `docs/PORTING.md`): data, rules, showing. `npm run lint` stops a
  rules or data file that touches the page, sound or 3D.
- **The sizes** (`scripts/sizes.js`, new): `npm run lint` stops any file of `js/` over **600 lines**
  that is not a table (its imports are not counted: a file that gives part of itself away gains one). The ten that were already longer are listed there with the length they had,
  their ceiling. A ceiling only goes down: when a file shrinks, lint asks for its number to be
  lowered; at 600 its line goes. This paper says how each of the ten is to be cut.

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

Five of the ten (3, 4, 7, 8, 9) were cut by other helpers the same night, each on its own branch: their
sections say what is coming. Still to cut: 1 and 2 (pure moves of whole functions), 5 and 6 (3D), and
10, which opens a long function.

## The ten files (line numbers as of 1340f36; `raid.js` and `map.js` have since grown by 1 and 3)

### 1. `delve.js` (720) → 3 files, all rules

- **`delvewalk.js`** (about 115): the grid and walking: `DCELL`, `DIRS8`, `dCell`, `dOpen`, `dWalk`,
  `dClear`, `dSnap`, `dPath`, `dStep`, `dMoveTo`.
- **`delvemap.js`** (about 260): building a level: `delveMap`, `delveDeco`.
- **Stays** (about 345): `delveInit`, the leader, `delveStep`, sight (`delveSee`, `delveVis`,
  `delveSeen`, `delveShown`), chests, the party's places and taps.
- Order: walk first (many files use `dWalk` and `dClear`), then the map.

### 2. `raid.js` (757) → 4 files, all rules

- **`raidmap.js`** (about 100): `raidMap`, `levelMap`, `packSizes`, `packSpots`.
- **`raiddefense.js`** (about 185): `defenseMap`, `startDefense`, `maybeDefend`, `raidBreach`,
  `defenseFinish`.
- **`raidresults.js`** (about 120): `raidFinish`, `raidUsedLine`, `raidLoot`, `winsToday`, `winPays`,
  `dungeonFinish`.
- **Stays** (about 350): `R`, `withBattle`, `rdist`, `rclamp`, the colours, `startTown`, `startDungeon`,
  `startBattle`, `showBattle`, `raidForget`, `raidClose`.
- Order: map, results, defense.

### 3. `hitfx.js` (738): cut already, on `claude/goblins-fight-back` (code moved only; not joined yet)

- **`groundmarks.js`** (324): `dangerMark`, `slamMarks`, `ringMark`, `fallMarks`.
- **`woundmarks.js`** (168): `chillOf`, `woundMarks`, `buffMotes`, `selfHealGlow`.
- **`hitnumbers.js`** (91): `hitNumbers`.
- **Stays** (184): the glints, `hitFlash`, `slashMark`, `clawMark`, `dustPuff`, `boltMark`, and the
  shared `scatter`, `clamp`, `mine`.

### 4. `town3d.js` (793): cut already, on `claude/support-skills` (code moved only; not joined yet)

- **`town3dart.js`** (205): unpacking the art (`t3LoadAll`, `packUrls`, `PACK_WAIT`).
- **`town3dcam.js`** (57): the camera (`CAM3`, `cam*`) and the picture's size (`t3Fit`).
- **`town3dgfx.js`** (122): graphics quality, the watch on the pace, the battery saver (`GFX*`, `gfx*`).
- **`town3dkit.js`** (154): building blocks (`t3Batch`, `t3Merge`, `t3DrawnTex`).
- **`town3dfree.js`** (71): freeing graphics memory (`t3Free`), keeping built shaders (`t3KeepPrograms`).
- **Stays** (216): the one renderer (`T3`, `t3Ensure`, `t3Want`), waiting for the art (`artIn`,
  `artAgain`), the checks that turn 3D off (`t3Verify`, `t3Safe`).
- The same branch also cut `town3dfig.js` (536) into itself (274) and **`town3drig.js`** (272, champions
  with a model of their own), and `square3dtalk.js` (481) into itself (387) and
  **`square3doutline.js`** (101). No name is passed on from the old file: importers were mended.

### 5. `delve3d.js` (885) → 5 files, all showing

- **`delve3dhalls.js`** (about 170): `d3Halls`. **`delve3dtown.js`** (about 160): `d3GroundTex`, `d3Town`.
  **`delve3dfield.js`** (about 125): `d3Field`. **`delve3dprops.js`** (about 140): `d3Props`, `d3Flame`.
- **Stays** (about 290): `D3`, `LIGHT`, the textures, the fog (`d3Fogged`, `d3FogAll`, `d3FogUpdate`),
  `d3Build` (which calls the four), the decal, `d3Dispose`.
- Order: props, field, town, halls. Each is one function `d3Build` calls.

### 6. `delve3dframe.js` (760) → 3 files, all showing

- **`delve3doverlay.js`** (about 240): what is drawn flat over the 3D picture: `d3Decal`, `d3Marks`,
  `urgentMarks`, `d3Overlay`.
- **`delve3dlight.js`** (about 210): `shadowKinds`, `d3Fires`, `floorSeen` and its helpers, `d3Mood`.
- **Stays** (about 300): `d3Draw`, `d3Pick`, `d3Ground`, `drawCamp`.

### 7. `square3dplaces.js` (887): cut already, on `claude/town-plan` (code moved only; not joined yet)

Into `square3dplaces.js` (277), **`square3dlots.js`**, **`square3dportal.js`**, **`square3dnames.js`** and
**`square3dparts.js`**. What is in each, why `stonebridgeplaces.js` is left alone (a script writes it),
how `buildings.js` gave its rooms to **`roomtables.js`**, and five further cuts in the town that need
more than a move: `docs/proposals/MODULES_TOWN.md` on that branch. (There the old files pass some names
on; the other cuts do not. One way for all is step 2 above: no passing on. Worth settling at the join.)

### 8. `map.js` (614): cut already, on `claude/town-plan` (code moved only; not joined yet)

Into `map.js` (262), **`mappanel.js`**, **`mapmist.js`** and **`mapart.js`**: see
`docs/proposals/MODULES_TOWN.md` on that branch.

### 9. `raiddraw.js` (1023): cut already, on `claude/goblins-fight-back` (code moved only; not joined yet)

- **`raidground.js`** (321): `raidGround` (also the 3D floor), the Mist's snow and leaf litter,
  `raidDrawDefense`.
- **`raidmonsterdraw.js`** (122): `raidMonster`, `raidShade`.
- **`raidunitmarks.js`** (140): `raidUnitMarks` (both views), `drawBivouac`.
- **`raidfxdraw.js`** (49): `raidDrawFx`, `flat`.
- **Stays** (410): `raidDraw`, still one long function. A later cut, if wanted: its scenery (wall and
  gate, ruined houses, pillars, town hall, fires, freed plazas) as `drawScenery(x, view)`, and the
  fallen, monsters, shadows and champions as four functions (step 3 above).

### 10. `raidfight.js` (978) → 5 files, all rules. The last, and the one to take most care with

`raidStep` alone is 517 lines (461 to 978). Every other fight file calls into this one.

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

`delve3dfig.js` 595, `classskillsfx.js` 590, `beast3d.js` 580, `inside3dpieces.js` 565, `raidscreen.js` 552. In `raidscreen.js`, `raidOpen` is 277 lines: the wheel's finger handlers can go to a
`raidwheel.js` (`wheelBind(wheel)`), and `mistHud`, `contractHud`, `packHud` to a `raidhudmist.js`.
