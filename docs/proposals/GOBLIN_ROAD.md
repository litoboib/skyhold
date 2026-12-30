# The road to the goblin town

## Set out from Stonebridge

Add `?road=goblins` to the web game’s address. Finish the usual opening. Choose **Town → South Gate → Set out**, or walk south from the fountain. The route now runs through **Old Furrow Fields → Briarhook Wood → goblin town**. The Woods exit at J1 opens the last circle outside the level 1 battle.

**Deaths are permanent.** This trial uses your town. Removing the address option during a fight resumes that fight, including wounds, mana, enemies and loot. It leaves the gate closed to new departures once you return home. Earlier saves keep the circles at the Fields and Wood and any unlocked goblin town circle. A party already on a retired test strip finishes that strip on its saved terrain.

![The three stops at South Gate](../looks/furrow-map.png)

Walk north or use **Road map**. A fight stops the walk. Give the next order once the fight is over. Reach a circle while calm to link it to South Gate. You can go home from the entrance or an open circle. Wounds and mana carry into the next area. The usual slow rest and recovery at home still apply.

## Old Furrow Fields in daylight

The first circle is at I29. Look right for a purse at J28. The scout walks between J24 and K23. A farm track branches off at L20. The kobold and goblin there guard the chest at S21. The kobold lays traps only during combat. You can pass the entire farm by staying on the main road. After the last three scouts fall, look west for supplies at F4. Continue to J1 for the Wood.

![Ploughed rows and stubble at the first circle](../looks/furrow-start.png)

![The scout ahead of the party at the hedge](../looks/furrow-hedge.png)

### What it costs to draw

The same party was placed at the same five spots in Chromium at 844 × 390, after models loaded. A draw is one instruction to paint part of the scene. More triangles mean more geometry for the graphics chip to process.

| Position         | Draws before | Draws after | Triangles before | Triangles after |
| ---------------- | -----------: | ----------: | ---------------: | --------------: |
| Entrance         |           25 |          27 |           23,285 |          26,385 |
| Wet meadow hedge |           28 |          32 |           30,101 |          34,500 |
| Woodland edge    |           29 |          29 |           31,893 |          31,893 |
| Cart             |           22 |          26 |           27,534 |          32,834 |
| Farm             |           26 |          26 |           29,713 |          29,713 |

The busiest sample used 32 draws and 34,500 triangles. The ground is painted once. The evening lantern and dark screen edges are gone in the Fields. Enemies still use their usual sight and notice distances. No real phone was tested. These are still views, so they do not measure moving frame rates.

The [layout table](../../js/roadtable.js) keeps the 30 original blocked patches separate from the new scenery. The loader checks decorative positions against both roads and all four clearings. To add an available town model, put its pack name in `models` and its kind, centre square, width and depth in `decor`. Use `clusters` for repeated patches. The haystack, scarecrow, stone wall, farmhouse, plough, wheat, well and windmill await their models. New decoration does not change walking.

## Earnings

| First outing of the day                                     | Monster crystals or victory payment | Average gear |
| ----------------------------------------------------------- | ----------------------------------: | -----------: |
| Fields, six enemies on the main road                        |                                   6 |         0.48 |
| Fields, all eight including the farm                        |                                   8 |         0.62 |
| Goblin town, level 1 win with all original enemies defeated |                                  60 |         4.43 |

The Fields estimates use 10,000 sets of loot rolls per route. The town estimate uses 500 generated level 1 groups of 50 monsters and their actual loot rolls, including the troll and warchief. It assumes a full clear. It excludes chests, materials and first-clear bonuses. These are reward simulations, not 500 played battles.

The Fields pay considerably less than a town win. The road has fewer monsters and no guaranteed boss gear. Ordinary gear has a 6% chance per road monster. Each line of its own loot table has three quarters of its usual chance, rolled separately. Names on the ground use the same pickup display as in town.

Each departure sets the chance of one crystal per kill for the whole trip. It starts at 100%, then falls to 50%, 25% and so on until the next day. Changing areas or reopening the game does not count as a new departure. Monster crystals and gear travel with the party. Going home or entering the town banks them once. A wipe before then loses the haul. Crystal earnings go through the usual town and portal split.

The three Fields finds remain separate. Each pays once per save at the existing chest rate. Before any wins that day they can add up to 30 more crystals. Picking them up matters much more than fighting an extra pair of goblins.

![The farm track and its guards](../looks/furrow-farm.png)

## Fifty crossings of the Fields

