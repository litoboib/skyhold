# The Archer's and the Assassin's paths: how the package fits our game

Status: **all six paths are built and in the game; only question 8 is open** (2 January 2027). The owner, in the main chat that day: "Merge the six paths as designed". So the three Archer paths keep the package's numbers, though the Rainwright wins more of level 1's towns than the other two (section 9). The package is
[archer-assassin-package/](archer-assassin-package/README.md): three Archer paths (Stillstring, Rainwright,
Gatekite) and three Assassin paths (Stitchknife, Gloamstep, Hushsteel), by ChatGPT. This page says what
becomes what, as [MAGE_HEALER_FIT.md](MAGE_HEALER_FIT.md) does for the Mage. Names of skills are the package's.

**In short.** It keeps your rules, and our game can already do much of it. Four things need care:

- **The Assassin's numbers are too low.** An Assassin of today who knows only Bleed hurts one monster
  more than a Gloamstep or a Hushsteel would, so taking a path could be a step down. They must go up (section 3).
- **A Hushsteel finds little to do against the warchief**, who never strikes an ordinary blow (question 5: now his red circles count).
- **A Stillstring led by the computer would hardly ever be "settled"** unless it learns to stand still (section 2).
- **Getting behind a monster** is new to our rules: today a monster has no back.

## 1. Your decisions

**1 to 7 are decided** (the owner, in the main chat, 2 January 2027): 1 to 4, ChatGPT's own questions, with "Go with the
recommendations"; 5, 6 and raising the Assassin's numbers (section 3) with "Yes to all three". Only 8 is open.

1. **Should monsters' armor let at least 40% of every blow through, as champions' armor does now?** Our handoff to
   ChatGPT said so by mistake. That rule is only about monsters' blows on champions.
   - **Decided: no.** Monsters' armor stays as it is today.
2. **An Archer's weapon changes their shot: a bow looses two arrows, a double crossbow three bolts. Should it
   change their skills too?**
   - **Decided: only the plain shot.** Every path skill is one hit, whatever the weapon.
3. **What becomes of the skills a champion already knows when they take a path?**
   - **Decided: they are kept, but while on a path they have no button and are never used by themselves.** No second Bleed,
     Vanish or Blood Thirst works beside the path's six.
4. **A Gloamstep's Lantern Out hides them for 3 seconds. What if they are alone?** Your rule: no retreat.
   - **Decided: allowed, and it never ends, escapes or resets a fight.** Monsters only fail to pick them as a target for
     that short while; they stay awake and remember. Resting takes 8 seconds of calm, so nobody heals by hiding.
5. **A Hushsteel strikes harder just after a monster has struck. The warchief never strikes an ordinary blow,
   only his red circles. Do those count?**
   - **Decided: yes, for bosses.** Once a red circle has gone off, he is open for 1.5 seconds.
6. **Waxed Cord (a Stitchknife, level 22) gives its user back 3% of their own health.** It is the only healing in the
   whole package.
   - **Decided: yes, as written:** only below half health, on a monster they have sewn, once in 16 seconds. It is about 4
     health for a 1-star Assassin of level 30, where one Mending Light gives 36.
7. **Until level 30 the package leaves the sixth button empty.**
   - **Decided: it stays empty.**
8. **When can they choose a path?** Still open for the Guardian and the Mage, and all classes should have one answer.
   The package counts levels alone, as the game does now, so hardly anybody gets there today.
   - **A. Each star above the first counts as ten levels,** as for a Mage's spells. A 3-star champion can choose from the
     first day, and level 1 must be measured again.
   - B. By levels alone. _(Now.)_
   - C. Sooner for everyone: path at 5, ultimate at 10, mastery at 15.

**As for the Mage, unless you object:** the names and waits are ChatGPT's, but I may change how hard things hit
until the measurements are right. Nobody gets a path by themselves, paths are changed at home for free, and the
pictures come from you.

## 2. What the game can do today, and what it cannot

