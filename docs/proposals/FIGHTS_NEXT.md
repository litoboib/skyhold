# The next big step: fights

Status: **a proposal, 24 December 2026, partly built.** The first step (section 5) is built, with the
picks of section 6; what was built and its numbers are at the end of section 5. So are **D** (aim with
your thumb), **F** (Gather) and goblins **3** (knight), **4** (kobold) and **5** (archers) of section 4,
with pictures in `docs/looks/more-goblins.jpg`, and all the new skills of section 3 (the fighting
classes, the healers, the Enhancers and Sabotagers). Not built: G (Stagger), H (skill pairs), the
Warchief's charge and monsters 7 and 8. "Today" below means before all of that. The numbers in each
section were measured with that part alone, before they were put together.

**How to read it.** "Today" facts were checked in the code, and the file and line are given (like
`raidfight.js:862`, all in `js/` unless another folder is named). Numbers marked **(measured)** come
from letting the game play the goblin town (level 1) by itself with a party of three 1★ champions.
With 40 fights a case, a gap under about 15 points can be luck. Numbers for new things are first
guesses to tune.

## The short version

- **The biggest choice you make in a fight today is made between fights: whether to rest.** Resting to
  full before each pack takes a party from never winning to winning 9 times in 10 (measured).
- **Inside a fight there is little to do.** Everyone spends their own mana, most monsters
  just walk up and hit, and the red circle hurts no more than a normal blow.
- **Recommended first step:** make the goblin town a place where watching and tapping pays, with two
  goblins that have a trick, red circles worth leaving, and skills that wait for you.

---

## 1. Fights today

### What you really decide

The computer played the goblin town with a tank, a healer and an Assassin, 60 fights a row
(measured):

| How it was played                                        | Won |
| -------------------------------------------------------- | --- |
| Walk from pack to pack, touch nothing else               | 0%  |
| The same, and tap Dodge at every red circle              | 3%  |
| The same, and send everyone at the weakest monster       | 55% |
| The same, and use the tank's Sweeping Slash when it can  | 58% |
| The same, and **stand and rest to full** after each pack | 90% |

Resting and slashing together won all 20 fights tried. A person plays better than this simple
player, so read the order, not the exact numbers.

Why so little of it is up to you:

- **Everyone casts by themselves, even the one you lead** (`raidfight.js:645`). You tap a skill and
  find it already used, or the mana gone. The rules still know a "wait for me" switch (`manual`,
  `raid.js:319`), but no button turns it on. The README still describes that button, and one
  for Hold and Engage (`README.md:414`, `README.md:473`), which is gone too.
- **A red circle is a rest, not a threat.** It deals 1.1 times the monster's attack
  (`raidfight.js:815`). A normal blow averages 1.2, because one in five hits double
  (`raidfight.js:881`). A boss's circle is cut to a quarter (`dungeons.js:88`), so it lands softer
  than a plain goblin's hit. While the circle fills, the monster does nothing else.
- **Dodge is under no thumb.** It sits in the middle of the bottom edge
  (seen at 844x390), while your thumbs are on the stick at the left and the wheel at the right.
- **Most skills aim themselves** at the nearest monster (`raidskills.js:49`, `raidskills.js:147`). You
  aim only Sweeping Slash, and pick who gets Shield Bubble.

What already works well: pulling one pack at a time (`raidfight.js:229`), tapping a monster to send
everyone at it (`delve.js:650`), and Sweeping Slash.

### What each class does

The last columns are wins out of 40 in the goblin town without resting, and the seconds of
fighting it takes when resting and slashing (measured, 20 fights). All have a tank and a healer beside them.

| Third champion | What they do                             | Won    | Seconds    |
| -------------- | ---------------------------------------- | ------ | ---------- |
| Mage (fire)    | Ignores armor, splashes, burns           | 38     | 107        |
| Necromancer    | Ignores armor, raises up to 3 dead       | 36     | 165        |
| Archer         | Several quick shots, rarely misses       | 28     | 205        |
| Assassin       | High critical chance, decoys             | 19     | 325        |
| Brawler        | Sturdy, hits what is near                | 15     | 358        |
| Sabotager      | One curse on all monsters, now and then  | 0 to 7 | 317 to 359 |
| Enhancer       | One blessing for the party, now and then | 0 or 1 | 347 to 433 |

