# The goblin road in Godot: for whoever draws it

The rules of the road (South Gate, Old Furrow Fields, Briarhook Wood, goblin town) are in `godot/rules/battle/road.gd` and
`roadland.gd`. They follow the web game (`js/road.js`, `js/roadland.js`; what the player sees of it: `js/roadview.js`,
`docs/proposals/GOBLIN_ROAD.md`). An area is an ordinary battle: `F.R`, `RaidFight.raid_step()`, orders and the held stick
work as in the goblin town. Only what is new is told here.

**The setting.** `Road.on` is off for players. A trial build turns it on with the custom feature `goblin_road` in its export
preset (`custom_features="goblin_road"`); a check writes `Road.on = true`. A walk already begun goes on while it is off.

## What to call

`const Road := preload("res://rules/battle/road.gd")`

| When                                                             | Call                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The game opens                                                   | after `Trip.recover_mist()`: `Road.road_upgrade()`; after `St.finish_load()` and before `maybe_defend()`: `Road.road_resume()` (true: a walk goes on, and `raid:open` has come)                                                          |
| The app is put away                                              | `St.save()` also while `Road.under_way()`. (The rules save by themselves every 2 seconds, and at once after each kill, death, find and circle.)                                                                                          |
| The leader stands at a town gate, or a gate is tapped on the map | `Road.road_gate(180.0)`: it leads out onto the road                                                                                                                                                                                      |
| Whether "Set out" can be pressed                                 | `Road.road_ready()`; if not, the words `field.road.need`                                                                                                                                                                                 |
| Set out                                                          | `Road.road_set_out()` from the gate, `Road.road_set_out(i)` from the open circle of stop i (2: before the goblin town)                                                                                                                   |
| An area on trial (Greywatch Rise)                                | `Road.road_try("greywatch")` (ROAD_TRIALS in js/roadtable.js), whatever the setting of the road is: it joins nothing, `Road.trial()` names it, its way out leads home. A trial build walks it in a copy of the town (`ui/start/rise.gd`) |
| The road's map                                                   | `Road.road_stops()`: three of `{i, name, state, jump}`, state `here`, `reached`, `next` or `unknown`; jump: the party can go there from the gate now                                                                                     |
| Buttons on the road's map                                        | `Road.road_walk(true)` to the circle; `road_walk(false)` to the way out; `road_walk(false, true)` by the den's track (only where `F.R.map.fork`)                                                                                         |
| The line over the battle                                         | `Road.road_name(int(F.R.road.i))`; **Go home** if `road_home_near()`, **Enter ...** if `road_exit_near()`, both only while `road_calm()`, else `field.road.lock`                                                                         |
| Those two buttons                                                | `Road.road_travel(true)` and `Road.road_travel()`; false: not now, and nothing has happened                                                                                                                                              |

`Road.on_road()` says whether the battle on is a walk. In the goblin town come to on foot it is false and `F.R.roadTown` is
true: that is the usual battle for the town, with its usual end. The words are there already: `field.road.*`.

## What is sent (`rules/core/hooks.gd`)

- `raid:open`: an area begins or a closed walk goes on. `raid:close`: it is over. From one area to the next they come
  straight after each other: a dark moment between them would hide the change.
- `raid:hud` with true: everybody has fallen. `F.R.over` is true and `F.R.result` holds the sentence. Call
  `Raid.raid_close()` when the player taps on. (There is no win, no reward page and no Leave button on the road.)
- `loot` and `gear`, `sound`, `fx`: as in the goblin town. The name of an area, a circle that opens and what a find paid
  come as `F.R.msg`.

What lies on the ground is also in `F.R.loot`: `{x, y, at, n}` for crystals, `{x, y, at, gear}` for an item. After
`raid:open` lay those out again, without their drop. A thing leaves the list as somebody gathers it. (It is only a picture: the
haul is `F.R.haul` and `F.R.gear`.)

## The map (`F.R.map`)

