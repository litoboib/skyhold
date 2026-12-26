# Covered bridges in Stonebridge

A plan for the owner, 24 December 2026. **Spots A, B and C are built** (`js/square3dbridge.js`), as the owner
agreed the same day; D and E are not. No model was made. The art and speed check (ART_DIRECTION.md, section 16) was run first.

## 1. Recommendation

- **Make no new model.** Cut the upper floor off House B, which the game already has, and hang it
  between two houses. It matches the town because it is the same art, and it needs no new picture
  in the phone's memory.
- **Use that one piece everywhere,** a little longer or shorter to fit. No separate stone arch.
- **Start with one: the top of the Church Stair** (spot A). If you like it on your phone, add the
  South Gate street (B) and the forge lane (C). D and E are spare.
- **Speed is fine; picture memory is not.** The town's pictures already take about twice what our
  guide suggests for a normal phone. That is the reason to avoid new models here.

## 2. The speed check

Measured on this branch with every model loaded, standing on a grid of about 500 spots all over
town: turned to 12 directions at the usual zoom, and to 4 directions zoomed right out, at Medium
quality. Each number is the **worst** view found.

| Screen  | View       | Draw calls (guide: 100) | Triangles (guide: 150,000) | Both, with shadows |
| ------- | ---------- | ----------------------- | -------------------------- | ------------------ |
| 640x360 | Usual zoom | 69                      | 114,000                    | 133 and 276,000    |
| 640x360 | Zoomed out | 80                      | **174,000**                | 152 and 384,000    |
| 844x390 | Usual zoom | 69                      | 131,000                    | 133 and 311,000    |
| 844x390 | Zoomed out | 88                      | **192,000**                | 163 and 397,000    |
| 840x640 | Usual zoom | 62                      | 99,000                     | 123 and 236,000    |
| 840x640 | Zoomed out | 78                      | 138,000                    | 143 and 312,000    |

A draw call is one thing the phone is asked to draw. A typical view is far lighter: about 25 calls
and 50,000 triangles.

- **Room left:** about 31 draw calls and 19,000 triangles at the usual zoom; 12 calls zoomed out.
  Zoomed out, triangles are already over the guide in about 1 view in 16 at 844x390.
- **Shadows** roughly double the work on Medium and High. The guide and our speed test count the
  picture without them, so that cost is easy to miss. Low has no shadows.
- **Picture memory: about 212 MB.** The guide suggests 96 for Medium and 160 for High. 27 pictures
  of 1024 dots take about 144 of it. One more costs about 5; one of 512 dots costs about 1.3.
  **Since then (24 December 2026):** packed on the phone as they load (`js/squeeze3d.js`), they take
  about 76 MB on High, 64 on Medium and 56 on Low, counted the same way.
- **Our own tests:** all 8 speed and size tests pass. The town perf script gives 79 calls, on the
  upright screen it still uses. The heaviest town model file is under the 400 KB limit.
- **Frame time:** 50 to 115 thousandths of a second on Low and 110 to 240 on Medium and High
  (middle of 12 frames).

**What this can and cannot tell.** The counts are exact and would be the same on a phone. The frame
times are **not** a phone's: this computer draws 3D without a graphics chip, and other work was
running beside it. The game's own thinking took only 2 to 4 thousandths of a second. Smoothness,
heat and whether an older phone runs short of memory need a real phone.

**Also looked at:** the packed Kenney (CC0) and Quaternius (its own licence) art is free to use in the game (licence files beside
it). I found no licence note for the Meshy and Tripo models. The game can read compressed shapes
but not compressed pictures (KTX2), which would be the real cure for the memory; that is a separate
job. The single-file game has no town models, so there a bridge would be a plain grey shape.

## 3. Where they could go

One metre is one game unit (a champion is 1.3 tall). Every bridge hangs with its underside **2.4 m**
up, nearly twice a champion's height, and its roof ends at about 5.7 m. Gaps were measured from
wall to wall on the real models.

In each picture the left is the grey box and the right is a **trial** of the House B piece, made in
a throwaway script. Both use the game's camera zoomed out, with the buttons hidden.

**A. Top of the Church Stair** (first choice). Between the two narrow houses at the stairhead. Gap
5.0 m. You see it from the square, and it frames the way to the Church. Both houses show it a plain
side wall, so no door is touched.

![Church Stair](bridges-church.jpg)

**B. South Gate street,** just inside the ring road. Between the narrow house on the west and the
long low house on the east. Gap 5.0 m. The busiest street, seen square on. No door is touched.

![South Gate street](bridges-south.jpg)

**C. The forge lane,** behind the tavern. Between the narrow houses on each side. Gap 4.5 m, the
snuggest. Doors of these plain houses face the lane, below the bridge. Nothing there can be tapped.

![Forge lane](bridges-forge.jpg)

**D. Keep road,** on the north terrace. Between the two long low houses. Gap 5.7 m, the longest. It
looks natural, but few players walk there yet, and a cypress stands partly in front.

![Keep road](bridges-north.jpg)

**E. Behind the Apothecary** (last choice). Gap 5.2 m. It would join the Apothecary's round tower,
which looks forced.

![Behind the Apothecary](bridges-apoth.jpg)

### Does it cause trouble?

- **Walking:** no change. Nothing touches the ground, and the town's walking data ignores anything
  above 1.5 m. The clear way stays 4.3 to 5 m wide.