- **Any Mage is strong here.** Given only their first spell, fire, water, wind and lightning Mages
  won 32 to 34 of 40. Earth won 23, because goblins resist it (`monsters.js:65`).
- **Enhancers and Sabotagers cost you a whole fighter.** They know one skill (`units.js:194`).
  Most last 6 seconds of every 12 (`skills.js:29`). A use costs 40 mana, and they have 150
  (`dungeons.js:32`). That is three uses, about 18 seconds of help, then a weak attacker.
- **The tank** has three skills. Left alone, they never use the slash (`raidskills.js:256`).
  They also **cannot raise the free Shield Wall when out of mana**, or just after a Taunt
  (`raidskills.js:219`), which is when they need it. That looks like a slip.
- **The healer** is the one champion no party wins without: 0 of 40 with no heals (measured).

### Skills that are dull, doubled or not worth it

**Damage skills barely matter.** A full bar of mana buys about as much damage as 10 to 20 seconds of
plain attacks, in a level with some 200 seconds of fighting. An Assassin with no skill at all won
22 of 40; with any single skill, 12 to 22 (measured).

| Skill                            | The trouble                                                                                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bleed                            | Every damage class can roll it, and it is nothing to look at (`skills.js:158`)                                                                      |
| Cleave and Whirlwind             | The same skill in two sizes (`skills.js:168`, `skills.js:178`)                                                                                      |
| Volley and Barrage               | The same skill in two sizes (`skills.js:188`, `skills.js:198`)                                                                                      |
| Gale Blade                       | Spark, 10% weaker, for the same price (`skills.js:357`, `skills.js:390`)                                                                            |
| Tidal Crash, Quake, Cyclone      | Three elements, one skill: hurt and slow a group (`skills.js:300`, `skills.js:334`, `skills.js:367`)                                                |
| Inferno, Landslide, Thunderstorm | Three elements, one skill: a big blast (`skills.js:277`, `skills.js:345`, `skills.js:410`)                                                          |
| Silence                          | Always worse than Hex: takes about 17% off normal blows, Hex takes 40%. Nothing against bosses, whose circles never hit double (`raidfight.js:812`) |
| Slow                             | A boss keeps striking at full speed (`raidfight.js:807`)                                                                                            |
| Focus                            | Fury is as good or better against nearly everything (`skills.js:32`, `skills.js:35`)                                                                |
| Pierce                           | Does nothing for Mages and Necromancers, who ignore armor already (`raidfight.js:416`)                                                              |

**Heals, each as the healer's only spell, cast by the healer alone** (measured, 40 fights). Real
healers know 2 or more:

| Spell                      | Won | Note                                                                                           |
| -------------------------- | --- | ---------------------------------------------------------------------------------------------- |
| Quick Balm                 | 37  | Small and often is best                                                                        |
| Mending Light              | 29  |                                                                                                |
| Verdant Renewal            | 29  |                                                                                                |
| Spring Bloom               | 9   | Too slow for a tank in trouble                                                                 |
| Sunlit Grace               | 3   | A 2.5 second prayer, too late                                                                  |
| Dawnbreak Radiance         | 1   | 4 seconds, later still                                                                         |
| Choir of Dawn, Gentle Tide | 0   | Wait until 3 allies are hurt (`raidskills.js:358`), but a party is only 3 (`champions.js:143`) |

Even cast by hand on three hurt allies, a group heal gives back a little less for its mana than
Mending Light does.

**Black circles.** The wheel has 4. A tank fills 3. Brawlers, Archers and Necromancers have only 3
skills to learn, so even at 6★ one stays black. An Enhancer or Sabotager always shows 3 black.

### Monsters that behave the same

There are 62 kinds (`monsters.js:350`) and really only four behaviours:

1. Walk up and hit. **32 kinds** do only this, from goblin and orc to troll, golem and demon.
2. Stand back and shoot. 7 kinds do only this.
3. Either of those, with a chance of bleed, poison, chill or weakness. 11 kinds.
4. The red circle. All 12 bosses, and every ninth monster, once each (`raid.js:354`,
   `raidfight.js:861`).

