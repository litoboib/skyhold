# The step after trips: life in the town

Status: **a proposal, 24 December 2026. Nothing here is built.** The decisions for you are at the end.

**How to read it.** "Today" facts were checked in the code, and the file and line are given (like
`hold.js:368`, all in `js/`). Numbers marked **(measured)** come from towns the game played by itself
for 90 days, 6 towns a case, with a simple sensible player (`scripts/townlife.js`), or from walking the
3D town in a browser at 844x390 and 840x640. The simple player's towns **go well on purpose**: they win
the goblin town every day, every trip brings 3,700 crystals, and nobody dies. A real town is poorer.
Numbers for new things are first guesses to tune.

## The short version

- **The town runs itself, and soon there is nothing new in it.** All eight lots are full on day 14 and the
  last home is bought by day 62. By day 90, 13,700 crystals lie unspent in the town and 15,700 in its
  champions' purses (measured).
- **Almost nothing in it asks for you.** Once everyone has work, something new to see to (a
  newcomer, a party home) comes about once in seven hours of play. Of 64 things to tap in its rooms, 24 say one
  sentence that never changes and 24 do nothing at all (measured).
- **Recommended first step:** **somebody is waiting for you.** Every visit, up to three people in the
  streets have something small to ask, and what you answer is remembered.

---

## 1. The town today

### A day is an hour, and that changes everything

The town lives only while the game is open, 24 times faster than real time (`clock.js:11`). So:

| In the town              | For a player                                                      |
| ------------------------ | ----------------------------------------------------------------- |
| A visit of 15 minutes    | 6 hours: often one payday, or one evening                         |
| A day                    | An hour of play, four such visits                                 |
| The first tax, on day 30 | After 30 hours of play. At one short visit a day: **four months** |
| The last home, day 62    | 62 hours of play                                                  |

So "something new every day" is not enough. **A reason to come back must fit in one visit.** Most of
what the town has now comes once a day or once a month.

### The first and the third month

Everything played (goblin town, trips and town work), starting with the five of the new opening, the
chosen one 4★ and the others 1★ (measured, averages of 6 towns). Half of every crystal that comes in
fills the portal (`money.js`), so the town can spend about half of these amounts.

|                                | Month 1 | Month 2 | Month 3 |
| ------------------------------ | ------- | ------- | ------- |
| In: the goblin town            | 2,760   | 3,600   | 3,600   |
| In: trips                      | 2,470   | 4,930   | 4,930   |
| In: the market                 | 1,280   | 3,160   | 4,460   |
| In: the tax                    | 5,000   | 10,380  | 13,420  |
| Out: homes                     | 1,500   | 6,500   | 1,000   |
| Out: buildings and food        | 640     | 550     | **0**   |
| Out: the portal's newcomers    | 0       | 9,130   | 12,250  |
| In the town's hands at the end | 3,600   | 4,900   | 13,700  |
| In the champions' purses       | 2,300   | 8,800   | 15,700  |
| People                         | 5       | 7       | 9       |
| Mood, of 100                   | 71      | 96      | 98      |
| Days you did nothing in        | 4       | 0       | 0       |

The goblin town and trips are most of what the simple player does: without them it did nothing at all
on 18 days of month 2 and 24 days of month 3 (measured). It is the town alone that is empty.

A town that starts with three goes the same way, a little slower: the last home on day 62, and
8 people, 11,700 crystals and a mood of 98 on day 90 (measured).

**Nothing unexpected happens.** Six towns with six different seeds filled their lots on the same day,
and had their fourth and fifth homes on the same day too (measured). The player was the same each time,
but so was the town: it never gave them a reason to do something else.

### The tax of the five

- **It hurts nobody who works.** With work from the first day, all five had their 1,000 on day 30, in
  every town, and the question about the tax never came (measured).
- **There is a cliff in the middle of the month.** A day's work pays 60 (`economy.js`), so 1,000 is 17
  days. Work from day 13: one town in six was asked. From day 15: all six were asked. From day 18: half of
  the five went to jail (measured; town work only, so little to help with).
- **If nobody acts,** all five go to jail on day 31. The portal then sends a sixth the same day. Nobody
  is lost, but the town has nothing to live on, and month 2 is spent waiting (measured).
- **So the tax is a lesson, not a pressure.** Once everyone has work it is a line in the news.

### What becomes of the crystals

