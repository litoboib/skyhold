# After the joined fights: which piece moved the goblin town

Status: **decided by the owner, 25 December 2026** ("Go with your recommendation", twice): no number
changes now and Long Shot stays at 1.6; careful play winning 93% is right; Enhancers and Sabotagers
stay as they are for a party left to itself; the test players may carry and drink potions.
Measured by Claude on
`claude/slide-dodge`: the first table on e80930a (with claude/epic-cray-07hgh8 at 1340f36), the
switches one commit of that branch earlier (2692887). Whole parties, with and without a healer, are in PARTY_BALANCE.md.

**In short:** a party led well wins the goblin town more often than before (93% of fights, from 84%).
No single new piece explains it. Each one, turned off alone, gives back at most 3 points. I found no
small set of number changes that brings a well-led party back without hurting a careless one or a new
town, so **I propose to change no number now**, and say below what I would measure next.

## Three kinds of player, with everything joined

Goblin town, 1★, a tank, a healer and one third champion; wins in 200 fights, before tonight's join
(4c33ad4) → now. "Hands off" is a party nobody steers: it never rests, dashes or drinks.

| Third champion | Careful   | Careless  | Hands off |
| -------------- | --------- | --------- | --------- |
| Archer         | 181 → 197 | 155 → 135 | 146 → 145 |
| Assassin       | 166 → 186 | 117 → 142 | 91 → 123  |
| Brawler        | 161 → 187 | 109 → 108 | 119 → 121 |
| Mage           | 200 → 200 | 197 → 192 | 191 → 184 |
| Necromancer    | 195 → 196 | 180 → 169 | 188 → 180 |
| Enhancer       | 114 → 177 | 59 → 96   | 8 → 35    |
| Sabotager      | 140 → 174 | 87 → 120  | 35 → 74   |

At 2★ and 3★ a hands-off party wins all 200, before and now.

- **Careful** play wins 87 to 100% with any third champion (57 to 100% before). Every damage dealer
  is above the 40 to 90% band; Mage, Necromancer and Archer were already.
- **Careless** play is mixed: Assassin, Enhancer and Sabotager gain, Archer and Necromancer lose a
  little. What looking out is worth grew for the Archer (31 points) and the Brawler (40).
- **Hands off**, the damage dealers are where they were, except the Assassin (46% to 62%). An
  Enhancer or a Sabotager left alone still loses most fights (18% and 37%), though far fewer than before.
- `scripts/balance.json` holds 20 fights a row, so it agrees with these only roughly (a row there
  moves by 10 points on luck alone). I did not save it anew.
- **Potions are not in these numbers**; the next table has them. The dash is: the careful player
  slides out of red circles.

### The same with potions

Every party carries five Regular healing potions (two, two and one) and anyone close to falling
(below 30% health) drinks one: `npm run balance -- 200 potions=1`. Wins in 200 fights, without →
with potions, on the same game (feed4aa).

| Third champion | Careful   | Careless  | Hands off |
| -------------- | --------- | --------- | --------- |
| Archer         | 197 → 200 | 135 → 179 | 145 → 167 |
| Assassin       | 186 → 196 | 142 → 161 | 123 → 141 |
| Brawler        | 187 → 197 | 108 → 150 | 121 → 158 |
| Mage           | 200 → 200 | 192 → 197 | 184 → 195 |
| Necromancer    | 196 → 200 | 169 → 190 | 180 → 194 |
| Enhancer       | 177 → 191 | 96 → 135  | 35 → 65   |
| Sabotager      | 174 → 190 | 120 → 148 | 74 → 88   |

Potions are the careless player's lifeline: about 20 points more wins for them, 5 for a careful
one (who has little left to gain: 95 to 100%). Five potions a fight is generous for a new town, now
that they are costly; with fewer, the figures lie between the two.

## Which piece did it: how it was measured

Goblin town (level 1), 1★, a tank, a healer and each of the seven third champions, led by a person
who looks out and by a careless one (`scripts/balanceplayer.js`). 100 fights a row on the same dice,
so 700 fights a line. Luck moves one row by up to 8 either way, a whole line by about 15.

The switches are in the balance script only, not in the game:
`npm run balance -- 100 off=wind` (also `amounts`, `costs`, `tricks`, `heals`),
`set='...'` for any number, `game=<dir>` for an older game.

## Wins in 100 fights, led well

