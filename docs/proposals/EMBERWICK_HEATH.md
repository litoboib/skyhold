# Emberwick Heath: ChatGPT's third district, read and checked

Status: **a design, not built** (the owner, 1 January 2027, in the main session's chat: “Check drive, chat added
the remaining maps”). Designed by ChatGPT from `docs/handoffs/ROAD_DESIGN_HANDOFF.md`, as step 4 of the zone plan.
**Every name and number is a proposal until the owner decides.** Nothing here is in the game.

One new district was in the folder: Emberwick Heath. Step 5 of the plan, the Hush Stones, has not been designed.

## What it is

A burnt heath by day: black trunks, purple heather, ash on the road. One area of 20 by 30 squares, as the Fields
and the Wood are; in at J30 (south), out at J1 (north). **At I24 the road splits three ways**, and all three meet
again at K7. No travel circle, and it joins nothing yet.

| Way                       | Squares                       | Length      | What is on it                                       |
| ------------------------- | ----------------------------- | ----------- | --------------------------------------------------- |
| Cinder verge (way in)     | J30 J28 I24                   | 612 steps   | A powder goblin and a goblin; a loose purse         |
| Fuse Road (the middle)    | I24 L21 L15 J11 K7            | 1,884 steps | The rag line, then Old Sootwick's four              |
| Rutted Hollow (west)      | I24 F23 D20 D16 F13 E10 H8 K7 | 2,430 steps | The Hauler's three by a tipped cart                 |
| Ragged Ridge (east)       | I24 N23 Q20 Q15 O13 O10 K7    | 2,517 steps | A lookout's three                                   |
| The barred cut (dead end) | Q15 S13 S9                    | 683 steps   | Ironhat's three before a barricade; a sealed coffer |
| The last cairn (way out)  | K7 K4 J1                      | 616 steps   | The largest band, five                              |

By the middle 3,112 steps, by the west 3,658, by the east 3,745; the dead end adds 1,366 there and back.

- **20 goblins in six bands** (2, 4, 3, 3, 5, 3): 10 goblins, 4 archers, 1 shaman, 2 hobgoblins and **3 powder
  goblins** (the keg carriers of the goblin town: K27, L16, J4).
- **Three named, with ordinary strength:** Old Sootwick (the powder goblin at L16), the Hauler (a hobgoblin at
  D18), Ironhat (a hobgoblin at S11).
- **Six finds:** a loose purse (I29, free), a wick pouch (L13), spilled supplies (D19), the lookout's bag (R18),
  cairn stores (K2), a sealed coffer (S9). All but the purse open when their band falls.
- **Three small events, each one the road has already:**
  - _The sack cart:_ the supplies by the tipped cart open once the Hauler's band has fallen (the Fields' cart).
  - _The cold fuse:_ pale rags hang across the middle road (K19 to M19). Whoever crosses them finds Old Sootwick's
    band ready. Whoever goes round by a side way and comes back down from K7 finds them dazed for 2.5 seconds
    (the Wood's warning line).
  - _The last horn:_ the archer on the ridge (Q18) blows a horn for 4 seconds unless felled first; then Ironhat's
    band in the cut is on its guard (the Fields' lookout). Who keeps to the ridge never meets them.

## Does it pass

**Yes, with one thing the road does not have.** `tools/godot-check/design/district.py` on ChatGPT's own data: 22
checks right, 1 wrong.

- Right: the sketch agrees with its 32 closed rectangles (338 closed squares, 262 open); the way out is reached;
  every open square, every goblin and every find is reached; no square holds two things; no band is larger than
  five; all six lengths are as stated; every way's width clears closed ground (tightest: the west way, 69 steps
  from its middle where 60 are needed); the nearest two bands stand 361 steps apart (a goblin notices at 130, one
  on its guard at 195); the nearest goblin to the way in is 316 steps off (champions see 250).
- **Wrong: the powder goblin is not a kind the road has today.** It lives in the goblin town only.
- The events' ground, looked at separately: the rag line's three squares are open and its posts' squares (J19,
  N19) closed; with the line shut, Old Sootwick is still reached from the north, as the design wants; the cut is
  a true dead end; the cart's squares are closed and its find open.
