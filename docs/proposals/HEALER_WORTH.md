# Is a healer still worth more than everything else together?

Status: **decided by the owner, 25 December 2026: healers stay as they are.** Nothing in the game changes.

Your rule: a healer must stay worth more than potions, class skills and gear of renewal together. The
parties now fight more cleverly (shooters keep their distance, the tank takes monsters back), so this
was measured again on the game of 25 December 2026 (`3d354b6`).

**The short answer.** In the goblin town, no: the other healing together does more than a healer. On a
long trip into the Mist, on the whole yes, but not by much, and an Archer with a Mage does as well
without a healer.

## What was compared

Every party has a tank. All are first-star champions unless it says otherwise.

- **A healer and nothing else:** tank, healer and one fighter, without any other healing.
- **No healer, everything else:** tank and two fighters. The tank has Second Wind, a Brawler or an
  Assassin has Blood Thirst, everyone wears a ring and a pendant of renewal (power 5), and they carry
  five Regular healing potions between them.
- **Neither**, and **both**, to see what each adds.

## The goblin town

Battles won out of 100, for each party. "Careful player" steps out of red circles and breaks spells;
"by itself" is the party marching on alone.

| With the tank      | Careful: nothing | Careful: everything else | By itself: nothing | By itself: everything else |
| ------------------ | ---------------- | ------------------------ | ------------------ | -------------------------- |
| Healer + Archer    | 95               | 100                      | 73                 | 86                         |
| Healer + Assassin  | 92               | 100                      | 63                 | 92                         |
| Healer + Brawler   | 91               | 100                      | 62                 | 94                         |
| Healer + Mage      | 100              | 100                      | 91                 | 99                         |
| Archer + Mage      | 99               | 100                      | 91                 | 100                        |
| Assassin + Mage    | 96               | 100                      | 72                 | 99                         |
| Brawler + Mage     | 98               | 100                      | 80                 | 98                         |
| Archer + Assassin  | 79               | 98                       | 2                  | 85                         |
| Archer + Brawler   | 87               | 100                      | 5                  | 89                         |
| Assassin + Brawler | 46               | 97                       | 0                  | 60                         |

Averages of these rows:

| The party has                | Careful player | By itself |
| ---------------------------- | -------------- | --------- |
| Neither                      | 84             | 42        |
| A healer and nothing else    | 95             | 72        |
| No healer, everything else   | 99             | 89        |
| A healer and everything else | 100            | 93        |

So a healer helps a lot, but the rest together helps more. A pair with a Mage, with nothing at all, is
already about as safe as a healer party.

## Whole trips into the Mist

Seven days, sent to the far edge, played by themselves with nobody steering or answering. "All home"
means nobody died.

| With the tank     | A healer and nothing else | Both     |
| ----------------- | ------------------------- | -------- |
| Healer + Archer   | 9 of 24                   | 8 of 12  |
| Healer + Assassin | 12 of 24                  | 10 of 12 |
| Healer + Mage     | 18 of 24                  | 12 of 12 |
| **Together**      | **39 of 72 (54%)**        | 30 of 36 |

| With the tank     | No healer, everything else | Neither |
| ----------------- | -------------------------- | ------- |
| Archer + Mage     | 17 of 24                   | 3 of 12 |
| Assassin + Mage   | 9 of 24                    | 1 of 12 |
| Archer + Assassin | 1 of 24                    | 0 of 12 |
| **Together**      | **27 of 72 (38%)**         | 4 of 36 |

- **Champions lost:** 83 of 216 with only a healer, 108 of 216 with everything but a healer.
- **Archer + Mage is the exception:** with everything else it does as well as the best party that has
  only a healer (17 against 18 of 24, and 11 champions lost against 16).
- **Without a Mage, the healer decides it:** 21 of 48 against 1 of 24.
- **Second-star parties** nearly all came home either way: 34 of 36 with only a healer, 33 of 36 with
  everything but one. That is too close to tell them apart.

## How far to trust this

- Luck moves one goblin town row by up to about 10 points. The averages are steadier.
- 24 trips is few: one row can be off by 20 points in 100 or so. The gap of 54% to 38% is probably
  real, but could be smaller or larger.
- "Everything else" is a lot of kit: a new player will not have it for all three champions. The five
  potions are bought again as they are drunk; a healer costs nothing more.
