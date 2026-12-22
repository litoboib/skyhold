# Tripo and Meshy settings for Skyhold: a handoff for Codex

22 December 2026. For: Codex, from the coding assistant working on `litoboib/skyhold`.

**What the owner wants from you:** exact settings to pick in Tripo and in Meshy for the models
they are about to generate for Stonebridge, the town. The questions are in section 6. Please
answer with menu choices, not general advice: the owner is not a programmer.

## 1. The game's limits

- A phone game, held sideways, seen from a high camera (about 52 degrees down). A champion is
  about a sixth of the screen's height. The look aims at Diablo 4 and Path of Exile 2.
- Everything a phone sees at once: under about 150,000 triangles and 100 draw calls.
- Each model's file: under 400 KB, picture included.
- Only the **colour picture** is used, at 512 or 1024 pixels. Normal, roughness and metal maps
  are thrown away, so relief must be painted into the colour.
- One mesh, one material, one picture for each model. GLB files.

Triangles in the game, after our own shrinking:

| Kind                    | Triangles       | Picture |
| ----------------------- | --------------- | ------- |
| Named or grand building | 8,000 to 14,000 | 1024    |
| House                   | about 3,600     | 1024    |
| Market stall            | about 3,200     | 512     |
| Prop (bench, sign)      | 1,500 to 2,000  | 512     |
| Wall, stair, tree       | 1,500 to 4,000  | 1024    |
| Person (rigged)         | 5,000 to 6,000  | 1024    |

## 2. The problem

Two different things differ between the tools: how many **triangles** a download has, and how many
**pieces its picture is cut into** (UV islands). We measured the owner's real downloads:

| Download                         | Triangles | Picture pieces | Triangles per piece | Picture |
| -------------------------------- | --------- | -------------- | ------------------- | ------- |
| Meshy market stall               | 4,972     | 277            | 18                  | 4096    |
| Meshy house                      | 8,000     | 233            | 34                  | 4096    |
| Meshy inn                        | 20,000    | 438            | 46                  | 4096    |
| Meshy large building             | 30,000    | 884            | 34                  | 4096    |
| **Tripo low-poly market stall**  | 5,000     | **852**        | **6**               | 2048    |
| The same Tripo stall, 4K picture | 5,000     | **852**        | **6**               | 4096    |
| Tripo low-poly grand stair       | 5,000     | 189            | 26                  | 4096    |
| Tripo rigged blacksmith          | 6,000     | 146            | 41                  | 2048    |
| Tripo paladin (not rigged)       | 5,000     | 298            | 17                  | 2048    |
| **Tripo full bench**             | 999,134   | 129            | 7,745               | 2048    |
| **Tripo full stone wall**        | 998,762   | 194            | 5,148               | 2048    |
| **Tripo full keep**              | 992,453   | 583            | 1,702               | 2048    |
| **Tripo full square tree**       | 977,021   | 5,335          | 183                 | 2048    |
| **Tripo full market stall**      | 4,957,444 | 1,348          | 3,678               | 2048    |

What went wrong:

1. **Tripo full downloads have far too many triangles** (about one million, once five million).
   Bringing a million down to 2,000 the usual way has to join triangles across the cuts in the
   picture. The picture was scrambled into veins and stripes. This was our tool's fault, not the
   model's: the originals look very good.
2. **Tripo low-poly props come in scraps** of about 6 triangles each. The picture's cuts cannot be
   moved, so such a model cannot be shrunk any further without smearing. A 4K picture makes it
   sharper but does **not** give fewer scraps: the 4K stall is triangle for triangle the 2K one.
3. **Tripo's face limit was not applied** on several downloads: they were meant to have a limit
   and still arrived with about a million triangles. We do not know which menu was missed.
4. **Meshy's downloads were never a problem.** They came at 5,000 to 30,000 triangles with larger
   pieces, and shrink cleanly. One exception was a pile of barrels: 2.3 million triangles in 7
   parts, fixed by using Meshy's Remesh at about 8,000.

## 3. What we do about it now

`scripts/bake3d.py` takes a **full, million-triangle** download, makes a new light shape, cuts a new
tidy picture for it and paints the original's colours onto it. Sixteen Tripo models were remade
this way and all came out clean at 1,500 to 10,000 triangles. It has limits:

- **Not for rigged people:** the skeleton and animations would be lost.
- The download must be one mesh with one material, and not turned or posed by its file.
- Thin loose bits (tips of twigs, single straws) are lost.

