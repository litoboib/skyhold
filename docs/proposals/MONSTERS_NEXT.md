# The next big step: monsters

Status: **a proposal, 24 December 2026. Nothing here is built** (a rough trial of one trick exists for
developers only, see section 4). The decisions for you are in section 5.

It follows [FIGHTS_NEXT.md](FIGHTS_NEXT.md). "Built" means the goblin town step: chants you can break, red
circles worth leaving, the powder goblin, and Rest.

## The short version

- **There are 63 kinds of monster, but only a handful of behaviors.** Of the 51 that are not bosses, 32
  just walk up and hit. Many look exactly alike too: four different orcs share one figure in one color.
- **The plan: one trick for each family, no two alike**, each with a sign you see and hear first, and one
  clear answer. After ten levels of wolves you know wolves; skeletons then ask something new.
- **Every trick here can be made with the figures we have.** New art would make them prettier, not possible.
- **First step, about a week:** the howl of the wolves in the Mist, a **Gather** button to answer it, and a
  goblin Warchief who fights in two parts.

---

## 1. What is there today

**How the numbers were made.** They come from the game's own tables and rules, with no battles fought.
"Blows to fell" counts plain blows of an average 1★ Assassin (critical hits included).
"One hit" is an ordinary hit on a fresh 1★ tank and healer; for a boss it is its red
circle on the one it aimed at. One hit in five of the others is double. A tank has about 125 health, a healer 75.

**To compare families fairly, all are shown as if they stood on level 1.** Goblins are shown as in the goblin town, and the woods and ice as in the
middle of the Mist. The others have the numbers of the stone halls, where all monsters are about 1.7 times as tough and hit
1.3 times as hard. Each level down makes every
monster 10% stronger, so on level 11 health is about 2.6 times what is written, and on level 91 thousands of times.
In the Mist, monsters have 0.65 times these numbers near the wall and up to 2.2 times the health and 1.9 times the attack at the far end.

**The four hurts:** bleeding (4 seconds) and poison (8 seconds) take health each second. Chill makes a champion attack
30% slower for 4 seconds. Weakness makes their hits 25% weaker for 6 seconds. Each comes by chance, so there is nothing to learn.

**Most single hits do almost nothing at first.** Armor is taken off every hit, and a level 1 monster's attack is hardly
more than a fresh champion's armor. So danger comes from many monsters at once, and a trick must hit several times harder than a normal blow to be
noticed at all. The strengths in section 2 are first guesses and will be tuned to that.

**The red circle** is the one thing all share: every boss uses it, and one monster in nine, once.

### Goblins: Goblin town (level 1), levels 2 to 10

Two tricks since today: the shaman's chant and the powder goblin's run. The goblin and the archer are the same figure in the same color, and the archer carries no bow. The kobold (red-brown, smaller), hobgoblin (yellow-brown, bigger) and knight (gray, bigger still) are that figure too.

| Kind                       | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also                      |
| -------------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------------------------- |
| Goblin                     | 40%        | 108    | 5             | 1 / 2                    | 70    | 10      |                           |
| Kobold                     | 13%        | 65     | 3             | 1 / 1                    | 81    | 20      |                           |
| Goblin archer              | 13%        | 76     | 4             | 1 / 1                    | 70    | 10      | shoots                    |
| Goblin shaman              | 13%        | 81     | 4             | 1 / 2                    | 70    | 10      | shoots, chill 10%, chants |
| Powder goblin              | 7%         | 76     | 4             | 1 / 2                    | 74    | 10      | runs with a keg           |
| Hobgoblin                  | 7%         | 151    | 7             | 1 / 2                    | 70    | 5       |                           |
| Goblin knight              | 7%         | 216    | 11            | 1 / 3                    | 60    | 0       |                           |
| **Goblin warchief** (boss) |            | 1296   | 59            | 3 / 5                    | 70    | 5       |                           |

### Thornbound: The Mist, the woods

The hound comes fast, the wisp stays back. The guard is just slow. Chance decides the bleeding, so there is nothing to answer.

| Kind                 | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also               |
| -------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------------------ |
| Briar hound          | 50%        | 84     | 4             | 1 / 1                    | 98    | 15      | bleed 10%          |
| Moss guard           | 33%        | 134    | 7             | 1 / 2                    | 55    | 3       |                    |
| Mire wisp            | 17%        | 71     | 4             | 1 / 1                    | 70    | 8       | shoots, poison 25% |
| **Thornhart** (boss) |            | 946    | 43            | 2 / 4                    | 78    | 8       | bleed 35%          |

