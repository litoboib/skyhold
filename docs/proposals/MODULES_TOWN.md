# The town's files: what is data, what is logic, what was cut

Written on 25 December 2026 as the town's part of `docs/MODULES.md`. The owner asked to "keep
architecture modular so systems can be split into separate files next". This page covers the four
long files of the town. Everything here was **moved only**: no behaviour, name or number changed,
every name has one home (the files that used a moved name now import it from its new file; nothing
is passed on from the old one), the saved pictures are
the same, and `scripts/stonebridgedata.mjs` writes what it wrote.

## The four files

| File | Before | Now | What it was | What happened |
|---|---|---|---|---|
| `js/stonebridgeplaces.js` | 1016 lines | 1016 | Data only | Left alone |
| `js/buildings.js` | 1019 | 278 | Data only, of three systems | The rooms moved out |
| `js/square3dplaces.js` | 887 | 272 | Logic of four jobs, a little data | Cut into five |
| `js/map.js` | 614 | 261 | Logic of three jobs, one table of pictures | Cut into four |

### `js/stonebridgeplaces.js`: data, left alone

One table, `PLACES`: which model stands where in the Great Square district, and the eight lots. A
script writes it from the grey box (`scripts/stonebridgedata.mjs`), so nobody edits it by hand. It is
long because every placed model has twelve numbers. There is no logic in it and it has one job, so
cutting it would only make the script write two files where it writes one.

### `js/buildings.js`: data, the rooms moved out

No logic to cut. The one function in it (`pct`) writes a share as "6%" inside the file's own
sentences, so that a sentence and the rule read the same number.

It held the data of three systems, and the longest was not about buildings at all:

- **The town's buildings** (`BLD_CAT`, `WORKS`, `BLD`, `BLD_IDEAS`), the inn's menu (`MEALS`), the
  jobs and their skills (`JOB`, `JSK`, `SKL`) and the Magic Tower (`TOWER`): **stay**.
- **The insides of the buildings** (`ROOMS`, `FURNITURE`, `FURN_TILE`; 700 lines, read by
  `js/interior*.js`): **now `js/roomtables.js`**.

Not cut, and why: `JOB` cannot leave yet. One of its sentences reads `WORKS` while the file loads,
and two files that read each other while loading break the game's start (the test in
`tests/rules/modules.test.js` guards this). To split the jobs out later, move `WORKS` first into a
small file of its own that both can read.

### `js/square3dplaces.js`: cut into five

| File | Lines | Its one job |
|---|---|---|
| `js/square3dplaces.js` | 272 | Where each place stands now, building them into the scene, the fading of a house in your way, and which place a tap is on (`SBP`, `sbPlaces`, `sbPlacesStep`, `sbPick`, `placeMatrix`) |
| `js/square3dlots.js` | 330 | What stands on a lot: its paving and survey board, the house of a building that has no model, the barracks model fitted to its lot. Data in it: the roof colours (`ROOF`) |
| `js/square3dportal.js` | 142 | The dungeon portal: ring, glow, light on the ground (`portal`; the opening uses it too) |
| `js/square3dnames.js` | 151 | The name cards over places, what each says, and which have room on the view (`claim`, `fits`, `sbDoorName`) |
| `js/square3dparts.js` | 22 | Three small helpers the lots and the portal share |

Data that stays in `js/square3dplaces.js`: `PROP_OF`, which thing on the square opens what.

### `js/map.js`: cut into four

| File | Lines | Its one job |
|---|---|---|
| `js/map.js` | 261 | The Map screen: the town from above, the stores, the build bar, and what a tap on any button does (`mapHtml`, `barHtml`, `hudHtml`, `act`, `bindMap`) |
| `js/mappanel.js` | 250 | The panel of a place: what it is, what it costs, its buttons (`panelHtml`, `chamberParts`, `matsHtml`, `matchupHtml`) |
| `js/mapmist.js` | 119 | The one home of the Mist's offer: the trip under way, or what to pack, how far and which posting (`mistOffer`, `packing`), and the way out with the guild's warning (`mistGo`; `js/guildgo.js` was folded in) |
| `js/mapart.js` | 35 | Data: the small pictures of the buildings |

One thing is not a pure move: the switch "is the list of postings open" was a plain variable that
only `js/map.js` could change. Two files now use it, so it became `posting.open` (the project's
rule: a file cannot change another file's variable).

`js/mapart.js` is a screen's pictures, not game data: it is not in the data list of
`scripts/layers.js`. `js/roomtables.js` is game data and is in that list.

## What could be cut next in the town

Not done, because each needs more than a move. In the order I would do them:

1. **`act` in `js/map.js`** (140 lines) answers every button of every panel in one long chain:
   building and repairing, opening screens, the trip's packing, founding a town. Its paying part
   (build, upgrade, repair, the watchtower) is rules and belongs beside `bcost` in `js/town.js`,
   where a test without a browser can reach it. That changes who calls what, so it is not a move.
2. **`panelHtml` in `js/mappanel.js`** (160 lines) is one function with a branch for each place.
   One small function for each place (portal, inn, Guild, a plot) would let each be read and
   tested alone.
3. **`sbPlaces` in `js/square3dplaces.js`** (130 lines) builds the scene and, in the same loop,
   fills in what blocks walking (`BUILT`, `STAKED`). The second is rules data for
   `js/stonebridgeblock.js` and should not depend on 3D running.
4. **`WORKS` into a file of its own**, then `JOB`, `JSK` and `SKL` into `js/jobtables.js` (see above).
5. **`js/townwalk.js`** (394 lines) mixes the data of the square's things (`TPROPS`) with walking
   to a place and with the panels that open there.

## How it was checked

`npm run lint`, `npm run types`, `npm run format:check` and the whole `npm test` pass, the picture
baselines in `tests/pictures/` are untouched, and `js/game.js`, `scripts/layers.js` and the README's
list of files name the new files.
