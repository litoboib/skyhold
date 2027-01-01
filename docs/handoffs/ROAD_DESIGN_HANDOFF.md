# Handoff: designing the roads and maps of Skyhold

For ChatGPT, who designs maps and roads from here on. Claude Code builds what is designed.
Written 1 January 2027 from the game's own tables (branch `main`, commit 74dd8fb).
Everything marked **built** is in the game today. Everything marked **planned** is not.
The game is being moved from a web game to the Godot engine. The rules of step 1's side paths are on
`main` in the web game; their Godot version and their looks are on branches not merged into `main` yet.

Two pictures come with this file:

- `first-zone.jpg`: the plan for the whole first zone (section 3), drawn over the road map.
- `step1-map.jpg`: the road map as the player sees it, with the Mist over what is not reached yet.

## 1. The game in five lines

1. A fantasy game for phones, **held sideways** (screens of 640x360 to 933x704), played by touch.
2. The player walks **a party of three champions** (one leads, two follow) along roads from the town of
   Stonebridge into goblin country. Fights play themselves; the player steers, picks targets and fires
   skills.
3. The camera is **high and tilted (45 degrees)**, close in: a champion is about 15% of the screen's
   height. The screen shows roughly 25 m across and 16 m deep (my estimate from pictures).
4. Between trips the player runs the town: houses, work, food, gear, new champions.
5. The working title is Skyhold. **The name will change.** The world is covered by "the Mist", which
   lies over every part of the map the party has not reached.

## 2. The road so far (built)

**South Gate of Stonebridge → Old Furrow Fields → Briarhook Wood → the goblin town.**

### Units

| Thing                       | Size                                                                  |
| --------------------------- | --------------------------------------------------------------------- |
| One step                    | 2.5 cm                                                                |
| One square                  | 100 steps = 2.5 m. Named by column and row: `J24`                     |
| One area (Fields, Wood)     | 20 columns (A to T, west to east) x 30 rows (1 = north = the way out) |
| Walking speed               | 85 to 95 steps a second (about 2.2 m a second)                        |
| Main road width             | 200 steps (2 squares)                                                 |
| Side path width             | 120 steps                                                             |
| A monster notices the party | within 130 steps, with a clear line. A band on its guard: 195         |
| Champions see               | 250 steps, not through closed ground                                  |

The party enters at the south (row 30) and leaves at the north (row 1). The phone holds one area at
a time; the next is fetched at the way out. Every area today is exactly 20 x 30 squares. Another size
has never been built.

**Ground is open unless a block closes it.** Blocks are rectangles of squares with a kind: `fence`,
`ruined`, `cart`, `bushes`, `trees`, `rocks`, `crates`, `tent`, `campfire`, `thicket`. Nobody walks
or sees through a block. Everything that looks solid stands on closed ground; only soft things (grass,
leaves, puddles, drag marks) lie on open ground.

### Old Furrow Fields (daylight, farmland)

| Way               | Squares                                       | Length      |
| ----------------- | --------------------------------------------- | ----------- |
| Main road         | I30 I27 J24 L21 L20 L18 K15 H12 G9 H6 J3 J1   | 3,210 steps |
| Farm track (fork) | L20 O21 Q20 R19 (a dead end at a looted farm) | 681 steps   |
| Bank path (side)  | J24 G22 E20 E17 D14 C11 C9 E9 G9              | 2,176 steps |

The bank path leaves the road at J24 and rejoins at G9. The road between those two points is 1,717
steps, so the path is the longer way, and it passes the middle band by.

| Band                     | Where              | Who                                     |
| ------------------------ | ------------------ | --------------------------------------- |
| First scouts             | J24, I23           | 2 goblins (one patrols J24 to K23)      |
| Middle band              | K15, J14, L14      | goblin, goblin archer, goblin           |
| Band at the bridge       | H6, G6, I6, H7, H5 | 3 goblins, goblin archer, goblin shaman |
| Looted farm (farm track) | R19, S19, R18      | kobold, goblin, goblin archer           |
| The hayricks (bank path) | E20                | **Sackfingers**, a named kobold         |
| Asleep in the hay        | F19                | 1 goblin, asleep                        |
| Watchers in the crop     | D16                | 1 goblin standing as a scarecrow        |
| Cart looters             | E13, E11           | 2 goblins                               |
| Lookout                  | D9                 | 1 goblin archer                         |