2000 wide and 3000 deep, as positions in every battle; north, where the party goes, is y = 0. The tables speak of squares
100 wide, A to T and 1 to 30: I29 is `{x = 850, y = 2850}` (`RoadLand.square("I29")`). To look at an area without a battle:
`RoadLand.road_land(1, 0)` (Fields) or `(1, 1)` (Wood).

| Field                                                  | What it is                                                                                                                                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `theme`                                                | `"road"`. Which area: `F.R.road.layout`, `"furrow2"` or `"briarhook"`, the names of the tables in `zones.gd`                                                                                                       |
| `road`, `eastRoad`                                     | the bends `{x, y}` of the main road and of the side track (farm in the Fields, den in the Wood)                                                                                                                    |
| `width`                                                | how wide both are: 200, all of it always free to walk                                                                                                                                                              |
| `blocks`                                               | **the closed ground**: `{kind, x, y, w, h}`, x and y the middle. Fields: `fence`, `ruined`, `cart`, `bushes`, `trees`, `rocks`, `crates`. Wood: `thicket`, `cart`, `rocks`, `ruined`, `tent`, `campfire`, `crates` |
| `grid`, `cols`, `rows`, `walkCell`                     | the same as cells: 25 wide here (80 by 120), not 30; `grid[row * cols + col]` is 0 where nobody can walk. The fog's cells stay 30 (`F.R.fog.cols`)                                                                 |
| `clearings`                                            | `{x, y, w, h}`: open ground for fights: keep it clear                                                                                                                                                              |
| `circle`, `entrance`, `exit`                           | `{x, y}`. `finalCircle` (Wood): the way out has a circle too, the last one. Open: `Road.road_open(i)` for `circle`, `road_open(2)` for the last. `start`: where the party stood at first                           |
| `dressing`                                             | `{kind, x, y, w, h}`: scenery the web game sets down beside the road. It blocks nothing, and may be left out. (The Wood has none; `models` names the town models it uses.)                                         |
| `patches`                                              | `{x, y, r, d}`: spots of other ground                                                                                                                                                                              |
| `chests`                                               | the finds: `find` (its name), `guard` (its camp, or -1), `bag` (a small bag, not a chest), `open`, and `blocked` once somebody tried it too early                                                                  |
| `camps`                                                | `x, y, name, freed`, and `seats`, where each monster began                                                                                                                                                         |
| `daylight`                                             | true in the Fields: clear daylight. The Wood is dim                                                                                                                                                                |
| `fork`                                                 | true in the Wood: two ways, both on the road's map                                                                                                                                                                 |
| `houses`, `fires`, `rubble`, `doors`, `tiles`, `walls` | empty in both areas                                                                                                                                                                                                |

**Monsters:** `g.denSleeper` is asleep until its lookout or a blow wakes it (show `field.road.sleep`, "Zzz"); `g.patrol`
walks to and fro before it has seen anybody, so it needs its walking picture while `g.aggro` is false.

Two old test strips are still known (`layout` missing or `"test"`), only for a walk of the first trial: they have `tiles`
and `walls` (squares of 100, by their middle) in place of `blocks`, and no road.

## What must change in files that are not mine

**Helper 3 (`godot/scenes`):** `Zones.here()` should give `TABLE.furrow2` or `TABLE.briarhook` by `F.R.road.layout`, and
`scenery.gd` must learn `along = "blocks"`. Nothing may show the goblin town's walls or houses on the road.

**Helper 4 (`godot/ui`):** `game.gd`: the two calls of `begin()` and `put_away()` in the table above. `streets.gd` and
`map.gd`: the South Gate leads out while `road_gate(180.0)`. `fights.gd`: lay out `F.R.loot` in `_open()`; the end of a lost
walk. `mirror.gd`: hand over `denSleeper`, `patrol` and `back`.

## Checks

`GODOT=/path/to/godot node tools/godot-check/road/<name>.js`: `map` (the land), `walks` (the same walks in the web game and
in Godot, step by step), `loot`, `files` (the game killed on the road and opened again), `faults` (whether the checks notice a
mistake). Each takes a minute or less.