| The package wants                                                      | In our game                                                                                                                                                                                                       |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shared:** hits on one, on an area, in a cone; a slow; a broken cast  | Have, from the Mage's and Guardian's paths                                                                                                                                                                        |
| The Archer's weapons in a path's plain shot                            | **Small change.** A bow's or crossbow's shot takes a way of its own through the code, past everything a path does to a plain blow. There are four: bow, longbow, heavy and double crossbow                        |
| Pin a monster                                                          | Have (Pinning Arrow). Bosses tear free                                                                                                                                                                            |
| Push a monster away from the friend it hunts                           | Have a push, which stops at walls and spares bosses. Ours moves **big monsters half as far**; I would keep that. **New:** knowing that a wall stopped it (Long Rope)                                              |
| A second fall of arrows, harder on those hit by the first (Rainwright) | Have: the Veilweaver's Last Bloom does just this. **New:** it as a passive for every such skill, and "is this monster under my next rain?"                                                                        |
| How long the shooter has stood still, and how far off (Stillstring)    | **New,** small: a clock that any step sets back                                                                                                                                                                   |
| Ignore a share of armor for one hit                                    | **New,** small. Hardly seen on level 1, where a goblin's armor is 2 and a level 30 champion's attack about 36 to 40                                                                                               |
| A wound of its own for each Assassin (Stitchknife)                     | **New.** Today a monster remembers only the last Assassin who cut it, so two would spoil each other's sure critical                                                                                               |
| The back of a monster (Gloamstep)                                      | **New.** Our monsters have no facing in the rules: they are drawn looking at whom they hunt, and turn at once. I would use that: **its back is the side away from whom it hunts.** With nobody, it keeps its last |
| Hidden, but not forgotten (Lantern Out)                                | Near: Vanish hides too, but wipes the monsters' memory. Here only the hiding is used                                                                                                                              |
| Land behind a monster, or not at all (Quay Crossing)                   | Near: Shadow Step lands beside or in front if a wall is behind. Here it must refuse instead                                                                                                                       |
| The moment after a monster's blow (Hushsteel)                          | **New,** small: each ordinary blow is one place in the code                                                                                                                                                       |
| A guard for oneself, for one hit or 3 seconds                          | Near: the Brawler's Grit, the Guardian's guards                                                                                                                                                                   |
| Running effects kept when the game closes in a fight                   | Have: on a trip the whole fight is saved, pending strikes included. Each new effect gets a test for it                                                                                                            |
| One second between two skills; the computer sees a cast a second late  | Have both, with the same numbers                                                                                                                                                                                  |

**What level 1 has to offer them.** I watched 80 battles in the goblin town with an Archer, and 80 with an Assassin, on
no path, beside a tank and a healer, at levels 15 and 30 against goblins 2 and 3 times as strong. The computer played
them:

| Path        | What it lives on                                         | How often it was there                                                         |
| ----------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Stillstring | 1.2 seconds still, and 6 metres off                      | 22 of 100 shots. With Range Stake and its mastery (0.4 seconds, 3 metres) 48   |
| Rainwright  | A pack that stays for the second fall, 1.5 seconds later | 68 of 100 monsters were alive and still there. About 3 stood in the first fall |
| Gatekite    | A monster within 2.5 metres of whom it hunts             | 68 of 100 shots                                                                |
| Stitchknife | A monster that lives 6 seconds after the first cut       | 18 of 100 monsters they had cut and that fell                                  |
| Gloamstep   | A monster's back                                         | 15 of 100 blows, without trying. 40 of 100 were on a monster hunting them      |
| Hushsteel   | 1.5 seconds after a monster's ordinary blow              | 69 of 100 blows. The warchief: never                                           |
| Hushsteel   | A cast to break                                          | 7 in a battle, nearly all by shamans                                           |

What follows from it, for the building:

- **A Stillstring by themselves** must learn to stand: a place some 7 metres off (ours stand at 6, just on the edge)
  and no small steps while nothing is near. Otherwise the path is only for the player's own hand.
- **A Gloamstep by themselves** must learn to walk round behind. Our fighters already do so round a shield goblin.
- **A Stitchknife** must sew only what will last: a boss, a captain, or the one with the most health.
- **A Gatekite's** extra hit would come by itself whenever it is ready. The choice is in its skills, not in its passive.

## 3. The numbers

ChatGPT knew our waits and our plain attacks this time, so its numbers are ours already: an Archer's shot every 1.2
seconds, an Assassin's blow every 0.9, one metre is 20 of our units. No translating is needed. **But it was not told how
hard our skills hit, and there it guessed too low for the Assassin.**

Damage to one monster, each second, as a share of attack. Worked out, not played: everything lands, no armor, critical
hits by chance counted in, every skill used whenever it is ready and always at its best moment. In a real fight all of
these are lower. I checked the "no skill" and "Bleed" rows of the Assassin in the game against a monster that stands
still: 153 and 235.

