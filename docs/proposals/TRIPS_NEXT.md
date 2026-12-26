# The step after fights: trips into the Mist

Status: **the first step (section 5) is built, 24 December 2026**, on the branch `claude/trip-finds`:
what came of it is in section 8, and three more finds in section 9. Sections 1 to 4 tell how trips were before it, and everything under
"After that" is still a proposal.

**How to read it.** "Today" facts were checked in the code, and the file and line are given (like
`trip.js:149`, all in `js/`). Numbers marked **(measured)** come from 150 whole trips the game played
by itself, on the Mist as it is now, with nobody steering. With 10 to 16 trips a case, a gap under
about 30 points in 100 can be luck. Numbers for new things are first guesses to tune.

## The short version

- **The trip is decided before it starts, by who goes.** A new town's first party came home 16 times
  out of 16. Three 1★ champions were wiped out 10 times out of 16 (measured).
- **After that, almost nothing asks for you.** The party spends about 60% of a trip walking over
  land it has already emptied, and 6 to 10% fighting (measured).
- **Recommended first step:** the party finds things and **asks you what to do**, a few times a day.
  You answer with one tap, from the town or in the field. And you tell them **how far out** to go.

---

## 1. Trips today

### How long, and how much of it is yours

A trip is 7 days, and a day is an hour of play (`dungeons.js:131`, `clock.js:11`). The party's time
runs four times faster asleep (`dungeons.js:139`), so a full trip took **4.6 to 5.2 hours** (measured).

The party leads itself until you steer, and again whenever you go back to town (`trip.js:95`). You
never have to open the field. **A whole trip can pass without one tap.**

Where the time goes, for a new town's first party (measured, 16 trips):

| What they do           | Share |
| ---------------------- | ----- |
| Scouting               | 61%   |
| Sleeping               | 15%   |
| Resting wounds         | 8%    |
| Fighting               | 6%    |
| Keeping watch, waiting | 6%    |
| Walking to a fight     | 4%    |
| Gathering              | 1%    |

### How the days go

- **Day 1 is full.** There are 100 monsters, and about 84 are dead by the end of it, after some 43
  minutes of play.
- **Then the land is empty.** A slain monster's place fills again after 48 hours (`dungeons.js:146`),
  so days 3, 5 and 7 are busier and days 2, 4 and 6 are nearly bare. Crystals per day: about 1,025,
  175, 780, 165, 685, 165, 715 (measured).
- **With nothing left to do, the party "scouts".** It walks to chance spots, seen before or not
  (`tripmind.js:100`).
- **Small fights keep coming**, 20 to 30 an hour, mostly over in seconds. Yet each trip also had a
  quiet stretch of about half an hour (measured).
- **Nights are broken.** Attacks woke the party 13 to 20 times a trip (measured). The trip's page
  keeps only 12 lines (`mist.js:81`), so "Woken by an attack" pushes out what they found.
- **The land is the same every trip.** The camps never move (`dungeons.js:11`). Only the landing
  spot, the packs and who carries crystals change.

### What you decide before leaving

| Choice                | Does it matter?                                                     |
| --------------------- | ------------------------------------------------------------------- |
| **Who goes**          | More than everything else together                                  |
| Food, 1 to 7 days     | Rarely a choice: you take 7                                         |
| Kits, lantern, frame  | All of them: someone home in 6 of 10. None: 6 of 16. Could be luck  |
| Woods or ice jobs     | Only where the job is. Where you land is chance (`mist.js:50`)      |
| A job from the board  | Pays 100 to 175 (`dungeons.js:156`), where a full trip brings 3,700 |
| Potions in their bags | Not measured: the test parties had none                             |

Who goes, with nobody steering (measured):

| Party                                  | All home | Some home | Nobody | Crystals |
| -------------------------------------- | -------- | --------- | ------ | -------- |
| A new town's own three, one of them 3★ | 16 of 16 | 0         | 0      | 3,700    |
| Three 2★: tank, healer, Assassin       | 9 of 10  | 1         | 0      | 4,150    |
| Three 1★: tank, healer, **fire Mage**  | 9 of 16  | 6         | 1      | 3,000    |
| Three 1★: tank, healer, **Assassin**   | 6 of 16  | 0         | 10     | 3,400    |
| Two 1★: tank and healer                | 0        | 0         | 10     | 0        |

