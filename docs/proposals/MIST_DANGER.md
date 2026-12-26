# What kills a party in the Mist

Status: **measured, 24 December 2026, and again on 25 December** with the new class skills and the real
"how far out" ("Measured again", below). Two faults are put right, and
new and weak parties now start "Halfway". **Measured a third time on 25 December, after the big merge**
(the natural party AI and the finds: "After the merge", below), with what I would recommend at the end.
The rest waits for your answers to the last two questions.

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

## After the merge: the natural party AI and the finds

The merged game (shooters keep their distance, the tank takes monsters back, parties ask about finds)
against the game just before that batch, with the same dice. Nobody answers when a party asks, and
no number was changed. "Crystals a trip" counts lost trips as nothing.

| Party       | How far out | Game       | Trips | Everybody home | Some fell | Nobody home | Crystals a trip |
| ----------- | ----------- | ---------- | ----- | -------------- | --------- | ----------- | --------------- |
| 4★ + two 1★ | Far         | Before     | 90    | 57             | 32        | 1           | 3,890           |
|             | Far         | **Merged** | 90    | 58             | 32        | 0           | 3,660           |
|             | Halfway     | **Merged** | 90    | 82             | 8         | 0           | 1,810           |
|             | Near        | **Merged** | 90    | 89             | 1         | 0           | 840             |
| Three 1★    | Far         | Before     | 40    | 12             | 6         | 22          | 1,310           |
|             | Far         | **Merged** | 40    | 16             | 5         | 19          | 1,420           |
|             | Halfway     | **Merged** | 40    | 30             | 5         | 5           | 1,460           |
|             | Near        | **Merged** | 40    | 40             | 0         | 0           | 770             |

- **The merge changed little overall.** "Far" is as dangerous as it was, "Halfway" and "Near" as safe.
  Trip by trip the dice fall differently (of the 90 far trips, 23 went better and 20 worse), so the
  sameness is in the sums, not in each trip.
- **Who falls.** Beside a 4★ leader it is still the 1★ Assassin first: 21 of the 40 dead at "Far", and
  all 8 of the dead at "Halfway". The tank dies half as often as before (9 trips of 66, from 17): taking
  monsters back works. Mages and Archers fall a little more often than before (10 from 6), still rarely.
- **With and without a healer, 4★ + two 1★ at "Far".** Without a healer the merge helps: everybody home
  in 11 trips of 24, from 5. With a healer it is a little worse: 47 of 66, from 52. Without a tank it is
  clearly worse: 11 of 24, from 18. In 18 of the 23 deaths in a healer's party the healer stood too far
  off to reach the one who fell (9 of 16 before). Keeping distance has a price.
- **Three 1★ without a healer** (tank, Assassin, Archer) still should not go past "Near": no whole trip
  in 10 at "Far", 3 in 10 at "Halfway", 10 in 10 at "Near". With a healer: 16 of 30, 27 of 30, 30 of 30.
- **To what.** As before: 93 of the 105 dead at "Far" fell in a fight with two or more packs, 54 with a
  boss in it. No one monster stands out.
- **New: waiting for an answer can kill.** A party that asks about a find stands still until it is
  answered. 7 of the 105 dead at "Far" were ambushed while waiting. Nobody answers in these runs, and
  they waited through about a third of the trip. A player who answers soon will see less of it.
- **Single fights** (`npm run balance:mist`, 100 fights each): a party played with care wins more in the
  outer zones than before (three 1★ with an Archer in zone 3: 91% from 79%; with an enhancer 86% from
  55%). A careless player with an Assassin or without a healer wins less (zone 4 with an Assassin: 31%
  from 45%). The bosses are as hard as they were.
- **The game's own trips** (`npm run trips`, 8 trips each, so only a hint): the new town's own three and
  three 2★ each lost one whole trip of 8 at "Far" (none before); three 1★ with an Assassin came home 8
  times of 8 (1 of 8 before); a tank and a healer alone never came home, at "Halfway" neither.
- **No fault showed.** Every trip ended, and every party could be hurt.

### Where the guild's warning is wrong

The warning's own guess beside what happened on the merged game:

| Party       | How far out | The warning said                                  | Somebody died in |
| ----------- | ----------- | ------------------------------------------------- | ---------------- |
| 4★ + two 1★ | Far         | "Safe" for 71 trips of 90 (5%)                    | 34% of those     |
|             | Halfway     | "Safe" for 87 of 90 (4%)                          | 9%               |
|             | Near        | "Safe" for all (2%)                               | 1%               |
| Three 1★    | Far         | "Risky" 23 (38%), "They will likely die" 17 (61%) | 43% and 82%      |
|             | Halfway     | "Risky" for 34 of 40 (30%)                        | 26%              |
|             | Near        | "Risky" for 19 of 40 (23%)                        | none of the 40   |

