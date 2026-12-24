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

**The goblin town with a 4-star hero and two with 1 star** (30 fights for each of the 30 pairings):
won 898 of 900. The main character fell twice. The companions are the ones in danger:

| Main character | With the healer (a healer: with the tank) | Without                                                     |
| -------------- | ----------------------------------------- | ----------------------------------------------------------- |
| Tank           | 2 companions lost in 90 fights            | 19 in 90, nearly all with the Assassin                      |
| Healer         | 9 in 90                                   | 2 in 90                                                     |
| Assassin       | 2 in 90                                   | 18 in 90                                                    |
| Archer         | 1 in 90                                   | 59 in 90; with Assassin and Mage, someone fell every time   |
| Mage           | 4 in 90                                   | 36 in 90; with Assassin and Archer, someone fell every time |

So the guard says: "I would take the healer" (to a healer: the archer).

_The goblin town, the first month and the Mist below were measured before the goblins learned to fight
back; they will be measured again._

**The first trip into the Mist is the real danger.** 120 trips, 8 for each party, right after the
opening, nobody steering, no kits or potions:

| Main character (4 stars) | With (1 star each) | All home | Some fell | Nobody home |
| ------------------------ | ------------------ | -------- | --------- | ----------- |
| Tank                     | healer + Mage      | 3        | 3         | 2           |
| Tank                     | healer + Assassin  | 1        | 2         | 5           |
| Tank                     | Assassin + Archer  | 0        | 0         | 8           |
| Healer                   | Archer + Mage      | 1        | 5         | 2           |
| Healer                   | tank + Assassin    | 0        | 7         | 1           |
| Healer                   | tank + Mage        | 0        | 7         | 1           |
| Assassin                 | healer + Archer    | 2        | 3         | 3           |
| Assassin                 | tank + healer      | 2        | 2         | 4           |
| Assassin                 | tank + Archer      | 0        | 0         | 8           |
| Archer                   | tank + healer      | 7        | 1         | 0           |
| Archer                   | healer + Assassin  | 0        | 8         | 0           |
| Archer                   | tank + Assassin    | 0        | 8         | 0           |
| Mage                     | tank + healer      | 5        | 3         | 0           |
| Mage                     | healer + Assassin  | 0        | 8         | 0           |
| Mage                     | tank + Assassin    | 0        | 8         | 0           |

- **It depends on whom you chose.** An Archer or a Mage never fell (48 trips). An Assassin fell in 15 of
  24, a tank in 15 of 24, a healer in 4 of 24.
- **The Assassin as a companion is a trap:** in 56 such trips everyone came home once.
- Before, a new town's three (one with 3 stars) all came home 16 times out of 16 (TRIPS_NEXT.md).
- Those who come home bring about 4,200 crystals.

No rule or amount was changed for this. The guard gives the best advice there is for the one you chose:
an Archer or a Mage should take the tank and the healer, a healer those who fight from afar, the others
a healer and a good shot. For an Assassin or a tank even the best party is close to a coin toss.

### To decide

1. **The first trip.** Should the guard send everyone into the Mist right after the first fight, when
   it kills an Assassin or a tank more often than not? _Suggestion: no. Let him ask for a few more
   wins in the goblin town first, or make the first trip a short one near the wall ("how far out" in
   TRIPS_NEXT.md)._
2. **The Assassin.** Weak out there both as main character and as companion. _Suggestion: look at why
   before the opening goes live._
3. **A free bed.** With five champions the inn is full, so the portal calls nobody until it is raised.
   _Suggestion: leave it; it is a reason to raise the inn._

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