(Crystals are for the trips that came home.)

**The guild page does not warn you.** It shows stars and "Ready to go", never how dangerous a trip is
for these three. The **Enter** button is also more than a full screen further down the page (seen at 844x390).

### What you decide out there

- **Steer them** with the stick, or tap a monster to send everyone at it. As soon as you steer, the
  party stops acting by itself until you tap Auto (`delve.js:668`).
- **Sleep, change gear, make a kit, throw wood away.** Left alone, they also sleep and make kits.
- **The job's one choice.** This is the only question a trip ever asks. The party walks to the place,
  tells you, and **walks away again** (`tripmind.js:198`). You must look in and lead them back.

There is no way to say "stay near the wall" or "leave the big one alone".

### What kills a party

- **Going deep.** The land has four zones. Of the 10 lost parties of 1★ champions, 9 had their first
  death in the two furthest zones. Monsters there have 1.5 and 2.2 times the health
  (`mist.js:211`).
- **The two zone bosses.** In 5 of those 10, a boss was in the fight that killed first.
- **The first two days.** 25 of the 30 deaths came then, while the land is still full.
- **One death takes the rest.** With the Assassin, no party that lost someone came home at all.
- **Never hunger**, as they had food for all 7 days. Even a new town has enough for that.

**The party judges danger badly.** I told the same 1★ party to be bolder or more careful:

| The same three 1★, told to...                  | Someone came home | Crystals |
| ---------------------------------------------- | ----------------- | -------- |
| Do as today                                    | 6 of 16           | 3,400    |
| Pick much harder fights                        | 2 of 10           | 3,300    |
| Pick only easy fights                          | 4 of 10           | 3,150    |
| Pick only easy fights, and rest to nearly full | 7 of 16           | 3,400    |
| **Keep to the half of the land near the wall** | **12 of 16**      | 1,900    |
| Stand still by the wall for 7 days             | 10 of 10          | 260      |

So "be careful" does nothing you could count on. **"Do not go far" does**, and it costs almost half
the crystals. That is a real choice, and today you cannot make it.

### What a trip costs and brings

A new town's first party, on average (measured): **3,700 crystals**, 4 pieces of gear, 10 wood, 27
stone, 26 herbs, 9 ore. A third of the crystals goes to the three champions, and half of the rest
fills the portal (`money.js:65`).

It costs 21 food, 7 days of their work, and then **30 days** in which they cannot go again.

- **Only crystals and gear matter.** In the same 7 days one gardener grows 42 herbs and one quarry
  worker digs 42 ore (`buildings.js:133`). One guard on patrol finds about 55 wood and stone
  (worked out from `town.js:103`).
- **The pack is full after about 3 minutes** and stays full for 85% of the trip (measured). The
  party's own gear and food fill over half of it before they leave. Room comes back only as they eat.
- **A small town waits a lot.** With three champions, a trip fills 5 hours of play and then there is
  none for 30 hours. Others may go meanwhile, if you have them.

### Already decided, not built yet

You decided on 23 December that nobody is pulled home. **Return portals** open after 7 days for 24
hours, and again every 7 days, and champions must walk to them. Today the game still pulls everyone
home (`raidfight.js:948`). Three things to know for that day:

- The land is small. Walking from the far edge to the wall takes about **half a minute**.
- With 7 days of food, whoever misses the portal starves **about a day after it closes**, long before
  the next one opens (worked out from `dungeons.js:134`). Nobody can pack more than 7 days
  (`mist.js:24`).
- So a missed portal means certain death, unless more food can be packed.

---

## 2. Ideas to choose from

"Harder" and "easier" say which way each pushes a trip. Where one does, the numbers are set back until
the measured trips show what they do today, unless you decide otherwise.

### A. The party asks

- **You see and do:** the Mist button in town lights up: "They found something". Tap it: one picture,
  one or two lines, two big buttons. The same card shows in the field. Section 3 has the finds.
