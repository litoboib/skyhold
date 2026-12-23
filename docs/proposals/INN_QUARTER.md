# The Inn Quarter and the first six homes

Status: **a plan the owner has answered**, 23 December 2026. It works out step 5 of
NEXT_DECISIONS.md (questions 6 A and 1d A), with the owner's change to who buys
([ECONOMY.md](ECONOMY.md)). The rules and the page for the homes are built and tested. The quarter
itself and its lots are not drawn yet.

Numbers marked **(measured)** were read from the game or the grey box. Those marked **(estimate)**
still have to be tried.

## 1. What the player sees

1. **Before.** The town ends in mist just behind The Inn, the one where new champions arrive.
2. **A party comes home after all 7 days,** the first that ever does. Their report says they
   brought home a page from a lost diary, and that the Inn Quarter has opened. It opens once, for
   good, and is saved together with what they brought.
3. **Behind The Inn** the mist has lifted from a small yard: a well, two trees, lamps, benches, a
   cart, crates and hay. Six empty houses and three empty lots stand round it.
4. **You buy the houses, for whoever you like.** At The Inn a page shows the six houses. You choose
   one, then who moves in, and the town pays. From then on they go home there at night, and the
   windows light up.

An old save starts with the quarter closed, whatever its champions have done before.

## 2. The rules and the prices (built)

| What                 | How it works                                                                  |
| -------------------- | ----------------------------------------------------------------------------- |
| Homes                | 6, all the same                                                               |
| Who decides          | The player: which house, and who moves in. Nobody buys by themselves          |
| Price                | 1,500 crystals, once, from the town. Nothing from the champion's purse        |
| Who can be given one | Any champion with no home, also someone out on a trip                         |
| A married couple     | Moves in together, for one price                                              |
| A night at home      | Free. At the inn it is 20                                                     |
| Mood                 | Moves toward 90. At the level 1 inn it is 70, in the stable 40                |
| The owner dies       | The husband or wife keeps the house                                           |
| Nobody left in it    | The house stays the town's. You can give it to someone else, and that is free |
| The main character   | Can live in one like anyone else. If they have died, you go on giving homes   |

**How long it takes (estimate).** With the amounts in ECONOMY.md a town of four receives about 7,400
crystals in a round of 37 days, and half of that fills the portal. So a home costs such a town
about two fifths of what it can spend in a round. A champion at home keeps 600 crystals a month
more, because the nights are free. That makes the monthly tax of 1,000 much easier to pay.

**Small things the decisions left open.** This is how they are built, and each is easy to change:

- **A home is for life.** Nobody can be moved out or to another house, so the question before
  paying says so. Only an empty house can be given.
- The 1,500 crystals go to nobody in town.
- People at home eat from the town's pantry, 24 a day, as at the inn. They need no cook. If the
  pantry is empty, their mood sinks toward 40.
- When someone with a home marries, the other moves in within the hour, for free. If both have a
  house, they live in the one lived in longest, and the other stands empty.
- Courting is not enough to share a house.
- Dissolving a champion who lives alone leaves the house empty, too.

## 3. What stands there today

**In the grey box** the quarter is there: The Inn with its courtyard and stable, the yard, and rows
of houses round it.

**In the game** only The Inn is drawn. Two things are wrong there today (measured):

- **You can walk out of the picture.** The ground is drawn up to 58 steps from the fountain, but a
  champion can walk on to the town wall at 87. There is nothing to see out there.
- **You can bump into things you cannot see.** The Inn's courtyard tables, its low wall, the stable
  and the yard's well are in the way, but they are not drawn.

Both go away with this plan. Until the quarter opens, nobody walks further than the mist.

## 4. Which houses, and which lots

**The six houses** are the ones nearest the well. You can walk from the well to every door
(measured), and none takes more than about 5 seconds.

| House | Where, seen from the well               | Kind         |
| ----- | --------------------------------------- | ------------ |
| 1, 2  | South-west, side by side, near the wall | Tall, narrow |
| 3     | South-east, near the wall               | Low, wide    |
| 4     | East, further back                      | Tall, narrow |
| 5     | East                                    | Low, wide    |
| 6     | North-east, on the way to the ring road | Tall, narrow |

Their doors face north, toward the town. The camera looks north too, so at first you see their
backs. The camera can be turned. This is worth a look in the grey box before anything is drawn.

