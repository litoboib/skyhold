# The shared core of the rules (Godot)

What every rule needs, translated from `js/`. Nothing here (or anywhere in `godot/rules/`) touches nodes, scenes,
sound or input, so it runs with no window.

| File | From | What |
| --- | --- | --- |
| `num.gd` | | JavaScript's rounding, stable sort (`steady`), 32-bit sums, a number as text (`shown`) |
| `dice.gd` | `js/core.js` | `rand`, `rnd`, `pick`, `shuffle`, `with_dice(seed, fn)`, `seed_with(word)` |
| `tables.gd` | the data tables | `Tables.RAID`, ... and `Tables.of("buildings").BLD` for the rest |
| `state.gd` | `js/core.js`, `js/settings.js` | the save `State.S`, `State.RUN`, the settings `State.SET` |
| `hooks.gd` | `js/hooks.js` | the signals: `emit()` in rules, `on()` in scenes |
| `text.gd` | `js/text.js` | `t(key, {name = ...})` |
| `clock.gd` | `js/clock.js` | the world clock |
| `inventory.gd` | `js/inventory.js` | gear, bags, stash |
| `relationships.gd` | `js/relationships.js` | bonds, memories, grief |
| `units.gd` | parts of `js/units.js`, `relearn.js`, `lodge.js` | making a champion, `stats()`, moods |

## The tables

`js/` stays the one place where tables change. `npm run export-data -- godot/data` writes them as JSON, and
the rules read `res://data/*.json`. Exported games must include `*.json` (export preset, "non-resource files").

## How it is written

- One `.gd` for one `js` file, with the same name; functions keep their names in snake_case (`raidHurtGob` is
  `raid_hurt_gob`), so either side can be found from the other.
- Files reach each other with `const Dice := preload("res://rules/core/dice.gd")`; no `class_name`, no autoloads.
- The save is plain Dictionaries with the names of `types/save.d.ts`. All numbers are floats (also in JSON), keys
  are texts. What may be missing there may be missing here: `c.get("rs")`.
- Anything that changes what happens throws `Dice`, never Godot's `randf()`; the time is `Clock.world_now()`.
- `Array.sort_custom` mixes up equal things: use `Num.steady`. `Vector2` is half as exact as a float: not in rules.
  `round(-0.5)` differs too: `Num.jsround`. `7 / 2` of two whole numbers is 3: write `7.0 / 2`.

## Checked

`GODOT=/path/to/godot node tools/godot-check/battle/core.js`: the first 10,000 dice are the same to the last digit;
400 small towns (2,000 champions of all roles, stars and tiers, 18,000 finds put on or refused, bags, stash, bonds,
grief, memories, and all the wording of these) come out the same in full, each from one seed.
