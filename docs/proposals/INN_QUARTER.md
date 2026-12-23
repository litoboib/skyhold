# The Inn Quarter and the first six homes

Status: **a plan for the owner to read**, 23 December 2026. It works out step 5 of
NEXT_DECISIONS.md (questions 6 A and 1d A, both decided). The rules are built and tested. The
quarter itself, its page and its lots are not. One question is at the end (section 7).

Numbers marked **(measured)** were read from the game or the grey box. Those marked **(estimate)**
still have to be tried.

## 1. What the player sees

1. **Before.** The town ends in mist just behind The Inn, the one where new champions arrive.
2. **A party comes home after all 7 days,** the first that ever does. Their report says they
   brought home a page from a lost diary, and that the Inn Quarter has opened. It opens once, for
   good, and is saved together with what they brought.
3. **Behind The Inn** the mist has lifted from a small yard: a well, two trees, lamps, benches, a
   cart, crates and hay. Six empty houses and three empty lots stand round it.
4. **Champions save up and buy a house by themselves.** The town news tells you who. From then on
   they go home there at night, and the windows light up.

An old save starts with the quarter closed, whatever its champions have done before.

## 2. The rules and the prices (built)

| What                    | How it works                                                               |
| ----------------------- | -------------------------------------------------------------------------- |
| Homes                   | 6, all the same                                                            |
| Price                   | 60 crystals, once, from the champion's own purse. The town never pays      |
| Who buys                | A champion with no home, by themselves, at 7 in the evening                |
| What they keep back     | 7 crystals for their next tax, so they buy when they have 67               |
| A married couple        | Pays together, about half each. Both must be in town, and each keeps 7     |
| More buyers than houses | Whoever has saved most goes first. The others wait                         |
| A night at home         | Free. At the inn it is 2                                                   |
| Mood                    | Moves toward 90. At the level 1 inn it is 70, in the stable 40             |
| The owner dies          | The husband or wife keeps the house. With nobody left it is for sale again |

**How long it takes.** A champion with a job saves 1 crystal a day at the inn. Alone that is 67
days for the first home, and 37 for a couple. Trips are quicker: a first trip pays each of three
about 16. Once at home, a champion saves 3 a day instead of 1.

**Small things the decisions left open.** This is how they are built, and each is easy to change:

- The 60 crystals go to nobody in town, like the money for the inn. Otherwise the town could grow
  rich without ever going out.
- People at home eat from the town's pantry, 24 a day, as at the inn. They need no cook. If the
  pantry is empty, their mood sinks toward 40.
- When two people who each own a house marry, they move into the one bought first. The other is for
  sale again, and nobody gets money back.
- Courting is not enough to share a house or its price.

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
3. **A page for the homes:** the six houses, who lives in each, and who is closest to buying one.
   It waits for your answer in section 7. (a new screen file, `js/text.js`)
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

If you want it sooner, steps 2 and 3 work without the drawing: homes can be bought and lived in
before you can walk there.

**One loose end in the story draft.** There, Pell of the Budget Inn opens the street behind his inn.
The quarter lies behind the other inn, The Inn. Either Pell keeps that one, or his line changes.

## 7. The question for you

**Who decides that a champion buys a home?**

- **A. The champion.** They buy by themselves, as they pay for their own bed and tax. The page only
  shows who lives where and who is saving. There is no button.
- **B. The champion, but you can hurry them.** The page also has a Buy button for whoever has
  enough. It spends their crystals, never the town's, and lets you choose who gets the last house.
- **C. You.** Nobody buys until you press the button.

**Recommended: A.** What is in a champion's purse is theirs, and it is one thing less to remember. B
is a small addition if you miss it. With C, a champion could pay for the inn for weeks because
nobody pressed a button.

## 8. For whoever builds it

Positions are Stonebridge's (x, z), as in `js/stonebridge.js`. The well is at (18.7, 65.4).

- **Houses, by number:** 1 (9.9, 77.1), 2 (6.6, 77.4), 3 (32.7, 71.2), 4 (37.6, 68.0),
  5 (36.8, 59.9), 6 (34.2, 51.4). House n is `S.quarter.homes[n - 1]`. The grey box draws them with
  the far copies (`house-a-far`, `house-b-far`); up close they need `house-a` and `house-b`.
- **Lots, facing the well:** (28.7, 60.7), (24.2, 74.9), (16.0, 75.5), each 5.2 by 4.4. `S.plots`
  has 8 entries now and needs 11 once the quarter is open, without a save step.
- **The Inn's front door** (the `chamber` place) is 55.7 from the fountain. The mist must stand
  beyond it, or nobody can reach the portal's page there.