### Frostborn: The Mist, the ice

The same three parts as the woods: fast wolf, slow guard, shooter. The rime wolf is the briar hound's cousin: gray, with a mane, where the hound has thorns. Chill makes you attack 30% slower for 4 seconds.

| Kind                      | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also              |
| ------------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ----------------- |
| Rime wolf                 | 50%        | 91     | 5             | 1 / 2                    | 106   | 17      |                   |
| Glacier sentry            | 33%        | 143    | 7             | 1 / 2                    | 60    | 3       | chill 18%         |
| Sleet witch               | 17%        | 77     | 4             | 1 / 1                    | 72    | 10      | shoots, chill 30% |
| **Skeld the Pale** (boss) |            | 1140   | 52            | 3 / 5                    | 62    | 10      | chill 35%         |

### Wolves: Levels 11 to 20

The fastest family. All are one box-built wolf in five shades, and all the same size.

| Kind                  | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also      |
| --------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | --------- |
| Wolf                  | 55%        | 144    | 7             | 2 / 4                    | 105   | 20      |           |
| Jackal                | 18%        | 86     | 4             | 1 / 2                    | 121   | 25      |           |
| Dire wolf             | 18%        | 216    | 10            | 3 / 5                    | 105   | 15      | bleed 30% |
| Worg                  | 9%         | 173    | 8             | 2 / 4                    | 105   | 15      |           |
| **Alpha wolf** (boss) |            | 1728   | 79            | 7 / 9                    | 105   | 20      |           |

### Skeletons: Levels 21 to 30

Skeleton, archer and ghoul look exactly alike. The zombie has its own skin, and the knight is only a little bigger.

| Kind                 | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also       |
| -------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ---------- |
| Skeleton             | 50%        | 207    | 10            | 1 / 3                    | 55    | 5       |            |
| Skeleton archer      | 17%        | 145    | 7             | 1 / 2                    | 55    | 5       | shoots     |
| Zombie               | 17%        | 331    | 15            | 1 / 2                    | 39    | 0       |            |
| Ghoul                | 8%         | 186    | 9             | 2 / 4                    | 69    | 15      | poison 30% |
| Skeleton knight      | 8%         | 414    | 21            | 2 / 4                    | 55    | 0       |            |
| **Bone lord** (boss) |            | 2484   | 113           | 5 / 7                    | 55    | 5       |            |

### Orcs: Levels 31 to 40

Orc, archer, berserker and shaman look exactly alike, though the berserker hurts more than twice as much. Only the ogre stands out.

| Kind                     | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also   |
| ------------------------ | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------ |
| Orc                      | 55%        | 234    | 11            | 2 / 4                    | 65    | 5       |        |
| Orc archer               | 18%        | 176    | 8             | 1 / 3                    | 65    | 5       | shoots |
| Orc berserker            | 9%         | 257    | 12            | 4 / 6                    | 75    | 10      |        |
| Orc shaman               | 9%         | 152    | 7             | 2 / 4                    | 65    | 5       | shoots |
| Ogre                     | 9%         | 515    | 24            | 5 / 7                    | 52    | 0       |        |
| **Orc chieftain** (boss) |            | 2808   | 127           | 7 / 9                    | 65    | 5       |        |

### Wraiths: Levels 41 to 50

All four look exactly alike. Arrows and spells often miss: a champion's shot lands about 65 times in 100, and only 55 on a shadow.

| Kind                    | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also                |
| ----------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------------------- |
| Wraith                  | 55%        | 162    | 8             | 2 / 4                    | 85    | 25      |                     |
| Shadow                  | 18%        | 97     | 5             | 2 / 4                    | 111   | 35      |                     |
| Specter                 | 18%        | 113    | 6             | 3 / 5                    | 102   | 25      | chill 30%           |
| Banshee                 | 9%         | 113    | 6             | 2 / 4                    | 85    | 25      | shoots weakness 25% |
| **Wraith queen** (boss) |            | 1944   | 88            | 8 / 10                   | 85    | 20      |                     |

### Trolls: Levels 51 to 60

