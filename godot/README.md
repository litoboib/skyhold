# Skyhold in Godot 4.8

The new game (plan: `docs/proposals/GODOT_MOVE.md`). Godot 4.8 exactly, the Compatibility renderer, GDScript.

| Folder                         | What is in it                                            | Branch                    |
| ------------------------------ | -------------------------------------------------------- | ------------------------- |
| `project.godot`, `scenes/`     | The project, its settings and autoloads, the 3D views    | `claude/godot-scenes`     |
| `assets/`                      | The models: `assets/README.md` says where a new one goes | `claude/godot-scenes`     |
| `rules/core/`, `rules/battle/` | The save, dice, tables; battles                          | `claude/godot-battle`     |
| `rules/town/`                  | The town's rules                                         | `claude/godot-town-rules` |
| `ui/`                          | Menus, HUD, touch controls                               | `claude/godot-ui`         |

Autoloads and project settings are added by the owner of `project.godot`: ask for one rather than editing it.
The scenes draw what the rules say and hold no rules.

**After cloning, make the models once** (they are too large to commit): the three commands at the top of
`assets/bake/bake.js`, then the rules' tables with `npm run export-data -- godot/data` (js/ stays the only place they
change; again after each change there), then `godot --headless --path godot --import`. Under a minute in all.
`node tools/godot-check/scenes/townfolk.js` then records a minute of townspeople from today's game, for the
walking trial (`scenes/trial/`) until the rules move them; run it again after each bake.
`node tools/godot-check/scenes/battle.js` does the same with a fight on level 1, for the battle trial (start the
game with `-- fight`), and beside it `mist.js` with a trip into the Mist (`-- fight file=mist`), `marks.js` with every mark and
monster at once (`-- fight file=marks`).
Give one a folder and it saves today's pictures too, to compare.

`rooms.js` there writes down a few seconds in every room (`-- room=forge`).