- **They wait for you** for 2 hours of the trip (5 minutes of play). Then they walk on. Not
  answering never costs a life. It only loses the find.
- **Why it is fun:** a trip becomes a string of small bets, and you can run the town between them.
- **In the code:** a list of finds beside `contracts.js`, a stop in `tripmind.js`, the card in
  `tripview.js` and `raidscreen.js`. The one job choice uses the same card.
- **Size:** medium. **Risk: low.** Too many questions would nag: about 3 a day to start.

### B. How far out

- **You see and do:** three buttons at the guild and on the trip's page: **Near the wall**, **Halfway**,
  **To the far edge**. Change it at any time. A line under it says how it looks for these three:
  "Safe", "Dangerous", "They will likely die".
- **Why it is fun:** you set the bet, and can pull them back when someone is hurt.
- **In the code:** a limit on where `tripmind.js` picks its next goal. The danger line must come from
  measured trips, as the party's own guess is poor (section 1).
- **Size:** small. **Risk: low.** Those who choose "near" lose fewer people and earn less. "To the far
  edge" is today's trip, unchanged.

### C. Where today?

- **You see and do:** at dawn the map shows three marks: smoke, a glint, a flock of birds. Tap one,
  and that is where the day goes. Each hints at what is there, never exactly.
- **Why it is fun:** every day has a plan and a surprise, and no two trips run the same way.
- **In the code:** finds dealt over the land at the start of each trip, and marks on the small map
  (`minimap.js`).
- **Size:** medium. **Risk: low.** Needs A first.

### D. The night watch

- **You see and do:** when they make camp, tap who stays awake. A tank holds the first blow. An
  Assassin or Archer sees hunters coming. A healer lets the others sleep better. The one on watch
  is tired in the morning.
- **Why it is fun:** each class matters at night too, and the camp becomes a place you visit.
- **In the code:** `camping.js` and the ambushes in `trip.js:137`. Fewer small wake-ups, but each one
  counts for more.
- **Size:** medium. **Risk: medium.** Nights are where weak parties die.

### E. What to bring home

- **You see and do:** before leaving, tap one thing: **ore, herbs, wood, stone or gear**. The pack
  fills with that first. If something better turns up, the party leaves the rest behind by itself.
- **Why it is fun:** you go out for a reason ("ore for the smithy"), and the pack stops being a chore.
- **In the code:** the filling order (`mist.js:239`) and the room for gear (`raidfight.js:81`).
- **Size:** small. **Risk: none to the fights.** Works best with section 4.

### F. The walk home

- **You see and do:** your return portals. On day 6 the trip's page says how far the portal is and what
  lies between. You choose: turn back early, or one more find first. At home, the portal in the
  square glows for those 24 hours.
- **Why it is fun:** the end of the trip becomes its best hour, not a clock running out.
- **In the code:** replaces the pull home (`raidfight.js:948`, `trip.js:179`), food for up to 14 days,
  and a party that walks back by itself in time.
- **Size:** large. **Risk: high, harder.** On today's small land the walk is nothing. It needs a longer
  way, or monsters gathering near the portal. Trips already under way must finish by the old rule.

### G. Quiet hours go by faster

- **You see and do:** while they cross emptied land with nothing near, the trip runs four times faster,
  as it does asleep. It drops back at once when something stirs.
- **Why it is fun:** less waiting. A trip would take under 3 hours of play, not 5 (worked out).
- **In the code:** one more case where `trip.js:120` runs extra steps.
- **Size:** small. **Risk: medium, easier.** The same crystals arrive in fewer town days, before the
  same tax.

### H. The town's map of the Mist

- **You see and do:** a map on the guild's wall. What a party finds and leaves behind is drawn on it: a
  vein, a chest too heavy to carry, the boss that killed someone. The next party can go for it.
- **Why it is fun:** each trip hands something to the next, even one that nobody came back from.
- **In the code:** a short list in the save, a page at the guild (`guildview.js`), and finds that can be
  placed on purpose.
- **Size:** medium. **Risk: low.** A new part of the save. A lost party's gear must stay lost, or this
  would undo a loss.

---

