# What kills a party in the Mist

Status: **measured, 24 December 2026, and again on 25 December** with the new class skills and the real
"how far out" ("Measured again", below). Two faults are put right, and
new and weak parties now start "Halfway". The rest waits for your answers to the last two questions.

"4★ + two 1★" is a party right after the new opening: the main character you chose and two companions.
Nobody steers, and they carry no camp kits and no potions.

## In five lines

1. **The first numbers were wrong.** The Assassin and the tank do not fall in 15 trips of 24. The tool
   that said so made the party march on while it meant to rest. No player's party ever does that.
2. **Mostly the companions die.** In about one trip in three a 1★ companion fell. The main character
   fell in 4 trips of 330, and those were the only ones nobody came home from: rare, but it happens (3
   of the 4 with the new class skills).
3. **They die by waking several packs at once,** far out: 95 of the 102 dead fell in a fight with two or
   more packs, 91 in the two far zones, 45 with a boss in the fight.
4. **Most fights that killed began in good health:** 88 of the 102. Resting more does not help. Not
   going so far does.
5. **The healer matters most, not the Assassin.** With a healer along, 18 of 64 Assassin companions fell and
   10 of 48 Mages: close enough to be luck. Without a healer, about half of the Assassins and tanks fell.
   (Lines 3 to 5: the 240 trips of 24 December.)

## Who should go along

4★ + two 1★, 16 trips each, before the new class skills:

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
was put right.) With the new class skills, in 90 trips: 49 of 66 with a healer, 15 of 24 without. The
healer still helps, but perhaps less than it did; 24 trips are too few to say.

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

None of these was in the game measured here (24 December, before the new class skills). Rows with the
same number of trips used the same dice.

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

## Measured again: the new class skills and the real "how far out"

25 December, same parties, same dice. "Careful" is a player who never picks an answer the card marks as
dangerous and walks on instead; "greedy" always goes for the prize.

| Party       | How far out | When they ask | Trips | Everybody home | Some fell | Nobody home | Crystals a trip |
| ----------- | ----------- | ------------- | ----- | -------------- | --------- | ----------- | --------------- |
| 4★ + two 1★ | Far         | No finds yet  | 90    | 64             | 23        | 3           | 3,700           |
|             | **Halfway** | Careful       | 90    | 83             | 7         | 0           | 1,990           |
|             | Halfway     | Greedy        | 90    | 83             | 6         | 1           | 2,610           |
|             | Near        | Careful       | 90    | 89             | 1         | 0           | 1,000           |
|             | Near        | Greedy        | 90    | 89             | 1         | 0           | 1,430           |
|             | Far         | Careful       | 90    | 63             | 24        | 3           | 3,920           |
| Three 1★    | Far         | No finds yet  | 40    | 15             | 1         | 24          | 1,360           |
|             | **Halfway** | Careful       | 40    | 28             | 3         | 9           | 1,530           |
|             | Halfway     | Greedy        | 40    | 32             | 2         | 6           | 2,230           |
|             | Near        | Careful       | 40    | 40             | 0         | 0           | 910             |
|             | Near        | Greedy        | 40    | 40             | 0         | 0           | 1,400           |
|             | Far         | Careful       | 40    | 13             | 5         | 22          | 1,450           |

- **The first numbers hold.** With the new class skills "Far" gives nearly the same as before (62 of 90
  and 16 of 40 brought everybody home then). What kills them is the same too: 34 of 37 dead fell in a
  fight with two or more packs.
- **The real "Halfway" does what the copy promised** (85 of 90 and 29 of 40 there). The careful player
  also carried home about four strongboxes a trip, each with a piece of gear.
- **Three 1★ without a healer** are in danger even at "Halfway": 2 trips of 10 brought everybody home.
- **"Near the wall" is nearly without danger,** for three 1★ too (40 of 40), and brings the least.
- **A greedy player fares no worse than a careful one, and brings more:** about 600 crystals a trip more
  at "Halfway". The answers the card marks as dangerous cost hardly anybody here. Whether the finds'
  dangers should bite harder is a question for the finds, not asked here.
- **Answering the finds does not make "Far" safer:** the same deaths, with or without a careful player.
- The two "Halfway, careful" rows were played just before the last mend of the finds, which changed when
  a party asks about a sleeping pack. The careful player always walks past one, so it should matter
  little. All other rows are played with it.

## Questions for you

1. **Shall a party stay in the two zones by the wall until you send it further?** **Answered on 25
   December: yes** ("we can always readjust later"), and built (`js/farstart.js`). A first trip, until
   the town has brought one home, and any party of only 1★ start at "Halfway". The guild's page says
   why. The player can still choose "To the far edge": the danger stays, but it is chosen. Every job
   from the notice board lies within "Halfway".
2. **Switch on "stops backing away"?** _My suggestion: yes, once the new class skills are in and the
   fights are measured again._ It is a fault, but every fight shares it.
3. **Shall a party judge a fight by its weakest?** _My suggestion: not now._ It helps little, and costs
   about a tenth of the crystals.

## What we do not know

- A gap of fewer than about 12 trips in 90 can be luck.
- Only parties that lead themselves were measured. Not a player who steers, nor potions or camp kits.
- "Resting sooner", "stops backing away" and "judge by the weakest" were not measured again with the new
  class skills.
- To play these trips again: `node --no-warnings scripts/mistdanger.js` (options at its top).