## 4. What this means for each kind of model

| Kind                              | Best tool so far | What to download                                                          |
| --------------------------------- | ---------------- | ------------------------------------------------------------------------- |
| Buildings and houses              | Meshy            | Remeshed to triangles: 8,000 for a house, 20,000 to 30,000 for a big one  |
| Props, walls, stairs, trees       | Tripo or Meshy   | Tripo: the **full** model, not low-poly. Meshy: remeshed to about 5,000   |
| People who stand in the town      | Tripo            | About 5,000 triangles, rigged, with an idle and a greeting animation      |
| Champions who fight (new classes) | Tripo or Meshy   | About 5,000 triangles, rigged, with idle, walk, attack or cast, and death |

For every download: triangles rather than quads (the game cannot use quads, and 2,500 quads are
5,000 triangles), GLB, colour picture at 2048 or 4096, one object, no ground under it, no
background, doors and lamps as part of the model.

For people: one figure, standing in an A-pose, empty hands unless the item stays with them all the
time. Capes, big shields and robes that hang to the ground are one piece with the body, so
automatic rigging may bend them badly (we have not tested this). The blacksmith came with 78
bones and 3 animations, and works in the game.

## 5. What we know about the menus (please check)

The owner uses the **websites**, not the programming interfaces. We found these limits in the
public documentation of the interfaces; the websites may use other names:

- **Tripo:** the 3.x models take a `face_limit` up to 1.5 million (2 million with detailed
  geometry). A "smart low poly" option makes 500 to 20,000 faces, or 500 to 10,000 with quads. The
  P1 model takes 48 to 20,000 faces and P2 up to 50,000.
- **Meshy:** `target_polycount` 100 to 300,000 (30,000 unless changed), used only when remeshing is
  on. An adaptive "decimation mode" overrides that number. Remeshing is off by default on the
  newest models.

## 6. Questions for Codex

Please answer each one with the menu's name, what to choose, and why in one line.

1. **Tripo, props and scenery:** which model version and which texture quality give the best full
   download? Is more than one million triangles ever worth it? (We think not.)
2. **Tripo, buildings:** can Tripo make buildings as clean as Meshy's if we take the full download
   and use `bake3d.py`? Which settings would you try first?
3. **Tripo, people:** which option gives about 5,000 triangles with large picture pieces **and** a
   skeleton with animations? In which order: low-poly first and then rig, or rig and then reduce?
4. **Tripo's face limit:** where exactly is it set so that the **download** obeys it?
5. **Fewer scraps:** does any Tripo or Meshy option (UV unwrap, retexture, retopology) reach 20 or
   more triangles for each picture piece on a 5,000-triangle prop?
6. **Meshy, buildings:** Remesh on or off, triangle count, texture size, and the "remove
   lighting" choice, for a painted look without baked-in shadows.
7. **Meshy, people:** is its rigging and animation good enough to use in place of Tripo's?
8. **Shared style:** which settings or words keep models from both tools looking like one town?

**Please give the answer as one table** with these rows: big building, house, market stall, small
prop, wall or stair, tree, townsperson, fighting champion. And these columns: tool, model version,
detail or face setting, triangles or quads, texture size, rigging, export format.

## 7. How to check a download

Before a whole batch, make **one** model of each kind with the new settings. Then measure it:

- triangles, picture pieces, and picture size (section 2 shows what good looks like);
- after shrinking: seen from the front and from the game's camera, next to the original.

Good: 15 or more triangles for each piece, or a full download that `bake3d.py` can repaint. Bad:
fewer than 10 triangles for each piece on a low-poly model.

## 8. Where things are

- The pipeline: `scripts/bake3d.py` (full Tripo downloads), `scripts/townpacks.mjs` (the game's
  light copies), `scripts/townwindows.mjs` (windows lit at night), `scripts/packs.mjs` (rigged
  people), `scripts/stonebridgedata.mjs` (after a model or a place changes).
- The grey box where the town is laid out: `tools/greybox/`. The art plan:
  `docs/proposals/ART_DIRECTION.md`. All project notes: `PROJECT_HANDOFF.md`, `CLAUDE.md`.
- `bake3d.py` is on the branch `claude/epic-cray-07hgh8` until that work is merged.
- The original downloads are on the owner's Google Drive. Ask the owner for the link, and do not
  put it in the repository, which is public.