- Not measured here: which part of the kit does the most, trips with a player steering, trips nearer
  the wall, enhancers and sabotagers.

## Question for the owner

Earlier today you said "Healers and mages are worth more than other units", and that nothing should
change. These numbers agree about mages. They do not agree with the rule about healers in the goblin
town.

**Is it enough that the rule holds on long trips into the Mist, or should it hold in the goblin town
too?**

**Answered by the owner, 25 December 2026: "Leave healers as is".**

- **Enough as it is (our advice):** nothing changes. The goblin town is where first stars learn, and a
  new player can win it with whoever they have.
- **It should hold there too:** then the other healing must do less, or a healer more. We would measure a
  few small changes and show you the numbers before anything goes in.

# Monsters that hit harder (1 January 2027)

Status: **decided and built.** The owner asked: "I want to make monsters hit harder making healers
important", with the Guardian's paths left as they are; and chose, 1 January 2027: **"Go with the
armour rule and 15% harder"**, the last row below.

**What was built.** Two numbers in `RAID` (`js/dungeons.js`):

- `through: 0.4`, the armour rule: a champion's armour comes off a monster's blow as before, but at
  least 40% of the blow gets through (the sum is `pastArmor` in `js/combat.js`). What lessens a blow
  (Shield Wall, a ward, a Guardian's path) does so first. It covers **every blow of a monster on a
  champion in a battle**: goblin town, road, Mist, deeper levels and a town's defence. It does not cover
  champions' blows on monsters, wounds armour never lessened (bleeding, a debt of blood), or the opening
  street fight, which sets its own blows and stays exactly as it was.
- `gobAtk: 1.5525` (was 1.35): goblins hit 15% harder in the goblin town, on the road and in the Mist.
  The strength of deeper levels' monsters (`DUNGEON.monAtk`) is unchanged.

Healers' and potions' numbers are untouched. A party that leads itself judges a fight by the same rule.
The guild's warning before a trip was fitted again on 900 new trips (`npm run odds`), and now also looks
at whether the party is whole: a tank, a healer and a third. On 180 other trips somebody died on 6 of the
95 it called safe; the old warning called 114 safe, and somebody died on 12. Three 1-star champions sent
far are now told they will likely die (somebody did on 35 of 40 trips); three of 3 stars, safe (0 of 40).
A 4-star leader with two 1-star companions and no healer is told the same as the first (35 of 40).

**Parties nobody steers feel it most** (`npm run balance`, 180 battles each, luck up to 7 points): they
win the goblin town 48, 54 and 68 times of 100 at 1, 2 and 3 stars, where they won 70, 86 and 90.

**Since mana went** (below; 2 January 2027) they win 96, 99 and 99 of 100: nobody had stopped to let their mana come
back. No player can play that way; it is the computer's own row in the report.

**For a party like the owner's** (level 8, a 4-star tank with 26 armour and 962 health): an average
goblin's blow on the tank goes from 1 to 5, the warchief's from 5 to 14.

What follows is what the owner chose from.

**Why harder blows alone miss.** Armour is taken straight off each blow, and a blow does 1 at least. A
4-star tank of level 8 in a 3-star party has 26 armour; the goblins it meets in the goblin town hit for
12 on average. At 18 they would still do 1. New fighters have 2 armour and 50 to 75 health and feel all
of it. By the tables (not played), an ordinary monster of dungeon level 15 hits for 19 and a 4-star tank
of that level has 23 armour. **The armour rule** tried here: at least 40% of a blow always gets through.

Battles won of 100, dungeon level 1. New party: 1 star, half led carefully and half carelessly, 240
battles each, luck up to 6 points either way. Road: a new tank, healer and Assassin, all alive at its end, careful /
careless player, 40 trips, luck up to 16.

|                      | With healer | Without | The healer's worth | Road     |
| -------------------- | ----------- | ------- | ------------------ | -------- |
| Today                | 88          | 77      | 11                 | 100 / 68 |
| Blows +15%           | 83          | 72      | 11                 | 90 / 25  |
| Blows +30%           | 78          | 56      | 22                 | 70 / 0   |
| Blows +50%           | 73          | 44      | 29                 | 48 / 0   |
| Armour rule          | 82          | 68      | 14                 | 95 / 73  |
| Armour rule and +15% | 78          | 56      | 22                 | 93 / 30  |

- **The party like the owner's and Guardians on a path at 30 and 40 won every time** under all of these,
  with and without a healer (36 battles each): level 1 is beneath them. Path Guardians at 15 won 89 to 100. So level 1 cannot show what a healer is worth to them.
- **Faster blows (+30%) and a stronger warchief (+50%)** gave a healer nothing that luck could not (36
  battles each).
- **Potions.** With five Regular potions in the party the gap nearly closes: under the armour rule and
  +15%, 86 with a healer and 77 without (90 battles each, luck up to 9). Potions drunk go from 0.6 to 1.1
  a battle with a healer, from 1.4 to 2.3 without.
- **The first hour.** The opening street fight sets its own blows and does not change. In the first goblin
  town the new town's own party (a 4-star main character) won 179 or 180 of 180 under every choice, but
  without a healer everybody lived in 28 of 72 instead of 42 (armour rule and +15%); with one, 101 of 108
  instead of 103.
- **Trips into the Mist:** only 6 of each party, too few to tell the choices apart.

# A game without mana? (1 January 2027)

Status: **decided and built (version C below).** The owner said "Yeah", 1 January 2027, to "Should mana be
taken out, with goblins hitting 10% harder, even though careless parties with a healer would find the goblin
town easier?" They asked: "Do you think it'd be better to
just get rid of mana and have healing skills just be cooldown based?"

**Our advice: yes. Take mana out, keep every waiting time as it is, and let goblins hit 10% harder.** A
healer is then worth 35 points instead of 22, and a party without one does as it does today. What that
rests on, and what we do not know, is below.

## What was compared

All on dungeon level 1, by the rules alone, on top of the armour rule and the 15%.

- **Today:** every skill costs mana; none comes back in a fight without a mana potion.
- **A. No mana, today's waits:** each skill only waits its own time (Mending Light 1.5 s, Spring Bloom 8,
  a Mage's spells as they are).
- **B. No mana, longer waits:** every skill of everybody waits longer, so much that using them all whenever
  ready for 45 seconds would spend exactly today's full bar. The middle healer's and Mage's waits become 3.2 and
  3.7 times as long.
- **C. As A, and goblins hit 10% harder** (`RAID.gobAtk` 1.71 instead of 1.55).
- **D. As A, but a healer's healing spells wait half as long again** (Mending Light 2.25 s).

Goblin towns won of 100; half led carefully, half carelessly. In brackets, how far luck can move it. The
owner-like party is level 8 with a 4-star tank and 3-star companions.

|                                            | Today     | A         | B         | **C**         | D         |
| ------------------------------------------ | --------- | --------- | --------- | ------------- | --------- |
| New party with a healer (6)                | 78        | 92        | 75        | **90**        | 89        |
| ...careful / careless                      | 98 / 58   | 97 / 87   | 96 / 54   | **93 / 86**   | 95 / 83   |
| New party without (6)                      | 56        | 63        | 57        | **55**        | 63        |
| ...careful / careless                      | 78 / 34   | 83 / 42   | 75 / 40   | **78 / 32**   | 83 / 42   |
| **A healer's worth**                       | **22**    | **29**    | **18**    | **35**        | **26**    |
| With 5 healing potions, healer / none (8)  | 87 / 75   | 96 / 78   | 88 / 73   | **92 / 72**   | 93 / 78   |
| ...potions drunk                           | 1.1 / 2.3 | 0.9 / 2.0 | 1.3 / 2.4 | **1.3 / 2.6** | 1.0 / 2.0 |
| 2 stars, goblins half as strong again (10) | 75 / 56   | 90 / 65   | 60 / 43   | **82 / 56**   | 83 / 65   |
| Like the owner's (0)                       | 100 / 100 | 100 / 100 | 100 / 100 | **100 / 100** | 100 / 100 |
| ...goblins twice as strong (8)             | 92 / 78   | 93 / 80   | 83 / 79   | **91 / 89**   | 91 / 80   |
| Seconds a new party's battle takes         | 406 / 311 | 362 / 273 | 345 / 281 | **350 / 277** | 354 / 273 |

**The first hour.** The new town's own party (a 4-star main character) won its first goblin town every time in
all five. Everybody lived, with a healer: 101, 106, 105, 98 and 105 of 108. Without: 28, 43, 34, 41 and 43 of 72.

**The goblin road,** everybody alive at its end, of 100 (80 trips each, luck up to 11):

|                                                | Today   | A       | B       | **C**       | D       |
| ---------------------------------------------- | ------- | ------- | ------- | ----------- | ------- |
| New tank, healer, Assassin: careful / careless | 89 / 24 | 86 / 29 | 60 / 0  | **79 / 14** | 91 / 23 |
| New tank, Mage, Archer: careful / careless     | 98 / 65 | 91 / 81 | 85 / 51 | **75 / 46** | 91 / 81 |
| 2 stars with a healer, careless                | 34      | 53      | 0       | **24**      | 46      |
| 2 stars with Mage and Archer, careless         | 99      | 99      | 96      | **98**      | 99      |

**Whole trips into the Mist** (seven days, told to go half way; 40 each of four parties: the new town's own
three, 2 stars with a healer and Assassin, 2 stars with Mage and Archer, 1 star with a healer and Mage). Nothing
tells the five apart: everybody came home from 157, 157, 153, 157 and 154 of 160 trips (today, A, B, C, D), and nobody at
all from 1, 1, 1, 1 and 2. Crystals brought home stay between 1,840 and 2,160 a trip for every party, with the same
gear (6 to 7 pieces) and goods. What changes is rest: 1 to 4% of the trip today, 2% at most without mana. For one party
alone, luck can move the trips home by about 10 in 100.

## What it means

- **Mana does little in a fight on level 1.** The middle fight lasts 17 seconds, and in 20 battles looked at
  closely a new healer never ran dry in one. What mana really does is make the party stand still between
  fights. A careful player waits; a careless one walks on with half a bar. That is why a careless party
  with a healer gains most without it (58 to 87).
- **A healer is worth more without mana** (A, C and D), as long as the waits stay short. With long waits (B)
  a healer is worth less than today and the road becomes deadly: nobody's whole party came home careless.
- **Against all other healing together** (potions, class skills and gear; 100 battles each, careful /
  careless). A healer with an Archer and none of it: today 96 / 58, C 89 / 80. An Archer and Assassin with all
  of it: today 95 / 37, C 93 / 31. So a careful player can still do as well without a healer, as today; for
  a careless one the healer pulls further ahead. With a Mage beside them both sides win nearly always. The
  rule "a healer must stay worth more" is closer to true than today, but not fully.
- **Mages stay the best third, by less.** Beside a tank and healer, Mage / Archer / Assassin win 91 / 74 / 69
  today and 95 / 90 / 84 in C: endless mana helps everybody. Without a healer, the two parties with a Mage win
  75 and 66 today, 73 and 60 in C; Archer and Assassin 28 and 33.
- **Parties without a healer** win as often as today in the goblin town (C). On the road new ones
  fare worse (75 / 46, was 98 / 65): that is the harder blows, not the mana.
- **Worn down, or only struck down?** Without mana a healer is never used up, so a long road cannot empty them.
  What is left to wear a party down is health between fights (it comes back slowly once all is calm), potions
  drunk, and friends who fell. In C a careless party with a healer still loses somebody on 86 of 100 roads, so
  roads stay dangerous; but what kills is what hits them now, not what they spent before.

## What would go

- **The three mana potions.** They are half of what the Apothecary can brew, and a quarter of the potions and other small
  things a party finds below the town and on walks. Nobody drinks them by themselves, so they are not in any number above.
- **The Mana well**, planned for the Magic Tower at level 7 and not built yet, needs another purpose.
- **The mana bars,** the costs on skill buttons and "Not enough mana": one thing less to read on a phone.
- **A choice:** spending now or saving for later. Waiting times keep a smaller one: which spell, and when.

## The numbers that would move with it

1. **Goblins' blows: +10%** (`RAID.gobAtk` 1.5525 to 1.71). Without this the game gets easier, which a save
   upgrade may never do. On the road and with a careful player C is already a little harder than today, so not more.
2. **What is found:** the mana potions' quarter must not turn into healing potions, or everybody gets easier
   healing. Fewer finds, or the other small things. Mana potions a town already owns should be
   bought back at no more than they are worth.
3. **When a healer who acts alone casts** (`RAID.healAt`): they hold back "to save mana" until someone is
   at about half health. We left that alone. With nothing to save, casting sooner would make them stronger still,
   so change it only together with a new measurement. The guild's warning before a trip must be fitted again too.

## How far to trust this

- Only level 1 was played. Mana would matter most in long fights, on deeper levels: there a healer who never
  runs dry may be far stronger than here. Their monsters need their own look before those levels open.
- C's 90 with a healer is above today's 78: **careless parties with a healer do get an easier goblin town.**
  Blows hard enough to take that back would sink parties without a healer. The rule that an upgrade never
  makes the game easier speaks against it, so this is the owner's to allow, for kept towns too.
- The computer plays both players. Nobody has tried any of this by hand or on a phone.

## After it was built (2 January 2027)

The game as it now is, beside the same game with mana. Goblin town: `npm run balance`, 180 battles each, luck up
to 7 points. Led by a person who looks out / carelessly, won of 100, a 1-star tank, healer and third:

| Third       | With mana | Without  |
| ----------- | --------- | -------- |
| Mage        | 99 / 84   | 100 / 96 |
| Archer      | 95 / 56   | 94 / 83  |
| Necromancer | 97 / 64   | 92 / 78  |
| Assassin    | 91 / 39   | 92 / 72  |
| Enhancer    | 89 / 37   | 92 / 67  |
| Sabotager   | 87 / 39   | 92 / 78  |
| Brawler     | 89 / 37   | 88 / 67  |

- **A careful player wins as often as before. A careless one with a healer wins 12 to 39 more of 100.** That
  is what you allowed.
- **Single fights in the Mist** (`npm run balance:mist`): with a healer 78 to 99 won of 100 before, 84 to 99 now, led
  well; careless 68 before, 79 now (an Assassin third). Without a healer 75 before, 74 now (careless 75 and 72).

**The Mage's paths** (`npm run paths -- 100 mage hard`; everybody at the level, much stronger goblins; luck up to 10 points).
Goblin town won of 100, with mana, then without:

| Level, and who is beside them | No path | Hellbinder | Veilweaver | Storm Thief |
| ----------------------------- | ------- | ---------- | ---------- | ----------- |
| 15, a healer                  | 57, 70  | 66, 74     | 62, 86     | 75, 84      |
| 15, an Archer                 | 20, 8   | 22, 27     | 25, 37     | 30, 38      |
| 30, a healer                  | 58, 77  | 64, 75     | 72, 73     | 63, 76      |
| 30, an Archer                 | 16, 22  | 34, 18     | 38, 29     | 29, 34      |
| 40, a healer                  | 69, 80  | 74, 74     | 78, 84     | 71, 73      |
| 40, an Archer                 | 25, 30  | 40, 23     | 34, 35     | 39, 31      |

On the road, everybody alive at its end:

| Level, and who is beside them | No path | Hellbinder | Veilweaver | Storm Thief |
| ----------------------------- | ------- | ---------- | ---------- | ----------- |
| 15, a healer                  | 76, 73  | 93, 82     | 94, 94     | 95, 90      |
| 15, an Archer                 | 0, 0    | 42, 37     | 36, 44     | 51, 60      |
| 30, a healer                  | 64, 65  | 79, 73     | 88, 77     | 86, 79      |
| 30, an Archer                 | 4, 2    | 42, 13     | 55, 34     | 37, 20      |
| 40, a healer                  | 65, 61  | 90, 81     | 95, 80     | 91, 74      |
| 40, an Archer                 | 9, 7    | 41, 20     | 67, 48     | 45, 31      |

- **A healer is worth more than an Archer beside every path, by 30 to 61 points** (with mana 28 to 58).
- **The spells that cost 20 were held back by it, and come most often now** (used a minute beside a healer, level 15):
  Draw the Veil 1.3, now 2.5; Last Bloom 1.6, now 2.8; Crosscurrent 1.2, now 2.4; Ball Lightning 1.7, now 2.9;
  Foreclose 0.7, now 1.1. The others come a third to two thirds more often, the ultimates hardly (they wait 80 s). No wait
  was changed: by the battles won, no path became too strong.
- **But a Mage without a path gained as much or more.** Their Fireball was dear and comes half
  as often again. In the goblin town at levels 30 and 40 a path now does no better than none (the Hellbinder is the
  weakest); on the road every path still does. To look at together with the healers' paths; nothing is changed.

**The Guardian's paths** (`npm run paths -- 60 hard`; luck up to 13 points), goblin town with a healer, won of 100 with mana, then
without: no path 18, 20, 28, then 42, 33, 45 (levels 15, 30, 40); Vanguard 52, 68, 70, then 72, 78, 78; Revenant 48, 70, 80,
then 60, 75, 77; Gravewarden 33, 77, 72, then 47, 77, 75. Each is still ahead of none. With an Archer in the healer's place
they win 7 to 43. On the road the harder blows show: the Gravewarden falls from 48 and 42 to 22 and 20 (levels 30 and 40).

**Mana potions a kept town still had** are paid for at their usual price, 150, 400 and 1,000 crystals for a small, regular and large
one, found ones too (your word, 2 January 2027). Of our saved test towns the one that had played 120 days held 61 regular ones: 24,400
crystals, beside the 215,910 it had. An order still brewing is stopped, and what its unfinished potions cost comes back.

**The guild's warning before a trip** was fitted again on 900 new trips of the game without mana, then tried on 180 others:
somebody died on 7 of the 109 it called "Safe", on 20 of the 45 "Dangerous" and on 20 of the 26 "They will likely die".

**Not known:** how it feels by hand, or on a real phone. Nobody has tried it there.

## What would make the goblin town hard again when nobody steers

Measured on 2 January 2027; **nothing was changed.** Since mana went, a party nobody steers wins the goblin town nearly always. Before, with the
harder goblins, it was 48, 54 and 68 of 100 at 1, 2 and 3 stars. Each line turns one thing (100 battles for each number, by the rules alone,
`npm run balance -- 100 rules=1 set='...'`; luck up to 10 points). Careful and careless are players who lead a 1-star party: careful with an Archer, Assassin and Mage
(the average of the three), careless with an Archer and Mage.

| What is turned                                             | Nobody steers, 1 / 2 / 3 stars | Careful | Careless |
| ---------------------------------------------------------- | ------------------------------ | ------- | -------- |
| Nothing (today)                                            | 97 / 100 / 100                 | 96      | 89       |
| Healing spells wait twice as long                          | 96 / 99 / 99                   | 94      | 78       |
| ...three times                                             | 86 / 100 / 98                  | 89      | 65       |
| ...four times                                              | 83 / 99 / 97                   | 87      | 52       |
| Goblins hit 20% harder                                     | 89 / 99 / 99                   | 89      | 78       |
| ...40%                                                     | 86 / 94 / 96                   | 85      | 63       |
| ...60%                                                     | 71 / 85 / 88                   | 71      | 44       |
| Waits twice as long and goblins 20% harder                 | 87 / 98 / 95                   | 84      | 47       |
| Healers wait until friends are worse hurt (`healAt`): x0.7 | 92 / 97 / 99                   | 92      | 88       |
| ...x0.45                                                   | 65 / 81 / 86                   | 92      | 78       |
| ...**x0.35**                                               | **55 / 70 / 73**               | 90      | 74       |
| ...x0.25                                                   | 35 / 57 / 52                   | 85      | 79       |

- **Harder goblins and longer waits miss the mark:** they cost players who steer as much as the computer, or more.
- **Only healing later comes near the old numbers,** at x0.35 (a healer then acts at about a quarter of health left, not three quarters). It is not free
  for players: with an Assassin a careful one falls from 92 to 77, careless ones from 89 to 74, and a battle nobody steers lasts twice as long
  (about 530 seconds, not 267). It also makes a healer look slow to help, and the healers of every party in the game would do it.
- **The only way that leaves steered play wholly alone** is to have it count in battles nobody steers, and only there. The left column would
  be the same and the other two stay as today. That needs a small new rule in the code, and was not built.
- **Or leave it:** a player who steers meets today's numbers, and the left column says only how the computer does by itself.

Not measured: the goblin road, whole trips, towns with a healer on a path, and a real player.

## The Gravewarden takes a little less harm

Your word, 2 January 2027: it takes 90% of each blow, as the Vanguard does, where it took 97.5%. Won of 100, goblins 1.8 times
as strong (`npm run paths -- 60 hard foes=1.8`, luck up to 13 points), before, then after:

| Where       | Level | With a healer | With an Archer in the healer's place |
| ----------- | ----- | ------------- | ------------------------------------ |
| Goblin road | 30    | 8, 38         | 0, 0                                 |
|             | 40    | 85, 97        | 27, 67                               |
| Goblin town | 30    | not measured  | 20, 32                               |
|             | 40    | not measured  | 50, 62                               |

At level 30 it still cannot hold the road without a healer against such goblins. A kept town's Gravewarden gets this too.
