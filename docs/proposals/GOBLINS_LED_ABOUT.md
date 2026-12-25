# Goblins led about: what was measured, and one thing to decide

25 December 2026. Nothing here is built. No number, rule or look was changed for it.

## The question

Champions now fight more cleverly: shooters keep their distance and give ground, the tank takes
monsters back, followers keep to their manner. Do the goblins of dungeon level 1 look foolish
against that: do they walk after someone they never reach?

## How it was measured

Whole fights on dungeon level 1, by the rules alone, six fixed seeds each, a party of a tank, a healer
and a third champion. Every goblin was watched step by step (`tests/goblinwatch.js`): how long it
was awake, how long it walked after someone, and how that walk ended: with a blow (it reached
them), with a change of mind (it turned on someone else), or with its own death. "Before" is the
game as it was just before the party's new way of fighting.

## What it shows

**Share of its waking time a goblin walks after someone it does not reach** (the computer leading):

| Goblin    | Archer third: now | before | Mage third: now | before | Assassin third: now | before |
| --------- | ----------------- | ------ | --------------- | ------ | ------------------- | ------ |
| goblin    | 30%               | 32%    | 59%             | 63%    | 10%                 | 27%    |
| kobold    | 18%               | 21%    | 33%             | 28%    | 31%                 | 32%    |
| knight    | 16%               | 13%    | 61%             | 42%    | 18%                 | 22%    |
| archer    | 4%                | 1%     | 4%              | 8%     | 3%                  | 4%     |
| hobgoblin | 36%               | 33%    | 62%             | 65%    | 3%                  | 24%    |
| shaman    | 7%                | 2%     | 7%              | 5%     | 2%                  | 3%     |
| warchief  | 31%               | 42%    | 46%             | 27%    | 13%                 | 27%    |

With a person leading (who strikes what is near and steps out of circles) it is 6% or less for
every kind, now and before.

So, taken as a whole, **the party's new way of fighting did not make the goblins more foolish**. Most
of the walking that ends in nothing is a goblin shot down on its way in (with a Mage, nearly half of
a plain goblin's waking time), and that is what a shooter is for. The parties also do better than
before (with an Archer: 6 fights won of 6 and nobody dead, against 4 of 6 and six dead).

**One thing does look foolish, and it was there before too.** Now and then a single goblin walks
after one champion for a very long time while the others strike it, and never lands a blow:

- a kobold after the healer for 86 seconds (Assassin third);
- the warchief after the healer for 53 and 57 seconds;
- a knight for 42 seconds.

Before the new fighting the longest was 111 seconds (the warchief). The cause is the same each time:
healing angers a goblin, the healer backs away faster than the goblin walks, and nothing ever makes
the goblin think again. On the town's defense and in the first street fight it does not happen: the
longest there is 7 seconds.

Two things that looked like faults and are not: a goblin standing still for 2.5 seconds was nailed by a
Pinning Arrow, and the warchief standing 6 seconds had its own pack between it and a cornered healer.

## What I would do (for the owner to decide)

**A goblin gives up on a runner.** When a goblin has walked after one champion for some seconds
(I would try 6) without landing a blow, and someone else has struck it in that time, it turns on the
nearest champion who struck it, and leaves the runner alone for a while (I would try 8 seconds)
unless the runner comes within its reach. The warchief and captains the same, with a shorter
patience, so a boss cannot be walked in circles by the healer.

What it would change in play:

- The healer is no longer a safe lure: a goblin it angers comes for a few seconds and then turns on
  whoever is hurting it. That makes fights a little harder for parties that win by it today, so the
  level 1 balance report would have to be run again and shown before anything is kept.
- The tank's taunt and anger tally stay as they are: a taunted goblin still goes for the tank.
- A lone shooter with open ground still outruns one goblin; there is nobody else to turn on.

Other ways, which I like less: goblins that run faster the longer they chase (it reads as unfair),
or a goblin that goes back to sleep (a fight could then be left, and the owner ruled out retreat).

## Not asked, but seen while measuring

- **A goblin that could never walk would leave the town's defense without an end**: defenders hold
  their ground and do not go out to it. Nothing in the game holds a goblin for more than a few
  seconds, so it cannot happen today; it is worth remembering if a long hold is ever added.
