# Moving Skyhold to Godot or Unity (some day)

Skyhold runs in the browser today, and work on this version continues. This file is the plan for
moving it to a game engine (Godot or Unity) later, and the habits that keep that move small.

## The idea: three layers

The game's code is sorted into three layers. Only the last one is tied to the browser.

| Layer       | What it is                                                                    | Files (`scripts/layers.js`)                                                                                                     | In the new engine                                                        |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Data**    | Tables of numbers, names and wording: monsters, gear, buildings, skills, text | `monsters.js`, `gear.js`, `skills.js`, `text.js`, ...                                                                           | Exported to JSON (`npm run export-data`), loaded as is                   |
| **Rules**   | What happens: the save, battles, abilities, the town, champions, items        | `core.js`, `raid*.js` (not `raidscreen`, `raidcontrol`, `raiddraw` and the drawing files beside it), `delve.js`, `town.js`, ... | Rewritten line by line in GDScript or C#, checked against the same tests |
| **Showing** | Screens, 3D views, sound, touch and keys                                      | `ui.js`, `*view.js`, `*3d*.js`, `raidscreen.js`, `stick.js`, ...                                                                | Built again with the engine's own tools                                  |

Two small files stand between the rules and the rest:

- **`js/platform.js`**: the only place the rules touch the device (storage for the save and
  settings, a second place for the death notes, test switches). In Godot: `FileAccess` / `ConfigFile`. In Unity: `PlayerPrefs` or a file.
- **`js/hooks.js`**: signals. A rule never calls a screen; it sends a signal (`emit('redraw')`,
  `emit('sound', 'win')`, `emit('raid:hud')`) and the screens listen. In Godot these become
  signals; in Unity, C# events.

## The check that keeps it that way

`npm run lint` fails if a data or rules file:

- imports a screen file (anything not listed as data or rules in `scripts/layers.js`),
- uses the browser (`document`, `window`, `localStorage`, timers, `THREE`, ...),
- reads or writes screen state (`UI`, in `js/dom.js`),
- builds HTML.

Every rules file now follows these rules; `todo` in `scripts/layers.js` is empty and must stay
empty (a file that breaks a rule fails `npm run lint`).

## Still to do before a move

1. ~~Empty the `todo` list~~ (done): screens now build all HTML and hold all screen state.
   Rules take what the player picked as arguments (`sendExp(names, hours)`, `synth(names)`) and
   return what to tell the player (`tryPromote(c)` gives `{ msg, died }`). Some rules still return
   finished sentences from `js/text.js`; returning plain facts (`{ kind, who, amount }`) instead
   would let an engine word them its own way.
2. ~~A test runner for the rules alone~~ (done): `npm run test:rules` runs the cases in
   `tests/rules/` in plain Node, each in about a tenth of a second. They describe what the
   engine version must do. `tests/rules/world.js` shows all the rules need from a device: a place to
   store the save, and a clock.
   - Still in the browser: rule checks that start through `js/main.js` (reloading, repairing old
     saves), the balance report and the long self-play check.
   - **A seed does not carry a whole battle from one engine to another.** Sines, powers and the
     like differ in the last digit between Chromium and Node, and by the end of a battle that can
     change who hits whom. Expect the same between JavaScript and GDScript or C#: compare results
     over many battles (as `npm run balance` does), or cut those digits on both sides for the check:
     then whole battles come out the same step by step (`tools/godot-trial/`).
   - ~~The rules shuffle by sorting with the dice~~ (done, 26 December 2026): `shuffle()` in
     `js/core.js` rolls the same dice on any engine, and a test keeps the old way out. It is
     not an even mix, and the game is balanced on it: carry it over as it is. (It is what Chrome's
     sort did on a page just opened, for lists under 16. Do not check it against Node's own sort,
     which mixes another way.)
   - The rules' other sorts count on equal things keeping their order, as JavaScript promises. Godot's
     own sort does not: write one sort there that does, and use only that.
   - `npm run answers` writes small questions with their exact answers (the dice, a champion's
     numbers, prices, the goblin town's paths, a blow) to `dist/answers.json`, to hold a rewritten rule to
     long before a whole battle runs. `npm run balance -- rules=1` plays the balance report without
     a browser, for comparing whole battles.
3. ~~`npm run export-data`~~ (done): writes every data table to JSON in `dist/data/` (one file
   per data file). It fails if a table holds something JSON cannot carry (a function, a Map,
   NaN), and GitHub runs it on every check, so data files stay plain data. Wording that depends
   on numbers is worked out by the screens from plain fields (the job output in `JOB`, for
   example). Two helpers are left for the engine to write itself: `t()` (text.js) and `byName()`
   (champions.js).

## When the move happens

1. Export the data to JSON.
2. Rewrite `platform.js` and `hooks.js` for the engine (a day).
3. Rewrite the rules files one by one, running the rule tests against each.
4. Build the screens and 3D views with the engine's tools. The 3D art in `art/` is plain GLB. The
   shrunk models in `assets/packs/` are squeezed in ways Godot 4.8 refuses (tried):
   `scripts/plainmodels.mjs` writes copies without that.
5. Saves: the save is plain JSON (`types/save.d.ts`). A store app cannot see the browser's saves, though:
   there a new town begins (docs/proposals/GODOT_MOVE.md, section 3, F).

Godot is the closer fit: free, light on phones, and GDScript reads much like this code.
Unity is the most common choice for big mobile games and uses C#.