Troll, cave troll and shaman look exactly alike. The ettin has "two heads" in its text, and one on the screen.

| Kind                  | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also                |
| --------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------------------- |
| Troll                 | 56%        | 288    | 14            | 2 / 4                    | 60    | 0       |                     |
| Cave troll            | 22%        | 374    | 18            | 2 / 4                    | 54    | 0       |                     |
| Troll shaman          | 11%        | 202    | 10            | 2 / 4                    | 60    | 5       | shoots weakness 30% |
| Ettin                 | 11%        | 576    | 27            | 5 / 7                    | 60    | 0       |                     |
| **Troll king** (boss) |            | 3456   | 157           | 8 / 10                   | 60    | 0       |                     |

### Gnolls: Levels 61 to 70

Gnoll, archer and fang look exactly alike. The hyena has the wolves' body, but a high shoulder and spots of its own.

| Kind                     | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also   |
| ------------------------ | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------ |
| Gnoll                    | 50%        | 180    | 9             | 2 / 4                    | 80    | 15      |        |
| Gnoll archer             | 20%        | 126    | 6             | 1 / 3                    | 80    | 15      | shoots |
| Hyena                    | 20%        | 126    | 6             | 1 / 3                    | 104   | 25      |        |
| Gnoll fang               | 10%        | 234    | 11            | 4 / 6                    | 80    | 15      |        |
| **Gnoll warlord** (boss) |            | 2160   | 98            | 8 / 10                   | 80    | 15      |        |

### Lizardfolk: Levels 71 to 80

All four look exactly alike, and are the skeletons' figure tinted green.

| Kind                   | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also               |
| ---------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------------------ |
| Lizardfolk             | 56%        | 216    | 10            | 2 / 4                    | 70    | 15      |                    |
| Lizard hunter          | 22%        | 162    | 8             | 1 / 3                    | 70    | 20      | shoots, poison 25% |
| Lizard shaman          | 11%        | 151    | 7             | 2 / 4                    | 70    | 15      | shoots             |
| Lizard brute           | 11%        | 389    | 18            | 3 / 5                    | 70    | 5       |                    |
| **Lizard king** (boss) |            | 2592   | 118           | 7 / 9                    | 70    | 15      |                    |

### Golems: Levels 81 to 90

All four look exactly alike. The slowest family, with the most health: a long wait rather than a danger.

| Kind                     | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also |
| ------------------------ | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ---- |
| Clay golem               | 44%        | 360    | 17            | 3 / 5                    | 50    | 0       |      |
| Animated armor           | 22%        | 288    | 14            | 3 / 5                    | 70    | 0       |      |
| Stone golem              | 22%        | 504    | 24            | 3 / 5                    | 50    | 0       |      |
| Iron golem               | 11%        | 648    | 31            | 4 / 6                    | 50    | 0       |      |
| **Ancient golem** (boss) |            | 4320   | 196           | 8 / 10                   | 50    | 0       |      |

### Demons: Levels 91 and deeper

The hardest hitters. The imp has a figure of its own, the hellhound has the wolves' body in dark red, with spikes.

| Kind                  | How common | Health | Blows to fell | One hit on tank / healer | Speed | Agility | Also   |
| --------------------- | ---------- | ------ | ------------- | ------------------------ | ----- | ------- | ------ |
| Demon                 | 40%        | 234    | 11            | 3 / 5                    | 85    | 10      |        |
| Imp                   | 30%        | 117    | 6             | 2 / 4                    | 102   | 30      | shoots |
| Hellhound             | 20%        | 211    | 10            | 4 / 6                    | 111   | 20      |        |
| Pit brute             | 10%        | 468    | 22            | 6 / 8                    | 85    | 0       |        |
| **Demon lord** (boss) |            | 2808   | 127           | 9 / 11                   | 85    | 10      |        |

### The same monster in the same clothes

In the 3D view these cannot be told apart, except by tapping them for their card:

- goblin and goblin archer
- skeleton, skeleton archer and ghoul
- orc, orc archer, orc berserker and orc shaman
- wraith, shadow, specter and banshee
- troll, cave troll and troll shaman
- gnoll, gnoll archer and gnoll fang
- lizardfolk, lizard hunter, lizard shaman and lizard brute
- clay golem, animated armor, stone golem and iron golem