| Archer                                         | Share | Assassin                               | Share |
| ---------------------------------------------- | ----- | -------------------------------------- | ----- |
| No path, plain shots only                      | 105   | No path, plain blows only              | 158   |
| No path, the best skill (1 star knows one)     | 125   | No path, Bleed (1 star knows one)      | 232   |
| No path, the two best (2 and 3 stars)          | 142   | No path, Bleed and Shadow Clone        | 276   |
| No path, all four (6 stars)                    | 165   | No path, the four best (6 stars)       | 310   |
| Stillstring, always settled                    | 188   | Stitchknife                            | 253   |
| Stillstring, never settled                     | 172   | Gloamstep, always from behind          | 215   |
| Gatekite, on a goblin near its prey            | 166   | Gloamstep, alone and so from the front | 173   |
| Rainwright, one that stays for the second fall | 147   | Hushsteel, with an opening every 2 s   | 221   |
|                                                |       | Hushsteel, against the warchief        | 182   |

- **The Archer's are about right.** The Rainwright is low against one and meant to be: it is for packs.
- **The Assassin's are not.** Two reasons: Bleed is very strong (a plain blow, half their attack each second for 6
  seconds, a sure critical hit, and all that every 7 seconds), and the package's skills never strike critically, while
  a third of an Assassin's plain blows do. A Stitchknife's own wound does less than the Bleed it replaces.
- **Decided: they may go up while building,** so that each path is a step up from none, not several times stronger, with a
  healer still worth more. I keep every rule and wait, and raise the plain blow and the signature first, then the skills, until
  each path wins clearly more than no path. Not the ultimates: with the Mage, great blows at the start of a fight made
  a healer matter less.
- **A Seam's ticks would pass armor by,** as today's Bleed does. The package takes the armor off each of its six small
  ticks, which would eat most of them on deeper levels.
- **Distances, lengths and waits** stay the package's. So do the two ranks and the masteries.

## 4. Your rules, one by one

| Your rule                                              | What in the package touches it                                                                                                                       | What we do                                                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| No healing or shielding of friends                     | **Kept.** I went through all 54 skills and the 12 masteries: none does. Gatekite's two circles lie round a friend, but only hurt and hold monsters   | A test will hold that no health but the user's own ever goes up                                                                   |
| Healing only from healers, potions, own skill and gear | Waxed Cord, on its user alone                                                                                                                        | **Decided (6).**                                                                                                                  |
| A healer stays worth more                              | The paths slow, pin, push and break casts, so less is hurt and less is healed. Against that, whoever gives up Blood Thirst heals themselves far less | Measured with a healer and with someone else in their place, as the Mage's were                                                   |
| No retreat, nothing that ends a fight                  | Lantern Out hides. Dark Sleeve and Crossguard only lessen blows                                                                                      | **Decided (4).** A test will hold that the monsters stay awake and remember                                                       |
| Nobody is brought back, no death refused               | **Kept.** Nothing does                                                                                                                               | Wounds, rains and openings end with whoever made them                                                                             |
| The dash stays as it is                                | **Kept.** No skill starts, shortens or uses it. Quay Crossing is a jump of its own, as Shadow Step is today                                          | A test will hold that no path changes its wait or length                                                                          |
| Six buttons                                            | **Kept.** Attack, signature, three chosen, ultimate. Every count and eye sits on a button that is there already                                      | Dash stays where it is, as for the other paths                                                                                    |
| No mana, no new bar                                    | **Kept.** Waits and moments only                                                                                                                     | Built on top of the game without mana                                                                                             |
| Flashes only on the monster struck                     | **Kept**                                                                                                                                             | The rain's closing ring and a monster's "open" sign are small marks on the ground or over its head                                |
| A newer version never makes a kept town easier         | A path makes its champion stronger                                                                                                                   | Nobody is given one: it has to be reached and chosen. Under 8A a kept 3-star champion may choose at once: say so with your answer |
| Tests stay on dungeon level 1                          | Paths belong to level 15 and up                                                                                                                      | Measured on level 1's goblins made stronger, as `npm run paths` does. What ignores armor cannot be judged there                   |

## 5. What must change in the code

**The save:** nothing new in shape, `path: { id, slots, mastery }` as now. Each path's name is one word, as the code likes
it. One save step that gives nobody anything, so that an older copy of the game leaves the town alone.

**New files,** so that none grows past 600 lines: one each for the Archer's and the Assassin's rules, and a second table,
since `js/pathtables.js` would become about twice as long with these.

**Room.** The one-file game may be 3,150 KB, and that limit is not to be raised. The three Mage paths took about 40 KB.
I expect 50 to 60 KB for these six, and the three healer paths come on top. If a step does not fit, I say so and stop. The
painted pictures are counted apart. The phone app would need 54 new ones, for the skills; until then the drawn signs do.

**The Godot version** gets the same rules later, by whoever moves them there. Nothing here is hard for it.

## 6. The order of building

Each step can be merged alone, and the game is whole after each. The sizes are against the Mage's paths: a small step is
like the Veilweaver's own rules, a large one like the Storm Thief with all its tests.

