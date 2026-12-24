# What kills a party in the Mist

Status: **measured, 24 December 2026.** Two faults are put right. Everything else waits for your
answers at the end.

"4★ + two 1★" is a party right after the new opening: the main character you chose, and two
companions. Nobody steers, and they carry no camp kits and no potions. A player who steers does better.

## In five lines

1. **The first numbers were wrong.** The Assassin and the tank do not fall in 15 trips of 24. The tool
   that said so made the party march on while it meant to rest. No player's party ever does that.
2. **Measured again, the main character fell in none of 180 trips,** whichever of the five it was, and
   somebody always came home. It is the 1★ companions who die, in about one trip in three.
3. **They die by waking several packs at once,** deep in the land: 73 of 79 fell in a fight with two or
   more packs, 69 of 79 in the two far zones, 34 with a boss in the fight.
4. **Nearly all set out healthy.** In 67 of the 79 deaths, everybody still alive had three quarters of
   their health or more as the fight began. More rest does not help; choosing better fights does.
5. **The healer matters most, not the Assassin.** With a healer, 11 of 48 Assassins who came along as
   companions fell, and 7 of 36 Mages: no real difference. Without one, more than half of the
   Assassins and tanks fell.

## Who should go along

4★ + two 1★, 12 trips each (6 before and 6 after the first fault below was put right):

| Main character | With             | Everybody home | Somebody fell |
| -------------- | ---------------- | -------------- | ------------- |
| Tank           | healer, Mage     | 12             | 0             |
| Tank           | healer, Assassin | 11             | 1             |
| Tank           | Assassin, Archer | 6              | 6             |
| Healer         | tank, Assassin   | 9              | 3             |
| Healer         | tank, Mage       | 8              | 4             |
| Healer         | Archer, Mage     | 8              | 4             |
| Assassin       | tank, healer     | 11             | 1             |
| Assassin       | healer, Archer   | 10             | 2             |
| Assassin       | tank, Archer     | 0              | 12            |
| Archer         | tank, healer     | 11             | 1             |
| Archer         | healer, Assassin | 6              | 6             |
| Archer         | tank, Assassin   | 4              | 8             |
| Mage           | tank, healer     | 11             | 1             |
| Mage           | healer, Assassin | 11             | 1             |
| Mage           | tank, Assassin   | 4              | 8             |

Rows two or three trips apart are the same. What is clear: **take the healer.** Without one, 14 of 48
trips brought everybody home; with one, 108 of 132.

## What was a fault

**Put right: one ran off, the others stood by.** A party that leads itself is meant to close in, or
wait, together. In fact each champion decided alone. We followed a tank who chased a monster two
screens away from a healer with full mana, and died there. An Archer stood unhurt while two friends died.
Now they decide as one. **On the whole it changes little:** 60 trips of 90 brought everybody home
before, 62 after.

**Put right: the measuring tools' switch** no longer works on trips, so no tool can make that first
mistake again.

**Ready, but switched off: the one who backs away for ever.** Without a tank, the first of the party is
the one the others gather round. If that is a healer or a shooter, they back away without end and leave
behind the friends they should heal. All fights share this, so it is yours to switch on
(`RAID.firstStands` in `js/dungeons.js`).

## What small changes would do

90 trips each, the same dice. None of these is in the game.

| Change                                                          | Everybody home | Some fallen | Nobody home | Champions lost | Crystals a trip |
| --------------------------------------------------------------- | -------------- | ----------- | ----------- | -------------- | --------------- |
| Before tonight                                                  | 60             | 30          | 0           | 42             | 3,910           |
| **Today** (they fight together)                                 | 62             | 28          | 0           | 37             | 3,920           |
| Judge a fight by the weakest of them                            | 72             | 18          | 0           | 23             | 3,590           |
| Only the two zones by the wall                                  | 85             | 5           | 0           | 5              | 2,010           |
| Rest sooner (below 90% health or 75% mana, not 75% and 50%)     | 64             | 24          | 2           | 38             | 3,840           |
| Without a tank, the first one stops backing away (switched off) | 65             | 25          | 0           | 33             | 3,870           |

- **Judge by the weakest:** today the party adds up everybody's health to decide whether a fight is
  safe. One strong champion makes the sum look good, and the weak friends pay.
  (A second set of trips is being played to check this.)
- **The two zones by the wall:** the safest by far, for half the crystals.
- **Rest sooner:** no help.
- The last row can only change the 24 trips without a tank: 16 of them became 19.

**Three champions of 1★,** 40 trips each:

(Being measured.)

**The goblin town** gets no easier. All but the last only touch how a party leads itself in the
Mist, so nothing there can move. The last one, in 200 fights (160 of them without a tank): everybody
home 196 before and 199 after with a 4★ main character; 161 and 158 with three 1★.

## Questions for you

1. **Shall a party judge a fight by its weakest?** _My suggestion: yes. It is the smallest change that
   helps the most._ They fight a little less and bring home about a tenth less.
2. **Shall the first trip after the opening stay in the two zones by the wall?** _My suggestion: yes,
   for that one trip, as "how far out" in TRIPS_NEXT.md. A newcomer should not lose a friend to a
   choice nobody told them about._ Losing people later stays as it is.
3. **Switch on "stops backing away"?** _My suggestion: yes, once the new skills are in and the fights
   have been measured again._ It is a fault, but every fight shares it.

## What we do not know

- A gap of fewer than about 12 trips in 90 can be luck.
- Only parties that lead themselves were measured, without potions or kits. Not a player who steers.
- The new class skills and the slide were not in the game measured here.
- `node --no-warnings scripts/mistdanger.js` plays these trips again (options at its top).
