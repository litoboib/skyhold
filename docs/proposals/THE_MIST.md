# The Mist — design proposal

Status: **draft for the owner to review**. Nothing here is built yet. Written 20 December 2026
from the owner's answers; open questions are in section 11.

## 1. In one paragraph

Skyhold becomes a walled town surrounded by mist. Only one district of the town is open at the
start; more open as the town grows. The mist is the dungeon: seven rings around the walls, each
harder than the last and each with its own kind of monster (wraiths, winter beasts, the undead
and so on). A party steps through the town portal and lands somewhere random outside the walls.
From then on they are **locked out for 7 days**: they hunt, gather and eat to stay alive, and
when the 7 days are up they are pulled back to town from wherever they stand. Champions who went
out cannot go again for 30 days. Those who stay home run the town and live their lives, and
everyone must pay tax: a champion with no money dies. Permadeath stays: the dead stay dead.

**The goal of the whole game: find out what the mist is, and how to get out of it.** Each trip
is about surviving and bringing things home; the story is about the mist itself.

## 2. Time

- **One day lasts one real hour.** Today the town clock follows real time (one game hour is one
  real hour, js/hold.js), so this speeds the whole world up 24 times: day and night, work hours,
  seasons, the lodge's meals and every hourly event.
- **Seven days in the mist = 7 hours of play. The 30-day wait = 30 hours of play.** The whole
  world (mist and town) only moves while the game is open.
- **Sleeping speeds time up** for the party in the mist (for example 4×), but while they sleep
  they gather less, find less and are easier to ambush. They still get hungry.
- The mist's clock only runs while you are in the game (section 11, A).

## 3. The town

- Walled and round, as in the Stonebridge sketch: a keep, a great square, a church, a market,
  a smithy, a healers' guild, an inn and gates.
