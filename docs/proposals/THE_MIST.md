# The Mist — design proposal

Status: **draft for the owner to review**. Nothing here is built yet. Written 20 December 2026
from the owner's answers; open questions are in section 11.

## 1. In one paragraph

Skyhold becomes a walled town surrounded by mist. Only one district of the town is open at the
start; more open as the town grows. The mist is the dungeon. Its first level is the land around
the walls, cut into **seven zones like slices of a pie**, each with its own kind of monster
(wraiths, winter beasts, the undead and so on) and each harder the further it reaches from the
walls. At the far end of every zone stands a **way into the next level of the mist**: a tower
that climbs up, a passage underground, a road under the water. A party steps through the town portal and lands somewhere random outside the walls.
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
  milestones (proposal: reaching a new mist zone or level, or the town's level).
- The existing buildings (plots, jobs, the lodge, the Magic Tower, the market, Living Hold's
  quests and bonds) move into those districts rather than being replaced.

## 4. The mist: seven zones, then deeper levels

**Mist level 1** is the land all around the town walls, split into seven zones like slices of a
pie. Each zone starts at the walls and runs outward, and **the further out, the harder the
monsters**: near the walls even a starting party should survive; at the far edge only a strong
one will.

At the far edge of each zone is a **gateway into mist level 2**, and every zone's gateway is
different (the owner's examples: a tower that takes you up, a way underground, a way underwater).
**Each zone has its own level 2; all seven meet at one level 3.** Zone 1's gateway leads to
zone 1's own level 2 (not shared with the other zones): seven separate paths, such as a sky
path, a deep path and a sea path. At the end of every level 2 the paths all reach **the same
entrance to level 3**, so whichever way a party went, they arrive at the same place. What lies in
each level 2 and in level 3 is not designed yet. **The mist goes deeper than level 3**; those
levels are not designed yet either.

**Later trips get easier as the champions grow stronger.** A strong party cuts through the
monsters of the nearer zones and levels quickly, so crossing sideways on level 1 or heading
straight down wastes far fewer of the 7 days. Early trips are spent mostly near the walls;
later ones reach far zones and deep levels with time to spare.

**A party can always go back up.** If they cannot push further (too hard, low on food, hurt),
they can return to an earlier level of the same zone, and from level 1 cross into other zones.

**Only level 1 lets you cross sideways.** On level 2 and below a party cannot walk into a
neighbouring zone's level; the only way to another zone is back up to level 1 and across. So it
matters to reach the right zone on level 1 before going down.

**The zones sit side by side in a circle around the walls, and a party travels between them on
foot, going left or right around the town.** To get from zone 1 to zone 4 they must cross zones
2 and 3 (or go the other way, through 7, 6 and 5). With only 7 days out and a random landing
spot, where you land matters: a party that needs something from a far zone has to cross every
zone in between, with those zones' monsters and dangers, and still be able to eat on the way.

**Every zone is open from the start, but each one is large.** Nothing locks a zone; distance and
danger do. Crossing a single zone should take a good part of a trip, so reaching a far zone (or a
zone's far edge, where its gateway stands) is a real journey that a party plans for.

| Zone | Theme (proposal)                                     | Its gateway onward (proposal)        |
| ---- | ---------------------------------------------------- | ------------------------------------ |
| 1    | Goblin outskirts (today's goblin town as a stand-in) | An old goblin mine: **underground**  |
| 2    | Wraith marsh                                         | A drowned temple: **underwater**     |
| 3    | Bandit ruins                                         | A broken watchtower: **up**          |
| 4    | Winter wastes (frost beasts)                         | Ice caves under a frozen peak        |
| 5    | Undead fields                                        | A great crypt: **underground**       |
| 6    | Burning lands                                        | A volcano's throat                   |
| 7    | Thornwood (giant beasts and spiders)                 | A tree so tall it reaches the clouds |

- **The goal is to gather, not to clear.** There is no "kill them all": a trip is about bringing
  back as much as possible (food, materials, loot) before the 7 days end and the party is pulled
  home. Out there the party also finds **clues to what the mist is** (proposal: ruins, journals of
  those lost before, strange objects, survivors). Clues lead outward, towards the gateway at the
  zone's far edge, and from there into the next level. The truth, and the way out, lie at the
  deepest level of the mist. (Still to settle: what opens a gateway, section 11, H; how the
  zones and levels connect, section 11, J.)
- **"Level 1" for testing is the goblin zone of mist level 1**: every test, balance case and
  soak run stays there, near the walls.
- Each zone has its own monsters, weather, ground, food sources and dangers (cold in the winter
  zone drains food faster; wraiths drain mana; and so on). The deeper out, the better the hunting
  and loot, and the worse the danger.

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
| Dungeon levels (goblin town is level 1)     | The mist's zones and levels; the goblin town becomes the goblin zone                 |
| Dungeon runs end when the party leaves      | A trip lasts 7 days; no leaving early                                                |
| Wildgate expeditions (seasons, ingredients) | Folded into the mist (gathering and hunting), or kept for those at home (question E) |
| Dungeon breaks (town defense)               | Monsters from the mist attack the walls (kept)                                       |
| One game day = one real day                 | One game day = one real hour                                                         |
| No tax                                      | Daily tax; no money means death                                                      |

## 10. Building it, step by step

1. **This document**, agreed with the owner.
2. **The new clock** (one day per hour) and the 30-day wait, with no other change.
3. **The trip loop in the goblin zone:** portal, random landing, 7 days, rations and hunger, return
   from anywhere. Goblins as stand-ins. The owner plays it to judge the fun.
4. **Tax and death by poverty.**
5. **The town districts** and the first unlock.
6. **The other six zones**, one at a time, each with its own monsters and look; then the
   gateways and mist level 2.
7. **Art:** the town in the dark-fantasy style and each zone's look, made in Meshy. The art and
   speed check (docs/proposals/ART_DIRECTION.md, section 16) comes before the first new art.

Each step is tested on the goblin zone only, and every save upgrade is checked so it never makes the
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
- **F. District unlocks:** by reaching new zones or levels, by town level, or both?
- **H. Opening a gateway.** Proposal: each zone hides a few key clues; finding enough of them
  opens its gateway to the next level. Other choices: simply reaching it alive, or a guardian to
  defeat in front of it.
- **J. How zones and levels connect.** Settled: the zones touch each other in a circle and a
  party walks between them on level 1; each zone has its own level 2, and all seven level 2s lead to
  the same level 3 entrance; a party
  can go back to earlier levels. Every zone is open from the start, but each is large, so far
  zones are a long walk. No crossing sideways below level 1. The mist goes deeper than level 3. Still open: how many levels there are, and what lies below level 3.
- **I. The story.** Who tells it (an old scholar in town, the journals you find, the mist itself)?
  What the mist really is: not decided yet; ideas to be suggested.
- **G. Losing everyone:** if every champion dies (in the mist or of poverty), the town falls, as
  today (a new town starts over)?