Finds: a purse at J28 (unguarded), supplies at F4 (band at the bridge), the farm's goods at S21
(looted farm), the harvest cart at F13 (cart looters). A travel circle stands at I29.

### Briarhook Wood (dim, thick wood)

| Way               | Squares                                         | Length      |
| ----------------- | ----------------------------------------------- | ----------- |
| West trail        | J30 J26 J23 J20 I18 G16 F14 E12 G10 I8 J7 J4 J1 | 3,261 steps |
| Den track (fork)  | J20 M19 N17 O14 P12 N10 M8 J7 (rejoins at J7)   | 1,902 steps |
| Briar Walk (side) | I28 G27 F26 E25 D24 D22 D21 E19 F18 G17         | 1,454 steps |

The trail forks at J20 and the two ways meet again at J7 (west 1,661 steps, den 1,902). The Briar
Walk leaves the road at I28, before the guards, and joins the west trail at G17, beyond them.

| Band                  | Where                  | Who                                                            |
| --------------------- | ---------------------- | -------------------------------------------------------------- |
| Guards                | J23, H23, L23, K22     | 3 goblins, goblin archer                                       |
| West trail band       | F14, G13, E14, F13     | 2 goblins, goblin archer, goblin shaman                        |
| The den (den track)   | O14, P14, N13, O13     | goblin awake; goblin, kobold, goblin archer asleep             |
| Watch at the way out  | J4, H4, L4, K3, I3, J3 | **hobgoblin**, 3 goblins, goblin archer, goblin shaman         |
| The hollow oak (Walk) | C21, C20, C22          | **Mother Bramble**, a named goblin shaman, and 2 goblin guards |
| The thorn arch (Walk) | G26, F27, E25          | 2 goblins, goblin archer, hidden until the snare springs       |

Finds: travel supplies at K27 (unguarded), a stolen pouch at D12 (west trail band), the den's goods
at Q16 (the den), the watch's supply at H2 (watch at the way out). Travel circles stand at J29 and at
the way out.

### The two named goblins (built)

| Name           | Kind          | What is different                                                                                                                 |
| -------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Sackfingers    | kobold        | 1.3 times the size, a hobgoblin's health, a goblin's blow. Under 40% health he runs to the goblin asleep in the hay and wakes him |
| Mother Bramble | goblin shaman | 1.25 times the size, a hobgoblin's health, a goblin's blow. Her chant lasts twice as long                                         |

Both use today's models, larger, in their own colour, with the name over the head.

### The five small events (built)

| Event            | Where              | What happens                                                                                        |
| ---------------- | ------------------ | --------------------------------------------------------------------------------------------------- |
| The scarecrow    | Fields, D16        | A goblin stands as a scarecrow. Within 46 steps it springs, and its first blow is twice as hard     |
| The tipped cart  | Fields, E12 to F13 | Two goblins empty a harvest cart. Beat them and the cart is a find                                  |
| The lookout      | Fields, D9         | His horn takes 4 seconds. If he blows it, the band at the bridge notices from 1.5 times as far      |
| The warning line | Wood, I26 to K26   | Cross it and the guards are as usual. Come round by the Briar Walk and they stand dazed 2.5 seconds |
| The thorn arch   | Wood, H27 and H28  | A snare holds whoever steps in for 2 seconds while three goblins drop from the trees                |

### The goblin kinds (all built, with models)

| Kind            | Where it appears today   | Its trick                                                   |
| --------------- | ------------------------ | ----------------------------------------------------------- |
| Goblin          | Road and town            | None. "Small, mean and never alone"                         |
| Kobold          | Road and town            | Lays a snare ring on the ground that holds whoever steps in |
| Goblin archer   | Road and town            | Aims along a red line, then shoots hard down it (reach 150) |
| Goblin shaman   | Road and town            | Its chant makes goblins near it hit harder (reach 130)      |
| Hobgoblin       | Wood's way out, and town | Bigger and tougher (1.4 health, 1.15 blow)                  |
| Powder goblin   | Goblin town only         | Lights the keg on its back and runs at the party            |
| Goblin knight   | Goblin town only         | Its shield stops most of a blow from the front              |
| Granary Troll   | Goblin town, mini-boss   | Very tough (6 times health), slow                           |
| Goblin warchief | Goblin town, boss        | Swings wide, and calls more goblins with a war horn         |

