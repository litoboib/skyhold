# Support skills when the computer plays them

Written by Claude, 25 December 2026, for the owner. **Nothing was changed to make this table:** no
number, no rule, no look. It only counts what happens today.

## 1. What was measured

- The goblin town (dungeon level 1), nobody steering: the computer leads the whole party.
- A tank, a healer and a third champion who knows **one** enhancer's or sabotager's skill, all of
  one star, as in `npm run balance`, with the same fixed dice. 40 battles for each of the 13 skills:
  520 battles, 4,561 fights.
- Made by `node scripts/supportuse.js` (add a number for more battles). It gives the same table
  every time.

## 2. Enhancers and sabotagers

"Uses a fight" counts every fight, the small ones too, where these skills are kept back (they are
used when three or more monsters are awake, or a captain or the boss).

| Skill      | Wins  | Uses a fight | Seconds of a fight it works | What it brought, for each use                           |
| ---------- | ----- | ------------ | --------------------------- | ------------------------------------------------------- |
| Vigor      | 15/40 | 1.0          |                             | 28% of a health bar not lost (20% of all damage)        |
| Fury       | 13/40 | 1.1          | 21%                         | 38% of a monster's health more (9% of all damage dealt) |
| Haste      | 8/40  | 1.2          | 21%                         | not counted as an amount                                |
| Ward       | 10/40 | 1.2          | 22%                         | 8% of a health bar not lost (8% of all damage)          |
| Focus      | 15/40 | 1.1          | 22%                         | 28% of a monster's health more (7% of all damage dealt) |
| Edge       | 9/40  | 1.1          | 22%                         | not counted as an amount                                |
| Pierce     | 15/40 | 1.0          | 21%                         | 15% of a monster's health more (4% of all damage dealt) |
| War Banner | 9/40  | 1.6          | 32%                         | not counted as an amount                                |
| Slow       | 14/40 | 1.0          | 20%                         | not counted as an amount                                |
| Hex        | 14/40 | 1.2          | 25%                         | 11% of a health bar not lost (11% of all damage)        |
| Silence    | 15/40 | 1.1          | 23%                         | 0.6 casts broken                                        |
| Wither     | 19/40 | 1.0          | 24%                         | 35% of a monster's health more (8% of all damage dealt) |
| Snare      | 13/40 | 1.5          | 8%                          | 2.6 monsters held                                       |

How to read the last column:

- **Health not lost** is damage the skill took off the party, as a share of one champion's health
  bar. Vigor's shield soaks it; Ward and Hex make each blow smaller.
- **A monster's health more** is the extra damage the party dealt while the skill was on.
- **Not counted as an amount:** Haste, Edge, War Banner and Slow change how fast or how surely blows
  land. Their worth shows in the wins column, not as an amount of health.
- **Wins** are out of 40 with that one skill in the party. One-star parties lose most battles in the
  goblin town whatever the skill (docs/proposals/PARTY_BALANCE.md); the column is for comparing
  skills with each other, not a verdict on any of them.

What stands out:

- **Vigor gives the most for one use** on the defending side: about a quarter of a health bar for
  each champion, a fifth of all the damage the party would have taken.
- **Ward gives the least for one use** (8% of a health bar), though it is on for as long as Hex.
  Hex takes off more (11%) because its amount is larger (40% less damage against Ward's 30%).
- **Fury and Wither bring about the same** (a third of a monster's health for each use).
  **Pierce brings less than half of that.**
- **Snare is used most often** (1.5 times a fight) and holds between two and three monsters each
  time, but they are held for only a small part of the fight (8%).
- **Silence breaks a cast about every second time it is used.** It is kept for a monster that is
  chanting; the other times it is used for its second effect (no critical hits).

## 3. The healer's spells

A one-star healer knows two of these nine, so each is rare taken over all fights. "Health given" is
for one use, as a share of one champion's health bar (for the two that heal everyone near, all of
them added together).

| Heal               | Kind             | Uses a fight | Health given, for each use | Ailments lifted |
| ------------------ | ---------------- | ------------ | -------------------------- | --------------- |
| Quick Balm         | at once          | 0.7          | 23% of a health bar        |                 |
| Mending Light      | at once          | 0.5          | 40% of a health bar        |                 |
| Spring Bloom       | over time        | 0.3          | 58% of a health bar        |                 |
| Verdant Renewal    | over time        | 0.2          | 45% of a health bar        |                 |
| Sunlit Grace       | after a prayer   | 0.1          | 44% of a health bar        |                 |
| Dawnbreak Radiance | after a prayer   | 0.1          | 45% of a health bar        |                 |
| Cleanse            | lifts an ailment | 0.1          |                            | 251 in all      |
| Gentle Tide        | everyone near    | 0.0          | 60% of a health bar        |                 |
| Choir of Dawn      | everyone near    | 0.0          | 72% of a health bar        |                 |

- The two quick heals are used most. Quick Balm gives about half of what Mending Light gives.
- The slow prayers (Sunlit Grace, Dawnbreak Radiance) are used rarely: a healer starts one only when
  no monster is close, and it is lost if one comes close before it ends.
- Cleanse lifted an ailment every time it was used; it is never used on someone who has none.

## 4. What the tests found (tests/rules/supportai.test.js)

Whole battles were watched step by step, with eight different parties. The computer **never**:

- cast anything on the dead, healed someone at full health, or cleansed someone with no ailment;
- threw a spell or laid a snare at a monster out of reach;
- healed someone less hurt while another in reach was more hurt (healing over time goes on a hurt
  tank first, as the rule says);
- walked a healer, an enhancer, a sabotager or a mage into the reach of a monster that fights hand
  to hand, except when backing away from another monster or leaving a red circle.

**One fault was mended.** When two friends were exactly as hurt as each other, the heal went to
whoever stood first in the party list, which was not always the tank. Now it goes to the tank, and
the mark shown while the button is held shows the same one.

## 5. For the owner to decide

**A skill used on a captain who is about to fall.** Enhancers and sabotagers keep their skills for
a fight worth it: three monsters or more, or a captain or the boss. A captain counts however little
health is left. In about one fight in a hundred (4 of some 560 watched), a ten-second skill was
used less than a second before the last monster fell: Slow with the captain at 3% of its health,
Vigor at 6%, Fury at 15%, Hex at 24%.

- **A.** Leave it. It is rare, and the skill is ready again 12 seconds later.
- **B.** The computer keeps the skill when the only monster left is below some share of its health
  (the owner names the share; a quarter would have stopped all four). This changes only what the
  computer does by itself, never what a player may do.

Until then a test holds today's way, and it changes with the answer.

Also worth knowing, not a fault: **these skills have no reach.** A Fury or a Hex works on the whole
party or on every monster that is awake, however far away. Once the party had chased a fleeing boss
and a Ward was cast with the boss 2,000 steps away (the shot of an archer carries 230). That is how
the skills are written; it only looks odd when a fight is strung out.