- **Too mild: a strong leader with weak companions going "Far".** The warning adds the party's health
  and strength together, so a 4★ hides two 1★. It says "Safe" where a companion dies on one trip in
  three. This is the party every player has right after the opening.
- **Too harsh: three 1★ at "Near the wall".** It says "Risky" for half of them, and nobody died.
- Elsewhere it is close enough.

### The warning now looks at the weakest (built, 25 December)

You said: "Teach the warning to look at the weakest champion". It now also reads the weakest
champion's health and defense and how far the strongest stands above them, and it was made again
from 630 new trial trips, two in five of them a party as after the opening (a leader of 3 or 4 stars,
two of 1 star). No fight changed, only what the guild says.

- **A 4★ leader with two 1★ going "Far":** it now says "Risky" for 8 of the 15 parties above, and
  somebody died in 26 of their 48 trips. It still says "Safe" for the other 7 (all with a tank and a
  healer), and somebody died in 6 of their 42. Before, it said "Safe" for nearly all.
- **Three 1★ at "Near the wall":** "Safe" with a healer (nobody died), still "Risky" without one.
- On 180 trial trips it was not made from: somebody died in 6 of 107 it called "Safe", 25 of 52
  "Risky", 15 of 21 "They will likely die".
- **Still too mild for two alone:** a 1★ tank and healer going "Far" are called "Risky" (one in two),
  and never came home in 8 trips.

### A party no longer waits long for an answer (built, 26 December)

You said: "Yes, build the waiting fix" and "Dialogue should cancel until party is done fighting and then
reappear for answer". So now:

- A party that asks about a find waits **2 minutes** (5 before), then takes the careful answer by itself:
  never a dangerous one, and never one that gives away what is theirs. The card says how long is left.
- **A fight puts the question away.** Nothing is chosen or paid meanwhile. When the fight is over the same
  question comes back, with the full 2 minutes. Closing the game in between loses nothing.

The same trips on the game just before this change and with it, nobody answering:

| Party       | How far out | Game        | Trips | Everybody home | Some fell | Nobody home | Champions lost | Crystals a trip |
| ----------- | ----------- | ----------- | ----- | -------------- | --------- | ----------- | -------------- | --------------- |
| 4★ + two 1★ | Far         | Before      | 90    | 67             | 23        | 0           | 31             | 3,570           |
|             | Far         | **With it** | 90    | 65             | 24        | 1           | 35             | 3,960           |
|             | Halfway     | Before      | 90    | 81             | 9         | 0           | 10             | 1,790           |
|             | Halfway     | **With it** | 90    | 82             | 8         | 0           | 9              | 2,140           |
| Three 1★    | Far         | Before      | 40    | 16             | 6         | 18          | 65             | 1,320           |
|             | Far         | **With it** | 40    | 11             | 15        | 14          | 67             | 1,760           |
|             | Halfway     | Before      | 40    | 32             | 6         | 2           | 13             | 1,590           |
|             | Halfway     | **With it** | 40    | 33             | 4         | 3           | 15             | 1,860           |

- **They stand still for half as long:** 10% of a trip to "Far" instead of 22% (50 trips on each side).
- **It makes the trips no safer.** 119 champions were lost before and 126 with it, which is the same
  within luck. Three 1★ going "Far" lost fewer whole parties (14 from 18) but also came home whole less
  often (11 from 16); 40 trips are too few to call either a change.
- **Few die in a fight that began while they waited:** 3 before, 4 with it. I had hoped for fewer; so few
  cannot show a difference either way.
- **They bring home more:** 270 to 440 crystals more a trip, and two or three strongboxes, where a party
  nobody answered brought none. They now do something with what they find, and have more time to walk.

## What I would recommend

Points 1 and 3 are built, as you asked. The rest is for you to decide.

1. **(Built, see above.) Teach the warning to look at the weakest champion,** not only at the party as a whole, and fit it
   again (`npm run odds`, about an hour). It is the one place where the game now tells the player
   something untrue. It changes no fight, only what the guild says.
2. **Leave the fights alone for now.** The merge made nothing worse, "Halfway" keeps new parties alive,
   and a 1★ dying far out when sent there by choice is permadeath doing its work.
3. **(Built, see above.) Decide how long a party may stand waiting for an answer.** Either it is safe while it waits, or
   it goes on by itself after a while, or it stays as it is and the card says that waiting is dangerous.
   _My suggestion: it goes on by itself (the careful answer) after a short while._
4. **Question 2 below ("stops backing away"): still yes,** but it matters less now, since the tank
   takes monsters back by itself. Question 3 ("judge by the weakest" in fights): still not now. The
   warning should do that work, not the fight.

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
- "After the merge" has no rows with a player who answers the finds, and its trips of `npm run trips`
  are few (8 each).
- "Before" in the table of the waiting fix is the game of 26 December, with the three new finds and other
  changes in it, so its rows differ from the "Merged" ones above.
- To play these trips again: `node --no-warnings scripts/mistdanger.js` (options at its top).