All 50 fresh parties reached the exit with all three champions alive. The computer took the main road and walked on as soon as each fight ended. It used seeds furrow0 through furrow49. Every party killed six enemies, missed all three optional finds and carried six crystals into the next area. They earned 28 items between them, or 0.56 per party in this smaller sample.

The median crossing took 61 seconds and the average was 78 seconds. The fastest took 46 seconds and the slowest took 182. For a fresh party the route often ends sooner than the original 90 to 120 second target. Repeating the same walk order after each fight leaves little to decide unless you notice the farm turn. The owner can judge whether the detour is easy enough to spot and whether the difference in pay is right. I kept the approved layout and chances.

## Tougher (30 December 2026)

The owner: "Both tougher". Their own leader is far above the road, so parties were measured by `npm run road`: before this,
nobody fell on the road in 800 trips. The Fields now hold 13 goblins (8 before) and the Wood 18 (12), in the same clearings, and
each is stronger than one in the goblin town, whose packs are three times as large (`foes` in `ROADS`, js/roadtable.js).
The pay a goblin has not changed, so a whole trip pays more. The older figures on this page are from before.

| 100 trips each, the main road and the side track in turn | Someone falls, Fields | Someone falls, Wood | All alive at the town |
| -------------------------------------------------------- | --------------------: | ------------------: | --------------------: |
| 1★, who looks out for red circles                        |                    1% |                  8% |                   92% |
| 1★, careless                                             |                   17% |                 26% |                   64% |
| 1★ with a Mage, careless                                 |                    1% |                  1% |                   98% |
| 3★, careless                                             |                    0% |                 18% |                   82% |

## Briarhook Wood

Walk onto the circle at J29 before meeting the first guards. Look east at K27 for travel supplies. Four goblins cover the opening at row 23. The trees block the rest of the row, so the guards can see anyone crossing it.

At J20, open **Road map** to choose the next walk. Give the same order again after each fight to keep going along that branch. You can also steer by hand.

| Route      | What to watch for                                                                                                                                | Reward                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| West trail | From G16, look northwest for a scout. An archer, a shaman and another goblin wait behind him.                                                    | Find the pouch at D12 after the fight.    |
| Den track  | A lookout stands outside the ruined shelter. He wakes the goblin, the kobold and the archer when he notices you. Watch for a snare in the fight. | Take the chest at Q16 once all four fall. |

![The west scout from G16 before anyone attacks](../looks/briarhook-scout.png)

![Approaching the den from the south](../looks/briarhook-den.png)

Both paths rejoin at J7. The last six guards include a hobgoblin and a shaman. Look west at H2 for the watch supplies after that fight. The last circle at J1 lets you return home or enter the goblin town. Rest, wounds, deaths and travel work as in the Fields. Each find uses the same one-time chest payment as the Fields, including the two smaller bags.

The placement checks cover 12 monsters, 34 obstacles, both paths at full width, all four clearings and every step across the two guard lines. They also check that the scout is visible before it attacks and the den sleepers wait for the lookout. The pictures use staged positions at 844 × 390.

## Checks and limits

The previous 50 walks through both areas took a median of 79 seconds in the Wood by the west trail and 86 by the den. Those timings predate the loot change. I did not repeat those walks or play through a town win for this comparison.

The browser checked the gate, map, circles and both trail buttons at 640 × 360, 844 × 390 and 840 × 634. It also checked reopening without the trial option during a fight. The rules checks included 200,000 rolls across four trips and a new day, repeat hits on a dead monster, reloads, banking and a lost party. Only dungeon level 1 was used.

### Full game check

The full local run finished with 1,423 passes and seven failures out of 1,430 cases. All 795 rules cases passed. I kept the existing limits and reference pictures.

- The single file was 3,124 KB against a 3,100 KB limit. The build now stores repeated strings of model data even when they start at different positions within a block. It verifies the models, textures and animations unpack exactly as before. The new file is 3,089 KB. The size check, opening the file from disk with a save, and installing and opening the app offline passed on rerun.
- The graphics memory check timed out waiting for town models. It passed on its own with software rendering.
- The source game missed the 1.5 second startup target. The previous revision also missed it in isolation on this computer.
- The start screen, town map and two 3D town views differed from the stored pictures. Retesting with full font hinting also flagged Settings. The same five checks failed by the same percentages on the unchanged branch at 77096cb3 under those settings. Start, map and Settings matched that branch pixel for pixel. The 3D images showed small differences between runs. I did not change those screens or approve new reference images.

I reran the affected checks after the packing change. I did not repeat the entire four-hour suite after that change.
