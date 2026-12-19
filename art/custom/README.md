# art/custom

A champion's own model (see "3D art" in the main README). Rigged models play their own animations; bare sculpts move as a puppet.

Put GLB files here, one model per file, named plainly in lower case with dashes
(`pine-tree.glb`, `mossy-rock.glb`).

- **Size:** a champion about 4,000–6,000 triangles; a common monster 1,500–3,000; a boss
  6,000–10,000. A battle shows 5 champions and about 20 monsters at once, and shadows draw each
  twice. Rigged models: "in place" walk and run.
- **Textures:** one colour texture, 1024×1024 for a champion or boss, 512 for a monster, 256 for
  a small prop. Normal, roughness and metal maps are not used (the game's lighting is simple):
  leave them out.
- **How they reach the game:** `node scripts/packs.mjs` shrinks each GLB here into
  `assets/packs/`. The phone app downloads them as separate files; the single-file game goes
  without them (see "3D art" in the main README). Each must end up under 400 KB.
- **Facing:** front toward +z, standing on the ground (y = 0), about real-world size in metres.

Adding a file here does not put it in the game yet: say where it should appear (for example
"pine trees along the island edge"), and the packing script and the code that places it are added
then.