## 3. Finds and meetings on the way

Each asks **one** question. "No new art" means shapes made in code, or models the game has. None tells
any story, as that is paused.

**1. Crystal vein.** Strike it: 40 crystals. Strike again: 40 more, but the noise may bring hunters,
and each strike makes that likelier. _Again, or stop?_ No new art.

**2. Strongbox.** It weighs 12 and opens only at home, with a good piece of gear. Or break it now
for half its worth. _Carry it, or break it?_ No new art.

**3. Sleeping pack.** A full cache, with 5 monsters asleep around it. Send one champion to creep in (an
Assassin nearly always manages), or all strike first. _Creep, or strike?_ No new art.

**4. Bank of thick mist.** Straight through is quick, with a rich place behind it, but they see nothing
and are hunted twice as much. Round it takes 4 hours. _Through, or round?_ No new art.

**5. Cold camp.** A dead fire and a tent. Sleep here without using a kit, though others know this
place too. Or take the wood and go. _Sleep, or strip it?_ No new art.

**6. Hungry traveler.** They ask for 3 food and will mark two finds on your map. That
is a day's meals: it costs little today, and a lot once they must walk home (F). _Share, or walk on?_
No new art: a townsfolk model.

**7. Standing stone.** Leave 100 crystals at its foot: everyone hits 10% harder until dawn. It never
heals. _Pay, or pass?_ A plain stone needs no new art. A carved one would look much better.

**8. Broken bridge.** Across it lies the best find of the day. It holds only a light party: leave
part of the pack on this side, and hope it is still there. _Cross, or turn back?_ **Needs new art** (a
ravine and a bridge). By your rule, I would remind you of the art and speed check first.

**Sizes:** 1, 2, 5, 6 and 7 are small. 3 and 4 are medium. 8 is large. **Balance:** what the finds
pay is taken off what monsters carry, so a trip still brings about what it does today.

---

## 4. The town and the trips need each other

Today the town gives food, wood and three champions. The trips give crystals and some gear.
Everything else each side makes for itself. Ways to tie them together:

| The town gives                                 | The trip gives                                         |
| ---------------------------------------------- | ------------------------------------------------------ |
| **Watchtower:** sees tomorrow's three marks    | **Building plans:** a building's next level costs less |
| **Smithy:** gear leaves mended, and wears less | **Good ore:** makes one better piece, not just more    |
| **Apothecary:** fills the party's bags itself  | **Rare herbs:** a stronger potion the garden cannot    |
| **Cook:** a send-off meal, less tired on day 1 | **Relics:** shown in town, each with a small use       |
| **Guild:** the map (idea H)                    | **Travelers saved:** each knows one place              |

- **Relics do nothing today.** Bringing one home adds one to a counter on the job board
  (`contracts.js:151`, `map.js:409`). A saved scout adds 25 crystals to later jobs, for the first two
  only (`contracts.js:17`).
- **The watchtower's gift today** is a 4 second warning before hunters (`raidfight.js:485`). You only
  see it if you are looking.
- **The 30 days at home.** Those who came back could mark what they saw on the guild's map, so their
  rest is worth something too. The 30 days themselves stay.
- **Building plans make the town slower to grow** if they are required. Safer: a plan makes the level
  cheaper, and nobody ever needs one.

---

## 5. The recommended first step (built: see section 8)

**"They found something."** About a week's worth in size, with no new models:

1. **The party asks** (A), about three times a day, on one card for town and field. The job's
   choice uses it too, so nobody has to walk back for it.
2. **Four finds:** the crystal vein, the strongbox, the cold camp and the sleeping pack.
3. **How far out** (B), with the danger line at the guild.
4. **The guild page put right:** the Enter button always in sight.
5. **The trip's page put right:** a night's wake-ups are one line, so finds are not pushed out.
6. **A way to measure trips:** `npm run trips`, built from what I used for this page, beside the
   balance report for fights.

**Why this first:** it fills the empty 60% with choices and leaves fights alone. The far-out order
gives you the one lever that saves lives. The finds are also what C, F and H are built on.
It goes well with the step being built for fights.

**It is done when**