A band wakes together when one of them notices the party. Sleepers within 60 steps join in. Road
goblins are tougher than the town's, one by one (Fields: 1.4 health, 1.8 blow; Wood: 1.35 and 1.7),
because the town's bands are larger.

### The goblin town (built)

One map of 900 x 2,300 steps, entered from the south. Eight camps in a row: South gate, Market row,
Smithy lane, Old well, Granary (the troll), Temple steps, Barracks ruins, Town hall (the warchief).
A party of three meets 4 to 9 goblins in each camp, about 50 in all. **The town is won the moment the
warchief falls.**

## 3. The zone plan (planned, except step 1)

The owner asked whether the first zone could be much larger and had this plan drawn (`first-zone.jpg`).
**Step 1 is built. Steps 2 to 5 are proposals, and every name in them is a proposal.**

| Step | District        | Idea                                                                        | Status  |
| ---- | --------------- | --------------------------------------------------------------------------- | ------- |
| 1    | Fields and Wood | The bank path, the Briar Walk, two named goblins, five events               | Built   |
| 2    | Greywatch Rise  | The hill above the fields. A broken watchtower, kobold diggings, a beacon   | Planned |
| 3    | Reedwater Flats | The river below the bridge. Reeds, rafts, a rope ferry                      | Planned |
| 4    | Emberwick Heath | Burnt heath below the wood. Powder goblins, a back way into the goblin town | Planned |
| 5    | The Hush Stones | Standing stones under the mountains where the Mist never lifts. Shamans     | Planned |

Each district would be its own area, the size of today's or up to twice it. The full plan has twelve
named monsters, eighteen events, three more travel points and two more town gates.

### The owner's open questions (do not decide these)

1. **Names** of the four districts, the paths and the named monsters.
2. **Which monsters** live where: only today's goblin kinds, or others.
3. **How hard** each district is. The owner keeps the difficulty curve.
4. **Named monsters:** one trick each or plain; what they carry; whether they come back every trip.
5. **Dying out there.** Now tied to the two modes (section 4).
6. **Travel points:** whether there are more, and where.
7. **Must a district be visited,** or is each a choice?
8. **What side districts pay** in crystals.
9. **Small events:** whether they repeat every trip, and whether they hold a choice.
10. **The other gates** of Stonebridge (River Gate, West Gate): may they open?
11. **The back way into the goblin town.**
12. **The story:** where the stolen grain goes, what the kobolds dig for, what happened to the town's
    thirty fighters.
13. **The order** of the districts.
14. Whether to start step 1: **answered yes, and built.**

**Also asked by the owner, not yet settled:** "Can we add slopes and turns, and other geographical
randomness". The road's ground is flat today (Stonebridge itself has slopes). Slopes are possible as
a look while the fight rules stay flat. Whether the land should differ from trip to trip is open.

## 4. The owner's rules a design must keep

1. **No retreat.** A dungeon battle has no way back out: the party wins or falls.
2. **No healing in a fight,** except a healer's spells, costly potions, and what a champion's own
   class skill or gear gives. So no healing shrines, fountains or resting spots that work in a fight.
   Out of combat (8 seconds without fighting or being a target) health and mana return slowly.
3. **Death.** In **Hardcore** the fallen never return, by any path. A **Normal** mode is being built
   now: the fallen wake at the inn, hurt for 3 days. Design so that a fall is costly in both.
4. **Level 1 monsters only for now:** the goblin kinds of section 2. A new monster needs the owner's
   word, and so does any new art.
5. **Original work.** Do not copy or closely follow any existing game's map, layout, names or places.
6. **The player may run past a band on purpose,** and the two followers keep up. A design must not
   depend on every band being fought.
7. **The goblin town is won when the warchief falls,** whatever goblins are left.
8. **Phones come first:** everything must read on a small sideways screen, by touch.
9. Put off by the owner, so leave them out: taverns, bounties, several parties at once, furniture
   crafting, the difficulty curve.

## 5. What is cheap to build and what is costly

### Cheap: things we have

