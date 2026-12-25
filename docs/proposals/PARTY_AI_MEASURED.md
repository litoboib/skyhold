# The party's new minds, measured

Status: **measurements only, 25 December 2026.** Nothing here changes a rule, an amount or a look.
Three questions were asked after the big merge; each has its numbers below and what I would
recommend. The owner decides. **Decided by the owner (25 December 2026): the running speed stays
as it is** (section 3).

**How to read it.** Every number was played by the game itself with seeded dice, the same seeds on
each version, so a difference comes from the game and not from luck in the draw. Luck still shows
in small samples: with 60 battles a row, 5 battles either way can be chance; with 12 trips a
party, 3 or 4 trips either way can be chance. The versions:

- **Before the batch**: the game as it was on the phone before (303b1ac).
- **Before the party work** and **after the party work**: the two steps on either side of the day
  the natural party was joined in (bf79729 and a62ccb1). Nothing else differs between them.
- **Now**: what is on the phone, plus the goblin town's solid houses and the mend for shooters
  beside a house (branch `claude/party-ai`).

## The short version

- **The start of a Mist trip is not easier than before the batch.** Nine monsters slain in the
  first 20 seconds is how it already was: 8.5 before the batch, 7.8 now. The party takes a little
  more damage now, not less.
- **The party work did not make battles easier or harder.** Wins before and after it are the same
  to within one battle in 400, with a person leading and with the computer playing.
- **A lone shooter is unhurt by one slow monster, and always was.** The new "running" speed only
  matters against a monster as fast as a champion: there it saves about 4 of the archer's 59
  health in a fight. **The owner's choice: it stays as it is.**

## 1. Is the start of a Mist trip easier?

A new town's first three (tank, Assassin, healer; 528 health between them) walk into the Mist and
nobody steers. 30 trips on each version, the same 30 seeds.

| Version               | Slain in 20 s | Slain in 60 s | Damage taken in 20 s | in 60 s | Fell |
| --------------------- | ------------- | ------------- | -------------------- | ------- | ---- |
| Before the batch      | 8.5           | 14.0          | 16                   | 36      | 0    |
| Before the party work | 8.1           | 13.9          | 21                   | 45      | 0    |
| After the party work  | 7.7           | 14.0          | 21                   | 45      | 0    |
| Now                   | 7.8           | 13.8          | 21                   | 43      | 0    |

The first pack by the gate is small and weak, and the party slays it in the first seconds on every
version. The party work changed nothing here (rows 2 and 3). The little extra damage came earlier
in the batch, from other work.

**Whole trips** (seven days, nobody steering, 12 trips a party). The version before the batch has
no tool that plays whole trips, so this compares the two sides of the party work, and now.

| Party                            | All home, before | after | now |
| -------------------------------- | ---------------- | ----- | --- |
| A new town's own three           | 11 of 12         | 11    | 11  |
| Three 2★: tank, healer, Assassin | 9                | 11    | 11  |
| Three 1★: tank, healer, Mage     | 9                | 7     | 8   |
| Three 1★: tank, healer, Assassin | 4                | 9     | 5   |
| Two 1★: tank and healer          | 0                | 0     | 0   |
| All together, of 48              | 33               | 38    | 35  |

Monsters slain on a trip: 274 to 363 before, 283 to 361 after, 278 to 354 now. The one row that
jumps (three 1★ with an Assassin: 4, 9, 5) moves both ways, which is what luck looks like at 12
trips.

**What I would recommend:** nothing to mend. If the first pack by the gate feels too easy, that is
a question about that pack (how many, how strong), not about how the party thinks.

## 2. Battles on level 1, with a person leading and with the computer

`npm run balance`, 60 battles a row instead of the usual 20. "Person" is a careful player, and
"careless" one who walks into everything.

| Who plays         | Battles | Before the party work | After it | With solid houses | Now |
| ----------------- | ------- | --------------------- | -------- | ----------------- | --- |
| The computer      | 180     | 154                   | 157      | 161               | 169 |
| A person          | 420     | 385                   | 386      | 386               | 394 |
| A careless person | 420     | 297                   | 296      | 321               | 317 |

