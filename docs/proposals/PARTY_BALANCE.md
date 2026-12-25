# Which parties can win the goblin town

Status: **measured, nothing changed.** Every amount is the owner's. Question 1 is answered
(25 December 2026); questions 2 and 3 are still the owner's to answer.

How it was measured: the game played level 1 (the goblin town) by itself, 200 battles for each
number, led by a simulated careful player who steps out of red circles and breaks casts
(`node scripts/parties.js`). Every party has a tank. Luck moves a number by about 3 to 5 points.
Measured on the whole joined game of 25 December, 01:00 UTC (`1340f36`: class skills, support skills,
more goblins, self-recovery, costly potions). Second stars: four of the parties on that game, all
fifteen on the join two hours before. **Not measured:** parties with an enhancer or sabotager,
parties without a tank, a whole trip from start to end, and the trials of single numbers on the
newest game (they are from the join before, where the table differed by a point or two).

## The table: first-star champions

Each cell: **battles won / won with nobody lost**.

- **Nothing new:** as summoned, without Second Wind, Blood Thirst or gear of renewal.
- **Skills and gear:** the tank has Second Wind, a Brawler or Assassin has Blood Thirst, and everyone
  wears a ring and a pendant of renewal (power 5).
- **Potions:** nothing new, but five Regular healing potions between them (in brackets: how many
  they drank in a battle).

| With the tank          | Nothing new | Skills and gear | Potions          |
| ---------------------- | ----------- | --------------- | ---------------- |
| Healer + Archer        | 97% / 85%   | 99% / 93%       | 99% / 96% (0.6)  |
| Healer + Assassin      | 92% / 80%   | 96% / 86%       | 98% / 92% (0.8)  |
| Healer + Brawler       | 92% / 80%   | 96% / 86%       | 99% / 93% (0.8)  |
| Healer + Mage          | 100% / 93%  | 100% / 97%      | 100% / 99% (0.3) |
| Healer + Necromancer   | 97% / 89%   | 100% / 94%      | 100% / 99% (0.4) |
| Archer + Assassin      | 78% / 65%   | 96% / 87%       | 96% / 92% (1.2)  |
| Archer + Brawler       | 87% / 62%   | 97% / 78%       | 99% / 92% (1.1)  |
| Archer + Mage          | 97% / 89%   | 99% / 97%       | 100% / 99% (0.4) |
| Archer + Necromancer   | 94% / 82%   | 99% / 96%       | 100% / 99% (0.6) |
| Assassin + Brawler     | 47% / 32%   | 71% / 42%       | 77% / 58% (2.8)  |
| Assassin + Mage        | 88% / 77%   | 100% / 94%      | 99% / 98% (0.8)  |
| Assassin + Necromancer | 88% / 69%   | 96% / 87%       | 99% / 94% (1.2)  |
| Brawler + Mage         | 95% / 76%   | 99% / 92%       | 100% / 98% (0.6) |
| Brawler + Necromancer  | 90% / 64%   | 97% / 82%       | 99% / 95% (1.0)  |
| Mage + Necromancer     | 97% / 92%   | 100% / 99%      | 100% / 99% (0.4) |

**Second-star champions:** every one of these parties won all 200 battles and lost nobody (one
death in 200 for Assassin + Brawler), with or without a healer, with or without anything new.

## Out in the Mist

Single fights as a trip meets them, rested, 60 of each kind in the woods and on the ice
(`npm run balance:mist`, with four parties added for this). Champions as the game summons them: the
tank has Second Wind, nobody has gear of renewal or potions. Each cell: **fights won**.

| With the tank      | Zones 1 and 2, ambushes | Zone 3 | Zone 4 | The boss |
| ------------------ | ----------------------- | ------ | ------ | -------- |
| Healer + Mage      | 100%                    | 96%    | 71%    | 48%      |
| Healer + Assassin  | 100%                    | 90%    | 54%    | 22%      |
| Healer + Brawler   | 99%                     | 83%    | 36%    | 13%      |
| Archer + Mage      | 100%                    | 87%    | 66%    | 21%      |
| Assassin + Mage    | 100%                    | 91%    | 48%    | 10%      |
| Assassin + Brawler | 99%                     | 79%    | 27%    | 3%       |
| Archer + Brawler   | 99%                     | 77%    | 29%    | 3%       |

