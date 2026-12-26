# The town's rules (Godot)

Everything outside a fight, translated from `js/` onto the shared core (`godot/rules/core/`, whose README says
how the rules are written). No nodes, scenes, sound or input. Functions keep their names in snake_case.

## What is translated, and how it is checked

**played** = whole towns played by both games, step by step on the same dice (`play.js`, below).
**files** = tested on real files (`save.js`, below). Neither = only that Godot reads the file.

| File | From (`js/`) | What | Checked |
| --- | --- | --- | --- |
| `state.gd` | `core.js` | the save: loading, saving, the last good copy | files |
| `savecheck.gd` | `savecheck.js` | whether a save is sound | played (never refuses a real town); files (a few damaged ones) |
| `deathnote.gd` | `deathnote.js` | each death, written down at once beside the save | files |
| `device.gd` | `platform.js` | time, files, numbers never given twice | files |
| `clock.gd` | `clock.js` | hours and days | played |
| `burial.gd` | `burial.js` | deaths, graves, what the dead wore | played, files |
| `units.gd` | `units.js` | newcomers, star odds, altar, promotion | played |
| `opening.gd` | `opening.js`, `openingview.js` | the story's first steps | played |
| `town.gd`, `posts.gd`, `wear.gd` | `town.js`, `posts.js`, `wear.js` | buildings, what they make, jobs, repairs, enchanting | played |
| `money.gd`, `market.gd`, `potions.gd` | same names | crystals, open market, Apothecary | played |
| `lodge.gd`, `homes.gd`, `wander.gd` | same names, `life.js` | inn, homes, moods, wishes, free time | played |
| `tax.gd`, `jail.gd` | same names | monthly tax, jail, debts, wages | played |
| `hold.gd`, `moments.gd` | `hold.js`, `thirty.js`, `bowl.js`, `doorstop.js` | promises, couples, festivals, small stories | played |
| `portal.gd`, `defenses.gd`, `weather.gd`, `wildgate.gd` | same names | portal, attacks on the town, weather, herbs | played |
| `contracts.gd`, `mist.gd`, `trip.gd`, `party.gd` | parts of `contracts.js`, `mist.js`, `pack.js`, `trip.js`, `tactics.js`, `farstart.js` | notice board, packing, setting out, coming home | played |
| `aftermath.gd` | parts of `combat.js`, `raidresults.js`, `raiddefense.js` | what a battle's end means for the town | played, with made-up battles |
| `acts.gd` | parts of `*view.js`, `hero.js`, `interiortalk.js` | what the player's buttons do; talking | played |
| `rooms.gd` | `interiorroom.js`, `interiorwalk.js`, `interiorbuild.js` | rooms, furniture, ways round it | played |
| `townplaces.gd` | `townplaces.js`, `stonebridgespots.js` | where the town's places and the square's things are | played, asked |
| `stonebridge*.gd` | same names; `stonebridgebuilt.js` in `stonebridgeblock.gd` | the ground, what blocks walking, a step, the stick's way round small things, a whole way | asked (`walk.js`) |
| `keepers.gd` | `square3dkeepers.js`, `doorstopview.js` | shopkeepers and the baker: where, their names and words | asked (`walk.js`) |
| `townsfolk.gd` | `townsfolk.js` | who is out, and why | played: who is out, where each goes and what they do, by the time of day; not where chance alone sends them (`open_spot`) |
| `js.gd`, `data.gd` | | small helpers; the tables under short names | through the others |

Not here: a battle itself, a trip's hours in the Mist, repairs in the field, where a job's site is placed
(`godot/rules/battle/`). Not translated: old web saves and fallen towns (`climbFix`, `foundTown`), which a new
town never has.

## The checks

```bash
GODOT=/path/to/godot node tools/godot-check/town/play.js 24 14   # towns, days, [first seed]
GODOT=/path/to/godot node tools/godot-check/town/walk.js 12   # Stonebridge: 12 times 11,000 questions
ZONE=Asia/Kolkata GODOT=... node tools/godot-check/town/play.js 8 12   # the same in another time zone
GODOT=/path/to/godot node tools/godot-check/town/save.js
```

`play.js` plays each town by today's rules (`driver.js`), then has Godot do the same steps, twice: setting its town
right after every step, so each step is judged alone, and setting it only at the start, so a whole game must
stay the same. After each step it compares the answer, the next throw of the dice and everything that changed in the
save. Whole numbers must be equal; others to 12 digits (`exp()` may differ in the last). Not compared: a champion's
own `id`, and `mistRun`. The towns are not only natural play: some steps set up what is rare (a debt, a
wedding, an altar death), and battles and trips have made-up results. Everything stays on dungeon level 1, but
for questions that are only sums (star odds by depth).

## What other parts need to know

- **Walking:** `Block.standing(S.plots)` when the town opens and whenever what is built changes. `Block.warm()` while it
  loads (0.15 s on a desktop). Then `Walk.steer()` for the stick (keep the `slip` it gives), `Walk.walk()` for a step along a
  way, and `Route.new(x0, z0, x1, z1)` with `look(n)` in each picture until it says true: a long way takes up to a quarter
  of a second on a desktop, so never `Route.route()` at once on a phone. Only the parts the game draws are here.
- **Not here, on purpose:** the rare materials of the old expeditions, skills that moved between classes (`relearn.js`) and
  fallen towns (`S.fell`) come only from saves of the web game. `town_lost()` and `found_town()` are here all the same.
- **One save.** `State.S` of the core is the town; the core's `save()` writes it through `state.gd` here.
- **Start:** `St.load_town()`; if there is one, put it in `St.S`, else `St.set_s(St.fresh())`. Then
  `Burial.bury_left()`, `Town.tidy()`, `St.finish_load()`: nothing is saved before that last call.
- **Nobody comes back.** `Burial.fell_in_battle(r)` must be called the moment someone falls. While `St.hold` is true a
  death could not be written down (a full phone) and the fight must wait; `death:unsaved` says who.
- **The battle side sets** `St.battle`, `St.trip`, `St.trip_fits`, `St.mend_trip`, and hands `aftermath.gd` and
  `trip.gd` plain facts: `{mode, LS, units: [{c, name, hp, max, dead, foe}], gobs, killed, used, saves, haul}`.
- **The time of day** is the phone's, wherever it is, as in today's game (the owner's decision, 26 December 2026). Only
  `clock.gd` turns a moment into an hour or a day.
- **Summer time:** today's game asks the phone for the offset on the town's own date. Godot only knows it for now, so where
  summer time exists the town's hours can be one off from today's game for part of the year, unless a scene sets
  `Device.offset` to ask the phone (or the browser) for a given date.
- **Files** in `user://town`: `town.sav`, `town-good.sav`, `town-broken.sav`, `deaths.a`, `deaths.b`. Not text and not for
  moving between phones. `SAVE_V` starts at 1; a step in `_upgrade()` must never make the game easier.
