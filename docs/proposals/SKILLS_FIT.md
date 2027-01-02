# The Guardian's three paths: how the package fits our game

Status: **the rules, the Skills panel and the six buttons are built; questions for the owner at the end** (31 December 2026). The package is
[skills-package/](skills-package/Handoff.md). It was written without sight of our game, so this page
says what becomes what. The owner has chosen all three paths, with passives and the level-40 mastery,
and six buttons in battle.

## Levels: the biggest difference

The package counts character levels 1 to 40, earned by playing. **Ours are earned only by clearing
dungeon levels**: a champion who has cleared dungeon level 14 is level 15. Ours go up to 100, and
stars do not change them.

| Package                 | In our game that means            |
| ----------------------- | --------------------------------- |
| 15, choose a path       | dungeon level 14 cleared          |
| 18, 22, 26, more skills | dungeon levels 17, 21, 25 cleared |
| 20, stronger passive    | dungeon level 19 cleared          |
| 30, ultimate            | dungeon level 29 cleared          |
| 40, mastery             | dungeon level 39 cleared          |

Only dungeon level 1 is tuned and tested today, so **by the package's levels nobody would meet a path
for a long time** (question 1). Past 40 nothing new comes. All of these levels stand in one table.

## What becomes what

- **A Guardian without a path stays exactly as today**: attack, Taunt, Shield Bash, Sweeping Slash,
  Shield Wall and Second Wind (for whoever has learned it), with today's numbers.
- **Numbers.** The package's are not used. Each path skill is _today's Guardian skill with the same
  job, times what the package makes of it_. Example: the package's Sweeping Slash hits for 150% and
  Whirlwind Slash for 160%; ours hits for 90%, so our Whirlwind Slash hits for 96%. Waiting times
  and damage taken go the same way. What our skill has no equal to (a slow, a barrier) keeps the
  package's length. Our area skills come round about four times as often as the package's, so what they
  do _besides_ hitting works at most once in the package's own wait. Mana stays as it is today for that job (Taunt 15, Bash
  20, Second Wind 30, the others none). Distances: 1 metre is 20 of ours for blows and about 33 for
  shouts and shelter, so that the package's plain skills reach as far as ours do now.
- **Health, speed and toughness** differ by path by the package's share: a Vanguard has 10% more
  health, takes 10% less and walks 5% slower; a Revenant takes 2.5% more and walks 5% faster; a
  Gravewarden has 15% more health, takes 10% less (2.5% until 2 January 2027) and walks 12.5% slower.
- **The computer's Guardian** uses path skills by their job, at the moments it uses today's.

## The other classes

They keep their skills. The wheel gets a fifth small circle beside the attack button. It shows only
for whoever has five skills or more, so a champion with four sees today's wheel and no extra black
circle. A mage with five skills now has them all on the wheel. A healer with six (Shield Bubble and
five spells) keeps one beside it. One number goes back to five buttons (`RAID.wheel`).

## In the save

For each Guardian who has chosen: the path, the five chosen skills and the mastery. Unlocks, the
passive's rank and warnings are worked out, never saved. **A kept town gets nothing**: its Guardians
have no path until the player chooses one.

## No clash found

- **Nothing in the package heals an ally or moves health to one.** Blood Pact takes a quarter of a
  blow _before_ it lands on an ally and puts it on the Guardian. Bulwark, Iron Fortress and Commanding
  Roar lessen blows; Shelter and Sentry Cut give barriers. That is protection.
- The Guardian's only healing is Second Wind. The ultimates contain it once, no stronger than today.
- Clearing "debt" (Revenant) cancels damage still to come. It never gives back health already lost.

## Left out

The practised chain of blows (the package calls it undecided), the late-game ideas, game modes, and
the name Mistbound.

## The paths side by side

`npm run paths -- 60 hard`, 31 December 2026: 60 battles or trips a row, dungeon level 1's goblins made
1.5, 1.75 and 2 times as strong for a Guardian of level 15, 30 and 40, companions at level 1. The share
won, with a healer / with an Archer in the healer's place. Luck alone moves one by up to 13 points.
This is not the deeper levels.

| Guardian    | Town, 15 | Town, 30 | Town, 40 | Road, 15 | Road, 30  | Road, 40  |
| ----------- | -------- | -------- | -------- | -------- | --------- | --------- |
| No path     | 53 / 15  | 65 / 40  | 62 / 48  | 37 / 0   | 62 / 0    | 87 / 0    |
| Vanguard    | 67 / 43  | 95 / 73  | 93 / 90  | 92 / 37  | 100 / 100 | 100 / 100 |
| Revenant    | 77 / 42  | 93 / 82  | 97 / 87  | 77 / 57  | 95 / 93   | 98 / 90   |
| Gravewarden | 68 / 33  | 87 / 80  | 97 / 80  | 65 / 0   | 95 / 48   | 100 / 82  |

- Every path is clearly stronger than no path at the same level.
- With every path a healer still saves lives, but matters less than today. From level 30 a Guardian on a
  path without a healer does better in the town than one on no path with a healer. "A healer must stay
  worth more" may therefore not hold there: for the owner to judge, and to measure again once deeper
  levels may be tested.

## Questions for the owner

The first answer is the one I recommend. "Now" is what gets built until you answer.

1. **When does a Guardian choose a path?**
   - **A. Each star above the first counts as ten levels, as for mages.** A 3-star Guardian can choose
     from the first day. This makes them stronger than today, so level 1 must be measured again.
   - B. By the package's levels alone: after dungeon level 14. _(now: nobody changes)_
   - C. Sooner for everyone, on a shorter ladder: path at 5, ultimate at 10, mastery at 15.
2. **Does a new Guardian start with all their skills?** The package gives two at first, the rest at
   levels 3, 5, 7 and 9.
   - **A. All of them from the first day, as today.** _(now)_
   - B. One at a time. New Guardians would be much weaker than today.
3. **Refuse Death (Revenant's ultimate): for 4 seconds the first killing blow leaves them at 1
   health. Is that allowed with permanent death?**
   - **Answered: "Yes, allow it" (31 December 2026).** Built: once in its 4 seconds, whatever deals the
     blow. The next one kills, for good.
4. **Can a path be changed later?**
   - **A. Yes, free, at home in Stonebridge.** _(now)_
   - B. Yes, for mana crystals.
   - C. No. One choice for life.
5. **When can the three free skills be swapped?**
   - **A. Only at home, never on a trip or in a battle.** _(now)_
   - B. Also on a trip, while nobody is fighting.
6. **Which path skills need a shield, as Shield Bash does?**
   - **Answered: "The three bash skills" (31 December 2026):** Crushing Bash, Shield Rush and Coffin
     Slam. The rest work with any weapon.
7. **Where is the path chosen?** The package says at the Guild. Ours, the Explorers' Guild, plans
   trips into the Mist.
   - **A. On the champion's own Skills page.** _(now)_
   - B. Only at the Explorers' Guild, from the Guild Master.
8. **The package's practice fights, to try a path at level 10?**
   - **A. Leave them out.** The Skills page shows everything about each path before you choose. _(now)_
   - B. Build them later, as fights where nobody can die.

Whether the game gets a mode without permanent death is being asked separately; nothing here needs it.
