# The opening: Stonebridge calls for help

The owner's plan for the start of the game (24 December 2026), what it changes, and what is
decided. The owner said yes to all seven suggestions of section 5 (24 December 2026). It is built: section 7 says
how it came out, with every amount and what was measured. Where this disagrees with DESIGN_DIRECTION.md, this file holds.

## 1. The owner's plan, step by step

1. **Stonebridge is under attack.** A dungeon has broken open. The town could not pay the mana
   crystals that keep the monsters out, so they pour in.
2. **A last effort.** The town summons five champions at once.
3. **You choose one of the five.** That one is your main character and arrives with **4 stars**. The
   other four have **1 star**.
4. **You step out of the summoning portal.** The townspeople are overjoyed: a 4-star champion! They
   hand you a weapon that suits your class.
5. **Goblins are fighting the guards between the buildings.** You help. This is where a new player
   learns to move and fight.
6. **After about 5 kills a guard speaks up:** they can handle the rest, and you must go into the
   mist. Without crystals, more monsters will come.
7. **You and two companions leave** by the dungeon entrance to gather mana crystals. The game has
   begun.

The Grand Wizard and the high-ranking paladin are not there because they are fighting in other parts
of town, or defending the king.

## 2. What fits already

- The barrier that runs on crystals, and the crystals running out since the thirty fighters left, are
  already decided (DESIGN_DIRECTION.md, sections 3 and 4). The attack is what comes of it.
- The portal on the Great Square is where champions arrive today, and it is also the way to the
  goblin town. So you come out of it, and a few minutes later you leave through it.
- Winning in the goblin town pays crystals, and monsters in the Mist carry some. So "go and bring
  crystals back" is true in the rules too.
- Everybody is summoned with a weapon today. Now people hand it to you, which shows it better.
- A party is three champions: you and two companions.

## 3. What changes

|                   | Today                                         | New                                     |
| ----------------- | --------------------------------------------- | --------------------------------------- |
| Your hero         | Made in a form: name, role, class, looks      | Chosen from five who are standing there |
| Your hero's stars | 2                                             | 4                                       |
| Who comes along   | Two others: one with 3 stars, one with 1 or 2 | Four others with 1 star each            |
| First minutes     | You found a town and walk about               | You arrive in the middle of a fight     |

**Is a 4-star hero too strong for the goblin town?** Hardly a change. Measured, 20 fights each, the
computer playing: a 4-star hero with two 1-star companions won 20 of 20, whether the hero was the
tank, the healer or the assassin. A party like today's (2, 3 and 1 stars) also won 20 of 20. The
4-star assassin finished sooner (about 2 minutes instead of 3 and a half).

**Two things to watch:**

- **Fewer stars left to earn, and a wide gap.** The most is 6, so your hero has two steps left instead
  of four. A 4-star champion starts about four times as strong as a 1-star one, so the first
  companions will look small beside them. The growing is in the companions.
- **Five champions cost more than three.** The tax is 1,000 crystals for each every 30 days: 5,000
  instead of 3,000. The Budget Inn has just enough beds (5). This has to be played through and
  measured before it goes live.

The opening is for new games only. A town that already exists stays as it is.

## 4. How it would play (about 4 minutes)

1. **Dark screen, three short lines** (10 seconds, tap to go on). Bells. "The barrier is failing."
2. **The five** stand in the portal's light. Tap one to see what they do in a sentence; tap again to
   choose. Name and looks can be changed here, or left alone.
3. **Out of the portal.** Townspeople cheer, one hands you your weapon. You learn to walk by walking
   to them.
4. **The street.** One goblin fights one guard: you learn to attack. Then two, and your first skill.
   Then two more, one with a red circle: you learn to slide and dash out of it. That makes five.
5. **The guard:** "We can hold the rest! Take two with you and bring back crystals."
6. **Choose two of the other four.** Then through the portal, to the goblin town.

Who has played before can skip to step 2, and from there to step 6.

Nobody is protected: the main character can die, here too. So the first goblins are weak and come one
or two at a time, and guards fight beside you.

## 5. Decided

The owner took every suggestion below.

