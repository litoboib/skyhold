# A much bigger land: the trial

You asked (24 December 2026) whether the land outside the town can be as large as Diablo Immortal's.
`TRIPS_NEXT.md` (section 6) said yes, and that the first thing to find out was whether a phone can
carry it. So it was built, as a trial. **Nothing in the game has changed for players**, and no new
models or pictures were made.

## The short version

- **By every measure we can take here, a phone can carry it.** The new land is nine times the Mist,
  and in most things asks less of the phone than the Mist does. Only the longest freeze, just after
  opening, is about the same or slightly longer. A real phone still has to confirm it.
- **It feels large on the map and small on foot.** Corner to corner is about a minute and a half.
- **You can now try it on your own phone:** one file, that never touches your town (see below).
- **It was samey; now ten kinds of place play differently,** and no two alike lie side by side. That
  took rules only. Whether it stays fun for an evening is yours to judge, on the phone.

![The trial land](../looks/big-land.jpg)

## What was built

**The land.** 5400 by 6900 steps of the level; the Mist is 1800 by 2300. It is made by rules from a
number: the same number always gives the same land, and another number gives another.

- Four stretches of country, each with its own colours: the Near Fields by the gate, the Deepwood,
  the Stone Barrens and the Ash Heath.
- About 60 places joined by roads and trails, some 46 of them with somebody there (about 245 monsters;
  the Mist has 16 camps and 100 monsters), and farms, ruins, clearings, and dead ends with a chest.
- Three great places: **the Broken Keep** (the only boss), **the Giants' Ring** and **Ashford, the
  burnt village**.
- Trees, rocks and walls stand in the way. In today's Mist you can walk through them.
- No monster is stronger than the Mist's strongest.

**Only what is near is there.** The land is cut into pieces, and only those round the party are kept.
While you walk, the pieces ahead are made ready one bit at a time, and those behind are let go.
Monsters far away sleep, and wake well before you could see them.

**What works on it:** the stick, fights, health bars, shadows, crystals and chests, and the map. A tap
on the map sends the party there. A party that leads itself finds its way too.

**The parts that are new in the game** work there too: the dash stops at walls and trees and never ends
inside one (960 dashes tried), shamans chant, and the portraits stay clear of the arrow to the next
great place.

## Try it on your phone

`npm run build:bigland` makes one file, `dist/skyhold-bigland.html` (2.9 MB), and nothing else. Send it to
the phone and open it there. It starts at once in the big land with a party of three.

- **Your town is safe.** The file has no way to the phone's storage: it neither reads nor writes there, and
  what you do is gone when you close it. A test opens it beside a saved town and checks.
- **It is not part of the game.** The normal build, the phone app and the website do not contain it.
- **"View: near / far"**, under the map button, switches the new camera (below).
- When a trip is over, or the party goes to town, it starts again at the gate.
- Night falls after half an hour.

From the source it is still `?land=big`, with `&seed=2` for another land and `&far=1` for the far view.

## Ten kinds of place

All made of shapes and monsters the game already has.

| Place                    | How it plays                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **An ambush**            | A broken cart on the road, nobody near. Look closer, and goblins jump out on both sides                     |
| **A guarded gap**        | A wall across the way with one gap: a knight in it, archers behind                                          |
| **The chanters' pen**    | Two shamans behind stakes, open only at the back. Fight at the front, or run round to them                  |
| **The sleeper**          | One strong monster asleep, its chest behind it. Creep past, or wake it: heavy blows in a red circle         |
| **Robbers at a cart**    | As the fight starts one runs off with the crystals. Chase it, or fight on and lose them                     |
| **A powder store**       | Powder goblins among kegs. Lead them into their friends                                                     |
| **A den**                | One hound by day. **At night** the whole pack is home                                                       |
| **Old stones**           | Touch them, and the map shows the land around. **At night** lights move between them, and they bite         |
| **A white stag**         | It never fights. Follow, and it waits for you and leads to a hidden chest. Hurt it, and it is gone for good |
| **A camp**               | The plain one, now one place in ten                                                                         |

Between them lie the quiet ones: farms, clearings, ruins and dead ends with a chest. The rules see to it
that no two of a kind lie side by side; this is checked on twelve lands. The three great places have
warbands of every kind of goblin, and lights among the giants' stones.

## Can a phone carry it?

Measured on a processor slowed down four times, over a walk across the whole land (88 seconds), next
to three walks across the Mist (107 seconds).

| Screen, quality | Work for one picture (ms) | Longest freeze (ms) | Things drawn, at most | Time to open (s) |
| --------------- | ------------------------- | ------------------- | --------------------- | ---------------- |
|                 | Mist / **new land**       | Mist / **new land** | Mist / **new land**   | Mist / **new**   |
| 844x390, Low    | 10.3 / **7.2**            | 45 / **53**         | 50 / **42**           | 1.9 / **2.1**    |
| 844x390, Medium | 12.9 / **8.2**            | 49 / **53**         | 50 / **42**           | 2.4 / **2.6**    |
| 840x640, Low    | 11.3 / **8.6**            | 46 / **60**         | 48 / **37**           | 2.5 / **2.4**    |
| 840x640, Medium | 13.8 / **10.2**           | 60 / **59**         | 48 / **37**           | 3.0 / **3.0**    |

A smooth 30 pictures a second leaves 33 ms for each.

**Memory does not grow.** After one round trip across the land the graphics chip held 90 shapes and 67
pictures, and after four round trips still 90 and 67 (the Mist: 97 and 106). The game's own memory went
from 15 to 18 MB on the first round and then stayed at 18 (the Mist: from 15 to 21).

