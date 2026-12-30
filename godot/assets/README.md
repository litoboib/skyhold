# The models of the Godot game

## Adding a model of your own

Put the file into one of the folders of `godot/assets/models/`:

| Folder                   | What goes there                                                                |
| ------------------------ | ------------------------------------------------------------------------------ |
| `shared/champions`       | Champions                                                                      |
| `shared/monsters`        | Monsters                                                                       |
| `shared/gear`            | Weapons, shields and other things held or worn                                 |
| `shared/props`           | Things any town may have: trees, stones, fences, benches, lamps, notice boards |
| `stonebridge/characters` | People who live only in Stonebridge                                            |
| `stonebridge/buildings`  | Its houses, walls and stairs                                                   |
| `stonebridge/props`      | Its other things: the fountain, the market stalls                              |

**The rule:** what would be seen in another town too goes in `shared`, the rest in its town. A later town gets a folder
of its own beside `stonebridge`, with the same three folders.

- One model is one `.glb` file. Its name: small letters, digits and `-`, such as `old-well.glb`.
- **To replace a model**, give your file its name and folder: `shared/props/bench.glb` replaces every bench. It is put
  exactly where the old one stood and stretched as much, so it must be as large as the old one, face the same way and
  have its middle in the same place. (The names there are: the table in `bake/places.js`, without `town-`.)
- A building's lit windows at night are found by their places on its walls (`scripts/townwindows.mjs`): one of another
  shape needs its own places there, or the wrong spots glow.
- **A new name** is taken in, but shows nowhere until the game is told where it stands or who wears it.
- Only the colour picture of a model is kept. (`GLOWS` in `bake/shrink.mjs` names those whose glow picture is wanted too: the
  goblin lookout, made by `tools/godot-check/design/lookout.py`; the tipped cart, the warning line and the boards by `roadprops.py` there.)
- A moving figure (a champion, a keeper) also needs its moves, called as in the old one.
- **The originals are never committed** (git ignores them; the repository is public and they are 30 to 150 MB each). The
  bake makes a small copy of each, in the same folder of `godot/assets/packs/`, and **that copy is committed**. So only
  models whose copies may be public: nothing out of Quaternius' packs. An original can be deleted once its copy is there.
- To take a model out again, delete its original and its copy.

## After adding one

```bash
node godot/assets/bake/bake.js                 # about 15 seconds, more for large new files; stops and says so if a file is in the wrong place
npm run export-data -- godot/data
godot --headless --path godot --import         # about 10 seconds
```

(Needed once before: the two `npm` lines at the top of `bake/bake.js`.)

## What is in the other folders

- `made/`: what the game reads, in the same folders. It is emptied and made again each time and never committed: **put nothing
  there by hand**. `made/pics` holds every picture once; `made/shared/signs` the small pictures shown over things;
  `made/trial` the recordings of `tools/godot-check/scenes/`, which stay.
- `bake/`: makes `made/` from today's game and from `packs/`. `bake/shrink.mjs` makes `packs/` from `models/`. `bake/places.js` is the one table that says where each thing
  of today's game belongs. A model that is not in it stops the bake.

In the code: `Models.at("inn", town.place)` finds a model by its name, first in the town's folders, then in `shared`. A town's
models are loaded when that town opens (`Town`, `place`).