1. **Changing your hero.** Can you change the name and looks of the one you choose?
   _Suggestion: yes. The long form goes away._
2. **Who the five are.** _Suggestion: a tank, a healer, an assassin, an archer and a mage, with other
   names and faces in every new game._
3. **Where you go first.** The goblin town (a fight of a few minutes, 60 crystals for the day's first
   win) or a trip into the Mist (seven days in the game, about 3,750 crystals)? _Suggestion: the
   goblin town first, because it is short, and then the guard sends you on your first trip, where
   the real crystals are._
4. **Where the first fight is.** In the town you walk in, or on a street built from the same houses
   just for this fight? _Suggestion: the street built for it. It looks the same, and is far less work
   and lighter for the phone._
5. **Paying for the barrier.** Should the town really have to pay crystals from now on, or be
   attacked again? _Suggestion: not yet. Dungeon breaks are switched off for now; let this be the
   reason they come back, as a step of its own with its own amounts._
6. **The king.** Until now a Town Council ruled Stonebridge. _Suggestion: both. The king lives in the
   Keep, and the Council runs the town for him._
7. **Who summons.** Until now nobody controlled the portal. _Suggestion: the Council gives it the last
   crystals; whom it brings is still up to the portal._

## 6. Building it

1. The choice of five, the stars, and the new start of a game (rules and tests).
2. The street and the five goblins, with guards who fight, and the lessons one at a time.
3. The arrival: light, cheering, the weapon handed over, the words. No new models are needed; bells
   and cheers need sounds.
4. Playing it from the start with fresh eyes, then measuring the first 30 days with five champions.

The Grand Wizard and the paladin leader are only spoken of for now. They can show up later as people
you know by name.

## 7. As built

![The opening, step by step](../looks/opening.jpg)

What a new player sees: three lines in the dark with bells; five figures before the portal; light, and
a cheering crowd on the Great Square; the smith with a weapon; the guard, who says where the paladins
and the Grand Wizard are; the street; the guard again, who asks for crystals and says whom to take
along; the goblin town; and a last word about the Explorers' Guild. Without 3D the same steps show
drawn faces and a drawn street.

**Different from the plan:** you learn to walk in the street, not on the way to the crowd. The crowd
stands round you, and the first thing you do yourself is walk up the street to the guards.

### The amounts (all in `js/openingdata.js`)

| What                 | Amount                                                          |
| -------------------- | --------------------------------------------------------------- |
| The chosen one       | 4 stars, potential 2 of 4 (as a hero had before)                |
| The other four       | 1 star, potential rolled                                        |
| Who goes along       | 2                                                               |
| Guards in the street | 2, each stands 90 goblin blows; they leave the last blow to you |
| Goblins              | 5: one, then two, then two (one with red circles)               |
| A goblin stands      | 7 plain blows of whoever was chosen                             |
| A goblin's blow      | 0.6% of your full health (one in five hits double)              |
| Red circles          | at most 3, until you have stepped out of one                    |
| Loot, levels, pay    | none                                                            |

The first weapon is the one everybody already started with.

### Measured, the computer playing

**The street: nobody fell in 6,000 fights,** 150 for each of the five in four ways of playing (well,
plainly, slowly, doing nothing), once with today's rules and once with the Dodge slide and the harder
red circles joined in. The closest call was a mage left with 19% of their health. It takes 30 to 60
seconds played by the computer, longer for a person who reads.

**The goblin town with a 4-star hero and two with 1 star**, with the goblins that fight back (20 fights
for each of the 30 pairings): all 600 won, and the main character never fell. The companions are the
ones in danger:

| Main character | With the healer (a healer: with the tank) | Without                                                    |
| -------------- | ----------------------------------------- | ---------------------------------------------------------- |
| Tank           | 3 companions lost in 60 fights            | 17 in 60, all with the Assassin along                      |
| Healer         | 3 in 60                                   | 3 in 60                                                    |
| Assassin       | 0 in 60                                   | 6 in 60                                                    |
| Archer         | 2 in 60                                   | 44 in 60; with Assassin and Mage someone fell every time   |
| Mage           | 0 in 60                                   | 26 in 60; with Assassin and Archer someone fell every time |