- **Districts open one at a time.** The game starts with one district (proposal: the Great
  Square with the smithy, healers and inn around it). Others open as the town reaches
  milestones (proposal: clearing a mist ring, or the town's level).
- The existing buildings (plots, jobs, the lodge, the Magic Tower, the market, Living Hold's
  quests and bonds) move into those districts rather than being replaced.

## 4. The mist: seven rings

| Ring | Theme (proposal)                                     | Unlocks after  |
| ---- | ---------------------------------------------------- | -------------- |
| 1    | Goblin outskirts (today's goblin town as a stand-in) | start          |
| 2    | Wraith marsh                                         | ring 1 cleared |
| 3    | Bandit ruins                                         | ring 2         |
| 4    | Winter wastes (frost beasts)                         | ring 3         |
| 5    | Undead fields                                        | ring 4         |
| 6    | Burning lands                                        | ring 5         |
| 7    | The heart of the mist (bosses)                       | ring 6         |

- **The further out, the harder the monsters.** Ring 1, just outside the walls, is the
  gentlest: a starting party should survive it.
- **The goal is to gather, not to clear.** There is no "kill them all": a trip is about bringing
  back as much as possible (food, materials, loot) before the 7 days end and the party is pulled
  home. Out there the party also finds **clues to what the mist is** (proposal: ruins, journals of
  those lost before, strange objects, survivors), and the clues found in one ring point the way
  into the next. The truth, and the way out, lie at the heart of the mist in ring 7. (Still to
  settle: exactly what opens the next ring, section 11, H.)
- **Ring 1 is "level 1"**: every test, balance case and soak run stays in ring 1.
- The rings are bands around the walls. A party can walk outward into harder rings or stay
  close; the deeper they go, the better the hunting and loot, and the worse the danger.
- Each ring has its own monsters, weather, ground, food sources and dangers (cold in the winter
  ring drains food faster; wraiths drain mana; and so on).

## 5. Going out

1. Choose who goes (up to 3, the party cap). Only champions who have waited out their 30 days
   can go.
2. Step through the portal: the party lands at a **random spot just outside the walls**.
3. For 7 days (7 hours) the party lives in the mist: explore, fight, hunt, gather, camp, sleep.
4. When the 7 days end, the party is **pulled back to town from wherever they are**.
5. Those champions now wait 30 days before they can go out again.

**Lucky portals:** now and then a portal appears out in the mist. It is a lucky event (see
question C for what it does).

## 6. Staying alive

- **Rations:** the party takes food from the town's pantry when they leave. Each champion eats
  each day.
- **Hunger bar:** when there is nothing to eat, a champion's hunger bar falls. **At 0 they
  die.** Hunting monsters and gathering (herbs, berries, fish) refill rations.
- **Health and mana** follow the owner's rules: no healing in combat except a healer's spells
  and potions; out of combat they slowly refill; they come back to full at home; every battle
  starts at full health and mana.

## 7. Those who stay in town

- They work, train, court, marry, trade and keep the town running (the Living Hold systems).
- **Tax:** every champion pays tax (proposal: once a day, from their own coin, `life.coin`).
  A champion who cannot pay **dies**. Workers already earn coin at noon and 5 pm; champions out
  in the mist pay from what they carry or owe it on return (question D).

## 8. The owner's rules

All stay: permadeath, no save export or import, parties of up to 3 (was 5), no healing in combat
except healers and potions, full health and mana at the start of each battle, one starter
weapon plus starter clothes, seeded randomness, phone first.

## 9. What changes in today's game

| Today                                       | With the mist                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| Dungeon levels (goblin town is level 1)     | The seven mist rings; the goblin town becomes ring 1's first area                    |
| Dungeon runs end when the party leaves      | A trip lasts 7 days; no leaving early                                                |
| Wildgate expeditions (seasons, ingredients) | Folded into the mist (gathering and hunting), or kept for those at home (question E) |
| Dungeon breaks (town defense)               | Monsters from the mist attack the walls (kept)                                       |
| One game day = one real day                 | One game day = one real hour                                                         |
| No tax                                      | Daily tax; no money means death                                                      |

## 10. Building it, step by step

1. **This document**, agreed with the owner.
2. **The new clock** (one day per hour) and the 30-day wait, with no other change.
3. **The trip loop in ring 1:** portal, random landing, 7 days, rations and hunger, return
   from anywhere. Goblins as stand-ins. The owner plays it to judge the fun.
4. **Tax and death by poverty.**
5. **The town districts** and the first unlock.
6. **Rings 2 to 7**, one at a time, each with its own monsters and look.
7. **Art:** the town in the dark-fantasy style and each ring's look, made in Meshy. The art and
   speed check (docs/proposals/ART_DIRECTION.md, section 16) comes before the first new art.

Each step is tested on ring 1 only, and every save upgrade is checked so it never makes the
game easier.

## 11. Open questions for the owner

- **A. Time while the app is closed — decided (20 December): the mist only runs while you are
  in the game.** A trip's days, hunger, fights and gathering stop while the game is shut and
  carry on when you come back, so a party never starves while you sleep. A 7-day trip takes 7
  hours of play. The town pauses too: tax, the 30-day wait and town life
  stop while the game is shut, so the whole world only moves while you play. (Today the town
  clock follows real time even when the game is closed; that changes.)
- **B. Playing 7 hours.** A trip is 7 real hours. Is the party meant to act on its own (auto
  hunting and camping) when you are not steering, with you dropping in to fight and choose?
- **C. Lucky portals.** What does one do: send the party home early with their loot, lead to a
  treasure vault, or open a small bonus dungeon?
- **D. Tax:** how much, how often, and does a champion in the mist pay too? Can the town (or a
  friend) pay for a champion who is broke?
- **E. Wildgate expeditions:** fold them into the mist, or keep them for champions at home?
- **F. District unlocks:** by clearing rings, by town level, or both?
- **H. Opening the next ring.** Proposal: each ring hides a few key clues; finding enough of them
  reveals the way through to the next ring. Other choices: reaching the ring's outer edge alive,
  or a guardian to defeat at its edge.
- **I. The story.** Who tells it (an old scholar in town, the journals you find, the mist itself)?
  Do you already have an idea of what the mist really is, or should I suggest a few?
- **G. Losing everyone:** if every champion dies (in the mist or of poverty), the town falls, as
  today (a new town starts over)?