- **By the rules alone**, with the entry below put in by hand as a trial (`npm run road -- area=emberwick 20`,
  eight kinds of party, 160 trips; taken out again, nothing committed): every party reached the way out, none got
  stuck, with the powder goblins in it. Of the eight kinds of party, one lost somebody in 20% of its trips and one lost a whole party once in 20; the other six lost nobody, at the Fields' strength (a stand-in). Those walkers kill 10 or 11 of the 20: they do not go up the dead end.
- **Not looked at:** whether a keg is lit, marked and bursts on the road as it does in town; the events one by
  one; anything in Godot; its cost on a phone (it has no look yet).

## What the game cannot do yet

1. **A third way, and a dead end besides.** An area's table holds two roads and one side path. The Heath has a
   road, two side ways and a dead end: one way more than fits. The entry below gives the middle and the west way
   as the two roads and the east way as the side path, and leaves the dead end unnamed: it is open ground all the
   same, and Ironhat's band stands on it. That runs today. Done properly it wants a second side path in the
   table.
2. **Powder goblins on the road.** The kind and its keg are the goblin town's; they ran here without a fault, but
   nobody has watched one on the road in either game.
3. **A named powder goblin.** No powder goblin has had a name before.
4. **No travel circle** in the design; the table asks for one. The entry puts it at I30, beside the way in, 361
   steps from the nearest goblin. (ChatGPT's own candidates, J28 and I24, are for the owner.)
5. **Props:** the tipped cart, the warning line with its rags, burnt trees, thorn, bramble, tall rock, crates and
   broken walls are all there. **A barricade is not:** a fence or the goblins' palisade can stand in. The heather
   is a flower bush in another colour. No new model is needed for a first look.
6. **Narrow side ways:** as on the Rise, the west way would be painted as a road by the web game; Godot can paint
   it as ruts.

## The table entry (a draft for the rules)

For `ROAD_LAYOUTS` in `js/roadtable.js`, with `emberwick: { layout: 'emberwick', foes: … }` in `ROAD_TRIALS`.
Bands count from 0: Old Sootwick's is 1, the lookout's 4, Ironhat's 5.

```js
  emberwick: {
    daylight: true,
    entrance: 'J30',
    circle: 'I30',
    exit: 'J1',
    roads: ['J30 J28 I24 L21 L15 J11 K7 K4 J1', 'I24 F23 D20 D16 F13 E10 H8 K7'],
    width: 200,
    fork: true,
    names: ['scout', 'band.fuse', 'band.cart', 'band.cairn'],
    blocks: [
      ['trees', 'A1', 'H6'], ['rocks', 'A7', 'E8'], ['thicket', 'A9', 'C15'], ['bushes', 'D9', 'D9'],
      ['trees', 'A16', 'A20'], ['cart', 'B18', 'B19'], ['rocks', 'A21', 'C23'], ['thicket', 'A24', 'E26'],
      ['trees', 'A27', 'G30'], ['bushes', 'F25', 'G26'], ['rocks', 'H28', 'H30'], ['fence', 'H10', 'H12'],
      ['thicket', 'G14', 'G15'], ['trees', 'F16', 'I20'], ['bushes', 'H13', 'I15'], ['fence', 'J15', 'J20'],
      ['ruined', 'M1', 'P6'], ['rocks', 'Q1', 'T6'], ['bushes', 'N7', 'Q7'], ['fence', 'R7', 'T7'],
      ['crates', 'Q8', 'Q12'], ['rocks', 'P9', 'P9'], ['trees', 'M11', 'M13'], ['bushes', 'N14', 'N17'],
      ['fence', 'N18', 'N21'], ['rocks', 'O15', 'O20'], ['trees', 'S16', 'T21'], ['thicket', 'Q22', 'T24'],
      ['bushes', 'P23', 'P24'], ['rocks', 'M25', 'O27'], ['trees', 'P25', 'T30'], ['thicket', 'L28', 'O30'],
    ],
    groups: [
      [['powder_goblin', 'K27'], ['goblin', 'L27']],
      [['powder_goblin', 'L16', { named: 'sootwick' }], ['goblin', 'M16'], ['goblin', 'M15'], ['goblin_archer', 'L14']],
      [['hobgoblin', 'D18', { named: 'hauler' }], ['goblin', 'C17'], ['goblin', 'D17']],
      [['goblin', 'K4'], ['powder_goblin', 'J4'], ['goblin', 'L4'], ['goblin_shaman', 'L3'], ['goblin_archer', 'K3']],
    ],
    finds: [['purse', 'I29', -1], ['stolenPouch', 'L13', 1], ['harvestCart', 'D19', 2], ['supply', 'K2', 3]],
    side: {
      name: 'ridge',
      road: 'I24 N23 Q20 Q15 O13 O10 K7',
      width: 120,
      groups: [
        [['goblin_archer', 'Q18', { role: 'lookout' }], ['goblin', 'P18'], ['goblin', 'P19']],
        [['hobgoblin', 'S11', { named: 'ironhat' }], ['goblin', 'R10'], ['goblin_archer', 'S10']],
      ],
      names: ['lookout', 'cut'],
      finds: [['watchSupply', 'R18', 4], ['denGoods', 'S9', 5]],
      horn: { readies: 5 },
      line: { zones: [['K19', 'M19']], readies: 1 },
    },
  },
```

It also needs three lines in `ROAD_NAMED` (`sootwick`, `hauler`, `ironhat`, each of ordinary strength) and wording
for the three names and the bands (`band.fuse`, `band.cairn`, `band.cut`; `band.cart` and `band.lookout` exist).

## ChatGPT's questions for the owner

1. **Names:** keep Emberwick Heath, the ways' names and the three goblins' names, or others?
2. **Powder goblins here,** or only in the goblin town for now?
3. **How hard:** as the Fields, as the Wood, or set after a try on the phone?
4. **The named three:** names alone, one number each changed, or a trick each?
5. **What they carry,** and whether they come back every trip or once.
6. **A travel circle:** none, one at J28, or one at the fork I24?
7. **Where it is entered from:** the Flats, the Wood or either; must it be walked, or is it a choice?
8. **Where its way out leads:** back to the Wood, to another district, or open for now?
9. **The barred cut:** stays shut, opens a back way into the goblin town, or opens only from the town's side?
10. **The events:** every trip or once; only by where one walks, or with something to tap?
11. **Crystals:** ordinary finds, or a reward of the district's own later?
12. **Ground:** flat, slopes to the eye, or only different dressing between trips?

## How the districts join each other and the road

**None of the three joins anything by its design.** Each is one area of 20 by 30 squares with a way in at the
south and a way out at the north, and each leaves both ends to the owner. The zone plan places them: the Rise on
the hill above the Fields, the Flats on the river below the bridge, the Heath below the Wood with its barred cut
towards the goblin town. Today's road is a chain (Fields, Wood, goblin town), and an area on trial is reached by
its own button and leads home. A district that is a side trip off that chain, or a second way into the goblin
town, is something the road's rules do not have yet.

| District        | Ways                                   | Goblins          | Fits today's table             | New to the game                             |
| --------------- | -------------------------------------- | ---------------- | ------------------------------ | ------------------------------------------- |
| Greywatch Rise  | Road, cart loop, a dead end            | 22 (34 as built) | Yes: in the game as a trial    | Nothing                                     |
| Reedwater Flats | Road with two loops, one after another | 21               | Yes: two roads and a side path | The look of a river: reeds, a ferry, boards |
| Emberwick Heath | Road, two side ways, a dead end        | 20               | All but the dead end           | Powder goblins on the road; a barricade     |

## The order I would build them in

1. **Greywatch Rise:** finish what is on trial.
2. **Emberwick Heath:** every event and every prop but one is there already, so it needs no new art and little
   new rule. It is the first place to see powder goblins on the road, and it is the district the plan ties to
   the goblin town.
3. **Reedwater Flats:** its rules fit as they are, but it is a river, and the game has no river to show. That is
   new 3D art, which the art and speed check (`docs/proposals/ART_DIRECTION.md`, section 16) comes before.
4. **The Hush Stones:** not designed yet.