| Step                                                                                                                                          | Size   |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **A. What they share (built):** a weapon's shot on a path, a path's own order of skills, a second table. Armor ignored for a hit comes with D | Medium |
| **B. Rainwright (built, section 8):** the simplest, most of it was there                                                                      | Small  |
| **C. Gatekite (built, section 9):** the gap, the push away from a friend, circles round a friend                                              | Medium |
| **D. Stillstring (built, section 9):** standing still, the feather, and a computer that holds its ground                                      | Medium |
| **E. The Archer's three measured and mended (done, section 9),** with and without a healer                                                    | Medium |
| **F. Stitchknife:** a wound for each Assassin                                                                                                 | Medium |
| **G. Hushsteel:** openings, the one-hit guard, a sign on the monster                                                                          | Medium |
| **H. Gloamstep,** last: a monster's back, hiding without being forgotten, and a computer that walks round behind                              | Large  |
| **I. The Assassin's three measured and mended.** Their numbers must go up, so this is not a formality                                         | Large  |

The Archer's (B to E) and the Assassin's (F to I) need A but not each other, so two can build at once. Question 8 can wait: it is one number.

## 7. How far to trust this

- Sections 2 to 6 were written before anything was built. Section 2's shares are from battles on dungeon level 1, by the computer, with champions
  **on no path**: one who plays for the moment will find it more often.
- Section 3's table is arithmetic. It compares the paths with each other and with today, and says nothing of who wins.
- The battles were watched on the game that still has mana. I did not count them again without it.

## 8. The Rainwright, as built

Every number is the package's. What is ours:

- Mud Scatter, the fan and the rest count a monster that is asleep only where the player aims at it.
- One fall of arrows hits at most 6 monsters, as the Mage's areas do.
- By themselves they never leave the monster the tank fights for a better shot, nor whom your battle plan names.
- The circle of a second fall is drawn on the ground, with a ring in it that closes as the time runs out.
- The nine pictures are drawn signs until painted ones come.

`npm run paths -- 40 archer hard` (2 January 2027, the game without mana): all three of the party at the level, goblins 2, 3 and
3.5 times as strong, 40 battles and 40 road trips a row. Luck alone can move a share by 16 points. Won of 100, no path, then Rainwright:

| Level, and who is beside them | Goblin town | Road  |
| ----------------------------- | ----------- | ----- |
| 15, a healer                  | 43, 73      | 5, 38 |
| 30, a healer                  | 28, 68      | 0, 30 |
| 40, a healer                  | 20, 55      | 0, 35 |
| 15, another Archer            | 0, 3        | 0, 0  |
| 30, another Archer            | 0, 3        | 0, 0  |
| 40, another Archer            | 0, 13       | 0, 3  |

- **A clear step up from no path, and a healer is still worth far more than a second Archer.**
- An Archer starts far below a Mage here: no path won 70, 77 and 80 of 100 in the town for a Mage beside a healer.
- Nobody has tried it by hand or on a real phone.

## 9. The Gatekite and the Stillstring, as built

Every number is the package's. What is ours:

- **The Stillstring keeps their place** while there is a monster to shoot at 6 m or more away, though the party's line has moved
  on. Without that the computer walked them back into line a third of the time, they hardly ever stood the 1.2 seconds, and they
  did worse than an Archer on no path. They also stand further behind the front (8.5 m, not 6).
- The boss, or whatever is close to a friend, may be shot at although the tank fights something else: that is what these two are
  for. Whom your battle plan names still comes first.
- Gate Bolt, Rivet Shot and the other single shots, tapped by you, hit whoever you told them to attack; then whom the skill is
  for; then the nearest.
- A big monster is pushed half as far, as by every push in the game.
- While the next shot is a settled one, ◉ stands on the attack button. The red feather shows as a red ring under its monster.
- The eighteen pictures are drawn signs until painted ones come.

`npm run paths -- 60 archer hard` (2 January 2027): as in section 8, with 60 a row. Luck alone can move a share by 13 points. Won
of 100: no path, Rainwright, Gatekite, Stillstring.

| Level, and who is beside them | Goblin town    | Road         |
| ----------------------------- | -------------- | ------------ |
| 15, a healer                  | 35, 73, 45, 35 | 3, 38, 8, 18 |
| 30, a healer                  | 25, 68, 47, 28 | 0, 25, 8, 2  |
| 40, a healer                  | 18, 60, 47, 23 | 0, 42, 22, 0 |
| 15, another Archer            | 0, 3, 2, 2     | 0, 0, 0, 0   |
| 30, another Archer            | 0, 3, 3, 2     | 0, 0, 0, 0   |
| 40, another Archer            | 0, 13, 2, 2    | 0, 2, 2, 0   |

