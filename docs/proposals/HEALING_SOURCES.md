# Where health comes back from, and is a healer still worth the most?

Status: **measured; one rule mended on the owner's word; one question open** (at the end).

The owner's rule: in combat, health comes back only from a healer's spells, potions, a champion's
own class skill and worn gear, and **a healer must stay worth more than all the others together**.
This paper checks that rule against the new party behaviour (shooters who give ground, the tank
who takes monsters back, followers who walk in their own manner, "Stay close").

## 1. Who counts as in combat: tested, and one thing mended

New tests (`tests/rules/incombat.test.js`). All of these hold:

- A shooter who gives ground from a monster that is after them gets no health or mana back, however
  long they walk and however far out of its reach they get.
- A monster that is after someone from far away keeps them in combat.
- Standing within an awake monster's reach keeps a champion in combat, though it is after someone else.
- Out of combat, health and mana come back at exactly `RAID.hpRest` and `RAID.manaRest`: nothing
  before `RAID.calm` (8) seconds are up, and sitting down (Rest) is no faster than standing.

**Mended, on the owner's word of 25 December 2026 ("Nobody rests while the party has a fight
on"):** the game used to count every champion by themselves. A tank held by its leash a few steps
from a monster that was after the archer, or a healer standing far behind, began to rest after 8
seconds while the others fought on. Now, while any awake monster is after anyone of the party,
nobody rests. In whole battles this was small (the table below was measured before and after):
about 0.02 to 0.09 health bars and 9 to 27 mana a battle came back that way; now none does. The
same battles played before and after the change were won as often (276 and 274 of 340: luck).

## 2. Where health comes from: the goblin town, 200 battles a row

How it was measured: `node scripts/healsources.js`. The computer leads (nobody steers, nobody sits
down to rest), first-star champions, every party with a tank. Every gain of health is counted
where the game gives it. **All amounts are in health bars: 1.00 is one champion from empty to
full.** Luck moves a share of battles won by about 3 to 5 points.

What a party brings: **skills** = the tank's Second Wind, and Blood Thirst for a Brawler or an
Assassin; **gear** = a ring and a pendant of renewal of power 5 on each (only the stronger piece
works); **potions** = five Regular healing potions between them.

| With the tank      | Brings    | Won | Fell | Health lost | Healer | Potions | Own skill | Worn gear | Rest |
| ------------------ | --------- | --- | ---- | ----------- | ------ | ------- | --------- | --------- | ---- |
| Healer + Mage      | nothing   | 83% | 0.57 | 4.86        | 3.53   |         |           |           | 0.44 |
| Healer + Mage      | skills    | 84% | 0.58 | 5.00        | 3.66   |         | 0.06      |           | 0.39 |
| Healer + Mage      | gear      | 89% | 0.36 | 4.43        | 2.18   |         |           | 1.53      | 0.20 |
| Healer + Mage      | potions   | 90% | 0.36 | 5.16        | 3.60   | 0.35    |           |           | 0.47 |
| Healer + Mage      | all three | 93% | 0.23 | 4.64        | 2.20   | 0.22    | 0.05      | 1.56      | 0.20 |
| Healer + Brawler   | nothing   | 56% | 1.43 | 8.49        | 6.21   |         |           |           | 0.50 |
| Healer + Brawler   | all three | 91% | 0.38 | 9.11        | 4.76   | 0.47    | 0.62      | 2.33      | 0.24 |
| Healer + Archer    | all three | 90% | 0.39 | 6.70        | 3.54   | 0.38    | 0.08      | 1.85      | 0.25 |
| Archer + Mage      | nothing   | 65% | 1.52 | 2.35        |        |         |           |           | 0.31 |
| Archer + Mage      | skills    | 75% | 1.10 | 2.21        |        |         | 0.11      |           | 0.35 |
| Archer + Mage      | gear      | 90% | 0.42 | 2.15        |        |         |           | 1.15      | 0.17 |
| Archer + Mage      | potions   | 89% | 0.48 | 2.46        |        | 0.87    |           |           | 0.38 |
| Archer + Mage      | all three | 98% | 0.14 | 2.33        |        | 0.32    | 0.03      | 1.25      | 0.20 |
| Assassin + Brawler | nothing   | 0%  | 3.00 | 3.00        |        |         |           |           | 0.00 |
| Assassin + Brawler | skills    | 1%  | 2.99 | 6.51        |        |         | 3.51      |           | 0.00 |
| Assassin + Brawler | gear      | 1%  | 3.00 | 4.12        |        |         |           | 1.12      | 0.00 |
| Assassin + Brawler | potions   | 1%  | 2.98 | 5.00        |        | 2.00    |           |           | 0.00 |
| Assassin + Brawler | all three | 67% | 1.32 | 8.41        |        | 1.57    | 3.05      | 1.90      | 0.00 |

A battle is 10 to 13 fights and 4 to 6 minutes; divide by 12 for one fight (a healer: about 0.3 to
0.5 of a bar a fight; gear: 0.1 to 0.2; the rest between two fights: 0.02 to 0.04, because the
computer walks straight on).

## 3. What the numbers say

1. **By health given, a healer is still worth more than all the others together, in every party
   measured, but not by much.** Healer against skills + gear + potions in the same party:
   2.20 against 1.83 (with a Mage), 3.54 against 2.31 (Archer), 4.76 against 3.42 (Brawler).
2. **Worn gear is the big one of the others.** A full set on all three gives 1.2 to 2.3 bars a
   battle, more than five potions, and it takes about four tenths of the healer's work away (3.53
   down to 2.18). It works every 5 seconds whatever happens, so it mends scratches a healer would
   have mended anyway.
3. **By battles won, a healer is not always worth more.** A tank with two shooters and all three
   kinds of help wins 98%; the same with a healer in the Archer's place wins 93%. With gear alone
   the two are level (90% and 89%). For fighters who stand in the blows it is the other way round:
   Healer + Brawler with nothing wins 56%, Assassin + Brawler with any one kind of help 1%, with
   all three 67%, and with a healer and all three 91%.
4. **Own skills matter only to those who are hit.** Blood Thirst and Second Wind give 3 bars to
   Assassin + Brawler and almost nothing (0.05) to a party whose tank is seldom low.
5. **Rest is small when the computer leads** (0.2 to 0.5 of a bar a battle). A person who sits down
   between fights gets far more from it; that was not measured here.

Not measured: a person leading (PARTY_BALANCE.md has battles won for that), second stars, weaker
gear than power 5 or one piece instead of everyone's, the Mist, and what one changed number would
do. `scripts/balance.json` (the saved balance table) is older than the new party behaviour and
was not saved again here.

## 4. The question for the owner

**Is "worth more" about health given, or about battles won?** By health given the rule holds
today. By battles won it does not for a party of shooters: with gear of renewal on everyone they
do as well without a healer as with one.

Recommended: **change nothing now.** The gear measured is the best case (two pieces of power 5 on
every champion), and a first-star party seldom has that. If the owner wants the healer further
ahead, gear of renewal is the one number to turn (how much it gives, or how often:
`RENEW` and `GEAR_REGEN` in `js/gear.js`); potions and skills are already well below a healer.
That would be measured first, and nothing is changed without the owner's word.