The eight buildings I built cost 150 crystals together at level 1. Levels of a forge, barracks or farm cost
**no crystals at all**, only wood and stone (`buildings.js`). My player stopped at level 5. Levels 6 to 10
of a forge cost another 2,000 wood and 1,000 stone, for 6% attack each: a long way to go, but nothing new to see. Six homes cost 9,000. After that only
newcomers are left, and the portal pays for them itself.

Also piling up by day 90 (measured): 7,100 food, 270 potions, 150 pieces of gear from the smithy
alone, and **1,200 ingredients that nothing uses**. Gear, potions and ore cannot be sold.

### Moods, wages, the inn, homes and the jail

- **Mood** settles where someone sleeps: about 68 at the inn, 98 in a home, 41 to 44 in the stable
  (measured). Only from 80 up (a tenth stronger) or below 50 does it matter in a fight. Homes end the
  subject.
- **Wages** pile up. After the tax a champion at the inn keeps 200 a month, one in a home 800. The only
  thing they ever buy is one piece of furniture for 20, once in their life (`hold.js:215`).
- **The inn is never worth raising.** With six homes and five beds there was always a free bed, so no
  town went past level 1 (measured).
- **The jail** works as you decided. In a town where everyone has work nobody ever saw it (measured).

### Which buildings are worth a lot

There are 11 kinds for 8 lots, and the Magic Tower asks for dungeon level 5 (`buildings.js:700`).

| Building          | Worth it?                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Farm              | **Yes, first.** The 40 food you start with feed five guests for 8 hours                                                                      |
| Herb garden       | **Yes.** Herbs for potions, and what is left sells well                                                                                      |
| Forge, barracks   | **Only when raised.** Three 1★ won the goblin town 20 times in 40 with none, 21 with both at level 1, **36 with both at level 5** (measured) |
| Quarry and smithy | **Early.** A good source of gear, until everyone has some. Then it piles up                                                                  |
| Apothecary        | **A little.** One brewer makes 90 potions a month, far more than anyone drinks                                                               |
| Watchtower        | **No.** Two more guards, and help in a dungeon break (`defenses.js`)                                                                         |
| Workshop          | **Never.** +10% on goblin town wood and stone is 6 pieces a win. Trips do not count (`raid.js:662`)                                          |
| Memorial          | **Only after a death,** for as long as friends grieve                                                                                        |
| Magic Tower       | **Cannot be built** by anyone who has not got to level 5                                                                                     |

### A walk through the town

I went to every place, into all 13 rooms (split over the two screen sizes) and talked with two champions
their whole talk through. No errors came up.

**Alive:** the Great Square itself, its light, weather and night; your own champions walking to work
and home; their lines about the weather and their friends; the smith and the guild master, who greet
you; the walk between places, 2 to 13 seconds.

**Dead, though it looks alive:**

- **The rooms.** 64 things to tap (`ROOMS`, `buildings.js:175`): 16 open a page, 24 say one sentence
  that never changes, 20 only let you strike a pose, 4 show only their name. "Work" at an anvil or
  "Eat" at a table moves your champion and changes nothing (`interior.js:196`).
- **The second half of a talk.** The first thing somebody says is their own, and good. Then two quite
  different champions, one shy and one cheerful, answered "What's on today?", "How are you?" and the shared
  meal **word for word the same** (measured). After one chat and one meal there is nothing more until the next day.
- **The stalls.** Fruit, cloth and herbs each have one sentence for each time of day, and all three open
  the same market page (`townwalk.js:49`). Nobody stands behind them.
- **The visitors.** Nell, Bram, Iri and Orrin come in turn, every four days, with the same sentence each
  time, and only as a line in the journal (`hold.js:71`). You never see them.
- **The town's good name.** Reputation changes one word in the journal and one hint (`journal.js:73`,
  `interiortalk.js:77`). Trust changes nothing.
- **Practice bouts** raise a "Training" number that only the tournament used (`hold.js:370`). At most
  they keep one promise.
- **The inn's amenities** are only words (`buildings.js:115`), and so is "Elemental attunement".
- **Relics** and travelers saved are only counted (`contracts.js:150`).

