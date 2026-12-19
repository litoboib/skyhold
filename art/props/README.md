# art/props

Objects and furniture: crates, barrels, sacks, carts, signs, lamps, tables, chests, weapon racks.

Put GLB files here, one model per file, named plainly in lower case with dashes
(`pine-tree.glb`, `mossy-rock.glb`).

- **Size:** Most props: 300 to 1,000 triangles. Large ones (carts, wagons): up to about 2,000.
- **Textures:** 512×512 or 1024×1024 at most; pieces that share one texture are best.
- **Facing:** front toward +z, standing on the ground (y = 0), about real-world size in metres.

Adding a file here does not put it in the game yet: say where it should appear (for example
"pine trees along the island edge"), and the packing script and the code that places it are added
then.