Near the wall a party without a healer is as safe as one with. Deep in (zone 4) and against a boss
the healer shows: the same fighter does clearly better with a healer beside them than with a second
fighter (Mage: 48% against 10 to 21% at the boss). This says nothing yet about a whole trip, with
hunger and one fight after another.

## What it means

1. **No party is hopeless.** The weakest is tank + Assassin + Brawler: it wins half its battles with
   nothing new, and about three in four with skills and gear or with potions.
2. **A party can venture without a healer.** With skills and gear, nine of the ten pairs win at least
   96 battles in 100 and lose nobody in 78 to 99 of them. With nothing new it is 62 to 92.
3. **A healer is not clearly worth more in the goblin town; deep in the Mist it is.** With the same kit a healer party is a few
   points safer than most pairs, but a pair with a Mage, or Archer + Necromancer, is as safe as any
   healer party: fighters who kill quickly protect the party as well as healing does. This was already
   so before the new skills (Mage + Necromancer 92%, the best healer party 93%).
4. **Potions do as much as skills and gear, at a price.** Five Regular potions make almost every pair
   as safe as a healer party, and they drink about one a battle; one costs more than a day's first
   win pays.
5. **Second-star parties cannot lose level 1,** whatever they bring. That is the stars' strength, not
   the new skills.

## What one number would do (measured, 100 or 200 battles; not changed)

Tried on the join just before (`10a85b0`), on four parties: the weakest, the strongest and two
between.

| One number changed                           | Second-star parties                                     | First-star parties                                           |
| -------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| A second star's strength 1.6 → 1.4           | Assassin + Brawler 98% / 96%, the rest still 100%       | (unchanged)                                                  |
| ... → 1.2                                    | Assassin + Brawler 91% / 84%, the rest 96% safe or more | (unchanged)                                                  |
| Goblins hit 1.25 times as hard               | still 98% safe or more                                  | Assassin + Brawler 24% / 12%: hopeless                       |
| Goblins hit twice as hard                    | Assassin + Brawler 88% / 79%, the rest 97% safe or more | (not tried: far too hard)                                    |
| Goblins have 1.5 times the health            | Assassin + Brawler 99% / 95%, the rest unchanged        | Assassin + Brawler 16% / 11%, Archer + Necromancer 57% / 30% |
| Second-star fighters keep one skill, not two | no change                                               |                                                              |
| Assassin's health 0.75 → 1.05                |                                                         | Assassin + Brawler 55% / 33% (was 48% / 32%)                 |
| Brawler's attack 0.9 → 1.05                  |                                                         | Assassin + Brawler 54% / 34%                                 |
| First-star fighters know two skills, not one |                                                         | Assassin + Brawler 61% / 44%                                 |

So: no single number makes level 1 a danger to second stars without making it hopeless for first
stars; only the second star's own strength does, and it must fall a long way (1.6 to about 1.2). And no
single class number lifts Assassin + Brawler much: the tank is who falls (in 69 battles of 100), and
what helps is what keeps the tank up (Second Wind, gear, potions, or a healer).

## Questions for the owner

1. **Should a healer be worth more than this on level 1?** Today a party with a Mage is as safe
   without one. **Answered by the owner, 25 December 2026: "Healers and mages are worth more than
   other units."** So a Mage standing level with a healer is as meant, and nothing changes here.
2. **Is it right that second-star parties cannot lose the goblin town?** (Recommended: yes. Level 1
   is where first stars learn; deeper levels are where second stars should be tested, and those are
   not tuned yet.)
3. **Tank + Assassin + Brawler: leave it as the hard party, or help it?** (Recommended: leave it.
   Two close-range fighters and no healer is a risky choice the player can see, and skills, gear or
   potions already lift it from half to three in four.)
