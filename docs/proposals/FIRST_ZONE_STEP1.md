# The first zone, step 1: where everything stands

Written 31 December 2026, after the owner said "Sure" to starting step 1 of FIRST_ZONE.md. This is the
layout for whoever builds it: the two new paths in the road's own squares, where the two named
monsters and the five events stand, and what stands round them.

**Nothing here is a rule.** Which monsters, how many, what they carry and what an event does are
proposals, and the owner's open questions (FIRST_ZONE.md, section 6) stay open. Squares are those of
`js/roadtable.js`: letters A to T across, rows 1 to 30 from the north, one square 100 steps.

The layout is tried by `node tools/godot-check/design/step1layout.mjs`: it builds both areas with the
changes below, by the road's own rule for what is open, and says whether every path, monster and find
stands on open ground that can be reached. The pictures are drawn from it by `step1layout.py`.

## Old Furrow Fields: the bank path

![The bank path](../looks/first-zone/step1-fields.png)

**No ground changes.** Every square of the path is open today.

| What                   | Where                              | Notes                                                                                                                                      |
| ---------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| The path               | `J24 G22 E20 E17 D14 C11 C9 E9 G9` | Leaves the road at J24, where the first scouts stand. Comes back at G9, before the last band (H6). 2,176 steps, against 1,720 by the road. |
| Its width              | 120                                | A footpath, narrower than the road's 200, so that the sack and baskets by the cart stay where they are in the web game.                    |
| **Sackfingers**        | kobold, E20                        | Beside the hayricks (the closed squares C19 to D21, which Godot already draws as a rick yard). With him: a goblin at F19.                  |
| **a.** The scarecrow   | goblin, D16                        | Stands still as a scarecrow beside the path until the party is close. A real scarecrow stands across the path at F15.                      |
| **b.** The tipped cart | goblins, E13 and E11               | Either side of the cart that is there today (closed squares E12 and F12). What is left in the cart: a find at F13.                         |
| **c.** The lookout     | goblin archer, D9                  | In the gap between the hedge (D10, E10) and the trees (D7, E8), one square wide. The band he would warn is today's last one, at H6.        |

- **What it passes by:** the middle band (K15). Nothing new stands nearer than 420 steps to a monster
  of today, and a monster notices at 130, so the road and the path do not pull each other's fights.
- **From the road** the cart and its two goblins can be seen (about 270 to 320 steps off) without
  being woken.
- **Six new monsters** in four small groups, against the three of the band passed by. If the path
  should be no harder than the road, leave out the goblins at F19 and E11.

## Briarhook Wood: the Briar Walk

![The Briar Walk](../looks/first-zone/step1-wood.png)

**Ground changes:** the thicket south-west of the road is opened along the walk (the paler squares).

| What                    | Where                                     | Notes                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The path                | `I28 G27 F26 E25 D24 D22 D21 E19 F18 G17` | Leaves the road at I28, one square past the circle and before the guards. Joins the west trail at G17, before its band (F14). 1,454 steps.                                                                                           |
| Its width               | 120                                       | The opened ground is two to four squares wide; the path keeps 70 steps clear on every side.                                                                                                                                          |
| **f.** The thorn arch   | across the walk's mouth, H27 and H28      | Its feet stand on closed ground (H26 and H29), so nothing solid is in the way. Goblins at G26 and F27 and a goblin archer at E25, hidden until the snare springs. A kobold's snare already holds a champion: the same hold would do. |
| **Mother Bramble**      | goblin shaman, C21                        | In front of the hollow oak, which stands on closed ground at B21. Her two guards: goblins at C20 and C22.                                                                                                                            |
| **e.** The warning line | across the road at I26 to K26             | South of the guards (rows 22 and 23). The walk's mouth (H27, H28) is south of the line, so the walk goes round it.                                                                                                                   |

**Thicket to take out:** `A26-H30`, `A21-G25`, `A20-H20`, `A19-G19`, `A18-F18`.

**Thicket to put in their place** (the same ground less the walk):
`A18-D18 A19-C19 G19-G19 A20-B24 G20-H20 G21-G21 F22-G24 A25-C25 G25-G25 A26-D26 H26-H26 A27-E27 A28-F28 A29-H30`

**Squares opened:** G28 H28, F27 G27 H27, E26 F26 G26, D25 E25 F25, C24 D24 E24, C23 D23 E23, C22 D22
E22, C21 to F21, C20 to F20, D19 E19 F19, E18 F18.

- **What it passes by:** the four guards (rows 22 and 23). A whole column of thicket stays between
  the walk and their clearing everywhere, so they neither see nor hear it.
- **Six new monsters** in two groups, against the four guards passed by. If the walk should be no
  harder than the road, leave out the archer at E25.
- **The den track** can still be reached from the walk: back along the west trail to the fork.

## What stands there until the models are made

- **The hollow oak (B21):** the largest tree the Wood has, twice its usual height, until the owner's
  model comes. It stands on closed ground, so nothing about walking depends on it.
- **The thorn arch (the mouth, H27 and H28):** tall thorn bushes and brambles on the closed ground at
  both sides of the mouth, until the owner's model comes. The model would span 200 steps (5 metres).
- Everything else is in the game: hayricks, scarecrow, harvest cart, lookout post, warning line, sacks
  and baskets.

## What the builder needs from me, and I from the builder

- **For the looks in Godot** I need the two paths in the map as the roads are (`m.road`,
  `m.eastRoad`): a third line and its width. I suggest `m.sideRoad` and `m.sideWidth`.
- **For the two named monsters** I need to know them from the others: a mark on the monster (I suggest
  `g.named`, the key of its name). I make them larger and give them their own colour and their name
  over their head, with no new model.
- **For the scarecrow and the thorn arch** I need to know which monsters are hidden and when they show
  themselves (I suggest `g.hidden`, cleared when they wake).
- **Wording** (names of the two monsters and the two paths) goes in `js/text.js`, with the main
  session's yes.
