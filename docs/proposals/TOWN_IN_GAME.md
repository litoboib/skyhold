# Bringing Stonebridge into the game

A plan, written 21 December 2026, for the owner to agree before any of it is built. It turns the
grey box (`tools/greybox/`, the walled town of Stonebridge with the owner's Meshy and Tripo
models) into the town you walk in the game, played with the phone sideways. Nothing here changes
the owner's rules in CLAUDE.md, and THE_MIST.md (the walled town in the mist) is the design it
serves.

## 1. Where things stand

| | The game's town today | The grey box |
| --- | --- | --- |
| Layout | The island town: 8 plots, the lodge, the guardhouse, the market square, the portal (`js/townwalk.js`) | Stonebridge: the Great Square, the ring road, seven streets, about 300 houses, the walls, three gates |
| Art | Quaternius and Kenney kits, small and light | The owner's Meshy and Tripo models, about 40 kinds |
| Ground | Flat | Three levels: the north terrace (+2.4 m), the College rise (+3.6 m), the River Quay (−1.6 m), joined by stairs |
| Screen | Upright phone (360×640) | Sideways phone, the Diablo Immortal camera (52 degrees down) |
| Weight on the phone | Within the speed budget | **About 2.3 million triangles and 1,100 draw calls**: ten to thirty times too heavy |

The last row matters most. The art guide's targets for phones (ART_DIRECTION.md, section 9) are
80,000 to 250,000 triangles on screen and 60 to 150 draw calls. The grey box shows the whole
town at once with full-detail models. The game cannot.

## 2. The big idea: only draw what the camera sees, and open the town one district at a time

THE_MIST.md already decided that **the town opens one district at a time, by the story**. That
suits phones well:

- **Districts.** Stonebridge is cut into districts (the Great Square, the Inn Quarter, the north
  terrace, the College, the River Quay, the Market District, and so on). Only the district you
  stand in and its neighbours are built in full. Districts not yet opened are dark,
  mist-covered roofs: a very light stand-in, never walked.
- **Near and far copies of every model.** Each building gets a full copy for close up and a light
  far copy (as houses A and B already have), and the game swaps between them by distance.
- **Joined copies.** Copies of the same model are drawn together in one call, as the grey box
  already does for houses, lamps and stalls.
- **Face limits at export.** Every new model is exported from Tripo or Meshy with the limit set
  (buildings about 10,000 to 30,000; props 2,000 to 5,000). The million-triangle exports shrunk
  by Claude lose sharpness; exports made at the right size look better.

The target is the art guide's: about 150,000 triangles and 100 draw calls on screen on a
middle phone, measured by the existing speed tests, not guessed.

## 3. Steps

Each step is small, ends with something the owner can try in the preview, and keeps every test
on dungeon level 1.

1. **Sideways screens.** Every screen fits a sideways phone (640×360 and larger) and still works
   by touch. Panels move to the sides; the bottom tab bar becomes a side bar or a short top row.
   The phone tests check sideways sizes as well as today's upright ones. The game is still
   playable upright during the move; the owner decides when upright is dropped.
2. **(Started.)** **The town's layout as data.** Stonebridge's streets, building spots, districts, levels and
   stairs move out of the grey box into a data file (`js/stonebridge.js`), following the layers
   rule: plain data and rules, no drawing. The grey box reads the same file, so the two can
   never drift apart.
