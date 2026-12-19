# Moving Skyhold to Godot or Unity (some day)

Skyhold runs in the browser today, and work on this version continues. This file is the plan for
moving it to a game engine (Godot or Unity) later, and the habits that keep that move small.

## The idea: three layers

The game's code is sorted into three layers. Only the last one is tied to the browser.

| Layer | What it is | Files (`scripts/layers.js`) | In the new engine |
| --- | --- | --- | --- |
| **Data** | Tables of numbers, names and wording: monsters, gear, buildings, skills, text | `monsters.js`, `gear.js`, `skills.js`, `text.js`, ... | Exported to JSON (`npm run export-data`), loaded as is |
| **Rules** | What happens: the save, battles, abilities, the town, champions, items | `core.js`, `raid*.js` (not `raidscreen`, `raidcontrol`, `raiddraw`), `delve.js`, `town.js`, ... | Rewritten line by line in GDScript or C#, checked against the same tests |
| **Showing** | Screens, 3D views, sound, touch and keys | `ui.js`, `*view.js`, `*3d*.js`, `raidscreen.js`, `stick.js`, ... | Built again with the engine's own tools |

Two small files stand between the rules and the rest:

- **`js/platform.js`**: the only place the rules touch the device (storage for the save and
  settings, test switches). In Godot: `FileAccess` / `ConfigFile`. In Unity: `PlayerPrefs` or a file.
- **`js/hooks.js`**: signals. A rule never calls a screen; it sends a signal (`emit('redraw')`,
  `emit('sound', 'win')`, `emit('raid:hud')`) and the screens listen. In Godot these become
  signals; in Unity, C# events.

## The check that keeps it that way

`npm run lint` fails if a data or rules file:

- imports a screen file (anything not listed as data or rules in `scripts/layers.js`),
- uses the browser (`document`, `window`, `localStorage`, timers, `THREE`, ...),
- reads or writes screen state (`UI`, in `js/dom.js`),
- builds HTML.

Files still being untangled are listed in `todo` in `scripts/layers.js`, each with what is left.
That list only ever shrinks.

## Still to do before a move

1. Empty the `todo` list: move the HTML and screen state out of `inventory.js`, `wildgate.js`,
   `units.js`, `lodge.js`, `relationships.js`, `combat.js`, `wander.js` and `defenses.js`.
   Rules return facts (a log entry as `{ kind, who, amount }`); screens turn them into words and
   pictures.
2. Rules take what the player picked as arguments instead of reading `UI` (for example
   `promote(champion)` rather than reading `UI.usel`).
3. A test runner for the rules alone, in Node with no browser: rule tests in milliseconds instead
   of seconds, and the balance report and long self-play check much faster. The same tests then
   describe what the engine version must do.
4. `npm run export-data`: write the data tables to JSON for the engine to load.

## When the move happens

1. Export the data to JSON.
2. Rewrite `platform.js` and `hooks.js` for the engine (a day).
3. Rewrite the rules files one by one, running the rule tests against each.
4. Build the screens and 3D views with the engine's tools. The 3D art (`art/`, GLB files) loads
   directly in both engines.
5. Saves: the save is plain JSON (`types/save.d.ts`), so players' saves can carry over.

Godot is the closer fit: free, light on phones, and GDScript reads much like this code.
Unity is the most common choice for big mobile games and uses C#.