- something asks for you about every 15 minutes of play, and never twice within 5;
- a trip nobody answers goes as it does today: as many come home, with about as much;
- a player who answers brings home a little more, and a weak party told to stay near the wall comes
  home clearly more often.

**After that:** (2) your return portals and the walk home (F), with a longer way and more food.
(3) Where today? and the town's map (C, H). (4) What to bring, and the ties in section 4.
(5) The night watch.

---

## 6. A much bigger land, like Diablo Immortal's

You asked (24 December) whether the land outside the town can be as large as theirs, with many places
to go. **Yes, but size alone would make trips worse**, because 60% of a trip is already spent walking
over empty land.

**Today.** The Mist is one map with 16 camps. A tank walks from the wall to the far edge in about 27
seconds. The map is loaded and kept whole.

**What it would take, in this order:**

1. **The land in pieces.** Only the pieces round the party are kept and drawn, and the next ones are
   fetched as they walk. The town already loads what is near you first, so part of the way is known.
   Medium to large, and nothing new to see yet. It must be tried on a real phone.
2. **One region as a trial**, about nine times today's Mist: the Goblin Outskirts, right outside the
   gate, one of the seven regions you decided on. About a minute and a half from side to side, with
   roads, a few landmarks seen from far off, side caves, and camps that fill up again.
3. **Enough to find in it.** About three times as many kinds of finds as section 3 lists, and small
   tasks at the landmarks. This is most of the work, and it never ends.
4. **Ways to get about:** a map to tap, resting places the party can come back to, perhaps horses.
5. **The other regions, one at a time**, each with its own ground, monsters and boss.

**What it costs.** Steps 1 and 4 are code. Steps 2, 3 and 5 need models: about 10 to 15 for each region
(rocks, trees, ruins, a gate, two or three landmarks), from you or from a free pack. A larger download
follows, fetched only when somebody first goes there. Before any new models I would remind you of the
art and speed check.

**One thing that stays different.** In Diablo Immortal many players share a land. Here you would be
alone in it with your party, so it has to feel alive through monsters, travelers and events.

**My advice:** the first step of section 5 first, as its finds are what would fill the larger land.
Then the land in pieces, then the one region, and look at it on your phone before making a second.

---

## 7. Decisions for you

Answer with the number and a few words. My pick is in bold.

1. The first step in section 5, as it is? **Yes** / change something
2. How often should they ask? **About 3 times a day** / once a day / more
3. If you do not answer? **They walk on after 5 minutes** / they choose for themselves / they wait
4. Which finds first? **Vein, strongbox, cold camp, sleeping pack** / others
5. May a wrong answer get someone killed? **Yes, if the card says it is dangerous** / no
6. "How far out" as an order you can change during the trip? **Yes** / only before leaving
7. Should the guild say how dangerous a trip is for these three? **Yes, in words** / no
8. How much should a trip bring after this? **As much as today** / more / less
9. Return portals and the walk home: **the step after this one** / first of all / later
10. When portals come, how much food may they pack? **Up to 14 days** / 7, so a missed portal is death
11. Should a party left alone walk to the portal by itself? **Yes, in time** / no, you must lead them
12. Should quiet hours go by faster? **Not yet, see if the finds fill them** / yes / no
13. The 30 days of rest: **keep them for now** / shorter for small towns
14. Should town buildings need things only trips bring? **No, only make them cheaper** / yes
15. New art for finds, like the bridge? **Later** / now
16. A much bigger land? **One region as a trial, after the first step** / start on it now / later

---

## 8. What was built of section 5, and what it came to

![The cards](../looks/finds.jpg)

### Every amount (all in `js/findkinds.js`)

