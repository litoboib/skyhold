# Skyhold in Godot 4.8

The new game (plan: `docs/proposals/GODOT_MOVE.md`). Godot 4.8 exactly, the Compatibility renderer, GDScript.

| Folder                         | What is in it                                               | Branch                    |
| ------------------------------ | ----------------------------------------------------------- | ------------------------- |
| `project.godot`, `scenes/`     | The project, its settings and autoloads, the 3D views       | `claude/godot-scenes`     |
| `assets/`                      | How models get in (`assets/made/` is made, never committed) | `claude/godot-scenes`     |
| `rules/core/`, `rules/battle/` | The save, dice, tables; battles                             | `claude/godot-battle`     |
| `rules/town/`                  | The town's rules                                            | `claude/godot-town-rules` |
| `ui/`                          | Menus, HUD, touch controls                                  | `claude/godot-ui`         |

Autoloads and project settings are added by the owner of `project.godot`: ask for one rather than editing it.
The scenes draw what the rules say and hold no rules.

**After cloning, make the models once** (they are too large to commit): the three commands at the top of
`assets/bake/bake.js`, then `godot --headless --path godot --import`. Under a minute in all.
`node tools/godot-check/scenes/townfolk.js` then records a minute of townspeople from today's game, for the
walking trial (`scenes/trial/`) until the rules move them; run it again after each bake.

**How models are kept:** each picture once, as a PNG beside the GLBs (`assets/bake/split.mjs`), imported as the
phone's own packed format (ETC2, `project.godot`, `importer_defaults`). Measured on 26 December 2026, the town, its
people and every champion's body; "to draw" is the memory the pictures take while the town is drawn:

| Way               | Game file | Zipped | To draw | Town built in |
| ----------------- | --------- | ------ | ------- | ------------- |
| **ETC2 (chosen)** | 40 MB     | 26 MB  | 45 MB   | 0.3 s         |
| Basis, some loss  | 34 MB     | 33 MB  | 66 MB   | 0.7 s         |
| WebP (as today)   | 17 MB     | 16 MB  | 176 MB  | 1.4 s         |

(Built in: the browser on the build machine, not a phone.)

Keep Godot, its export templates and everything it writes outside git. Commit the small `.uid` files it puts
beside scripts: scenes find scripts by them.