**Three lots**, the size of those on the square: one east of the well, one south-east, one
south-west. None of them blocks a door. With the herb garden and the quarry there are 11 kinds of
building, and 8 + 3 lots make 11, so a town can have one of each.

## 5. 3D models

**No new model is needed for the quarter to open.**

| What                                           | State                                                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| The six houses, The Inn, lamps, benches, trees | Already in the game                                                                             |
| Well, hand cart, crates, hay, barrels, stable  | Your models, in the grey box. They need the lighter copy a phone can draw, which a script makes |
| The courtyard's wall, gate and tables          | Plain grey shapes. Simple shapes will do for now                                                |
| The Inn's east wing                            | A plain grey block. Better left out                                                             |
| The inside of a home                           | Nothing. A tap shows who lives there, not a room                                                |

**Nice to have later, from you:** a courtyard set (wall, gate, tables) and the east wing.

**What it costs a phone (estimate).** The yard should be lighter than the Great Square. Near the
well a phone has about 16 things to draw, or 32 with their shadows, plus whoever walks there. The
square and its scenery take 82 today (measured), and the limit is 100. The six lighter copies add
about 1 MB to the town's 6 MB download. Both are measured once it is drawn. Before that work starts,
you are offered the art and speed check (ART_DIRECTION.md, section 16), as you asked.

## 6. The order of building

Each step leaves a game that can be played.

1. **The rules. Done.** (`js/homes.js`)
2. **The inn knows about homes.** Whoever has one pays no night, frees their bed and gets the
   better mood. The portal needs a free bed, so every home also makes room for a newcomer.
   (`js/lodge.js`)
3. **A page for the homes. Done.** The six houses, who lives in each, and giving someone an empty
   one, with a clear question first. It opens from The Inn once the quarter is open.
   (`js/homesview.js`, `css/homes.css`)
4. **The quarter as data:** the six houses, the three lots and the mist's edge, read from the grey
   box. (`tools/greybox/`, `scripts/stonebridgedata.mjs`, `js/stonebridge.js`,
   `js/stonebridgeplaces.js`)
5. **Closed, then open.** The mist stands behind The Inn until the quarter opens, and nobody walks
   into it. (`js/stonebridge.js`, `js/square3d.js`)
6. **Drawing it**, with the lighter copies, and measuring it. The three lots can be built on from
   here. (`scripts/townpacks.mjs`, `js/square3d.js`, `js/square3dplaces.js`, `js/core.js`)
7. **The map**, which stops short of the yard today and is the whole town on phones without 3D.
   (`js/sbmap.js`)
8. **Going home at night**, with lit windows. (`js/townsfolk.js`, `js/square3dnight.js`)

Steps 2 and 3 work without the drawing: homes can be bought and lived in before you can walk there.

**One loose end in the story draft.** There, Pell of the Budget Inn opens the street behind his inn.
The quarter lies behind the other inn, The Inn. Either Pell keeps that one, or his line changes.

## 7. The question, and the owner's answer

**Who decides that a champion gets a home?** Three ways were offered: the champion alone, the
champion with a button to hurry them, or the player.

**The owner's answer (23 December 2026): the player.** The main character buys. The player chooses
the house and who moves in, for anyone, and the town's crystals pay 1,500 a home. Nobody buys by
themselves.

## 8. For whoever builds it

Positions are Stonebridge's (x, z), as in `js/stonebridge.js`. The well is at (18.7, 65.4).

- **What is in the save:** `S.quarter.homes` has six entries: `null` for a house nobody has bought,
  else `{ who, day }`. An empty `who` is a house that is the town's and stands empty.
- **Houses, by number:** 1 (9.9, 77.1), 2 (6.6, 77.4), 3 (32.7, 71.2), 4 (37.6, 68.0),
  5 (36.8, 59.9), 6 (34.2, 51.4). House n is `S.quarter.homes[n - 1]`. The grey box draws them with
  the far copies (`house-a-far`, `house-b-far`); up close they need `house-a` and `house-b`.
- **Lots, facing the well:** (28.7, 60.7), (24.2, 74.9), (16.0, 75.5), each 5.2 by 4.4. `S.plots`
  has 8 entries now and needs 11 once the quarter is open, without a save step.
- **The Inn's front door** (the `chamber` place) is 55.7 from the fountain. The mist must stand
  beyond it, or nobody can reach the portal's page there.