**The rooms** (`scenes/rooms/`): `Room.show_room(inside, rigs)` takes a room as the rules hold it (today's `IN`),
`step(seconds)` draws it, `pick(finger)` says where in the room a finger points; `top`, `below` and `right` (what the
bars cover), `hour` and `near` are for others to set. The furniture is today's, taken out by `assets/bake/rooms.js`; a
piece that is new in the rules' tables is a plain block until the bake is run again.

**The battle view** (`scenes/battle/`): `Battle.show_battle(battle)` builds the place for a battle as the rules hold
it (a Dictionary with the names of today's `R`), `step(seconds)` draws it as it stands, `heard(kind, args)` takes
the signals `fx` and `loot`, `pick(finger)` says where a finger points; `over.near` and `over.said` are for `ui/` to set. So are two rings on the ground: `R.reach` (`r`, `col`: `raid_base_ring` of the selected champion, or nothing) and `R.gathered` (`close_on()`). It reads `R` and changes only what
`js/fx.js` also writes on fighters. How monsters look comes from `assets/made/shared/monsters/looks.json`; sizes and times of the marks on the
ground, and how far a lantern shows, are read from the rules' own tables (`rules/core/tables.gd`, `goblintricks.gd`).

**Graphics quality** (`scenes/paint/quality.gd`, today's `js/town3dgfx.js`): `Quality.set_level("auto")` (low, medium,
high) once the game starts and at each change; `Quality.here()` is what Auto comes to on this device. Nothing is held
back until it is called. `Quality.adapts = false` stops Auto from stepping down, for checks on a slow machine. Check:
`godot --headless --path godot -s ../tools/godot-check/scenes/quality.gd`. The trials take `quality=low`.

`tools/godot-check/scenes/troll.gd` (how to run it: its first lines) plays the Granary Troll with OpenGL ES and reads the
pictures back: no error, no picture of one colour, and no shader first made in the middle of the fight. `yardfire.gd` beside it sets the
leader down all round the goblin yards' cooking fires: fire, pot and light must show, and walls must still open (it counts
the body and weapon alone, all in one moment: no ring, shadow, flicker or sway). `hides.gd`: all
three champions show behind walls, houses, trees and hedges (`HOLE` in `paint/thing.gdshaderinc` opens what stands between the
camera and each of them), and a hedge beside them stays whole. `pack.gd`: what a view costs
with a whole area's goblins awake at a hedge, and that nobody sees a goblin change to its light body. `behind.gd`: nothing the party leaves behind may cover the picture as it passes
under the camera (a crystal's glow did, all blue: `screen()` in battle.gd). `cost.py`: how much each part of a picture
costs, in painted dots, the same every time (for before and after). `firstground.gd`: the ground is there, in its own
colour, from a battle's first picture (it was black until its painted picture was ready).

**One camera** (`scenes/paint/lens.gd`, today's `CAM3`): how far down it looks, how far off it stands and where a
champion is in the picture, for the town, battles, the Mist and rooms alike. `Lens.ZOOM`: how far the town's may be
pulled back, and where it starts. A room is shown whole, from high up, only while furnishing.

**The grass** (`scenes/town/grass.gd`) is written down by the bake with its places and colours; its picture is today's.

**Scenery where we fight** (`scenes/scenery/`): `zones.gd` holds one table for each place in the open: what its ground is
painted like (`ground.gdshader`, once, into the ground's picture), where grass grows (along houses, the sides, the road,
round the camps and stones, in loose patches), how thick, how large, in which colours, and what it keeps clear of. To
dress another place, write its table and name it in `Zones.here()`. The grass is the town's own clump, drawn apart from
the town's (`scenery.gd`, `tuft.gdshader`): it hides no fighter's feet, for it bows round whoever stands near, and no mark
on the ground, for those are drawn over it. On Low there is less than half of it, and no wind.
The table's `things` are larger models (dead trees, fallen walls, rubble, wheels, thorns). What looks solid stands only
where nobody can walk, on closed ground and past the sides; `tools/godot-check/scenes/things.gd` checks it. They are
drawn with the goblins' props (`goblin_props.gd`), each kind in one go; only the tall ones throw shadows, and Low has half
as many.

**The road to the goblin town** (tables `furrow2`, Old Furrow Fields, and `briarhook`, Briarhook Wood) has maps that say
what ground is closed (`blocks`). `closed.gd` covers every such square, and the land round the place, with what the
table's `closed` names for its kind: hedges, fences, trees, ruins. Its rules: nothing on open ground, and what is tall
stands only as near the open ground behind it as its height allows. Along the edges
lie long pieces of hedge (`hedge.piece`), with gaps and a bush here and there between them. (The light hedge is not the
model made simpler, which came out as a chopped box, but a rounded core with clusters of leaves in the colours of its
picture: `mound` in `assets/bake/light.mjs`; each piece runs a little into the next, so that a row is one hedge.) A field is one piece to a square,
in rows (`tile`), with a scarecrow in its midst (`among`). `instead` names closed blocks that are something else to the eye
than the rules' map says (a cornfield, a haystack yard, the ruined farmhouse): the same squares stay closed. `posts` are the
signposts, each with the way its right arrow points (`to`). `late` comes last, over the finished land, and takes away what stood
within `clear` of it: the goblins' lookouts beside their bands, their warning line, the cart they tipped (whatever is added any other way moves all the rest, as one
row of dice lays it all out). `drags` are
marks of something dragged off, with the grain that ran out, painted into the ground; `planks` says over which puddles boards
lie: lower than the rings and warnings on the floor. The lookouts' lantern has no light of its own: `glow` says how bright a small picture of what it lights up is. `shade` names a rougher copy that only throws the shadow. A `meadow` is grass in patches: one small picture says where it
stands thick, and both the painted ground and the clumps go by it. With `spare` the painted ground is
kept in half the memory (`tools/godot-check/scenes/memory.gd` weighs the pictures of each place). What grows and stands in a place is worked out
once and remembered as numbers for the next time (`Scenery.kept`; `tools/godot-check/scenes/enter.gd` checks that it comes out the
same, and times the going in): whoever changes how something is placed by more than the table must add it to that key. What a battle is painted with is made ready
beforehand, a shader in a picture, behind the start screen or while the champion stands still in town
(`scenes/paint/beforehand.gd`; `enter.gd` fails when a battle uses one that is not on its list, and writes the list with `write=1`):
so take shaders with `Paint.make` or `Paint.file`, never with `load`. Should the road be slow on
a phone, lower `Closed.lush` (closed.gd, 1): fewer bushes stand, and they cost the most there. A table with a `light` is lit its own way; one with a
`sun` is by daylight, without lantern or fog. `road_marks.gd` draws the travel circles and the ways in and out. The trees
and bushes are lighter copies of the town's with autumn leaves, made by the bake (`assets/bake/light.mjs`), never
committed. Check: `tools/godot-check/scenes/road.gd` (once as it is, once with `area=1`), at 640x360 and 840x640.

**The effects of skills** (`scenes/effects/`): a table and small pictures; its own `README.md` says how to add one.

**Speed.** The trial's battle has a Speed test button: it holds the fight still, leaves out one part of the picture after
another and shows how long each picture took on that device (`-- fight cost at=150` prints it). Two things keep a
battle quick: its flat ground takes its light at the corners of a grid (`GROUND` in `thing.gdshaderinc`), and the
program's own sums are kept few (a value is handed to the shaders only when it changed, `Light.tell`). Most of the
"MB of pictures" on a phone is its own screen: about 25 bytes for each of its dots, 100 MB and more on a large one.

**The phone's clock on another date** (summer time) is asked of the device by the town's rules themselves
(`Device.zone` in `rules/town/`): no scene sets anything for it.

**What changes in the town** is told to `Town`: `hour(phase, weather, late)` (late: from 11 at night until 5) and
`show_works(built, fronts, dark)`: what the journal has built or celebrates, how many live in each home of the
quarter, and the models whose place lies in ruins. The rain and snow over the Mist follow `mist.weather` by themselves.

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

## Limits on lights

`rendering/limits/opengl/` in `project.godot` allows only two of Godot's own lights and decals, the least there can be: the
game uses none (its light is worked out in `scenes/paint/`), and room for them makes Godot's shader too large for some
phones (768 uniform vectors, counting its blocks; 120 now; an Android emulator stops at 261). Raise them before adding a
`Light3D` or a `Decal`.