That is 27 kinds in 8 looks. **It matters for this plan:** you cannot answer a trick if you cannot see who is about to do
it. Giving each kind its own size and tint, as goblins have, is small work in the tables and comes first for
each family. (Their tables even hold a color for some; only the flat map uses it.)

### Where a new party dies in the Mist

Measured with `npm run balance:mist`: single fights, 60 of each kind in each land, against the Mist's real packs. The party is
rested and at full health, led by the test player who looks out. A real trip is harder: this leaves out tiredness, hunger and
one fight after another. Small gaps (under about 15 points) can be luck.

**Fights won, woods / ice:**

| Who goes                                          | Zones 1, 2 | Zone 3    | Zone 4   | The boss |
| ------------------------------------------------- | ---------- | --------- | -------- | -------- |
| A new town's own three (hero 2★, others 1★ to 3★) | 100%       | 100%      | 100%     | 95 / 90% |
| Three 2★ with an Assassin                         | 100%       | 100 / 98% | 95 / 92% | 88 / 67% |
| Three 1★ with a Mage                              | 100%       | 95 / 92%  | 92 / 57% | 62 / 15% |
| Three 1★ with an Assassin                         | 100%       | 92 / 88%  | 48 / 30% | 20 / 8%  |
| 1★ tank, Assassin and Mage, no healer             | 100%       | 95 / 83%  | 73 / 35% | 27 / 3%  |

- **A new player's own party hardly dies in a fair fight.** It loses about one champion in every 8 fights in the deepest ice, and one in
  every 2 against Skeld. Near the wall nothing is dangerous, not even an ambush, by day or by night.
- **Three plain 1★ champions are safe for half the map.** They start to lose in zone 3, and in zone 4 a party
  with an Assassin loses six fights in ten.
- **The boss comes to you.** He walks a long round in front of his lair, right through zones 3 and 4. He joins 7 of 10 fights picked with an ordinary
  pack in zone 4, and a third of those in zone 3. Noise also wakes the neighbors: a pack is about 3 monsters, but far more are awake
  before the end.
- **Wolves and hounds do half the killing**, as they are half of all monsters. The tank falls most often. That speaks for the
  howl as the first trick.
- **The best third champion** at 1★ is the Mage, then Necromancer and Archer. With an Enhancer or Saboteur they win
  least often: when the tank falls, nobody is left who can finish the fight.
- **The ice is harder than the woods**, most of all its boss.

**What the goblin town's new tricks changed out there: very little.** Nobody chants or carries a keg in the Mist. What
reached it are the harder red circles, companions who step out of them, Shield Bash, and since today the dash:

| All fights of the party, won (deaths per fight) | Before     | With the tricks | With the dash too |
| ----------------------------------------------- | ---------- | --------------- | ----------------- |
| A new town's own three                          | 97% (0.12) | 98% (0.09)      | 99% (0.06)        |
| Three 2★ with an Assassin                       | 94% (0.21) | 93% (0.24)      | 94% (0.20)        |
| Three 1★ with an Assassin                       | 75% (0.82) | 72% (0.89)      | 74% (0.80)        |
| 1★ with no healer                               | 76% (0.79) | 75% (0.81)      | 75% (0.81)        |

- **Bosses now punish those who do not look.** Against them, your own three win 95% if the player looks out and 77% if not.
  Before, it was 87% and 83%.
