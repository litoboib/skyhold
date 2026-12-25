# What kills a party in the Mist

Status: **measured, 24 December 2026.** Two faults are put right. Everything else waits for your
answers to the three questions at the end.

"4★ + two 1★" is a party right after the new opening: the main character you chose and two companions.
Nobody steers, and they carry no camp kits and no potions.

## In five lines

1. **The first numbers were wrong.** The Assassin and the tank do not fall in 15 trips of 24. The tool
   that said so made the party march on while it meant to rest. No player's party ever does that.
2. **The companions die, not the main character.** In 240 new trips the main character fell once, and
   that was the only trip nobody came home from. In about one trip in three a 1★ companion fell.
3. **They die by waking several packs at once,** far out: 95 of the 102 dead fell in a fight with two or
   more packs, 91 in the two far zones, 45 with a boss in the fight.
4. **Most fights that killed began in good health:** 88 of the 102. Resting more does not help. Not
   going so far does.
5. **The healer decides, not the Assassin.** With a healer along, 18 of 64 Assassin companions fell and
   10 of 48 Mages: close enough to be luck. Without a healer, about half of the Assassins and tanks fell.

## Who should go along

4★ + two 1★, 16 trips each:

| Main character | With             | Everybody home | Somebody fell |
| -------------- | ---------------- | -------------- | ------------- |
| Tank           | healer, Mage     | 15             | 1             |
| Tank           | healer, Assassin | 15             | 1             |
| Tank           | Assassin, Archer | 7              | 9 (1: all)    |
| Healer         | tank, Mage       | 12             | 4             |
| Healer         | tank, Assassin   | 11             | 5             |
| Healer         | Archer, Mage     | 10             | 6             |
| Assassin       | tank, healer     | 15             | 1             |
| Assassin       | healer, Archer   | 13             | 3             |
| Assassin       | tank, Archer     | 4              | 12            |
| Archer         | tank, healer     | 14             | 2             |
| Archer         | healer, Assassin | 6              | 10            |
| Archer         | tank, Assassin   | 6              | 10            |
| Mage           | tank, healer     | 15             | 1             |
| Mage           | healer, Assassin | 14             | 2             |
| Mage           | tank, Assassin   | 7              | 9             |

Rows a few trips apart are the same. What is clear: **take the healer.** With one, 140 of 176 trips
brought everybody home; without, 24 of 64. (6 of each row's trips are from before the first fault below
was put right.)

## What was a fault

**Put right: one ran off, the others stood by.** A party that leads itself is meant to close in, or
wait, together. In fact each champion decided alone. We followed a tank who chased a monster two
screens away from a healer with full mana, and died there. An Archer stood unhurt while two friends
died. Now they decide as one. **On the whole it changes little:** 60 trips of 90 brought everybody
home before, 62 after.

**Put right: the measuring tools' switch** no longer works on trips, so no tool can make that first
mistake again.

**Ready, but switched off: the one who backs away for ever.** Without a tank, the first of the party is
the one the others gather round. If that is a healer or a shooter, they back away without end and leave
behind the friends they should heal. Every fight shares this, so it waits for your word
(`RAID.firstStands` in `js/dungeons.js`).

## What small changes would do

None of these is in the game. Rows with the same number of trips used the same dice.

| Party       | Change                                         | Trips | Everybody home | Some fell | Nobody home | Crystals a trip |
| ----------- | ---------------------------------------------- | ----- | -------------- | --------- | ----------- | --------------- |
| 4★ + two 1★ | Before tonight                                 | 90    | 60             | 30        | 0           | 3,910           |
|             | **Today**                                      | 90    | 62             | 28        | 0           | 3,920           |
|             | **Only the two zones by the wall**             | 90    | 85             | 5         | 0           | 2,010           |
|             | Rest sooner (at 90% health, 75% mana)          | 90    | 64             | 24        | 2           | 3,840           |
|             | Without a tank, the first stops backing away   | 90    | 65             | 25        | 0           | 3,870           |
|             | Today, with 60 more trips                      | 150   | 104            | 45        | 1           | 3,900           |
|             | Judge a fight by the weakest, not all together | 150   | 117            | 33        | 0           | 3,540           |
| Three 1★    | **Today**                                      | 40    | 16             | 0         | 24          | 1,320           |
|             | **Only the two zones by the wall**             | 40    | 29             | 1         | 10          | 1,400           |
|             | Judge a fight by the weakest                   | 40    | 16             | 2         | 22          | 1,390           |

(A lost party brings nothing; "crystals a trip" counts those trips too.)

- **The two zones by the wall** help the most by far. With a strong main character they cost half the
  crystals. For three 1★ they cost nothing: fewer parties are lost, so as much comes home.
- **Judge by the weakest:** today the party adds up everybody's health to decide whether a fight is
  safe, so one strong champion makes it bold. The first 90 trips looked very good (72 against 62), the
  next 60 hardly so (45 against 42). A small help at best.
- **Resting sooner** does not help. (Today they rest at 75% health or 50% mana.)
- **Stops backing away** can only change the 24 trips without a tank: 16 of them became 19.

**The goblin town gets no easier.** Only the last of these changes touches fights there. In 200 fights,
160 without a tank, everybody came home 196 times before and 199 after with a 4★ main character, and
161 and 158 times with three 1★.

## Questions for you

1. **Shall a party stay in the two zones by the wall until you send it further?** _My suggestion: yes._
   "How far out", from TRIPS_NEXT.md, is already built on a branch of its own, where this is its middle
   choice, "Halfway". New would be only that it starts there for a first trip and for a party of 1★,
   and says why. The player can still choose "To the far edge": the danger stays, but it is chosen.
2. **Switch on "stops backing away"?** _My suggestion: yes, once the new class skills are in and the
   fights are measured again._ It is a fault, but every fight shares it.
3. **Shall a party judge a fight by its weakest?** _My suggestion: not now._ It helps little, and costs
   about a tenth of the crystals.

## What we do not know

- A gap of fewer than about 12 trips in 90 can be luck.
- Only parties that lead themselves were measured. Not a player who steers, nor potions or camp kits.
- The new class skills and the slide were not in the game measured here.
- "The two zones by the wall" was tried in a copy of the game, not with that branch's own "Halfway".
- To play these trips again: `node --no-warnings scripts/mistdanger.js` (options at its top).