(Battles won. "With solid houses": the goblin town's houses made solid, before the mend for
shooters beside a house; "now" has the mend.)

Champions lost in a battle, on average: computer 0.48, 0.41, 0.31, 0.20; person 0.34, 0.32, 0.31,
0.26; careless 1.10, 1.08, 0.86, 0.94.

**The party work itself moved nothing**: before and after it the three lines are level. (My first
report, from 20 battles a row, read "2 to 3 points lower with a person leading"; at 60 battles a
row that gap is gone.) The rows that moved most between those two, each out of 60: the Assassin
with a person 51 to 56, the enhancer with a person 51 to 47, the sabotager with a careless person
43 to 37, the Archer with a careless person 39 to 44. They go both ways.

**Solid houses help a careless player**: 296 to 321 of 420. Monsters now walk round a house to
reach the party instead of straight through it.

**The mend for shooters beside a house** (now against the column before it): about 2 points up
with a person (386 to 394 of 420), 4 with the computer (161 to 169 of 180, nearly all of it one
row), 1 point down for a careless person. Single rows swing both ways by more than that (the Brawler with a careless
person 46 to 36, the sabotager with a careless person 34 to 45, three 1★ with an Assassin played
by the computer 43 to 50), so most of it is luck; what is real is that a shooter no longer stands
against a wall being struck.

**What I would recommend:** nothing for the party's minds. Level 1 is a little kinder than before
the houses were solid, most of all for a careless player; if that is not wanted, the place to look
is how many goblins come at once, with the houses in mind.

## 3. A lone shooter and one monster

One Archer (59 health, walking speed 90) alone on open ground, one goblin knight after them (162
health, hits for 4). 30 fights each way. "Old way": one step out of reach at a time, as before the
party work. "Walking pace": the new way of backing off until well clear, but never faster than a
walk. "As it is": the same, and 1.15 times as fast while the monster is right beside them
(`RAID.stand.run`).

| The monster                                 | Who leads | Old way | Walking pace | As it is |
| ------------------------------------------- | --------- | ------- | ------------ | -------- |
| A knight (speed 61), from 100 away          | computer  | 0.1     | 0.1          | 0.1      |
| A knight, starting beside them              | computer  | 0.0     | 0.0          | 0.0      |
| A knight, starting beside them              | player    | 0.2     | 0.2          | 0.0      |
| As fast as a Wraith (85), beside them       | player    | 0.8     | 0.8          | 0.0      |
| Faster than a champion (100), beside them   | computer  | 2.4     | 2.4          | 0.0      |
| Faster than a champion (100), beside them   | player    | 5.1     | 5.1          | 0.8      |
| Faster than a champion (100), from 100 away | player    | 4.1     | 4.1          | 0.3      |

(Damage the Archer takes in the whole fight, of 59. "Player": the player's own champion with
nobody touching the screen.) The Archer won every fight but one: against the fastest monster, the
old way and walking pace each lost 1 of 30.

So: against the monsters of level 1 (goblins walk at 56 to 75, kobolds at 85; a champion at 85 to 90) a lone shooter
with open ground was never caught, before or after. What my note saw was one made-up test: a
goblin with a blow of a million, set down right beside a shooter. The running speed matters only
against monsters as fast as a champion or faster (wolves 105, the Mist's hounds), and there it
saves a few points of health in a fight. It does not decide fights.

**Decided by the owner (25 December 2026): `RAID.stand.run` stays at 1.15.** What I had
recommended: leave it. A person chased by a wolf runs; a
shooter who only walks from one looks wrong, and the cost in balance is a few points of health.
If the owner would rather a fast monster always catches a shooter, set it to 1: nothing else needs
to change.

## Still open for the owner (nothing built)

Whether shooters should choose their own targets by priority (the enemy healer or caster first, or
whoever is striking the healer), beyond the Party page's Assist, Finish and Guard. It changes who
dies first in a battle, so it waits for a word.