One lone monster that stands still, 80 seconds, by the computer, with a bow (damage a second, in shares of the Archer's attack):

| Level 30                | None | Rainwright | Gatekite | Stillstring |
| ----------------------- | ---- | ---------- | -------- | ----------- |
| A boss                  | 1.01 | 1.08       | 1.29     | 1.58        |
| A goblin, on the Archer | 1.09 | 0.95       | 1.09     | 1.53        |
| A goblin, on the tank   | 1.08 | 0.94       | 1.25     | 1.43        |

A real boss with nobody beside him, a whole party (tank, healer, Archer) of that level, goblins as strong as in the first table, 60
fights a row (a separate measurement, 2 January 2027). Every fight was won; seconds until he fell:

| Level and boss        | None | Rainwright | Gatekite | Stillstring |
| --------------------- | ---- | ---------- | -------- | ----------- |
| 15, the warchief      | 46   | 44         | 40       | 36          |
| 30, the warchief      | 48   | 46         | 40       | 36          |
| 40, the warchief      | 47   | 45         | 39       | 35          |
| 15, the Granary Troll | 24   | 24         | 22       | 21          |
| 30, the Granary Troll | 25   | 24         | 21       | 21          |
| 40, the Granary Troll | 24   | 23         | 20       | 21          |

So the Stillstring is the quickest against the warchief (about a quarter less time than no path), and level with the Gatekite against
the troll. Against a warchief three times stronger still, all three paths always won and an Archer on none hardly ever at levels 30
and 40: a path's arrow breaks his war horn, a plain Archer's does not.

- **Each has its own place:** the Rainwright for crowds, the Gatekite for keeping the party alive, the Stillstring for a boss.
- **Goblins come in crowds, so here the Stillstring is no better than no path.** Whether that is right for the deeper levels, with
  their bosses, is not measured: tests stay on level 1.
- A healer is still worth far more than a second Archer.
- Nobody has tried them by hand or on a real phone.

## 10. The Assassin's paths, as built

The rules and waits are the package's, its damage is not: it was raised, as you allowed (question 6). What is ours:

- **A monster's back** is the side away from whoever it hunts, 60 degrees to each side. So alone you hardly ever reach one.
- **By themselves a Gloamstep walks round behind** a monster that hunts somebody else, and uses each great blow at its moment.
- **Hiding ends nothing.** Monsters stay awake and remember; nobody rests meanwhile, and alone they come on again after 3 seconds.
- **Quay Crossing is refused, and not spent,** where there is no room behind the monster, or it hunts the Assassin.
- **Waxed Cord** gives 3% of their own health, only below half health and only from the monster with their Seam. No other skill
  of the nine and none of the other two paths gives anybody health.
- On the attack button a small sign stands for the stitches done, an open monster, or a blow from behind.
- The 27 pictures are drawn signs until painted ones come.

**The raise.** Plain blows, the Seam and the other skills do about a third more (Stitchknife) to half more (the other two). The three
ultimates, the passives' shares, the waits and the 3% are the package's. Fought by the computer, beside a tank, 120 seconds on one
monster that strikes (damage a second, in shares of the Assassin's attack, level 30):

| On one monster      | No path | Stitchknife | Hushsteel | Gloamstep |
| ------------------- | ------- | ----------- | --------- | --------- |
| The package's       | 2.38    | 2.25        | 2.00      | 1.97      |
| Raised (the game's) | 2.38    | 2.93        | 2.84      | 2.79      |

`npm run paths -- 60 assassin hard` on the goblin town, 60 battles a row (luck alone can move a share by 13 points). Won of 100:

| Level, with a healer | No path | Stitchknife   | Hushsteel     | Gloamstep     |
| -------------------- | ------- | ------------- | ------------- | ------------- |
| 15                   | 18      | 35, raised 35 | 28, raised 43 | 23, raised 33 |
| 30                   | 10      | 17, raised 22 | 23, raised 32 | 20, raised 18 |
| 40                   | 12      | 13, raised 25 | 15, raised 25 | 10, raised 32 |
| The three together   | 13      | 22, raised 27 | 22, raised 33 | 18, raised 28 |

- **Each is now a step up from no path,** about twice as many towns won, and not several times stronger.
- **A healer is worth far more:** with an Archer in the healer's place, 0 to 2 towns of 100 are won, whatever the path.
- **The road says nothing here:** against goblins this strong nobody reached its end, with or without a path.
- Measured on level 1 only, and nobody has tried them by hand or on a real phone.
