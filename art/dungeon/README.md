# art/dungeon

Dungeon dressing: bones, skulls, mushrooms, cobwebs, rubble, broken pillars, chains, puddles.

Put GLB files here, one model per file, named plainly in lower case with dashes
(`pine-tree.glb`, `mossy-rock.glb`).

- **Size:** Small bits: under about 300 triangles. Rubble piles, pillars: 300 to 1,500.
- **Textures:** 512×512 or 1024×1024 at most; pieces that share one texture are best.
- **Facing:** front toward +z, standing on the ground (y = 0), about real-world size in metres.

Adding a file here does not put it in the game yet: say where it should appear (for example
"pine trees along the island edge"), and the packing script and the code that places it are added
then.
