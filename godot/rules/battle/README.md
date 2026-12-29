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
  is `aimNext`; `R.map` is set with `R.ground(map)`.
- `townlink.gd` is all a battle asks of the town (the Gazette, the memorial, jobs, pay, the quarter that opens). A battle
  never loads a file of the town. `jointown.gd` is the one file that knows both: `JoinTown.join()`, called by
  `St.load_town()` itself, and by the first death should nobody have done it.
- `tripsave.gd` puts a trip into the save. Write the save with `JSON.stringify(State.S, "", false, true)`: names in
  the order they have (gear is added up in that order), numbers in full.

## How to run a live battle, and a trip

The game's own screens do all of this in `godot/ui/real/fights.gd`.

**Once, as the game opens:** `St.load_town()` joins the battles to the town by itself; the rest of the opening order is at
the top of `jointown.gd`.

**Start** (a party stands in `S.champs`; each ends with the signal `raid:open`, and the battle is `F.R`):

| What                  | Call                                                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| The goblin town       | `Raid.fight(1)`                                                                                                                                      |
| A trip into the Mist  | `Raid.fight(1, {region, fed, far, kits, lantern, frame, contract})`; nothing happens if it cannot be paid (`Trip.trip_why`, `Mist.shortage` say why) |
| A break into the town | `RaidDefense.maybe_defend()`: starts one if one waits. No time passes until the player is ready: then `R.brief = ""; R.speed = 1.0`                  |
| The opening's street  | `OpeningStreet.start_street()`                                                                                                                       |

`Raid.fight()` is the map's button: it refuses a party that may not go (`Raid.can_fight`) and puts the work of those who go on
hold. Only the opening's first journey calls `Raid.start_dungeon(1)` itself, as today's game does.

**In every picture**, `dt` being the seconds since the last one, 0.05 at most:

```gdscript
Stick.picture()                      # before the step
if not F.R.mist:
	for i in int(F.R.speed):         # 0: paused, 2: twice as fast
		RaidFight.raid_step(dt)
elif Trip.trip():
	Trip.trip_run(true)              # it reads the world's clock itself
if F.R.brief:
	F.R.msgT = maxf(0, F.R.msgT - dt)
```

then draw `F.R`. When `F.R.over`, show `F.R.result` and `F.R.won`; as the player leaves, `Raid.raid_close()` (it may start
the next break). On a trip `Trip.trip_leave()` goes back to town and the trip goes on: from then on `Trip.trip_tick()`
about once a second, `Trip.trip_look()` to look in again, and the signal `trip:home` when it has ended (`S.tripReport`).

**After a jump in time** (the phone was away, or a picture took long) a party in the Mist has hundreds of steps to do.
Give `Trip.trip_run(true, 6)` and `Trip.trip_tick(6)` the milliseconds they may take in one picture. While
`Trip.catching_up()` is true, call the same one again in every picture, show that the party is catching up, and do nothing
else: no orders, no taps in town, no hours of the town. The world's clock stands still by itself. The steps and dice are
the same as in one go (checked with a pause after every single step).

**What the player can do.** `u` is the champion they play: `R.sel`, or `R.lead` where there is a leader.

| Finger                             | Call                                                                                                                                                                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The stick                          | `Stick.steer([x, y])`, one long, whenever it moves; `Stick.steer(null)` as it lifts. In a town's defense, where nobody leads: `Stick.nudge(x, y)` for the selected champion                                                                                          |
| The attack button                  | down: `FreeShot.raid_fire(true, way)`, up: `FreeShot.raid_fire(false)`. `way` is `NAN` if `FreeShot.aims_own(FreeShot.presser())`, else `Stick.angle()`. If `u` is not `FreeShot.presser()`: a tap is `RaidOrders.raid_attack(u, Stick.angle())`                     |
| Dash                               | `Dash.steer_dash(u, Stick.dir)`: "dash" (then `Stick.go_on()`), "room" (no room: say `raid.noRoom`) or "no"                                                                                                                                                          |
| A skill                            | the buttons are `RaidOrders.raid_abilities(u)`. A tap: `RaidOrders.raid_cast(u, id)`; on an ally: `raid_cast(u, id, NAN, ally)`; a slash turned by the thumb: `raid_cast(u, id, way)`; let go over a spot: `raid_cast(u, id, NAN, null, spot)`. Gives why not, or "" |
| A potion                           | `RaidOrders.raid_use_item(u, i)`, bag slot `i`. Gives why not, or ""                                                                                                                                                                                                 |
| A tap on the ground or a monster   | `Delve.delve_tap(x, y, true)`                                                                                                                                                                                                                                        |
| A champion's picture               | `RaidOrders.raid_select(u)`                                                                                                                                                                                                                                          |
| Stay close, Rest, Camp             | `Gather.raid_gather()`, `RaidRest.raid_rest()`, `Trip.raid_camp()`                                                                                                                                                                                                   |
| A trip's question                  | `FindAsk.ask_view(r)`, `FindAsk.ask_choose(r, answer)`                                                                                                                                                                                                               |
| The pack                           | `TripGear` and `Pack.craft`; open: `TripGear.pack_wait(R, true)`                                                                                                                                                                                                     |
| The party by itself, how far to go | `TripMind.by_itself(R, on)`, `Finds.set_far(r, "near" / "half" / "far")`                                                                                                                                                                                             |