| Game                                      | Archer | Assassin | Brawler | Mage | Necromancer | Enhancer | Sabotager | All 700 |
| ----------------------------------------- | ------ | -------- | ------- | ---- | ----------- | -------- | --------- | ------- |
| main (303b1ac)                            | 83     | 71       | 68      | 100  | 99          | 26       | 36        | 483     |
| Before the join (4c33ad4)                 | 93     | 82       | 78      | 100  | 100         | 56       | 77        | 586     |
| **Now**                                   | 99     | 91       | 93      | 100  | 98          | 87       | 86        | **654** |
| Second Wind off                           | 97     | 94       | 93      | 99   | 98          | 77       | 79        | 637     |
| Healers' spells as before                 | 99     | 97       | 94      | 100  | 95          | 85       | 86        | 656     |
| Long Shot 1.4, Shoulder Charge 1.3        | 92     |          | 95      |      |             |          |           |         |
| Support skills cost 10 mana more          |        |          |         |      |             | 82       | 83        |         |
| The person answers no new trick           | 94     | 90       | 89      | 100  | 98          | 90       | 93        | 654     |
| Goblins as strong as before               | 97     | 87       | 88      | 100  | 99          | 81       | 79        | 631     |
| Second Wind off, old amounts, old goblins | 87     | 79       | 91      | 99   | 98          | 78       | 73        | 605     |

## Wins in 100 fights, careless

| Game                                      | Archer | Assassin | Brawler | Mage | Necromancer | Enhancer | Sabotager | All 700 |
| ----------------------------------------- | ------ | -------- | ------- | ---- | ----------- | -------- | --------- | ------- |
| main (303b1ac)                            | 77     | 53       | 47      | 99   | 97          | 18       | 38        | 429     |
| Before the join (4c33ad4)                 | 75     | 55       | 60      | 99   | 89          | 30       | 41        | 449     |
| **Now**                                   | 66     | 72       | 55      | 95   | 80          | 49       | 65        | **482** |
| Second Wind off                           | 78     | 67       | 49      | 99   | 90          | 46       | 61        | 490     |
| Healers' spells as before                 | 85     | 69       | 49      | 99   | 84          | 49       | 56        | 491     |
| Long Shot 1.4, Shoulder Charge 1.3        | 73     |          | 58      |      |             |          |           |         |
| Support skills cost 10 mana more          |        |          |         |      |             | 54       | 51        |         |
| Goblins as strong as before               | 77     | 51       | 51      | 99   | 81          | 44       | 48        | 451     |
| Second Wind off, old amounts, old goblins | 70     | 59       | 47      | 94   | 74          | 48       | 46        | 438     |

"Goblins as strong as before": knight health ×2 and attack ×1.2, archer health ×0.7 and attack ×0.8,
kobold attack ×0.75, with their tricks kept.

## What it says

- **Second Wind** is worth 17 fights in 700 led well, almost all of it with an Enhancer or a
  Sabotager (10 and 7). With a healer in the party it changes little. My guess that it was the main
  cause was wrong.
- **The healers' stronger spells** change nothing that can be told from luck.
- **Long Shot at 1.6** is worth about 7 fights in 100 to a well-led Archer, and costs a careless one
  nothing. Shoulder Charge at 1.6 changes nothing.
- **Cheaper support skills** are worth 3 to 5 fights in 100 led well.
- **The person's answers to snares and shields** change nothing in the total.
- **The goblins' lowered strengths** are the largest single piece: 23 fights in 700 led well, and 31
  careless. They were lowered to pay for the tricks, and the payment was a little too large.
- Even with the three largest pieces turned back together, a well-led party still wins 605 of 700,
  against 586 before the join. What remains is in the Enhancer (56 to 78) and the Brawler (78 to 91):
  their new skills themselves, which is what those were built for.

## The owner's answers

1. A carefully led 1★ party nearly always winning the goblin town (93%): **right, leave it.** It is
   the first dungeon, and rewarding care is what the new skills are for.
2. An Enhancer or a Sabotager in a party left to itself (18% and 37%): **leave them.** They pay
   off when led (87% and 86%).
3. Test players carrying and drinking potions: **yes**, as a switch (the table above).

## What I propose

**Change no number now.** The one set that comes close, goblins as strong as before, fails two of
the conditions:

- A careless party falls from 482 to 451 wins (it is 449 before the join, so no worse than then, but
  worse than now).
- A new town's own party, playing by itself, loses someone in 7 of 150 towns in its first four
  fights, against 2 of 150 now. That is the loss the owner's rule and the 90-day test guard against.

If the owner wants a well-led party nearer to before, the smallest step I would try first is
**Long Shot back to 1.4**: the Archer goes from 99 to 92 led well and from 66 to 73 careless, and
nothing else moves. It is the only change measured here that makes good play a little harder
without making careless play harder.

## Not measured

- Each class skill by itself (which of the Brawler's and Assassin's new skills lifts them).
- Second Wind at another amount. Without a healer it matters far more than here: an older
  measurement by the self-recovery helper (tank, Brawler and Archer, 200 fights, before this join)
  gave 69% of fights won without it and 83% with it. So it should not be changed from this table alone.
- 2★ and above, where every party already won every fight.