- **Why looking out cost 1★ parties fights in zone 4 (22% won, against 38% standing still): two faults, both fixed.** The same
  400 fights were played both ways. In the game: when the leader stepped out of a circle, everyone else dropped their target and
  marched off to new places. Now a step to the side (up to `DELVE.aside`, about one and a half times a captain's circle) is the leader's alone, and the others
  fight on. In the test player: it always walked straight out, circle after circle, drifting among sleeping packs and waking about
  three monsters more. It now steps to the side nearest where the fight began, as a person would. Together, looking out now costs
  nothing there: 39% against 38%. (The table just above was measured before this.)
- **The goblin town stays as hard as it was:** 625 of 800 battles won, 622 before.

**The boss's round, for you to decide.** Every 40 seconds he walks out as far as zone 3 and back. `TRIP.round` in `js/dungeons.js`
can shorten that. It is not switched on: today's round is 1. Each figure is 120 fights, woods and ice together, player looking out:

| Fights won (deaths per fight)          | Today (1)   | Half the round (0.5) | He stays at his lair (0) |
| -------------------------------------- | ----------- | -------------------- | ------------------------ |
| **Pack fights he walked into:** zone 3 | 33%         | 9%                   | 2%                       |
| zone 4                                 | 70%         | 65%                  | 53%                      |
| **Zone 4 pack:** 1★ with an Assassin   | 39% (1.90)  | 44% (1.76)           | 47% (1.67)               |
| 1★ with a Mage                         | 74% (0.97)  | 74% (0.90)           | 79% (0.83)               |
| 2★ with an Assassin                    | 94% (0.31)  | 96% (0.20)           | 98% (0.10)               |
| A new town's own three                 | 100% (0.08) | 98% (0.09)           | 99% (0.07)               |
| **The boss himself:** 1★, Assassin     | 14% (2.68)  | 22% (2.49)           | 25% (2.40)               |
| 1★ with a Mage                         | 38% (2.03)  | 45% (1.94)           | 52% (1.79)               |
| 2★ with an Assassin                    | 78% (0.89)  | 90% (0.50)           | 94% (0.42)               |
| A new town's own three                 | 92% (0.42)  | 95% (0.27)           | 98% (0.32)               |

- **Half the round** gives zone 3 back to its own packs. Zone 4 hardly changes: its packs live so near his lair that he often comes
  even without a round.
- **It makes the Mist easier**, above all the boss himself. It also takes away much of what looking out is worth against him: a careless new town's
  three wins 76% today, and 98% with either shorter round.
- **My advice:** keep today's round, or take half if you want zone 3 to be safe from him. Staying at his lair makes him too easy. To
  measure it yourself: `npm run balance:mist -- 60 own two --round=0.5`.

**For the plan:** a trick in the Mist must be answered by standing together or striking, not by running about, and must not make zones 3
and 4 harder for 1★ parties.

---

## 2. One trick for each family

Each works the same way: **a sign, about two seconds to act, one answer.** Companions you do not lead answer too, a
little late, as with red circles. Nothing here heals another monster, and nothing needs reading: a color, a
shape and a sound carry it.

| Family     | The trick                                    | Your answer                       | Who shines              |
| ---------- | -------------------------------------------- | --------------------------------- | ----------------------- |
| Goblins    | Mischief: chant and powder keg (built)       | Break it, lead it into friends    | Tank                    |
| Wolf-kind  | Howl, then leap on whoever stands alone      | **Gather**                        | Tank, whoever leads     |
| Thornbound | Thorns grow where one falls                  | Fight somewhere else              | Archer                  |
| Frostborn  | A cold snap freezes whoever stands still     | Keep moving                       | Assassin, Brawler       |
| Skeletons  | Fall to bones, and rise once more            | Strike the pile                   | Necromancer             |
| Orcs       | Go into a rage at half health                | Finish one before the next        | Assassin                |
| Wraiths    | Fade, so that blades and arrows pass through | Turn to a solid one, or use magic | Mage                    |
| Trolls     | A wide swing that throws everyone in front   | Stand behind them                 | Tank                    |
| Gnolls     | Snatch crystals and run                      | Chase, or let it go               | Archer                  |
| Lizardfolk | Sink into the ground and come up behind      | Step off the ripples              | Mage with an aimed area |
| Golems     | A stone shell that only heavy blows crack    | Save your best for the crack      | Brawler                 |
| Demons     | Mark one champion, who bursts                | **Take them away** from friends   | Enhancer, healer        |

Wolves teach you to stand together, and demons, at the very bottom, to stand apart.

### Goblins: mischief (built)

What is left of the goblin tricks is in FIGHTS_NEXT.md, section 4: the knight's shield, the kobold's
snare and the archers' red line. They come one at a time, after the first step here.

### Wolf-kind: the howl

Briar hounds, rime wolves, wolves, jackals, dire wolves and worgs. It belongs to the shape: **anything that looks like a wolf
howls**, so you meet it in the Mist first and know it on level 11.

- **You see and hear:** one stops, lifts its head and howls for 2 seconds. A pale line runs from each wolf near it to
  one champion: whoever stands furthest from their friends. A paw mark hangs over them.
- **You answer:** tap Gather, or walk that champion to a friend. With a friend beside them when the howl ends, the
  wolves break off, and those already close stand confused for 1.5 seconds.
- **Who shines:** the leader who keeps the party tight. A tank next to the marked one is enough.
- **If ignored:** up to three wolves leap together, each with 4 times its normal attack: about 40% of a fresh healer's
  health in the middle of the woods.
- **Hyenas and hellhounds** look like wolves too, but fight with gnolls and demons and do not howl (decision 5).

### Thornbound: thorns where they fall

- **You see and hear:** a slain guard or wisp leaves a green seed that pulses and creaks for 2 seconds. Then
  thorns cover a patch the size of a red circle, for 8 seconds.
- **You answer:** move the fight off that spot. Monsters are scratched too, so standing just behind the thorns is
  clever.
- **Who shines:** an Archer, who kills them out where nobody stands.
- **If ignored:** whoever stays in the patch bleeds, as from a hound's bite.

### Frostborn: the cold snap

- **You see and hear:** a sleet witch raises her arms, wind rises, and a white bar fills for 3 seconds. Frost creeps over the
  ground around her.
- **You answer:** when the bar is full, be moving. A small sway of the stick is enough. Or break her cast, as with
  a chant.
- **Who shines:** Assassins and Brawlers, always on the move, and any skill that breaks.
- **If ignored:** those standing still are frozen for 2 seconds: no attack, no skill. Nothing is lost if nobody is near.

### Skeletons: up again

- **You see and hear:** a slain skeleton falls into a pile of bones that rattles, louder and louder, for 4 seconds.
- **You answer:** hit the pile once. Any blow scatters it, and one Sweeping Slash clears several.
- **Who shines:** the Necromancer, who may raise a pile as their own.
- **If ignored:** it stands up with 40% of its health, once only.
- It is not healing: the monster has fallen and gets up. But it is close to your rule, so it is decision 6.

### Orcs: rage

- **You see and hear:** at half health an orc roars, turns red and steams.
- **You answer:** tap one orc so that everyone finishes it, before hurting the next.
- **Who shines:** the Assassin, and later their Finish skill.
- **If ignored:** a raging orc attacks 40% faster until it falls. Four half-dead orcs are worse than four fresh ones,
  so a big fire spell on all of them is a gamble here.

### Wraiths: not quite here

- **You see and hear:** a wraith whispers and turns almost clear for 4 seconds, a different one each time.
- **You answer:** turn everyone to a solid one with a tap, or use spells, which hit it as usual.
- **Who shines:** Mages and Necromancers.
- **If ignored:** blades and arrows do a quarter of their harm to a faded one. You lose time, not lives.

### Trolls: the wide swing

- **You see and hear:** a troll draws its arm back with a groan. A red half circle, like your own Sweeping Slash, fills
  in front of it for 1.5 seconds.
- **You answer:** get behind it, or lead the tank so that it faces away from the others.
- **Who shines:** a tank who turns it, and an Assassin already behind it.
- **If ignored:** twice a normal hit, and everyone in front is thrown back, perhaps into the next sleeping pack.

### Gnolls: thieves

- **You see and hear:** a laugh. One gnoll grabs some of the crystals the chests gave you, and runs with a bright sack on its back.
- **You answer:** choose. Chase it, or finish the fight and let it go.
- **Who shines:** the Archer, and later their Pinning Arrow.
- **If ignored:** after 10 seconds it is gone with a few of **that battle's** crystals. It never touches your town,
  your gear or your bags.

### Lizardfolk: under the water

- **You see and hear:** one sinks into a dark puddle. Ripples slide across the floor toward your back row, bubbling.
- **You answer:** step off the ripples as they stop. An area skill on them throws the lizard out, dazed.
- **Who shines:** a Mage, once skills can be aimed with the thumb.
- **If ignored:** it comes up beside your healer with a hit worth two. (This is the Burrower of FIGHTS_NEXT.md, without its new
  model.)

### Golems: stone shell

- **You see and hear:** gray plates close with a clank. Blows ring and do little.
- **You answer:** hold your best skills. Shield Bash and heavy skills crack the shell, three to break it. Then it stands open for 5 seconds.
- **Who shines:** the Brawler and the tank.
- **If ignored:** 70% less harm while the shell is closed. A long fight, and an empty mana bar.
- It works like Stagger (FIGHTS_NEXT.md, G), so the two are built together.

### Demons: the mark

- **You see and hear:** an imp points and cackles. A burning sign hangs over one champion, counting down 4 seconds.
- **You answer:** the opposite of wolves. Lead the marked one away from friends, and if you dare, into the demons.
- **Who shines:** an Enhancer's Ward or a healer's Shield Bubble on the marked one.
- **If ignored:** it bursts for twice a normal hit on everybody close, demons too. The marked one takes only one hit's worth.

### What needs new art, and what art would add

**None of the twelve needs a new model or picture.** They use tints, rings, marks and simple shapes made in code, like
the powder goblin's keg.

What new art would add, for later (by your rule, I will remind you of the art and speed check first):

| Art                                                         | What it adds                                           |
| ----------------------------------------------------------- | ------------------------------------------------------ |
| A howl and a leap for the wolves                            | The new wolves look right, but cannot howl or leap yet |
| Weapons in hands: bow, axe, club, shield                    | You see who shoots and who swings                      |
| Bodies of their own for orcs, trolls, golems and lizardfolk | Today they are human figures, tinted                   |
| Movements: rage, big swing, falling to bones, sinking       | The sign is read from the body, not from a ring        |
| Bosses of their own                                         | See section 3                                          |

---

## 3. Leaders and bosses

Today all 12 bosses fight the same way: a red circle, again and again.

**One plan for all of them, in two parts:**

1. **From full health:** the red circle, and the family's trick, bigger.
2. **At half health** the boss roars, everyone is pushed back a step, and a **big cast** begins, again every 20
   seconds. Its bar takes 4 seconds to fill. Break it, and the boss drops to its knees for 3 seconds.

The roar is the same for every boss, so you always know the second part has begun. A boss is never dazed by Shield Bash, only broken.

| Boss          | Where              | Second move                                                    | The big cast to break                                        |
| ------------- | ------------------ | -------------------------------------------------------------- | ------------------------------------------------------------ |
| **Warchief**  | Goblin town, 5, 10 | Charges in a line. Into a house, and he is dazed for 3 seconds | **War horn:** wakes the nearest sleeping goblins             |
| **Thornhart** | The Mist, woods    | Charges, and thorns grow along his path                        | **Call of the grove:** thorns all round, one gap to leave by |
| **Skeld**     | The Mist, ice      | Breathes frost in a wide half circle                           | **Long winter:** a cold snap over the whole field            |
| Alpha wolf    | 15, 20             | Howls, and the whole pack leaps                                | **Blood moon:** the pack moves and bites faster              |
| Bone lord     | 25, 30             | A line of bone spikes                                          | **Rise:** all bones on the floor get up at once              |
| Orc chieftain | 35, 40             | Calls out one champion; the two fight, and others do half harm | **War cry:** every orc goes into a rage                      |
| Wraith queen  | 45, 50             | Splits in three. Only one casts a shadow                       | **Wail:** nobody can use skills for 5 seconds                |
| Troll king    | 55, 60             | Stamps: a ring runs outward, with gaps to stand in             | **Avalanche:** rocks fall in ten circles                     |
| Gnoll warlord | 65, 70             | Hides behind his pack until three have fallen                  | **The hunt:** every gnoll goes for your weakest              |
| Lizard king   | 75, 80             | Dives, and comes up under someone                              | **Flood:** water everywhere but on three dry spots           |
| Ancient golem | 85, 90             | A heavy shell. Its back is the weak side                       | **Collapse:** pillars fall in lines                          |
| Demon lord    | 95, 100            | Marks two champions, who must part                             | **Doom:** everyone is marked                                 |

**What if nobody can break casts?** Every tank has Shield Bash. If your tank has fallen, each cast can also be survived by
its answer: leave the circles, stand in the gap, gather. Breaking is the easy way, never the only one.

**Captains** (one monster in nine) are leaders too. They get a small crown and use their family's trick
first, so that you learn it from one before a whole pack does it.

**Bosses need no new model** for any of this. Pictures would help most with the Warchief, whom everybody meets.

---

## 4. The order to build it in

Smallest first. Each step can be played before the next begins.

| Step  | What                                                                             | Size         |
| ----- | -------------------------------------------------------------------------------- | ------------ |
| **1** | **Gather, the wolves' howl in the Mist, and the Warchief in two parts**          | About a week |
| 2     | Thornbound thorns and the Frostborn cold snap; Thornhart and Skeld in two parts  | About a week |
| 3     | The other goblins: knight, kobold, archers. Captains lead with the trick         | About a week |
| 4     | Every kind its own size and tint. Skeletons and orcs, with their bosses          | About a week |
| 5     | Wolves on level 11 (the howl is there already) and the Alpha. Wraiths and trolls | Two weeks    |
| 6     | Golems together with Stagger. Lizardfolk after thumb aiming                      | Two weeks    |
| 7     | Gnolls and demons                                                                | Two weeks    |

Steps 1 to 3 stay in the goblin town and the Mist. **From step 4 on, deeper levels must be tested**, which
you have ruled out for now (decision 4).

### Step 1 in detail

1. **Gather.** One button. Everyone runs to the leader and fights close to them for 5 seconds, then again after 12.
   It also saves a chased healer in any fight.
2. **The howl.** Briar hounds and rime wolves, as in section 2. A pack howls at most once every 15 seconds, and only with at least two
   wolves awake.
3. **The Warchief.** His charge (stand before a house, then step aside) and his war horn. The horn wakes goblins
   who are there already; it never makes new ones.

**Difficulty stays the same**, as in the last step: whatever a trick adds, a little health or attack on the same monster pays for.

### How it is measured

- **The same test players.** `npm run balance` has one who looks out and one who does not. Both learn Gather;
  only the first uses it for the howl, breaks the horn and leaves the charge.
- **Goblin town:** the party that plays itself must win about as often as now (507 of 1,000 at 1★).
- **The Mist has its own report now:** `npm run balance:mist`, single fights as a party meets them. Today's numbers
  are at the end of section 1, written down before anything changes.
- **The aim:** the player who looks out loses clearly less health, and wins the goblin town at least
  10 points more often. Looking out is worth 11 points today.
- **A trip left to itself** must come home as often as now.
- **You play it.** Whether a howl is exciting or annoying no report can say.

### The rough trial of the howl

It is in the developer panel only ("Trial: wolves howl" and "Trial: gather"). Players can never reach it, and the
built game does not contain it. It moves no numbers of the real game.

The wolves stop, glow and howl. Pale lines run to whoever stands alone:

![The wolves howl at the champion on the right](../looks/howl-warning.jpg)

Nobody moved, and they leap:

![Three wolves on the champion who stood alone](../looks/howl-leap.jpg)

Gather was tapped, and they stand confused:

![The party close together, the wolves dazed](../looks/howl-saved.jpg)

**What the trial taught:**

- **Two seconds is enough** to cross a third of the screen and be safe, if you tap early.
- **A leap at 1.5 times a normal hit took 1 health.** Armor swallowed it. It needs about 4 times.
- **The wolf does not lift its head yet.** The lines and the glow carry the sign. The new wolves are made in code, so a howl can be too.
- **The signs crowd each other** when wolves stand among the party: three bars over three wolves are too many. One bar, on the wolf that howls first, will do.
- Shield Bash also stops a howling wolf, as it is a cast like any other. That seems right for a tank who is close.

---

## 5. Decisions for you

Answer with the number and a few words. My pick is in bold.

1. One trick for each family, as in section 2? **Yes** / change some
2. The first step: Gather, the howl in the Mist and the Warchief? **Yes** / something else first
3. Where does the Gather button go? **In the bar at the bottom, where Dodge was** / beside the skills
4. When may deeper levels be tested, so that steps 4 to 7 can be built? **After step 3** / now / later
5. Do hyenas and hellhounds howl too, since they look like wolves? **No, gnolls and demons keep their own trick** / yes
6. May a skeleton get up again once? You said no monster heals another; this one raises itself. **Yes, once** / no
7. May a gnoll run off with some of that battle's crystals? **Yes, a few, never anything you own already** / no
8. Bosses in two parts, with a roar at half health? **Yes, all twelve the same way** / each different
9. May the Warchief's horn wake sleeping goblins? **Yes, the nearest pack** / no, only strengthen those awake
10. Goblin town and Mist difficulty after step 1: **the same** / harder / easier
11. Every kind its own size and tint before it gets a trick? **Yes** / wait for real models
12. New art first for the Warchief, when there is art again, now that the wolves are done? **Yes** / other
