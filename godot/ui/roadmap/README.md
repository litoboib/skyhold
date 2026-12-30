# The map of the goblin road

The land between Stonebridge and the goblin town, seen from above, with the Mist lying over whatever the party has not
reached. `roadmap.gd` shows it over the whole screen, `roadmap.gdshader` lets the mist drift and burn away, and the page
(`ui/pages/road.gd`) puts the names, the circles' taps and the buttons over it.

| File                      | What                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `land.webp`               | the land without any mist, 2048 wide                                                 |
| `mist-0` to `mist-3.webp` | the mist to lay over it once so many stops are reached (0: only the town), 1024 wide |
| `drift.webp`              | two kinds of billows, in red and green, that drift over the mist                     |

All of them were drawn for Skyhold and are the project's own: pictures made in Blender out of the game's own small models,
by `tools/godot-check/design/mistmap.py` (the land) and `mistmap_fog.py` (the mist). To make them again:

```bash
python tools/godot-check/design/mistmap.py <folder> 56 2048      # needs bpy, scipy, Pillow; five minutes
for k in 0 1 2 3; do python tools/godot-check/design/mistmap_fog.py <folder> godot/ui/roadmap $k 1024; done
```

If the land's places move, copy them from `<folder>/scene.json` into the top of `roadmap.gd`. (`look-*.png`, both laid
together, are only to look at: do not keep them here.)

**Memory:** the pictures are packed for the graphics card (one byte for each dot): 3.1 MB for the land, 0.8 MB for each
mist, and two of those only while the old one burns away. In all about 5 MB, measured. They are fetched beside the game when the map opens, and let go
when it closes.
