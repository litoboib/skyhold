# art/scenery

Outdoor scenery for the island and town: trees, bushes, grass, flowers, rocks, logs, stumps.

Put GLB files here, one model per file, named plainly in lower case with dashes
(`pine-tree.glb`, `mossy-rock.glb`).

- **Size:** Grass, flowers, small rocks: under about 300 triangles. Bushes, logs: 300 to 1,000. Big trees: 1,000 to 3,000.
- **Textures:** 512×512 or 1024×1024 at most; pieces that share one texture are best.
- **Facing:** front toward +z, standing on the ground (y = 0), about real-world size in metres.

Adding a file here does not put it in the game yet: say where it should appear (for example
"pine trees along the island edge"), and the packing script and the code that places it are added
then.