The rest is health, speed and color. Some descriptions promise more than happens: kobolds are "trap-setters"
with no traps (`monsters.js:459`), orc berserkers "charge" by walking (`monsters.js:617`), and no
shaman helps its friends.

---

## 2. Fight mechanics to choose from

"Harder" and "easier" say which way each pushes the goblin town. Where one does, the numbers are set
back until the balance report shows what it does today, unless you decide otherwise.

### A. Red circles worth leaving

- **You see and do:** a circle fills on the ground; walk out or tap **Dodge**, now a round button in
  the wheel under your right thumb. Those you do not lead step out by themselves, a little late.
- **Why it is fun:** a clear danger and a clear answer, many times a level.
- **In the code:** the blow's strength (`raidfight.js:815`), the button's place (`raidscreen.js`,
  `css/battle.css`), and stepping out for the others.
- **Size:** small. **Risk: medium, harder.** From about a normal blow to about 2.5. The captain's
  plain hits come down to pay for it.

### B. The leader's skills are yours

- **You see and do:** the champion you lead no longer casts by themselves. Tap when you want. The
  other two carry on alone. Change leader and the new one waits for you.
- **Why it is fun:** saving Shield Wall for the big blow becomes your moment.
- **In the code:** the switch exists (`manual`); it needs setting when the leader changes. A Setting
  puts it back to automatic. In the Mist, a party left to itself still casts for itself.
- **Size:** small. **Risk: low, a little harder** for anyone who never taps, most of
  all if they lead with the healer. Leaders would still drink their own potion by themselves.

### C. Breaking a cast

- **You see and do:** a monster stops, glows, and a bar fills over its head. Hit it with a skill marked
  "breaks" (Shield Bash, Shadow Step...) before the bar is full, and the spell is lost.
- **Why it is fun:** one tap at the right time saves the fight.
- **In the code:** like today's red circle with a bar; a "breaks" mark in the skill tables.
- **Size:** medium. **Risk: medium**, but nothing changes until a monster uses it.

### D. Aim with your thumb (built)

- **You see and do:** hold a skill and slide: the area moves on the ground; let go to cast. A quick tap
  still aims itself. Sweeping Slash works like this today.
- **Why it is fun:** you put the fireball on the crowd, not on the nearest goblin.
- **In the code:** the slash's aiming (`raidcontrol.js`, `raidorders.js`) opened to all area skills.
- **Size:** medium. **Risk: low, a little easier.**

### E. Rest, as a button

- **You see and do:** after a fight a **Rest** button shows with the seconds left until everyone is full.
  Tap it and the party sits down. A noise nearby, and they jump up.
- **Why it is fun:** the most important choice stops being hidden. New players stop dying of
  not knowing.
- **In the code:** the numbers exist (`RAID.calm`, `hpRest`, `manaRest`). Nothing about them changes.
- **Size:** small. **Risk: none to the rules**; more players will win, because more will rest.

### F. Gather to me (built)

- **You see and do:** one button. Everyone runs to the leader and fights close to them for 5 seconds.
- **Why it is fun:** it saves a healer who is being chased, and brings foes together for a big spell.
- **In the code:** a new order beside move and attack (`raidorders.js`).
- **Size:** small. **Risk: low.**
- **Measured since (25 December 2026): tapped in need, it helps nobody.** The test player at 1★, in the
  goblin town (level 1, five third champions) and in the Mist, tapping it at one kind of moment only:

  | Taps Gather when               | Such moments a run | Town won, 500 runs | Again, 1,000 fresh runs | Mist fights won     |
  | ------------------------------ | ------------------ | ------------------ | ----------------------- | ------------------- |
  | never                          |                    | 93.6%              | 94.2%                   | 74 to 98%, by party |
  | the healer is chased, far off  | 0.2                | 91.8%              |                         | within 1 point      |
  | any shooter is chased, alone   | 0.7                | 94.4%              |                         | within 2 points     |
  | someone is held in a snare     | 0.02               | 93.8%              |                         | not tried           |
  | a powder goblin lights its keg | 3                  | 96.6%              | 94.4% (it was luck)     | none live there     |
  | again and again, all the time  | 47 taps            | 96.0%              | 95.8%                   | up to 9 points more |

  (Chance alone moves the 500 runs by about 1.5 points, the 1,000 by about 1.) So as a rescue the button
  only takes room. What does help is a party that **stays** close: in the town 0.15 champions lost a run
  instead of 0.25, in the Mist most parties win 5 to 9 fights more in 100. That is a way to walk, not a
  thing to tap every 5 seconds.

