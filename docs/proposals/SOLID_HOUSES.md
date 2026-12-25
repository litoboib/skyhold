# Solid houses in the goblin town: do they make it easier?

Status: **decided by the owner, 25 December 2026: the solid houses stay as built, and no number
changes.**

Since 25 December 2026 the goblin town's ruined houses are solid (`js/townwalls.js`): nobody walks
through one, and no arrow or spell passes. The first balance report after that showed more wins
(295 of 340 battles against 276), so this paper looks at why.

## The short answer

**There is no sign that solid houses make the town easier or harder.** The first report compared two
games in which the monsters also stood in different places, and its difference is about what luck
alone gives. Measured again with the monsters in the same places both times, one kind of party won
more with houses and another won fewer. No goblin gets stuck on a house.

## What was measured

The game played level 1 by itself, by the rules alone (no screen), with the same seed and the
monsters standing in exactly the same places, once with the houses solid and once with the walls
taken away after the battle was set up.

| Who plays                              | Battles | Wins, houses solid | Wins, no walls |
| -------------------------------------- | ------- | ------------------ | -------------- |
| The party by itself, one star          | 60      | 42                 | 37             |
| A careless player leading, an Assassin | 40      | 24                 | 28             |

With 40 to 60 battles, luck alone moves a row by about 3 or 4 wins either way. Both rows are inside
that, and they point in opposite directions.

What the battles look like, the party by itself, 60 battles each:

| What                                              | Houses solid | No walls |
| ------------------------------------------------- | ------------ | -------- |
| Fights started in a battle                        | 10.7         | 10.4     |
| Monsters in a fight                               | 4.4          | 4.5      |
| Seconds from waking until a monster is in reach   | 4.2          | 3.7      |
| Monsters woken with a house between them and prey | 1 in 10      | none     |
| Champions lost in a battle                        | 0.9          | 1.3      |

So the houses do what one would expect and no more: one monster in ten wakes with a house in the
way and has to go round it, and on average a monster arrives half a second later. The fights are the
same size. With a careless player leading, monsters arrive just as fast with houses as without (1.5
seconds).

## Is anything stuck?

No. A rule test (`tests/rules/townwalls.test.js`) sets one goblin down at 16 places round every camp
in turn, more than ten of them behind a house, with someone to go after: every one arrives, and none
stands still for more than 4 seconds on the way. On open ground a goblin reaches its prey in the same
time as before the houses were solid (measured: 4.6 seconds against 4.6 over 200 paces).

Other tests show that followers come round a house behind their leader, that an archer giving
ground gets round one, and that no dash, Shoulder Charge, Blink or push takes anyone into or through
a house (`tests/rules/housemoves.test.js`).

Two things seen on the way that are **not** from the houses (they happen the same without walls) and
were left alone:

- In whole battles some goblins that are after someone stand for a long time (the longest: over a
  minute and a half). Kobolds waiting behind their snare, shamans chanting and archers aiming account
  for most, but a few plain goblins and knights do it too, 40 to 110 paces from their prey.
- An archer told to hold their ground can stand at the end of their leash with a goblin on them.

## Not measured

Careful play, the other classes as third champion, parties of two and three stars, and the Mist
(which has no houses).

## The owner's answer

1. Solid houses stay as they are, with no number changed? **Yes** (25 December 2026).