**Ten minutes in the morning,** with five champions at home, going from place to place (measured once, at
844x390): 25 places visited, and **nobody else in the picture 82% of the time**. Two people said
something as I passed. The news had nothing new. (My machine draws slowly, so my champion covered about four
minutes' walking in that time. A phone would show more people passing, but not more to do.)

**The best thing in it is hidden.** Every champion has a past and one promise you can help them keep:
75 crystals, 5 resolve, a better name for the town. It is one button of seven in a talk, its reward
waits in the journal, and each champion has **one, ever**. Nine champions are nine small stories, and then it is over.

---

## 2. Ideas

Sizes: **small** is a few days, **medium** one to two weeks, **large** more than that. "New art" means
new 3D models: those need your word, and the art and speed check first (ART_DIRECTION.md, section 16).

### For every visit

### A. Somebody is waiting for you

- **You see and do:** a small mark over somebody's head: a champion, a stallholder, a guest. Walk up, hear
  two sentences, tap one of two or three answers. "My cart has lost a wheel. Can you spare 10 wood?" "Yaren
  and Odra are not speaking. Whose side are you on?" "A child was in the watchtower all night. Tell the
  parents, or keep the secret?" Up to three wait, and a new one comes about every three town hours,
  seven and a half minutes of play.
- **Why it is fun:** each visit starts with a face and a question instead of a list. Some answers come
  back: the man with the cart brings pears a week later.
- **In the code:** a new table of requests and one rules file; the mark, the walk and the talk box are
  there already (`square3dtalk.js`, `talkbox.js`). Answers use what exists: goods, mood, bonds, reputation.
- **Size:** medium for the first 15 requests, small for each 10 after. **New art:** no.
- **Risk:** running out. Fifteen last about two hours of play before they repeat, so champions' own
  requests should be built from what really happened to them. They must never pay crystals: there are too many
  already. This is **not** the bounty board you put off: nobody asks for a fight.

### B. People with names behind the stalls

- **You see and do:** Nell sells herbs, Orrin bread, Bram sits on a bench, Iri draws maps. Each has five
  steps of friendship, and each step tells more of their story and gives one small thing: a better price for
  herbs, a tip on tomorrow's weather, an old map.
- **Why it is fun:** the town gets people who are not yours to command, and reputation gets a use.
- **In the code:** the four guests exist as words (`hold.js:71`). They would stand in the square as the
  smith does (`square3dkeepers.js:19`), wearing the bodies champions have now.
- **Size:** medium. **New art:** not to begin with. Bodies of their own later.
- **Risk:** four more figures to draw. The phone must be measured.

### C. Taps that do something

- **You see and do:** "Work" at the anvil is a short game of three well-timed taps and mends the worst piece
  someone carries. The mess table shows who is eating with whom. The cots show who sleeps badly and why.
  Things with nothing to say lose their button.
- **Why it is fun:** rooms become places to look into, not only doors to lists.
- **In the code:** `interior.js:166`, the texts in `buildings.js`, mending in `wear.js`.
- **Size:** small without the game, medium with one. **New art:** no.
- **Risk:** a game you must play every day becomes a chore. Keep it to one, and never needed.

### For a week

### D. What a champion does with their own money

- **You see and do:** everyone is saving for something you can read under their name: a better sword from the
  town's stash, a ring for the one they are courting, a painted shield, a feast for a friend's
  birthday. When they have it they come and tell you. You may say "not that" once, and they remember it.
- **Why it is fun:** 1,700 crystals in each purse turn into character. You learn who they are by what they buy.
- **In the code:** beside the one thing they buy today (`hold.js:215`), never touching what they keep for the
  tax (`spare()`, `lodge.js:82`). You still buy the homes, as you decided.
- **Size:** medium. **New art:** no. A painted shield can be a new colour.
- **Risk:** better gear makes fights a little easier. It is gear the town already has, so only a little.

### E. The inn's five levels made true

- **You see and do:** each level gives everyone what its name says, even those with a home. Dining hall: a
  meal together each evening makes bonds grow faster. Bathhouse: grief and chills pass sooner. Training yard:
  resolve recovers faster. Sky garden: one quiet talk a week between two people of your choice.
- **Why it is fun:** a reason to raise the inn, which today nobody has, and 6,000 crystals well spent.
- **In the code:** the names (`buildings.js:115`) and the hourly rules in `lodge.js`.
- **Size:** medium. **New art:** no for the rules; yes to show the rooms.
- **Risk:** all of it makes champions a little stronger. Keep it to feelings, not health or attack.

### F. A choice at level 3 and level 5

- **You see and do:** a building at level 3 asks which way it should go, for good. Forge: harder blows or
  harder armor. Farm: more food or finer food. Apothecary: more potions or a stronger one.
- **Why it is fun:** two towns stop looking the same. Today the only choice is the order.
- **In the code:** `buildings.js`, `town.js`, and the building's page (`map.js`).
- **Size:** medium. **New art:** no. A sign or a banner would be nice later.
- **Risk:** one choice may simply be better. `npm run balance` can tell for the forge and barracks.

### G. The evening of the season

- **You see and do:** a season is seven days (`wildgate.js:13`). On its last evening the square fills: lanterns
  in autumn, a snow fight in winter. During the week you choose what to prepare (food, music, a guest of
  honor), and the evening goes by it: who danced, who quarreled, who proposed.
- **Why it is fun:** something to look forward to every seven hours of play, and a story to tell after.
- **In the code:** the feast and the festival pennant exist (`hold.js:390`, `square3dworks.js`).
- **Size:** medium. **New art:** simple lanterns and flags can be made in code, as the pennant was.
- **Risk:** the fourth spring evening. Each needs parts that change with the people in it.

### Long ones

### H. Stonebridge grows

- **You see and do:** the town has a rank, and the next one asks for three different things: something built,
  something found in the Mist, somebody's trust. Each rank opens one thing you can walk to: the Inn Quarter,
  a bridge mended, a gate opened, the next district.
- **Why it is fun:** a goal in sight for months. It gives wood, stone and crystals a use after day 62.
- **In the code:** a new table of ranks. It follows your decision that districts open one at a time by the story.
- **Size:** large. The first two ranks are medium. **New art:** yes, for what opens.
- **Risk:** it promises districts that must then be made. Start with ranks for places that exist.

### I. Lives

- **You see and do:** a champion's years in town add up. After 30 days at one job somebody is a master:
  the smith makes one named piece a month, the cook has a dish of their own. Masters can teach. Couples share
  a house, old friends a bench. The fallen are spoken of by those who knew them.
- **Why it is fun:** permadeath hurts most when there is a life behind the name.
- **In the code:** practice at a job is counted (`town.js`, `jLv`) and tops out after nine days.
- **Size:** large, but in small pieces. **New art:** no.
- **Risk:** more to lose means more hurt. That is the point, but it should be your choice.

### And two things to put right, whatever you choose

- **Dungeon breaks still happen.** OPENING.md says they are switched off, but there is no switch
  (`defenses.js:51`, `main.js:230`). I waited in the browser and one came. Also, the portal says clearing
  the dungeon holds them back, but only the **first** win at your deepest level does (`raid.js:685`). After it,
  winning the goblin town again changes nothing, and a break from level 2 comes every five days
  (measured: three wins, one reset). See decision 7.
- **Words that promise what is not there:** the amenities, the Magic Tower's wings, and the smith, who offers to
  make gear (`text.js:1311`) even when that building is the forge, which only sharpens.

---

## 3. What each building could mean for fights and trips

TRIPS_NEXT.md (section 4) has the first ties between town and trips. These fit beside them. None is needed
to go out, and none makes a champion harder to kill.

| Building       | For a fight                                           | For a trip                                        |
| -------------- | ----------------------------------------------------- | ------------------------------------------------- |
| Forge          | Its choice at level 3: blows or armor                 | Field kit: mend one piece on the way              |
| Barracks       | Practise one order together, such as "stand and rest" | Better watches: fewer night surprises             |
| Workshop       | A ladder or a ram for the goblin town, used once      | Its 10% counts for trips too, or carts carry more |
| Farm           | Nothing                                               | Food that lasts, so a day's food weighs less      |
| Herb garden    | Nothing                                               | Grows a rare herb brought home                    |
| Quarry, smithy | A named piece by a master (I)                         | Good ore makes one better piece                   |
| Apothecary     | A choice of potions, not only more of them            | Fills the bags itself                             |
| Watchtower     | Shows which pack has a captain                        | Sees tomorrow's marks                             |
| Memorial       | The party's first fight after a death: more resolve   | Bring something home for the fallen               |
| Magic Tower    | Later: it needs level 5                               | Later                                             |

**Where the workshop's lot goes today:** it is the one building I would change even if nothing else here is
built. Counting trips too is a one-line change.

---

## 4. The things you put off: which first?

**The kitchen's recipes first.** The farm has been filling a pantry with 1,200 ingredients nobody can use, every
town has a cook, and a meal before a trip is already in TRIPS_NEXT.md. It would be the only one of the seven
that gives a use to something the player owns now. **The tavern second:** it gives champions with free time
somewhere to go, and G and D a place to happen (`LEISURE`, `life.js:31`, has it written down).

I would leave bounties until people have asked for smaller things (A), several parties until trips ask
questions, and furniture crafting, the tower's wings and the tournament for last.

---

## 5. The recommended first step

**"Somebody is waiting for you."** About a week's worth in size, with no new models:

1. **Requests** (A): up to three people waiting, a new one about every seven and a half minutes of play, two or three
   answers each. Fifteen written ones to begin with, five of them champions', built from what happened to them.
2. **Nell, Bram, Iri and Orrin come to the square** (the start of B), in bodies we have, one standing there
   each day. Requests can come from them, and what you do for them counts.
3. **The promises come out of the journal:** a champion with a promise to make is one of those waiting. When it
   is kept, a new one can come after a while, without the 75 crystals.
4. **Taps put right** (the easy part of C): things with nothing to say lose their button, and "Work" goes until it
   does something.
5. **Words put right:** no amenities, wings or offers that are not there.
6. **The break switch,** as you decide below.

**Why this first:** it is the only idea that gives **every visit** something, however short, and it does not
make anyone stronger or richer. It gives B, D, G and H a way to speak to you. And it works for the opening's
five, who have a whole month before their first tax.

**It is done when**

- a visit of 15 minutes always has at least two people with something to ask;
- nobody asks the same thing twice within five visits;
- a player who ignores them all loses nothing, and one who answers has better friends, not more crystals;
- `scripts/townlife.js` shows the same crystals as today, within a few in a hundred;
- the marks and answers work by touch at 640x360.

**After that:** (2) what champions save for (D), with the inn's levels (E), so crystals have somewhere to go.
(3) The kitchen's recipes, with the send-off meal of TRIPS_NEXT.md. (4) The evening of the season (G).
(5) Choices at level 3 (F). (6) The first two ranks of the town (H).

---

## 6. What I did not measure

- A poor town, one that loses fights or people. Mine never did, so real purses are thinner.
- Dungeon breaks. I counted them (one every five days) and did not fight them: they come from level 2 once
  the goblin town has been won, and tests stay on level 1.
- The new opening itself, which is still being built. I used its five champions and its tax only.
- Furniture and skins: my simple player bought neither, and they would use up some crystals.
- How it feels to a person over weeks, and how fast it draws on a real phone.

---

## 7. Decisions for you

Answer with the number and a few words. My pick is in bold.

1. The first step in section 5, as it is? **Yes** / change something
2. How many may be waiting at once? **Three** / one / five
3. If you do not answer them? **They wait, and nothing is lost** / they leave after a day / they are hurt
4. What may an answer give? **Goods, friendship and stories, never crystals** / crystals too
5. May an answer turn out badly? **Yes, in small ways: a mood, a friendship** / no
6. Nell, Bram, Iri and Orrin in the square, in champions' bodies for now? **Yes** / wait for models of their own
7. Dungeon breaks: you wrote that they are off, but they are not. **Switch them off until the barrier comes** /
   keep them, and let every goblin town win hold them back
8. What should the town's crystals go to next? **The inn's levels (E), then ranks (H)** / something else
9. May champions spend their own money, with you able to say no once? **Yes** / only if I say yes / no
10. May they buy gear from the town's stash? **Yes, the town gets the crystals** / no
11. The workshop's 10% on trips too? **Yes** / leave it
12. Which put-off thing first? **Kitchen recipes** / tavern / another / none yet
13. Should the 1,000 tax grow for a rich town? **No, give the crystals a use first** / yes
14. A town rank as the long goal (H)? **Yes, after the small things** / no

---

## 8. An ordinary player's first 40 days, in numbers

Added on 24 December 2026. No amounts were changed. `node scripts/townlife.js 8 R1` (or R2, R3, R4) gives
these numbers again: eight towns of each kind, each founded with three champions and nothing set by hand.
Every goblin town, trip and dungeon break was really fought by the party, and whoever died stayed dead.

**What is simplified:**

- The player wins the goblin town once a day and never goes deeper. A real player soon would, for more
  crystals and more danger. So these towns are safer and poorer than most.
- Breaks come every five days, at the strength of level 1. A real one is a level harder.
- The player brews and cooks nothing by hand, never promotes anyone, and buys no furniture or skins.
- A trip is the full seven days, and nobody steers it.

### What is reached, and when

| By day 40 | Works, builds, goes on trips | The same, without trips | Fights and trips, gives nobody work |
|---|---|---|---|
| First win | day 1 | day 1 | day 1 |
| All eight lots built | day 12 | day 9 | never |
| First building at level 5 | day 30 to 32 | never (my player raises them only after a trip) | never |
| First trip | day 4 | none | day 4 |
| Trips brought home | 1 | 0 | 1 |
| Crystals from that trip | 2,550 to 4,950 | | 2,725 to 5,250 |
| Fourth champion | day 15 to 23 | day 22 or 23 | day 31 |
| Fifth champion | day 31 to 38, in 7 towns of 8 | day 33 or 34 | never |
| First home bought | day 16 to 28 | never (a trip opens the quarter) | never |
| Breaks held, of 7 | 6 | 7 | 4 |
| Champions dead, of 24 | 0 (1 in an earlier eight towns) | 0 | 1 (4 in an earlier eight) |
| Champions in jail | 0 | 0 | everybody, on day 31 |
| Gear lying in the stash on day 40 | about 105 pieces | about 160 | about 80 |

The break that gets through comes on day 6, while all three champions are out on the first trip.

### What is never reached by day 40

- **Level 2 of the inn.** It asks for three trips brought home. A party rests 30 days after a trip, so a
  town with one party has brought home one.
- **A second trip.** In every town the first party was still resting until about day 40.
- **A sixth champion,** and with trips not even the fifth in one town of eight.
- **The tax question,** in a town that works. Everyone has the 1,000 by day 30, and it is taken with one
  line in the news. Without work the question comes on day 30, for everybody at once.

### Where a player waits with nothing to do

"Nothing new" means a day with no building, job, trip, home or bill to decide: only the daily fight, and
selling what the farm made.

| | Works, builds, goes on trips | Without trips | No work given |
|---|---|---|---|
| Days with nothing new, of 40 | 12 to 14 | 29 | 39 |
| When | days 6 to 8 (all are out), then about every other day from day 20 | nearly every day from day 10 | all but the day of the trip |
| Days without three champions to fight with | 7 | 0 | 15 |
| Days waiting for the next trip | 30 | | 32 |
| Days the portal waits for crystals | 38 to 40 | 38 or 39 | 27 to 39 |

- **What stops a town is people, not wood or stone.** Those held a building up on one day of 40, crystals on
  up to four. The portal is short of crystals almost every day.
- **After the eighth lot (day 9 to 12) no new kind of thing opens** but homes and higher levels. The town
  without trips ends with about 6,000 crystals on average and nothing it wants to buy but the next champion.
- **One trip brings the fourth champion up to a week sooner, but not the fifth.** Its crystals went on two
  or three homes as well.

### How safe the first trip is

Three new champions, seven days, sent on the first day with nobody steering, 32 trips each. (Here the food
and the wood for kits were given to them, and it was measured before the newest potion rules joined.)

| | Champions home, of 96 | Parties lost whole |
|---|---|---|
| No camp kits | 92 | 1 |
| Two camp kits | 93 | 0 |

### Played again after the new opening, class skills, recovery and costly potions joined

Added on 25 December 2026, on the joined game. The same three towns hardly moved: the same days for the
first win, the lots, the first trip and the break on day 6; trips bring 3,375 to 4,400 crystals (3,275 to
5,050 where nobody works); one champion of 24 dead with work and trips, none without trips, three where
nobody works; everybody there still in jail on day 31. The crystals left with nothing to buy are the same
too (about 6,000 without trips).

What moves is a town that starts as the new opening leaves it, **with five champions, one of them with four
stars** (`R4`, eight towns):

| By day 40                                  | Three champions          | The opening's five                  |
| ------------------------------------------ | ------------------------ | ----------------------------------- |
| All eight lots built                       | day 12 or 13             | day 12                              |
| First building at level 5                  | day 30 to 32             | day 28 to 31                        |
| Trips brought home                         | 1                        | **2** (the second on day 33 to 36)  |
| Crystals from them                         | 3,375 to 4,400           | 3,575 to 4,850, then 1,450 to 4,675 |
| Next champion called                       | the fourth, day 17 to 26 | the sixth, day 29 to 31             |
| Champions dead                             | 1 of 24                  | 6 of 40, in 4 towns of 8            |
| Days with nothing new                      | 12 to 15                 | 11 to 13                            |
| Days without three champions to fight with | 7                        | 5 to 7                              |

- **The second trip now fits into 40 days:** the first party rests until about day 37, but the sixth
  champion and the two who stayed at home make a new party of three.
- **Two of the six dead fell on that second trip,** the other four in fights at home (three of them in
  one town, the only one that lost a goblin town).
- **The next champion costs 3,750 crystals instead of 2,250,** so nobody comes through the portal in the
  whole first month.
- Level 2 of the inn (three trips) is still never reached, and the break on day 6 still gets through,
  with two at home instead of nobody.