Why not, where a call says so, goes to `RaidFight.raid_toast(text)`. What the battle says itself is `R.msg` while `R.msgT > 0`.

**Signals** (`Hooks.on(name, fn)`, all listed in `js/hooks.js`): `raid:open`, `raid:close`, `raid:hud` (buttons and bars have
changed; also draw them ten times a second), `sound` (name), `fx` (kind, ...: `hit`, `lunge`, `burst`, `slam`, `shake`,
`restore`, `freeze`: call no step for so many seconds, 0.08 at most; a trip's clock makes it up), `loot` (where, how many crystals), `trip:home`, `redraw` (the town has changed). Most marks are not signals but
lie in `R.fx` and `R.txt` until their time `t` runs out.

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

| What                                                                                                                                                       | Files                                                                                                                                                                                                       | Checked by                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| The shared core: dice, champions, gear, bonds, clock                                                                                                       | `rules/core/`                                                                                                                                                                                               | `core.js`                     |
| The goblin town, every class, star and skill; orders, potions, self-heal, calm and rest, followers, aimed skills, dash, the attack button                  | `raid*`, `delve*`, `class*`, `support*`, `aim`, `dash`, `freeshot`, `gather`, `follow`, `fightstand`, `selfheal`, `potions`, `goblintricks`, `troll`, `warchief`, `tactics`, `aggro`, `manner`, `townwalls` | `battles.js town`             |
| Leading them with the stick                                                                                                                                | `stick`                                                                                                                                                                                                     | `battles.js stick`            |
| A break into the town: waves, guards, the gate, what the monsters ruin                                                                                     | `raiddefense`, `defenses`                                                                                                                                                                                   | `battles.js defense`          |
| The street of the opening                                                                                                                                  | `openingstreet`                                                                                                                                                                                             | `battles.js street`           |
| A trip into the Mist: walking, foes, hunger, weather, finds and their questions, camps, jobs, the pack, making things, changing gear, the party's own mind | `mist*`, `find*`, `camping`, `contracts`, `pack`, `wear`, `trip*`                                                                                                                                           | `battles.js mist`             |
| The same on the world's clock: from town, looked in on, the game closed and opened, the save written as text and read, a trip that no longer fits its town | `trip`, `tripsave`                                                                                                                                                                                          | `battles.js trip`             |
| Whole trips of seven days, and coming home                                                                                                                 | `trip`, `raidresults`, `afterbattle`                                                                                                                                                                        | `battles.js home`             |
| Deaths: graves, grief, gear, who fell in a battle the game was closed in                                                                                   | `burial`                                                                                                                                                                                                    | the end of every battle above |
| The town's real files: a battle or trip closed in the middle, an older copy put back, a full disk, a damaged trip                                          | `jointown`, `tripsave`, `burial`, `rules/town/`                                                                                                                                                             | `files.js`                    |
| The goblin road: its land, whole walks step by step, what it pays, the game killed on the way; off for players (`Road.on`)                                 | `road`, `roadland` (how to use them: `docs/proposals/GODOT_ROAD.md`)                                                                                                                                        | `../road/`: `map.js`, `walks.js`, `loot.js`, `files.js` |

`faults.js` puts one small mistake at a time into a copy of these rules (a clock 2% longer, a wrong comparison) and makes
sure the battles then part.

Run them with `GODOT=/path/to/godot node tools/godot-check/battle/battles.js town` (each about a minute; `home` some
minutes). The numbers of the last run are in the commit that brought it.

**Speed.** Most of a step goes over some fifty monsters, nearly all asleep: keep loops over `R.gobs` plain (no lambda) and
leave early. `Battle.count_shut()` adds up the walls so that a clear line of sight costs next to nothing: call it when a
door opens or a wall changes. `Pack.repack(r)` must be called by whatever changes the bags or gear of a trip during a step
(the checks stop if it was forgotten). Whatever wakes a monster (`g.aggro = true`) must also set `R.noisy = true`: while it is
false, nobody looks for one that is awake.

## Not checked

- **Deeper levels than the first.** Rooms and corridors (`delvemap.gd`), the other families and the dungeon bosses are
  translated, but no check may enter a deeper level (the owner's rule).
- **Speed on a phone.** `speed.js` measures it on the machine it runs on. On a desktop, as a web page, a step takes about
  0.5 thousandths of a second in the goblin town (95 of 100 under 1.6) and 1.0 in the Mist. A phone may need several times
  as long.

## Not here

- The save's files and the death notes beside them: `rules/town/` (`state.gd`, `deathnote.gd`), joined by `jointown.gd`.
- Trips from before trips lasted days, and saves of today's game with a trip under way: Godot writes a trip its own way.
- Mending gear in town, posts, the notice board's other pages: the town's.
- Battles that play themselves (`R.auto`) are only for the checks, as in `js/`.