3. **(Started: the rules and the grey box's Walk button.)** **Walking with heights.** The town walk learns ground height: walking up and down stairs, a
   level's edge as a wall you cannot step off, the camera following your height. Taps on a
   building still walk you to its door. Tests walk a champion up the grand stair and along the
   quay. Buildings, stalls, trees, lamps and the canal are in the way: where a champion cannot
   stand is read from the grey box's models by `node scripts/stonebridgedata.mjs` into
   `js/stonebridgesolids.js` (run it again after moving a building or changing a model).
4. **(Started: a preview, turned on in Settings.)** **The first district in 3D: the Great
   Square.** Only the square and its first ring of
   buildings, with the owner's models, near and far copies, joined copies, night lights and the
   mist. The speed tests measure it against the budget before anything else is added.
5. **The game's buildings find their homes.** Today's buildings move into Stonebridge (see
   section 4). Saves keep every building and its level; a save step moves them to their new
   places and never makes the game easier.
6. **More districts**, one at a time, each opened by the story as THE_MIST.md describes, each
   measured against the budget when it is added.
7. **The single-file build.** The single game file stays small: as with champion models today,
   the town models come only in the installable app, and the single file shows simple shapes
   with the same layout, so both play the same.

Steps 1 to 3 need no new art. Step 4 is where the art and speed check (ART_DIRECTION.md,
section 16) comes first.

## 4. Where today's buildings could go

A first suggestion, for the owner to change freely:

| Today | In Stonebridge |
| --- | --- |
| Forge, smithy | The Blacksmith (west of the square) |
| Apothecary, alchemist | The Apothecary (east side of the square) |
| Tavern | The tavern (west side of the square) |
| Market | The market stalls on the square |
| Chapel | The Church (north terrace) |
| Library, Magic Tower | The Mage College and Mage Tower |
| Lodge | The Wayfarers' Lodge, or a house of the champions' own |
| Guardhouse, watch | The gatehouses |
| Portal into the mist | Outside a gate (THE_MIST.md: the party lands somewhere random) |
| Barracks, arena, workshop, farm, mill, quarry, granary, stables, dock, kitchen, memorial | Spots in districts that open later |

Building spots stay limited, as the 8 plots are today: a district has a few empty lots where the
player chooses what to build.

## 5. What stays the same

- Permadeath, no healing in combat, parties of 3, full health and mana at the start of every
  battle, seeded randomness: the town move touches none of them.
- All wording goes in `js/text.js`; the layers rule holds (`npm run lint`).
- Tests stay on dungeon level 1.
- The 2D town stays for phones without 3D, drawn from the same layout data.

## 6. The owner's answers (21 December 2026)

- **A. Sideways only.** Once the screens are moved, the game is played sideways; upright is
  dropped.
- **B. The first district** is the Great Square, with a few empty lots.
- **C. Building spots:** each district has a few empty lots where the player chooses what to
  build (as the 8 plots today).
- **D. No home at the start.** The champions have no home of their own when the game begins and
  must stay at an inn. (How the inn works, what it costs and how a home is gained later is still
  to be designed with the owner.)
- **E. Sideways screens come first** (step 1).

## 7. The switch: Stonebridge replaces the island town (owner, 22 December 2026)

The owner asked to drop the island town and move to Stonebridge now, with these answers:

- **Lots and buildings.** Each of today's buildings moves into its matching Stonebridge building
  at the same level: the Smithy or Forge into the Blacksmith, the Apothecary into the
  Apothecary. Buildings without a match stand on empty lots facing the Great Square (eight lot
  spots, as there are eight plots today). Saves keep every building and its level; nothing about
  the save changes, because the eight plots stay as they are and only where each is drawn moves.
- **The champions' home.** The Budget Inn does what the Lodge does today. How the inn really
  works (costs, earning a home) is designed later.
- **The portal** stands on the Great Square.
- **The Map screen** is redrawn as a simple overhead map of Stonebridge, which is also what phones
  without 3D show.

The other fixed places: the Summoning chamber becomes the Inn (new champions arrive there), the
Unit synthesizer the Enchanter, the Guardhouse the Town Hall, and the Wildgate the Explorers'
Guild.

Stages, each one something the owner can try:

1. **Stonebridge is the Town (done).** The Town tab opens the Great Square in place of the island
   streets: every place above can be tapped, walked to and used with the same panels and rooms
   as before, the lots show what is built on them, and the portal stands in the square. The
   preview's Settings switch goes. Phones without 3D keep the old flat streets for now.
2. **The new Map and the old town's removal (done).** The overhead Stonebridge map replaces the island
   map and the flat streets, and the island town's code and art are removed.
3. **Townsfolk.** Champions, workers on their shifts, wanderers and guards walk Stonebridge;
   night lights; dungeon breaks shown in the town. (The people came with step 2, so street
   conversations were not lost with the old streets; the rest of this step is still to do.)
