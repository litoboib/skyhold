# The road to the goblin town

## What you can try

Add `?road=goblins` to the web game's address. The road uses your town and **deaths are permanent**. Finish the opening as usual. Choose Town, then South Gate in the list of landmarks, or go south from the fountain. On the flat town map, tap South Gate. Choose **Set out**.

The five stops are Near Fields, Goblin Woods, Goblin Plains, War Camp and the goblin town. **The first four use the same straight test strip for now.** Each starts a separate fight and walk. At the fifth stop the usual level 1 battle begins. The portal still serves deeper levels. The Explorers’ Guild still sends trips into the Mist.

Walk north or tap **Road map** and choose **Walk to circle** or **Walk to exit**. The party stops when attacked. When the fight is over, give the next order. Walk into a blue circle to link it to South Gate. The gate can take a new party straight to any circle you opened. The War Camp exit is also the last circle, just outside the town.

You can go home from the entrance or a circle, or walk on through the exit. During a fight those choices are locked until everyone is calm. Crossing into another area carries wounds and spent mana forward. The usual slow rest still works. A fresh departure from home starts at full strength. Reopen with the same address to continue a walk or fight.

![The route chart at South Gate](../looks/road-chart.png)

![At the entrance to the plain test grid, in the flat view](../looks/road-field.png)

## For the map designer

Send four named grids. Each needs **30 lines of 20 characters**, north first, west on the left. Each square is 100 steps across. The centre of the top left square is 50 steps east and 50 steps south. Each grid needs a pack list alongside it. The working example is in [roadtable.js](../../js/roadtable.js).

| Mark | Meaning |
| --- | --- |
| `.` | Open ground |
| `+` | Road |
| `#` | Wall, blocks walking and sight |
| `E` | Entrance, exactly one |
| `X` | Exit to the next stop, exactly one |
| `O` | Travel circle, exactly one |
| `$` | Chest |
| `a` through `z` | One pack per letter on the map. Reuse a letter to repeat that group. |

For example, `a: ['goblin', 'goblin_archer']` places both monsters at each **a**. Use the names from [monsters.js](../../js/monsters.js). Keep clear ground around entrances and circles for the whole party. Leave a walkable way between them and the exit. The game samples walls on its existing 30-step walking grid, so edges can differ by up to 15 steps.

## Checks so far

The rules tests checked that an ordinary town stays shut, the grid blocks walking at a wall, the party keeps wounds and spent mana between areas, and a death is recorded on the step it happens. They also checked the four links and the handover to level 1.

The browser test tapped South Gate on the flat map and checked that all five stops fit at 640 × 360, 844 × 390 and 840 × 634. It sent the party towards the circle, reloaded with two enemies awake and checked the lock on travel. It moved the party to the circle and ended combat under test control, then went home and travelled back through the gate. This was not a timed playthrough.

## Still to decide

South Gate, no food charge and repeat trips to the final circle are trial choices. Test chests open empty and scouts pay nothing while rewards await tuning. A new departure makes a fresh instance. Open circles remain.

This is a test of the connections. There are no measurements yet of final area times, losses across 50 parties, earnings per minute or smoothness. Those need the designer’s layouts. No real phone was tested.