- **So it became a switch, "Stay close" (25 December 2026, the owner's choice).** On, everyone keeps by
  the leader in every fight until it is tapped again. The first try held them there without a break,
  and that was worse than no switch at all (91.0% of 500 town runs won, against 93.4%): nobody could
  step away or fall back. Let go for a quarter of a second every 5 seconds, as re-tapping had done, it
  helps:

  | The 1★ test player               | Town won, 500 runs | Champions lost a run | Mist fights won, ten parties      |
  | -------------------------------- | ------------------ | -------------------- | --------------------------------- |
  | never switches it on             | 93.4%              | 0.28                 | 74 to 98%                         |
  | on once a healer has been chased | 94.4%              | 0.25                 | within 3 points                   |
  | on from the first fight          | 97.0%              | 0.12                 | 2 to 10 points more; one, 2 fewer |

  It makes the game a little easier for whoever uses it: something to weigh when the difficulty curve
  is decided.

### G. Stagger

- **You see and do:** captains and bosses have a thin second bar. Shield Bash, linked strikes and
  heavy skills fill it. Full, the monster drops to its knees for 3 seconds and takes 25% more.
- **Why it is fun:** a boss fight gets a rhythm: build, break, unload everything you saved.
- **In the code:** a new number on monsters, a bar, a kneeling pose.
- **Size:** medium. **Risk: medium, easier.** Boss health goes up to match.

### H. Skills that go together

- **You see and do:** a chilled monster hit by a rock shatters (hits those beside it); a burning one hit
  by wind spreads the fire. It glows when it is ready for the second half.
- **Why it is fun:** choosing who goes together becomes a puzzle of its own.
- **In the code:** a small table of pairs; today's linked strike (`raidfight.js:41`) is the pattern.
- **Size:** large, as many pairs need testing. **Risk: high.** Better once skills are settled.

---

## 3. Skills

**The aim:** every class has at least 4 skills to learn, no two alike. How many a champion knows still
grows with stars, so a 1★ still shows black circles.

Numbers read like this: **mana / seconds before it can be used again**. "1.5x" means one and a half
times the champion's attack. No new skill heals.

**Built, 24 December 2026** (branch `claude/class-skills`): the Brawler, Assassin, Archer, Mage,
Necromancer and Healer below, with their pictures, looks and sounds
(`docs/looks/class-skills.jpg`), and the trade for champions of older saves. The amounts that differ
from this plan are listed after the Healer. The Tank's Shield Bash and Shadow Step's and Spark's
breaking came with the first step (casting); the Enhancer and Sabotager are built separately.

### Tank: 3 today, 4 after

| Skill                 | Change                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| Taunt, Slash          | Keep                                                                                                   |
| Shield Wall           | Keep. Fix: the tank may raise it alone even with no mana                                               |
| **Shield Bash** (new) | 20 / 8. 1.2x to one monster, breaks its cast, dazes it for 1.5 seconds. A boss is broken but not dazed |

### Brawler: 3 today, 4 after

| Skill                     | Change                                                                         |
| ------------------------- | ------------------------------------------------------------------------------ |
| Cleave                    | Keep                                                                           |
| Whirlwind                 | 45 / 12. Spins for 3 seconds **while walking**, 0.6x each second to all around |
| **Shoulder Charge** (new) | 25 / 10. Runs at a monster, 1.3x, knocks small ones back                       |
| **Grit** (new)            | 30 / 16. Takes 40% less damage for 4 seconds                                   |
| Bleed                     | Leaves the Brawler                                                             |

### Assassin: 6 today, 5 after

| Skill                | Change                                                                               |
| -------------------- | ------------------------------------------------------------------------------------ |
| Vanish, Shadow Clone | Keep                                                                                 |
| Shadow Step          | Keep, and it breaks casts                                                            |
| Bleed                | Keep, now the Assassin's own. The next blow on a bleeding monster is a sure critical |
| **Finish** (new)     | 30 / 8. 1.2x, or 3x on a monster below 30% health                                    |
| Cleave, Whirlwind    | Leave the Assassin                                                                   |

### Archer: 3 today, 4 after

| Skill                   | Change                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------- |
| Volley                  | Keep                                                                                  |
| Barrage                 | 55 / 14. Arrows rain on one spot for 4 seconds, 0.6x each second. Best on slowed foes |
| **Pinning Arrow** (new) | 20 / 9. 0.8x, and the monster cannot walk for 2.5 seconds                             |
| **Long Shot** (new)     | 25 / 8. 1.6x to everything in a straight line                                         |
| Bleed                   | Leaves the Archer                                                                     |

### Mage: one path per element

Mages no longer roll Bleed, Volley or Barrage, which are arrows. They learn **Blink** (new, 25 / 12:
jumps a short way out of trouble) and **Repel** (new, 30 / 12: 0.8x around the mage, pushes back).

Each element gets one thing only it does:

| Element   | Its own thing                                                        |
| --------- | -------------------------------------------------------------------- |
| Fire      | Burns. Fireball leaves the ground burning for 3 seconds              |
| Water     | Slows, as today                                                      |
| Earth     | Dazes: Stone Spike 0.8 seconds, Quake 1.2 seconds instead of slowing |
| Wind      | Moves them: Gale Blade pushes back, Cyclone pulls a group together   |
| Lightning | Jumps, as today. Spark breaks casts                                  |

### Necromancer: 3 today, 4 after

| Skill                  | Change                                                                  |
| ---------------------- | ----------------------------------------------------------------------- |
| Raising by chance      | Keep: 30% when they kill, 3 at most                                     |
| **Raise** (new)        | 35 / 12. Raises the nearest fallen monster for certain, still 3 at most |
| **Bone Burst** (new)   | 30 / 10. One of their dead bursts: 1.8x to all around it                |
| **Grave Hands** (new)  | 30 / 12. An area where monsters move at half speed for 4 seconds        |
| **Wither Touch** (new) | 25 / 9. One monster deals 25% less for 6 seconds                        |
| Bleed, Volley, Barrage | Leave the Necromancer                                                   |

### Healer: 8 spells today, 9 after

| Spell                          | Change                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| Balm, Mending, Renewal, Bubble | Keep                                                                               |
| Spring Bloom                   | Heals a little at once too                                                         |
| Grace, Radiance                | Shorter prayers: 1.8 and 3 seconds, so they arrive in time                         |
| Choir, Tide                    | Cast when **2** are hurt, not 3. Choir 0.8 to 1.0, Tide 0.45 to 0.65               |
| **Cleanse** (new)              | 15 / 8. Takes one bleed, poison, chill or weakness off an ally. Nothing does today |

These make healers stronger, so the goblin town would get easier unless something is set back.

#### What was built otherwise, and why

| What            | Built as                                                                             |
| --------------- | ------------------------------------------------------------------------------------ |
| Earth's daze    | 0.5 and 0.8 seconds, not 0.8 and 1.2: earth mages won the goblin town far more often |
| Shoulder Charge | 1.6x, not 1.3x: the Brawler, still the weakest class, had lost a little              |
| Blink           | 15 mana, not 25; a mage alone keeps that much back, or they never had it when needed |
| Bosses          | Not pinned, pushed or dazed; big monsters are pushed half as far                     |

**The healers' gain** is paid for by the earth mages' shorter daze and by skills that cost mana and do no
damage (Grit, Raise, Grave Hands, Wither Touch), so no healing was set back. Goblin town at 1★, wins
in 100 (200 fights each, before → now), for a party that plays itself, a player who looks out and one
who does not. Differences under about 9 are chance. "-" was not measured.

| Third champion | Plays itself | Looks out | Does not |
| -------------- | ------------ | --------- | -------- |
| Brawler        | 66 → 59      | 76 → 78   | 55 → 54  |
| Assassin       | 45 → 59      | 81 → 82   | 59 → 62  |
| Archer         | 80 → 75      | 93 → 91   | 75 → 72  |
| Earth Mage     | 70 → 74      | 93 → 93   | -        |
| Wind Mage      | 91 → 89      | -         | -        |
| Necromancer    | 90 → 90      | 100 → 95  | 95 → 83  |

At 2★ and 3★ every class won every fight.

### Enhancer and Sabotager: 1 today, up to 4 after

**The most useful change of all here:** let them learn 1 to 4 skills by stars, like damage dealers.
They also wait for a real fight (3 monsters, or a captain or boss) before spending mana.

| Skill                          | Change                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------- |
| Vigor, Fury, Haste, Ward, Edge | Keep                                                                             |
| Focus                          | 20% more damage, and shots never miss                                            |
| Pierce                         | Ignores armor, and 10% more damage for everyone                                  |
| **War Banner** (new, Enhancer) | 30 / 14. Planted on the ground for 8 seconds: allies beside it attack 20% faster |
| Hex, Wither                    | Keep                                                                             |
| Slow                           | Bosses strike slower too                                                         |
| Silence                        | Keeps its effect, and **breaks and blocks all casts** for 3 seconds              |
| **Snare** (new, Sabotager)     | 25 / 10. A trap on the ground: the first 3 monsters are held for 2.5 seconds     |

**Built (24 December 2026)**, all of the table, with these amounts changed after measuring:

- One skill at 1★, two at 2★, three at 4★, four at 6★ (`SUPPORT_LEARN`), as damage dealers learn.
- Skills cost 20 mana (30 before) and last 10 seconds (6 before), still every 12. War Banner: 15 mana,
  every 14 seconds, 10 seconds long, 30% faster. Snare: 15 mana, every 10 seconds.
- Their own blows are stronger: Enhancer 7 (was 4), Sabotager 9 (was 7). With the plan's amounts alone
  an Enhancer won 2 of 40 fights at 1★ when the party played itself: they ran out of mana and hit too softly.
- A boss in a Snare cannot walk, but still strikes.
- A goblin held in one begins no trick (no snare, aimed shot, chant or lit fuse) until it is loose; one it
  had already begun goes on (put right on 25 December: before, only its walk and its plain blows stopped).

Goblin town at 1★, wins in 200 fights (before → now):

| Third champion | Looks out | Does not |
| -------------- | --------- | -------- |
| Enhancer       | 95 → 142  | 59 → 84  |
| Sabotager      | 114 → 142 | 87 → 94  |

An Assassin wins 144 and a Brawler 133 of 200, looking out. When the party plays itself (60 fights,
before → now; an Assassin there: 33, 60 and 60):

| Third champion | 1★     | 2★      | 3★      | Seconds a fight at 3★ |
| -------------- | ------ | ------- | ------- | --------------------- |
| Enhancer       | 2 → 19 | 53 → 57 | 60 → 60 | 250 → 200             |
| Sabotager      | 6 → 22 | 58 → 56 | 60 → 60 | 213 → 189             |

So led by a person they are worth a damage dealer; left alone at 1★ they still are not. They
win more slowly. Parties without them play exactly as before.

**Enhancers and Sabotagers you already have** keep their one skill and learn the next with their next
star; the save upgrade gives them nothing more at once. Pictures: `docs/looks/support-skills.jpg`.

**Champions you already have** keep their skills. Any that leaves their class is swapped once for
a new one of that class, chosen by chance.

---

**Played by touch (25 December 2026).** Every class was led in the goblin town at 640x360 and 840x640,
in a crowd, by the houses and against the boss. Changed because it was unclear: a held button shows whom the skill will take;
Pinning Arrow, Long Shot, Shoulder Charge, Shadow Step, Wither Touch and Blink can be aimed; a tap no
longer passes over the boss for a lone goblin; a button says why it rests; a champion who vanishes in a
3D fight is really seen through. Decided by the owner the same day: Long Shot and Pinning Arrow stop
at walls, as every other arrow does. Champions who act by themselves choose as before.

## 4. Monsters

Each has **one** trick with **one** clear answer. "No new art" means the figures in the game today,
with a color, a ring on the ground or a simple shape made in code.

### In the goblin town (level 1)

| Monster                    | The trick                                                                                   | Your answer                                 |
| -------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **1. Powder goblin** (new) | Lights a fuse and runs at you. Bursts after 3 seconds and **hurts goblins too**             | Shoot it early, or lead it into its friends |
| **2. Goblin shaman**       | Chants for 3 seconds, then its whole pack hits 30% harder for 8 seconds                     | Break the chant, or kill it first           |
| **3. Goblin knight**       | Its shield stops 70% from the front                                                         | Tank holds it, others go round behind       |
| **4. Kobold**              | Drops a snare on the ground that holds you for 2 seconds                                    | See the ring, walk round it                 |
| **5. Goblin archers**      | Aim along a red line for a second, then a hard shot down it                                 | Step off the line                           |
| **6. Warchief**            | At half health he charges in a straight line. If he hits a house, he is dazed for 3 seconds | Stand before a house, step aside            |

**Built** (24 December 2026, `js/goblintricks.js`): 3, 4 and 5, with 1 and 2 before them. The archers'
line lasts 1.2 seconds, not 1, so that those nobody steers can step off it a little late. They paid
with: knight health ×2 to ×1.5 and attack ×1.2 to ×1.05; kobold attack ×0.75 to ×0.7; archer health
×0.7 to ×0.65 and attack ×0.8 to ×0.6. (The table below was measured with knight attack ×1.15 and archer
health ×0.7. With the new skills of section 3 joined in, that cost a new town people it had not lost
before, so the two went back.) The knight's shield is a simple shape made in code.

Wins in 100 fights a case, on the same seeds, before → now (all seven third champions at 1★; Assassin,
Mage and Enhancer at 2★ and 3★), with the dash and all else of `claude/goblins-fight-back` in both:

| Party | Answers the tricks | Does not    | Plays itself (Assassin) |
| ----- | ------------------ | ----------- | ----------------------- |
| 1★    | 82% → 86%          | 65% → 66%   | 46% → 47%               |
| 2★    | 100% → 100%        | 99% → 97%   | 100% → 100%             |
| 3★    | 100% → 100%        | 100% → 100% | 100% → 100%             |

At 1★, one who answers loses 5.5 full health bars a run and 0.5 champions; one who does not, 8.9 and
1.2. Before the dash was joined, the three new answers alone were worth about 6 points of wins and a
tenth of the health lost (four third champions). The test player never found a use for Gather.

**Art:** all six use the goblin figure in the game (`q-puglin`), as goblins do now. The powder goblin
is a red-tinted one with a sparking keg made in code. The knight would look better
with a real shield, which is new art for later.

### Beyond the goblin town

| Monster                  | The trick                                                                 | Your answer                  |
| ------------------------ | ------------------------------------------------------------------------- | ---------------------------- |
| **7. Wolves and hounds** | One howls, then the pack leaps on whoever stands furthest from the others | Tap Gather, or keep together |
| **8. Burrower** (new)    | Digs under and comes up below someone; the ground shakes first            | Move off the shaking ground  |

- **7** uses today's wolves, which are built from simple shapes. It would show first in the
  Mist, with briar hounds and rime wolves.
- **8 needs new art:** a new model with its own movements. By your rule, I would remind you of the
  art and speed check first.

**Sizes:** 1, 2, 4 and 5 are small. 3, 6 and 7 are medium. 8 is large, because of the art.
**Risk:** every one makes fights harder. In the goblin town each trick is paid for with
a little less health or attack on that monster.

---

## 5. The recommended first step

**"The goblin town fights back."** About a week's worth in size, with no new models:

1. **Red circles worth leaving**, with Dodge in the wheel (A).
2. **The leader's skills are yours** (B), with the Setting to turn it off.
3. **Breaking a cast** (C), with **Shield Bash** as every tank's fourth skill.
4. **Two goblins with a trick:** the powder goblin and the chanting shaman.
5. **The Rest button** (E).
6. **Two slips put right:** the tank's Shield Wall with no mana, and group heals for a party of 3.
7. **A better measure.** The balance report's party never dodges, never slashes and always
   has the same Assassin (`scripts/balance.js:45`). It gets a second player who does what a person
   would, with each class in turn.

**Why this first:** each part needs the others. A chant is only fun if you can break it, Shield Bash
only if it is not already spent, and Dodge only if the circle hurts. It also needs no change to
saves, and it shows quickly whether you enjoy fighting this way.

**It is done when** the balance report wins about as often as today (65% at 1★, all at 2★ and 3★),
and a player who dodges and breaks chants clearly does better than one who does not.

**What was built (24 December 2026).** Parts 1 to 7, except "Dodge in the wheel": Dodge is becoming a
slide on the attack button in separate work.

**Joined with that slide (24 December 2026).** The old Dodge button is gone, and the person-like test
player now dashes out of circles. Over 200 battles at 1★ that player wins more than when it dodged the
old way: Brawler 161 (was 133), Archer 181 (173), Assassin 166 (144), Enhancer 114 (95), Sabotager 140
(114). `scripts/balance.json` still holds the figures from before the join.

Amounts chosen: a red circle is 3 times the monster's attack (2.5 ordinary blows, since one of those in five
hits double), a boss's a quarter of that, 1.25 seconds. Companions leave it after 0.4 to 1.05 seconds.
Shield Bash: 20 mana, 8 s, 1.2 times attack, dazes 1.5 s. Chant: 3 s, then 30% harder for 8 s, again
14 s later. Powder goblin: 1.75 s of running and 1.25 s standing on its circle, 3 times its attack, and
45% of a plain goblin's health to goblins.