| Kind           | Models in the game                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Trees and wood | broad tree, cypress, burnt tree, tree stump, fallen log                                             |
| Low growth     | thorn bush, bramble, flower bush, wild hedge, fern, dry grass, leaf pile, root mushrooms            |
| Rock           | tall rock, mossy stone, loose stones, rubble heap                                                   |
| Farm           | standing crops, haystack, scarecrow, harvest cart (tipped), goods cart, cart wheel                  |
| Ruins          | ruined farmhouse, broken wall, broken fence, wood shed                                              |
| Goblin things  | lookout tower, warning line (stakes with rags), tent, campfire, loot heap, barricade                |
| Wayside        | signpost, wayside shrine, wayside grave                                                             |
| Loose goods    | sack, baskets, barrel, crates                                                                       |
| Painted ground | cobbled road, footpath, ploughed and reaped fields, puddles with planks, drag marks, trampled grass |

Also cheap: any model made larger or in another colour, a goblin of today's kinds given a name and
one changed number, a band put to sleep or on patrol, a find, a travel circle.

### Costly

- **Any new model.** The owner makes each one, and it takes their time. Ask for few, and say which
  matter most. (The plan's step 1 still lacks two: a great hollow oak and an arch of thorn roots.)
- **New monsters**, new animations, water, weather, and mist lying inside an area.
- **A new kind of rule** (a ferry, a door, a timer). Say what it does in one line so we can judge it.
- **Height.** The road's ground is flat today.

### Phone speed

The owner's phone draws 120 pictures a second, and the road already uses all the time that allows.
So **no stretch may be busier than the busiest of Briarhook Wood.** Measured on the busiest views:

| Area   | Things drawn | Triangles | Limit          |
| ------ | ------------ | --------- | -------------- |
| Fields | 37           | 102,105   | 52 and 120,719 |
| Wood   | 46           | 104,687   | 52 and 120,719 |

What that means for a design: bands of up to 6 on the road are known to work (up to 9 and a boss in
the goblin town). Nothing larger has been measured. Prefer a few large things to many small ones,
and few different kinds of prop in one view: each new kind in view costs one more "thing drawn".

## 6. The format to answer in

Please answer in exactly this shape, one zone at a time, so nothing has to be guessed.

**A. Name and mood.** Two lines. Mark the name as a proposal.

**B. A top-down sketch.** A grid of 20 columns (A to T) by 30 rows (1 at the top = north = way out),
one character a square: `.` open, `#` closed, `=` main road, `-` side path, `E` entrance, `X` way
out, `O` travel circle, digits for bands, `$` finds. If you want another size, say so and why.

**C. Stretches.**

| id  | squares it runs through | length (steps) | width (steps) | what it looks like | props from our list | leads to |
| --- | ----------------------- | -------------- | ------------- | ------------------ | ------------------- | -------- |

**D. Closed ground.** A list of rectangles: kind (from section 2), north-west square, south-east
square. Everything not listed is open.

**E. Bands.**

| id  | stretch | squares | which goblins | how many | awake or asleep | standing or patrol (to which square) |
| --- | ------- | ------- | ------------- | -------- | --------------- | ------------------------------------ |

**F. Events and named monsters.**

| id  | where | what sets it off | what happens | what the player gains | new rule needed? |
| --- | ----- | ---------------- | ------------ | --------------------- | ---------------- |

**G. Finds.** Square, what it is, which band guards it (or none).

**H. Why.** One line for each choice that is not obvious: why this fork, why this band here.

**I. What it needs that we do not have.** New models (fewest first, most important first), new rules,
anything from section 5's costly list.

**J. Questions for the owner.** Anything from section 3's open list that your design touches, as a
question with two or three choices. Do not pick for them.

Checks we will run on what you send, so you can run them first: the way out can be reached from the
entrance; every band and find stands on open ground that can be reached; no band stands within 130
steps and clear sight of another band's squares unless that is meant; nothing solid on open ground;
no path narrower than one square.

## 7. What to ask for first

**My recommendation: step 2 of the plan, Greywatch Rise, as one area.** It is the district nearest
the gate, it needs only goblin kinds we have (kobolds, archers), and it is where height would show
most if the owner wants slopes.

Ask for it in the format above, with these limits:

- One area of 20 x 30 squares, entered from the Fields' side, with at least one loop and one dead end.
- Only the goblin kinds and props of this file. List any new model as a need, not as a given.
- No busier than Briarhook Wood: at most 6 in a band, about 18 to 24 monsters in the area.
- Two or three events, each with its rule in one line.
- The open questions it touches are the owner's: names (1), which monsters (2), how hard (3), named
  monsters (4), travel points (6) and the River Gate (10). Offer choices; decide none.