- **Seeing your champion:** the bridge fades just as roofs do now. Walking north, it is faded from
  underneath until about 4.5 m beyond, which is one second of running.
- **Other people** under a bridge can be hidden for a moment, as they are behind houses today.
- **Names** draw on top of everything. None of the spots is near a place's door, a stall or a sign.
- **A limit of the view:** at the usual zoom, walking north, the top of the screen cuts the bridge
  off before you reach it. You see it best zoomed out, or at spot A, where the lane runs aslant.
  Mostly you see its **roof**, so the roof matters more than the underside.

## 4. How the one piece would be made

| Item      | Limit                                                                         |
| --------- | ----------------------------------------------------------------------------- |
| Size      | About 5.4 m long, 2.6 m deep and 3.3 m tall; stretched by a tenth at most     |
| Triangles | About 2,300 each (the trial's number); 2,500 at most                          |
| Picture   | None new: it shares House B's, already in memory                              |
| Cost      | One draw call each, and one more for its shadow; rarely more than two in view |
| Download  | Nothing new, if the game cuts it from House B as the town loads               |

With all five trials in place, the bridge areas stayed at or under 44 draw calls at the usual zoom
and 73 zoomed out. (Each trial used two calls; the real one should be joined into one.) Zoomed out,
the worst area went from 158,000 to 160,000 triangles, so it was over the guide before.

**Could other parts we have do it?** The Kenney kit has a gate wall and roof pieces, but they look
like toys beside these houses. The Quaternius parts in the repository are furniture and people, not
walls. The terrace wall could make a stone arch, but its legs would narrow the lane.

**First step, if you agree:** build spot A only. It passes if the walking tests still pass, the
bridge and its underside fade together, its windows light up at dusk with the houses, and the town
stays under 100 draw calls. To undo it, remove that one entry; no save is touched.

If another branch moves the houses, the gaps must be measured again.

## 5. Only if you want new models

You do not need these for the plan above. They would add about 1.3 MB of picture memory each at 512
dots, and 5.3 at 1024.

| Model          | Size (long x deep x tall) | Triangles in the game | Picture | File         |
| -------------- | ------------------------- | --------------------- | ------- | ------------ |
| Covered bridge | 5.4 x 2.6 x 3.3 m         | 2,500 at most         | 512     | Under 400 KB |
| Stone arch     | 5.2 x 1.2 x 3.6 m         | 1,500 at most         | 512     | Under 400 KB |

**Settings,** from docs/MODEL_SETTINGS.md (menu names may differ on the websites):

- **Meshy:** Remesh on, triangles (not quads), about 5,000. Texture 2048. GLB.
- **Tripo:** the **full** model, not low-poly; texture 2048; GLB. We shrink it with
  `scripts/bake3d.py`.
- **Both:** one object, colour picture only, no ground, no background. Adding a picture of a town
  house as the reference should help the match.

### Covered bridge: paste into Meshy

```
A single covered timber bridge that joins the upper floors of two medieval houses above a lane.
Straight and level, twice as long as it is deep. Half-timbered walls: dark weathered oak beams,
cream plaster, a row of small leaded windows on both long sides. Steep dark slate roof with moss,
one small dormer. Heavy oak beams underneath. Both short ends are flat, plain and open, to sit
against house walls. No legs, no posts to the ground, no stairs, no houses. Grounded dark medieval
fantasy, stylized realism, muted colors, readable from a high three-quarter camera, large simple
shapes, neutral studio lighting, no baked shadows, isolated object, no ground, no text, no people.
```

### Covered bridge: paste into Tripo

```
One isolated covered timber bridge, the enclosed upper-floor passage between two medieval houses.
Straight box shape, length twice its depth, flat cut ends. Dark oak beams, cream plaster, small
leaded windows on both long sides, steep mossy dark slate roof, thick floor beams below. Hanging
piece only: no pillars, no legs, no stairs, no ground, no houses. Dark medieval fantasy, stylized
realism, weathered, muted colors, chunky readable detail, even neutral light, no cast shadow, no
text. Single solid connected mesh, no thin loose parts.
```

### Stone arch: paste into Meshy

```
A single freestanding medieval stone archway across a narrow town lane. One wide low round arch
with slim straight legs and flat plain outer sides, to stand between two house walls. Worn grey
stone blocks, larger wedge stones round the arch, a simple sloped stone cap with a little moss.
Opening much wider than the legs. No gate, no door, no towers, no statues, no lanterns. Grounded
dark medieval fantasy, stylized realism, muted colors, readable from a high three-quarter camera,
large simple shapes, neutral studio lighting, no baked shadows, isolated object, no ground, no text.
```

### Stone arch: paste into Tripo

```
One isolated medieval stone archway for a narrow lane. Wide low round arch, slim straight legs, flat
outer sides, shallow depth. Rough grey stone blocks, bold wedge stones round the opening, sloped
mossy cap stones. Opening much wider than the legs, completely empty. No gate, no towers, no
statues, no ground. Dark medieval fantasy, stylized realism, weathered, muted colors, chunky
readable detail, even neutral light, no cast shadow, no text. Single solid connected mesh.
```

The arch's legs would stand in the lane, so walking would have to go round them: at the Church Stair
the clear way would shrink from about 4.4 m to 3.6 m. That is one more reason to prefer the bridge.
