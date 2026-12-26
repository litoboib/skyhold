# The fighting rules in Godot

Dungeon battles, town defense, the fight in the street that opens a new town, and trips into the Mist, translated from
`js/`. Nothing here knows a node, a sound or the player's fingers: a screen calls these functions and listens to
`rules/core/hooks.gd`. The rules of the game are today's: a difference from `js/` is a mistake here, not a decision.

## How it is laid out

- **One file for each file of `js/`, with the same name.** A function keeps its name, written the Godot way:
  `raidStep` in `js/raidfight.js` is `raid_step` in `raidfight.gd`. No `class_name`, no autoloads:
  `const Raid := preload("res://rules/battle/raid.gd")`.
- `fight.gd` holds what is fought with: `F.R` (the battle on now, or null), `F.Battle`, `F.Body` (a champion, a monster or
  a shadow) and `F.Fog`. Places are `{x, y}`.
- A few names had to change: `u.guard` of a defender is `u.posted`; the street's guards have `k.watch`; an archer's `aimAt`
  is `aimNext`; a mark's `as` is `look`; `R.map` is set with `R.ground(map)`.
- `townlink.gd` is all a battle asks of the town (the Gazette, the memorial, jobs, pay, the quarter that opens). A battle
  never loads a file of the town. `jointown.gd` is the one file that knows both: `JoinTown.join()`, once, before the town
  is loaded.
- `tripsave.gd` puts a trip into the save. Write the save with `JSON.stringify(State.S, "", false, true)`: names in
  the order they have (gear is added up in that order), numbers in full.

## How a screen runs a battle

1. `Raid.start_dungeon(1)`, `RaidDefense.start_defense()`, `OpeningStreet.start_street()`, or for the Mist
   `Raid.start_dungeon(1, {kits, lantern, frame, region, fed, far, contract})`.
2. In every picture `RaidFight.raid_step(dt)`, with steps of at most 0.05 seconds (`js/raidloop.js`); on a trip
   `Trip.trip_run(true)` instead. While the player is in town, `Trip.trip_tick()`: call it every second or so rather
   than every five, so that a phone does a little at a time.
3. The player's orders: `raidorders.gd`, `aim.gd`, `dash.gd`, `freeshot.gd` (the attack button), `gather.gd`,
   `raidrest.gd`, `camping.gd`, `findask.gd` (questions on a trip), `tripgear.gd` (the pack). Each says why not as text, or ''.
4. When `F.R.over`, `Raid.raid_close()`. As the game opens: `Burial.bury_left()` (this folder's: it knows the trip), then
   `Trip.recover_mist()`.

`F.R` has the field names of today's `R`, but for the few above, and is not a Dictionary: `u.hp` works as before, `u.get("cast")`
too, but not `u.get("cast", null)` or `u.has("cast")` (use `"cast" in u`). A screen that wants to keep something of its own on a
fighter puts it in `u.more`, and on the battle in `R.hot`.

What a screen draws on the ground and must ask the rules for:

- **The reach of the selected champion:** `RaidOrders.raid_base_ring(u)` gives `{r, col}` round `u`, or null.
- **The "Stay close" circle:** while `Gather.close_on()` and `F.R.lead` is alive, 44 round the leader.
- **A held skill:** its row in `RaidOrders.raid_abilities(u)` has a `ring`: `r` (reach), `arc` (a slash's half circle, turned by
  `raid_aim_dir(u)` until the thumb turns it), `area`, `spot` (it can be aimed). With `off` the thumb's slide in map units, it
  lands at `Aim.aim_spot(u, off, ring.r)`. An area takes `Aim.in_area(spot, ring.area)`; a class's own skill says itself:
  `ring.look.call(spot)`, or `.call(null)` for a quick tap, gives `{at, hit, g, a}` or null. Letting go: `Aim.cast_at(u, id, spot)`.

## What is checked, and how

`tools/godot-check/battle/battles.js` lets today's game play a battle with a player who tries everything (seeded), then has
Godot play the same battle with the same orders and dice. After **every step** the places, health, mana, clocks and
marks of everybody must be the same; also every answer to an order, every message, the number of sounds and effects, what
the screens ask, the whole save of the town afterwards (with the town's own rules joined) and the next throw of the dice. The sum of all
clocks may differ by a hundred-millionth, as it is added up in another order. Sines, cosines and powers are cut to ten digits
on both sides for this (`Num.matched`): the two engines differ in the last one. Nothing else is allowed to differ.

| What                                                                                                                                                       | Files                                                                                                                                                                                  | Checked by                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| The shared core: dice, champions, gear, bonds, clock                                                                                                       | `rules/core/`                                                                                                                                                                          | `core.js`                     |
| The goblin town, every class, star and skill; orders, potions, self-heal, calm and rest, followers, aimed skills, dash, the attack button                  | `raid*`, `delve*`, `class*`, `support*`, `aim`, `dash`, `freeshot`, `gather`, `follow`, `fightstand`, `selfheal`, `potions`, `goblintricks`, `tactics`, `aggro`, `manner`, `townwalls` | `battles.js town`             |
| A break into the town: waves, guards, the gate, what the monsters ruin                                                                                     | `raiddefense`, `defenses`                                                                                                                                                              | `battles.js defense`          |
| The street of the opening                                                                                                                                  | `openingstreet`                                                                                                                                                                        | `battles.js street`           |
| A trip into the Mist: walking, foes, hunger, weather, finds and their questions, camps, jobs, the pack, making things, changing gear, the party's own mind | `mist*`, `find*`, `camping`, `contracts`, `pack`, `wear`, `trip*`                                                                                                                      | `battles.js mist`             |
| The same on the world's clock: from town, looked in on, the game closed and opened, the save written as text and read, a trip that no longer fits its town | `trip`, `tripsave`                                                                                                                                                                     | `battles.js trip`             |
| Whole trips of seven days, and coming home                                                                                                                 | `trip`, `raidresults`, `afterbattle`                                                                                                                                                   | `battles.js home`             |
| Deaths: graves, grief, gear, who fell in a battle the game was closed in                                                                                   | `burial`                                                                                                                                                                               | the end of every battle above |
| The town's real files: a battle or trip closed in the middle, an older copy put back, a full disk, a damaged trip                                          | `jointown`, `tripsave`, `burial`, `rules/town/`                                                                                                                                        | `files.js`                    |

`faults.js` puts one small mistake at a time into a copy of these rules (a clock 2% longer, a wrong comparison) and makes
sure the battles then part.

Run them with `GODOT=/path/to/godot node tools/godot-check/battle/battles.js town` (each about a minute; `home` some
minutes). The numbers of the last run are in the commit that brought it.

## Not checked

- **Deeper levels than the first.** Rooms and corridors (`delvemap.gd`), the other families and the dungeon bosses are
  translated, but no check may enter a deeper level (the owner's rule).
- **Speed on a phone.** On a desktop a step takes about 0.8 thousandths of a second in the goblin town and 1.3 in the
  Mist, five to seven times what `js/` takes there.

## Not here

- The save's files and the death notes beside them: `rules/town/` (`state.gd`, `deathnote.gd`), joined by `jointown.gd`.
- Trips from before trips lasted days, and saves of today's game with a trip under way: Godot writes a trip its own way.
- Mending gear in town, posts, the notice board's other pages: the town's.
- Battles that play themselves (`R.auto`) are only for the checks, as in `js/`.
