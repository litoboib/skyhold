# art/custom

A champion's own model (see "3D art" in the main README). Rigged models play their own animations; bare sculpts move as a puppet.

Put GLB files here, one model per file, named plainly in lower case with dashes
(`pine-tree.glb`, `mossy-rock.glb`).

- **Size:** Rigged: a humanoid of 10,000 to 30,000 triangles, under about 5 MB, facing +z, with "in place" walk and run.
- **Textures:** 512×512 or 1024×1024 at most; pieces that share one texture are best.
- **Facing:** front toward +z, standing on the ground (y = 0), about real-world size in metres.

Adding a file here does not put it in the game yet: say where it should appear (for example
"pine trees along the island edge"), and the packing script and the code that places it are added
then.