- **Freezes: a tie, and here the new land does not win.** Its longest one was a little longer in three
  of the four rows, and rare: 3 to 5 pictures of 2,646 took over 33 ms (the Mist: 3 to 19 of 3,196). Where
  I looked closer (the second row, twice), they came in the first second and a half after opening, while
  the surroundings were still being painted. The rest of the walk had none.
- **The numbers move from run to run,** and with whatever else this machine is doing. The second row was
  measured five times. The longest freeze went from 43 to 62 ms on the Mist and from 50 to 115 ms on the
  new land (the 115 with another measurement running beside it). The work for one picture was lower on
  the new land each time.
- **No piece ever came late**, even at twice walking pace.
- **What was not measured:** a real phone. This machine has no graphics chip, so how fast one fills the
  screen, how warm the phone gets and what the battery does are unknown. The number of things drawn
  says it should be no worse than the Mist.

## What walking there is like

This comes from sending parties across it by the clock, steering it a little by touch, and looking at
the pictures. Nobody has yet played it
on a phone for an evening.

| Measured on three lands               |                                            |
| ------------------------------------- | ------------------------------------------ |
| Corner to corner                      | 88 to 114 seconds, a few fights on the way |
| Gate to Ashford / the Ring / the Keep | about 43 / 54 / 78 seconds                 |
| From one place to the nearest three   | about 8 seconds, never over 13             |
| Longest stretch with nothing in view  | 4 to 7 seconds                             |
| Walking to every place once           | 11 minutes, without the fights             |

**What is good:** the roads. They bend round woods and ruins, they fork, and a trail leaving the road
makes you wonder. The four kinds of country are easy to tell apart.

**What is dull, honestly:**

- **You still cannot see far.** The far view shows a quarter more, no towers on the horizon. The arrow to
  the nearest great place helps, but it is not the same.
- **The new places are rules, not sights.** The sleeper is no bigger than any moss guard, the "wolves" are
  the Mist's briar hounds, and the cart is boards and boxes. Good models would do the most here.
- **A trick is a surprise once.** After the second ambush you know what a broken cart means. More kinds,
  and small changes within each, keep it alive.
- **Walking back is still the same walk,** though dens and stones change at night.

**The camera that draws back.** When nobody has fought for two and a half seconds it draws back by about
a quarter, over two and a half seconds; as a fight begins it is back in under one. Champions are then
about an eighth of the screen's height instead of a sixth. It is off until you switch it on.

**Names on the map** now keep clear of one another, of the title and of the buttons. The great places come
first; a name with no room waits until you zoom in.

**What would help next, most useful first:** more kinds of finds (section 3 of `TRIPS_NEXT.md`), resting
places you can return to, then horses. Horses alone would make the land small again: at twice the pace
it is 45 seconds across.

## What it does to trips

- **Food and time: almost nothing.** Crossing the land takes about 36 minutes of the game's clock, of a
  trip of seven days.
- **Crystals: now about the same as the Mist.** Parties leading themselves for three days carried about
  1,570 on the new land and 1,830 in the Mist (the average of six runs each, which differ widely: 650 to
  2,700 and 725 to 2,425). No rule about crystals was changed: with fewer monsters at many places, and
  some hidden until you come, it came out level.
- **The empty days would not go away by themselves.** After half a day about half of the monsters were
  down, here as in the Mist. There are twice as many, but the party also meets them twice as fast.
- **Danger: the way home is longer.** From the Mist's far edge it is half a minute; from here a minute
  and a half, past camps that may have filled again. A wounded party far out is in real trouble, and the
  dead stay dead.

## What it would take to make it the real thing

| Part                 | What it means                                                                                                               | Size                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Saving               | Today the whole land is written down at each save: 1.4 MB, ten times the Mist's. Only the number and what changed should be | Medium               |
| Trips' rules         | Contracts, camps filling again, the walk home and the trip's page, on the new land; trips under way finish on the old one   | Medium               |
| Phones without 3D    | They would need a flat picture of the land                                                                                  | Small                |
| Things to find       | See above. The most work, and what makes it worth walking                                                                   | Large, no end        |
| Models, per region   | 10 to 15 new ones to give each region its own face. The first can do with what we have                                      | Yours or a free pack |
| Download, per region | Nothing for this one. With new models about 2 to 4 MB, going by the town's, fetched when somebody first goes there          | -                    |

Before any new models, a reminder: the art and speed check in `ART_DIRECTION.md` (section 16) should
be run first.

## Decisions for you

1. **Go on with it?** My suggestion: **yes, first on your own phone.** The file is ready (see "Try it on
   your phone"): walk it for ten minutes. If it stutters or gets hot, we stop there.
2. **Even larger?** My suggestion: **no, keep this size.** Fill it before adding to it.
3. **The camera while nobody fights:** as it is, or drawing back by about a quarter, so you see further
   on the road? My suggestion: **drawing back**, but try both with the button in the file.
4. **Crystals:** the trial now gives about as many a day as the Mist. My suggestion: **keep it so**, so
   prices and the tax still hold.
5. **Getting about:** the map to tap is there. Next, resting places you have found and can go back to,
   or horses? My suggestion: **resting places**; horses only if the land grows.
6. **What comes first,** the finds or this land? My suggestion: **the finds**, on today's Mist. The ten
   kinds of place are rules, so most of them could go there with little work.
