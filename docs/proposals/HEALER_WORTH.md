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