So the guard names the healer (to a healer: the archer).

**The first trip into the Mist** (24 December). Measured by the helper on claude/assassin-mist: 6 trips
for each party, nobody steering, no kits or potions, the party resting and turning back by its own
judgement.

| Main character (4 stars) | With (1 star each) | All home | Some fell | Nobody home |
| ------------------------ | ------------------ | -------- | --------- | ----------- |
| Tank                     | healer + Mage      | 6        | 0         | 0           |
| Tank                     | healer + Assassin  | 6        | 0         | 0           |
| Tank                     | Assassin + Archer  | 3        | 3         | 0           |
| Healer                   | Archer + Mage      | 5        | 1         | 0           |
| Healer                   | tank + Assassin    | 3        | 3         | 0           |
| Healer                   | tank + Mage        | 4        | 2         | 0           |
| Assassin                 | healer + Archer    | 5        | 1         | 0           |
| Assassin                 | tank + healer      | 5        | 1         | 0           |
| Assassin                 | tank + Archer      | 0        | 6         | 0           |
| Archer                   | tank + healer      | 5        | 1         | 0           |
| Archer                   | healer + Assassin  | 3        | 3         | 0           |
| Archer                   | tank + Assassin    | 2        | 4         | 0           |
| Mage                     | tank + healer      | 5        | 1         | 0           |
| Mage                     | healer + Assassin  | 6        | 0         | 0           |
| Mage                     | tank + Assassin    | 2        | 4         | 0           |

- In these 90 trips the main character never fell, and somebody always came home.
- With a healer everyone came home 53 times out of 66, without one 7 out of 24. So the guard says: take
  the healer. A healer is told to take someone who shoots.
- A trip brought about 3,900 crystals.
- A cross-check of three rows by the opening's own script (6 trips each) agrees but for one trip. All
  home: Assassin with tank and healer 5 of 6; Assassin with tank and Archer 2 of 6; tank with Assassin
  and Archer 2 of 6, and there **one trip lost everybody**, the main character too. So it can happen,
  without a healer: once in these 108 trips.
- Six trips a row are few: a difference of one or two between rows means nothing.

An earlier table here, with many deaths among Assassins and tanks, was wrong: a switch in the
measuring script made the party march on without ever resting.

**The first 33 days with five champions instead of three:** an ordinary player gets by. Played by
script: the goblin town won once a day while the party is home, one trip, six buildings, work for
whoever is home. All five pay their first 1,000 crystals of tax from their own purse, nobody is jailed,
food lasts and the five beds are enough.

| Start          | The trip brings | Town's crystals, day 33 | Next champion costs | Newcomers |
| -------------- | --------------- | ----------------------- | ------------------- | --------- |
| Five champions | 3,700           | 4,394                   | 3,750               | 0         |
| Three          | 3,700           | 3,394                   | 3,000               | 1         |
| Five champions | 1,800           | 3,760                   | 3,750               | 0         |
| Three          | 1,800           | 2,760                   | 3,000               | 1         |

The inn has no free bed with five, so the portal calls nobody new until it is raised. After a trip a
champion rests 30 days, so five champions still make one party a month, not two. Fights and trips were
not fought in this measurement; they were taken to end well.

**How long it takes.** Played by touch at three screen sizes by a script that reads every line at 200
words a minute and looks at all five before choosing (loading not counted): about 2 minutes 35 seconds
until the goblin town, of which 50 seconds are the street, and 3 minutes 10 with the win page and the
last word. The fight in the goblin town comes on top: 1½ to 5 minutes when the computer plays it.

### To decide

1. **The first trip.** Two versions are built, behind `OPENING.mistAfter` in js/openingdata.js. 0, as
   planned and switched on now: the guard sends you to the Explorers' Guild right after the first
   fight. Any other number: he asks for that many more wins in the goblin town and then speaks of the
   Mist by himself. _Suggestion: as planned: with a healer along the first trip mostly goes well._
2. **A free bed.** With five champions the inn is full, so the portal calls nobody until it is raised.
   _Suggestion: leave it; it is a reason to raise the inn._