| What                   | Amount                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How often they ask     | First after 4 to 8 minutes of play, then 13 to 17 minutes apart (the job may be the first at any time), never within 6 of the last one closing                              |
| How long they wait     | 2 hours of the trip: 5 minutes of play                                                                                                                                      |
| The same find twice    | Only when 10 more minutes brought nothing else                                                                                                                              |
| **Crystal vein**       | 20 crystals a blow, 5 blows at most. A hunter hears it: 0, 2, 3 or 4, 5, 6 or 7 times in 10                                                                                 |
| **Strongbox**          | Weighs 12, one good piece of gear at home; or 20 crystals now                                                                                                               |
| **Cold camp**          | A night's sleep with no kit: 5 chances in 10 of hunters on top of any night's ambushes, so they nearly always come (47 of 48 tried); or up to 6 wood. Only from 40% fatigue |
| **Sleeping pack**      | 50 crystals. Creep in: Assassin 9 in 10, Archer 7, casters 6, others 5, tank 3. Or strike first: 30% off each one's health, then the fight                                  |
| **The job**            | Pays what it did                                                                                                                                                            |
| Taken off the monsters | 1 crystal carrier in 28 fewer: the chance that one carries crystals is 0.135, and was 0.14                                                                                  |
| How far out            | Near the wall: the first 28% of the land. Halfway: 50%. To the far edge: all of it                                                                                          |

They ask only where there is a choice: no strongbox they could not carry, no camp when they are fresh
or the pack is full.

### Trips before and after (measured with `npm run trips -- 16`, the same 16 trips each)

Measured again on 25 December 2026, on the fights as they are after that night's joins (class skills,
goblins that fight back, dearer potions). Each cell: trips where all / some / nobody came home, and the
crystals of those that did.

| Party, to the far edge    | Without the finds | With them, nobody answers | With them, answered sensibly |
| ------------------------- | ----------------- | ------------------------- | ---------------------------- |
| A new town's own three    | 16 / 0 / 0, 3,872 | 15 / 0 / 1, 3,803         | 15 / 0 / 1, 4,470            |
| Three 2★ with an Assassin | 14 / 0 / 2, 4,005 | 13 / 1 / 2, 3,366         | 13 / 2 / 1, 3,869            |
| Three 1★ with a fire Mage | 11 / 0 / 5, 2,902 | 12 / 1 / 3, 2,787         | 12 / 0 / 4, 3,551            |
| Three 1★ with an Assassin | 5 / 0 / 11, 4,130 | 5 / 1 / 10, 2,883         | 7 / 0 / 9, 3,879             |
| Two 1★                    | 0 / 0 / 16        | 0 / 0 / 16                | 0 / 0 / 16                   |

The same on the fights of before (24 December):

| Party, to the far edge    | Without the finds | With them, nobody answers | With them, answered sensibly |
| ------------------------- | ----------------- | ------------------------- | ---------------------------- |
| A new town's own three    | 16 / 0 / 0, 3,808 | 15 / 1 / 0, 3,738         | 15 / 1 / 0, 4,516            |
| Three 2★ with an Assassin | 16 / 0 / 0, 3,925 | 15 / 1 / 0, 3,811         | not measured                 |
| Three 1★ with a fire Mage | 11 / 2 / 3, 2,919 | 9 / 3 / 4, 2,667          | 11 / 2 / 3, 3,568            |
| Three 1★ with an Assassin | 2 / 1 / 13, 2,433 | 4 / 0 / 12, 3,119         | 4 / 0 / 12, 4,093            |
| Two 1★                    | 0 / 0 / 16        | 0 / 1 / 15                | not measured                 |

A gap under about 30 in 100 can be luck. So: **nobody is shown to die more, or less, because of the finds.**

| Three 1★ with an Assassin, told to go | All home, now (before) | Nobody home | Crystals      |
| ------------------------------------- | ---------------------- | ----------- | ------------- |
| Near the wall                         | 16 of 16 (15)          | 0 (0)       | 902 (805)     |
| Halfway                               | 15 of 16 (12)          | 1 (4)       | 1,877 (1,917) |
| To the far edge                       | 5 of 16 (4)            | 10 (12)     | 2,883 (3,119) |

- **They ask** 18 to 20 times a trip to the far edge, 16 minutes apart, and never less than 13.
- **Answering brings 15 to 35% more** than leaving them unanswered. Part of that is not what the finds pay:
  a party that is answered does not stand waiting. One that never is stands for 30% of the trip.
- **Two 1★ alone have no chance**, with the finds or without.

### The guild's warning, and how often it is right

