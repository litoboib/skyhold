# The road to the goblin town

## What you can try

Add `?road=goblins` to the web game's address. The road uses your town and **deaths are permanent**. Finish the opening as usual. Choose Town, then South Gate in the list of landmarks, or go south from the fountain. On the flat town map, tap South Gate. Choose **Set out**.

The five stops are Old Furrow Fields, Goblin Woods, Goblin Plains, War Camp and the goblin town. **Only the Fields have a finished layout.** The Woods, Plains and War Camp still use the same plain test strip. Each starts a separate fight and walk. At the fifth stop the usual level 1 battle begins. The portal still serves deeper levels. The Explorers’ Guild still sends trips into the Mist.

Walk north or tap **Road map** and choose **Walk to circle** or **Walk to exit**. The party stops when attacked. When the fight is over, give the next order. Walk into a blue circle to link it to South Gate. The gate can take a new party straight to any circle you opened. The War Camp exit is also the last circle, just outside the town.

You can go home from the entrance or a circle, or walk on through the exit. During a fight those choices are locked until everyone is calm. Crossing into another area carries wounds and spent mana forward. The usual slow rest still works. A fresh departure from home starts at full strength. Reopen with the same address to continue a walk or fight.

![Five stops on the road map at South Gate](../looks/furrow-map.png)

## Old Furrow Fields, revision 2

Step onto the circle just north of the gate at I29. Look to the right for a lost purse at J28. A scout walks between J24 and K23. Follow the bend past the wet meadow. At L20 you can stay on the road for the next pair of goblins or turn east to a raided farm.

![The circle and the purse on its right](../looks/furrow-start.png)

The farm track is clear at Q20. Watch for a snare once the fight starts. The kobold lays its own. The kobold and goblin guard a chest at S21. You can leave that whole fight alone.

![The clear farm track with a guard ahead](../looks/furrow-farm.png)

Back on the main road, three scouts guard the woodland edge. Once they fall, look west for supplies at F4. Continue north to J1 to enter the test strip for Goblin Woods.

Both roads, the four clearings and the 30 blocked patches follow the [designer’s coordinates](../../js/roadtable.js). Each square is 100 steps across. The Fields use four walking cells across each square so the boundaries line up. Ploughed soil, stubble and dark damp ground are colours only. There is no water, ditch or raised terrain. Stonebridge provides the fences, bushes, rocks and carts. The woodland kit supplies the trees, and the goblin town supplies the ruins and stacked goods. The single-file game uses simpler shapes when the separate models are unavailable. The pictures show staged positions in the web game at 844 × 390.

## Fifty trips on the main road before the farm revision

All 50 new parties reached the far end. **No champion fell out of 150 starters.** Each party defeated six enemies and left the farm guards alone. None picked up a find. The direct walk earned **zero crystals and no items**.

| Time to reach the exit and be calm enough to leave | Result |
| --- | ---: |
| Quickest | 48 seconds |
| Middle time | 62 seconds |
| Average | 78.2 seconds |
| Slowest | 175 seconds |
| Within the intended 90 to 120 seconds | 6 of 50 |

The computer started with a hero and two recruits each time, using seeds furrow0 through furrow49. It gave the next walk order as soon as combat allowed and took no side trips. The clock advanced in twentieths of a second. Times are rounded to whole seconds and exclude loading and time spent choosing where to go.

**36 parties finished in under 90 seconds.** The main road can feel repetitive because the same walk order gets past every bend and misses even the purse. Try one walk by hand before making the scouts tougher. The detour gives a reason to look around. I have not timed a party taking it.

## Checks and limits

- The touch test opened South Gate and checked the chart at 640 × 360, 844 × 390 and 840 × 634. It walked to the circle, woke the scout, reloaded during combat and checked that going home stayed locked. After the test ended the fight, it went home and returned through the circle.
- The checks covered eight exact spawns, the scout patrol, all four clearings, the full widths of both roads, every blocked footprint, a path to the exit and four squares of clearance around the circle. They also covered guarded rewards, repeat visits, immediate death records and carrying wounds and spent mana. A reload check confirmed that an old fixed snare disappears while a combat snare remains. A separate computer walk crossed the three temporary strips after the Fields and entered level 1. No deeper level was played.
- Four still views at 844 × 390 took 25 drawing calls at the entrance, 21 at the farm turn, 22 near the cart and 26 near the farm after the models loaded. Browser rendering on this computer was slow. These stills cannot tell us how smooth a moving fight will be. **No real phone was tested.**
- The full test run ran out of resources during browser checks. The wording failure from that run passed after a correction. The full game without the trial still needs a clean run. There are no final layouts or balance results for the other three areas.

## Decisions for the owner

1. Keep the quiet first stretch, or ask the designer for a longer route? I kept the layout and combat values as supplied.
2. Should the three finds pay again? For this trial each pays once per save, using the usual level 1 chest share. Before any wins that day, each gives 10 crystals, split five to town and five to the portal. The maximum for all three is 30. The optional route still needs a comparison with Mist earnings per minute.
3. Keep South Gate, free travel without food and repeat use of the circle outside the goblin town? Those remain trial choices. The Woods, Plains and War Camp are on hold for approval and their own tables.
