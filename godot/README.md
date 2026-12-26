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

Keep Godot, its export templates and everything it writes outside git. Commit the small `.uid` files it puts
beside scripts: scenes find scripts by them.