240 whole trips by 80 parties of all sorts (one, two or three champions, 1★ to 3★), each at the three
distances, with nobody answering. What it looks at: their health, how hard they hit, their armor, whether
there is a tank, a healer or a fighter up close, and whether they are fewer than three. "Safe" is under 15
chances in 100 that someone dies, "They will likely die" is over 50.

| It said (120 other trips, not used to make it) | Someone died, fights of 24 December | Someone died, fights of 25 December |
| ---------------------------------------------- | ----------------------------------- | ----------------------------------- |
| Safe                                           | 5 of 77                             | 5 of 82                             |
| Dangerous                                      | 6 of 32                             | 6 of 27                             |
| They will likely die                           | 7 of 11                             | 8 of 11                             |

The warning was made on the fights of 24 December. It was tried again on 120 trips of the joined game of
25 December (new class skills, goblins that fight back, dearer potions), and is as often right as it was: so
its numbers stay. `npm run odds` makes it anew, should a later change to the fights need it.

With less food than the 7 days need it never says "Safe", and with too little to live on it says they will
likely die.

It judges the trip without kits, potions, lantern or your own steering. Try it
again (`scripts/tripodds.js`) when fights, monsters or trips change.

### Fun, or a nag?

Two whole trips were played through the screens, one from town and one partly in the field. Two things
nagged and were put right: camps and strongboxes that could not be used with a full pack, and the same
find twice running. What is left:

- **The sleeping pack and the job are the good ones:** what to do depends on who is there.
- **The vein and the strongbox get samey** by the second half: with a sensible player it is "one blow, then
  stop" and "carry it" nearly every time, and they are 16 of the 20 questions. More kinds of finds
  (section 3) would help more than any change of numbers.
- **From town it is light:** one tap to open and one to answer, about every quarter of an hour.

## 9. Three more finds (built 25 December 2026, the owner's choice: all three)

![Three more finds, in the field](../looks/morefinds.jpg)

The vein and the strongbox were two of every three questions, with nearly always the same answer. The best
answer to each of these **changes with the state of the party**. They use the card that is there and no new
3D art. The rules are in `js/findmore.js`, what lasts some hours in `js/findlast.js`, every amount in
`js/findkinds.js`.

| Find                   | One answer                                                                                                                                                        | The other                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Hungry traveler**    | Share one day's meals for everyone: 75 crystals. The card says whether enough is left, on which day they go hungry, or ("Dangerous") on which day someone starves | Keep the food                                                                             |
| **Standing stone**     | Leave 50 crystals: everyone hits 10% harder until dawn. It never heals. Asked only with 50 crystals in the pack and 8 hours or more until dawn                    | Keep the crystals                                                                         |
| **Bank of thick mist** | Straight through ("Dangerous"): 60 crystals at once, then for 6 hours they see half as far and hunters come twice as often                                        | Round it: the same 60 after 2 hours. Their time runs 4 times faster on the way, as asleep |

- **A party may starve** because its food was shared. The card works out the very meals to come, so what it
  says is what happens (a test follows the days).
- **Going round** they lead themselves. The player who steers them elsewhere gives it up, unpaid.
- With 7 days of food for three, one sharing is free but for a hungry last half day. A second starves someone.

### What they did to the trips (`npm run trips -- 16 --answer=wise`, the same fights with and without them)

Each cell: trips where all / some / nobody came home, and the crystals of those that did.

| Party, to the far edge    | Without these three | With them         |
| ------------------------- | ------------------- | ----------------- |
| A new town's own three    | 16 / 0 / 0, 4,274   | 15 / 1 / 0, 4,389 |
| Three 2★ with an Assassin | 15 / 1 / 0, 4,215   | 14 / 2 / 0, 4,002 |
| Three 1★ with a fire Mage | 11 / 1 / 4, 3,488   | 11 / 1 / 4, 2,932 |
| Three 1★ with an Assassin | 8 / 1 / 7, 3,949    | 8 / 0 / 8, 4,234  |

These gaps are no larger than luck gives, so what monsters carry was left as it is. They ask as often as before
(18 to 21 times a trip). **The vein and the strongbox are now one question in three, and were two in three.**