What pays for it: nobody's attack changed. The shaman is twice as common as before (weight 2) with a
little more health (0.75, was 0.6). There is one powder goblin (0.7 health) for every six goblins.
With both goblins as common as first tried the town had become too easy, since powder goblins blow up
their own friends.

Goblin town at 1★, wins in 200 fights (before → now). "Looks out" leaves circles and breaks chants;
"does not" plays the same otherwise:

| Third champion | Looks out | Does not  |
| -------------- | --------- | --------- |
| Archer         | 181 → 173 | 148 → 155 |
| Assassin       | 140 → 144 | 106 → 117 |
| Brawler        | 135 → 133 | 94 → 109  |
| Mage           | 199 → 197 | 198 → 195 |
| Necromancer    | 198 → 195 | 191 → 180 |
| Enhancer       | 95 → 95   | 57 → 59   |
| Sabotager      | 121 → 114 | 72 → 87   |
| **All**        | 76% → 75% | 62% → 64% |

The party that plays itself: 493 → 507 of 1,000 at 1★ (the 65% quoted above was luck in few
fights), and all of 200 at 2★ and 3★. Looking out is worth 11 points of wins. It was worth 15 before,
because companions now leave circles by themselves in both columns. Mages and Necromancers win
almost always either way, before and now.

**After that:** (2) Enhancers and Sabotagers with up to 4 skills (built), and the class skills in section 3.
(3) Aiming, Gather, and the other goblins. (4) Stagger and the Warchief. (5) Skill pairs.

---

## 6. Decisions for you

Answer with the number and a few words. My pick is in bold.

1. The first step in section 5, as it is? **Yes** / change something
2. Should the leader's skills wait for your tap? **Yes, with a Setting** / no
3. Should the others step out of red circles by themselves? **Yes, a little late** / no, only by you
4. How hard should a red circle hit? As now / **about 2.5 normal blows** / harder
5. Goblin town difficulty after all this: **the same** / harder / easier
6. Show the Rest button? **Yes** / no, let players find out
7. May a monster ever heal another? **No, only make it stronger** / yes
8. Enhancers and Sabotagers with up to 4 skills, by stars? **Yes, in the second step** / no
9. Skills that leave a class: **swap them once by chance** / those champions keep the old ones
10. Should every tank have Shield Bash from the start? **Yes** / only from 2★
11. Which two goblins first? **Powder goblin and shaman** / others
12. New art for fights, like the Burrower and a real shield? **Later** / now
