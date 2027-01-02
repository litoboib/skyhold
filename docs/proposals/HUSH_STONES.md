# The Hush Stones: ChatGPT's fourth district, read and checked

Status: **a design, not built** (the owner, 2 January 2027, in the main session's chat: “Chat has updated the
drive”). Designed by ChatGPT from `docs/handoffs/ROAD_DESIGN_HANDOFF.md`, as step 5 of the zone plan, the last.
**Every name and number is a proposal until the owner decides.** Nothing here is in the game.

## What it is

A ring of standing stones in mist, under the mountains: pale paving, silver grass, cypresses. One area of 20 by 30
squares, as the Fields and the Wood are; in at J30 (south), out at J1 (north). **At I24 the road splits in two**,
and a crossing through the stone ring joins the two halfway up, so a party can change sides once.

| Way                         | Squares                   | Length      | What is on it                                        |
| --------------------------- | ------------------------- | ----------- | ---------------------------------------------------- |
| Pale approach (way in)      | J30 J28 I24               | 612 steps   | Two goblins and a kobold; a loose purse              |
| West road                   | I24 F21 E17 F13 H9 K6     | 2,120 steps | A lookout with a horn and two goblins                |
| East track                  | I24 N23 Q20 Q17 R13 P9 K6 | 2,677 steps | Knotted roots across it, and three goblins in hiding |
| The stone ring (a crossing) | E17 H16 K16 N17 Q17       | 1,232 steps | The Chanter, a shaman, with three goblins            |
| The lost cart (dead end)    | F21 C22 B24 C26           | 763 steps   | A goblin and a kobold by a tipped cart               |
| The saddle (way out)        | K6 K4 J1                  | 516 steps   | The northern watch, five, the largest band           |

By the west 3,248 steps, by the east 3,805; crossing over in the ring 4,640 or 4,878; the cart adds 1,526 there
and back.

- **20 goblins in six bands** (3, 3, 3, 4, 5, 2): 12 goblins, 3 archers, 2 shamans, 1 hobgoblin, 2 kobolds. Only
  kinds the road has today.
- **One named, with ordinary strength:** the Chanter, the shaman in the middle of the ring (K16).
- **Six finds:** a loose purse (I29, free), the lookout's pouch (H11), a lost pack (Q10), the Chanter's beads
  (L15), watch supplies (J2), cart provisions (C26). All but the purse open when their band falls.
- **Three small events:**
  - _The answering horn:_ the archer on the west road (F12) blows a horn for 4 seconds unless felled first; then
    the northern watch is on its guard (the Fields' lookout).
  - _The knotted roots:_ whoever steps on the roots (R13, R14) is held for 2 seconds, and three goblins come out
    of hiding. The inner edge (Q13, Q14) goes round them (the Wood's thorn arch).
  - _Break the chorus:_ **new.** If the Chanter falls before the northern watch has noticed the party, the watch
    is dazed for 2.5 seconds when it does. The daze is the Wood's; tying it to a named goblin's fall is not in the
    game.

## Does it pass

**Yes.** `tools/godot-check/design/district.py` on ChatGPT's own data: 23 checks right, none wrong.

- The sketch agrees with its 32 closed rectangles (342 closed squares, 258 open); the way out is reached; every
  open square, every goblin and every find is reached; no square holds two things; no band is larger than five;
  all six lengths are as stated; every way's width clears closed ground (tightest: the ring's crossing and the
  cart's way, 63 steps from the middle where 60 are needed); the nearest two bands stand 500 steps apart (a goblin
  notices at 130, one on its guard at 195); the nearest goblin to the way in is 300 steps off (champions see
  250).
- The events' ground, looked at separately: the roots' two squares are open, and so is the way round them on
  either side; the cart's corner is a true dead end, the cart's squares closed and its find open; the Chanter
  stands 608 steps from either end of the crossing, so nobody meets the ring by accident.
- **By the rules alone**, with the entry below put in by hand as a trial (`npm run road -- area=hush 20`, eight
  kinds of party, 160 trips; taken out again, nothing committed): every party reached the way out and none got
  stuck. It is harder than the Rise or the Heath at the same stand-in strength (the Fields'): a careless one-star
  party lost somebody in 65% of trips by the roads and 30% by the ring; a careless three-star party in 40% and
  15%; the four careful or mage-led kinds never. How hard it should be is the owner's.
- **Not looked at:** the three events one by one; anything in Godot; its cost on a phone (it has no look yet).
  The new event is not in this run: the rules have no such thing.

## What the game cannot do yet

1. **“Break the chorus”:** a named goblin's fall that dazes another band. One small rule. Without it the ring
   still pays with the Chanter's beads.
2. **A dead end besides a crossing.** An area's table holds two roads and one side path. The Stones have two
   roads, a crossing and a dead end: one way more than fits, as on the Heath. The entry below gives the crossing
   as the side path and leaves the cart's dead end unnamed: it is open ground all the same, and its band stands on
   it. That runs today. Done properly it wants a second side path in the table.
3. **A side path that joins the two roads.** The Briar Walk leaves the road and comes back to it; this one runs
   from the west road to the east track. The rules walked it without a fault; the maps have never drawn one.
4. **No travel circle** in the design, and the zone plan wants none here on purpose (“into the Mist on foot, and
   out again on foot”). The table asks for one; the entry puts it at I30, beside the way in.
5. **The mist.** The design asks for a cool ground colour only, and says so. Mist that hangs in the air over a
   whole area is not in the road's scenes, and the plan already marks it as the part whose cost on a phone nobody
   knows.
6. **Standing stones.** The design scales the tall rock and the mossy stone the game has. That gives rocks, not
   worked stones: on Greywatch Rise the same tall rocks already read as set stones by accident. Real standing
   stones would be new models.

**A thing to know:** this is not the district the zone plan described. The plan's three events were about the
Mist itself (a chant that makes the party see less far, an offering stone, a bank of thick mist to go through or
round). ChatGPT kept to events the road already has, which is what the handoff asked for, so the Stones as
designed play like the other districts with grey light. The plan called it “the district that shows what the Mist
is”.

## The table entry (a draft for the rules)

For `ROAD_LAYOUTS` in `js/roadtable.js`, with `hush: { layout: 'hush', foes: … }` in `ROAD_TRIALS`. Bands count
from 0: the lookout's is 1, the northern watch 2, the Chanter's 3, the three in hiding 4, the cart's 5.

```js
  hush: {
    daylight: true,
    entrance: 'J30',
    circle: 'I30',
    exit: 'J1',
    roads: ['J30 J28 I24 F21 E17 F13 H9 K6 K4 J1', 'I24 N23 Q20 Q17 R13 P9 K6'],
    width: 200,
    fork: true,
    names: ['scout', 'band.lookout', 'band.watch'],
    blocks: [
      ['trees', 'A1', 'H6'], ['rocks', 'A7', 'F9'], ['trees', 'A10', 'D14'], ['rocks', 'A15', 'C19'],
      ['thicket', 'A20', 'B21'], ['trees', 'M1', 'T5'], ['ruined', 'N6', 'N6'], ['rocks', 'O6', 'T6'],
      ['trees', 'P7', 'T7'], ['rocks', 'R8', 'T9'], ['bushes', 'S10', 'T12'], ['thicket', 'T13', 'T14'],
      ['bushes', 'S15', 'T18'], ['trees', 'S19', 'T20'], ['rocks', 'R21', 'T22'], ['trees', 'P23', 'T27'],
      ['rocks', 'L25', 'O27'], ['trees', 'L28', 'T30'], ['rocks', 'A28', 'H30'], ['cart', 'E25', 'F26'],
      ['bushes', 'D23', 'E24'], ['trees', 'E27', 'G27'], ['rocks', 'H18', 'I20'], ['rocks', 'L18', 'M20'],
      ['thicket', 'I21', 'M21'], ['trees', 'J22', 'L22'], ['rocks', 'H13', 'I14'], ['rocks', 'K13', 'L14'],
      ['rocks', 'M13', 'N14'], ['rocks', 'O13', 'P15'], ['trees', 'K9', 'M12'], ['rocks', 'I11', 'J12'],
    ],
    groups: [
      [['goblin', 'J27'], ['goblin', 'K27'], ['kobold', 'K26']],
      [['goblin_archer', 'F12', { role: 'lookout' }], ['goblin', 'G12'], ['goblin', 'G11']],
      [['hobgoblin', 'K3'], ['goblin', 'J3'], ['goblin', 'L3'], ['goblin_shaman', 'K2'], ['goblin_archer', 'L2']],
    ],
    finds: [['purse', 'I29', -1], ['watchSupply', 'H11', 1], ['supply', 'J2', 2]],
    side: {
      name: 'ring',
      road: 'E17 H16 K16 N17 Q17',
      width: 120,
      groups: [
        [['goblin_shaman', 'K16', { named: 'chanter' }], ['goblin', 'J16'], ['goblin', 'K15'], ['goblin', 'L16']],
        [['goblin', 'R11', { role: 'drop' }], ['goblin', 'Q11', { role: 'drop' }], ['goblin_archer', 'R10', { role: 'drop' }]],
        [['goblin', 'B25'], ['kobold', 'C25']],
      ],
      names: ['ring', 'roots', 'cart'],
      finds: [['denGoods', 'L15', 3], ['stolenPouch', 'Q10', 4], ['harvestCart', 'C26', 5]],
      horn: { readies: 2 },
      arch: { zone: ['R13', 'R14'], drops: 4 },
    },
  },
```

It also needs one line in `ROAD_NAMED` (`chanter`, of ordinary strength) and wording for the name and three bands
(`band.watch`, `band.ring`, `band.roots`; `band.lookout` and `band.cart` exist).

## Questions for the owner, with what I would choose

ChatGPT's twelve, in plain words. Each recommendation is mine, and none is decided.

| #   | Question                                                                                  | I would choose                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Names:** keep the Hush Stones, the ways' names and the Chanter?                         | Keep them for a trial. A name is one line of wording and can change any day.                                                         |
| 2   | **Shamans:** one in the ring and one in the northern watch, or the Chanter alone?         | Both, for the first try: shamans are what the plan gave this district. If it proves too hard, the watch's shaman is the one to drop. |
| 3   | **How hard:** as the Wood, or set after a try on the phone?                               | The trials' stand-in strength first, then the phone. By the rules alone it is already the hardest of the four.                       |
| 4   | **The Chanter's fall:** dazes the watch, pays with the beads only, or another trick?      | The daze. It is the one reason to fight in the ring and not walk past, and it is a small rule.                                       |
| 5   | **Finds and coming back:** ordinary finds; the Chanter every trip or once?                | Ordinary finds, and every trip, as Sackfingers and Mother Bramble are part of their bands today.                                     |
| 6   | **A travel circle:** none, at J28, or at the fork I24?                                    | None once it joins the road, as the plan wanted. (The table still needs a square for one.)                                           |
| 7   | **Where it is entered from:** the Wood, Greywatch Rise, or either?                        | Greywatch Rise. The plan's high way runs Fields, the Rise, the Stones, then down into the Wood.                                      |
| 8   | **Where its way out leads:** the edge of town, an existing road, or open for now?         | Down into the Wood, by the same plan. Open while it is a trial.                                                                      |
| 9   | **Must it be walked,** or is it a choice?                                                 | A choice. Wait with the rest until the districts are joined on the map.                                                              |
| 10  | **The events:** every trip or once; only by where one walks, or with something to tap?    | Every trip and by walking alone, as every event on the road works today.                                                             |
| 11  | **Crystals:** ordinary finds, or a reward of the district's own later?                    | Ordinary finds for now.                                                                                                              |
| 12  | **The mist:** a cool ground colour only, a painted veil far off, or an effect in the air? | Colour and a painted veil for a first look. An effect in the air only after it is measured on the phone.                             |

**One more, which ChatGPT did not ask:** should the Stones keep an event about the Mist itself, as the plan had
(seeing less far while the chant lasts)? I would say yes, later: it is the district's point, and it is also the
costliest thing to build, so it should follow a first plain trial, not come before it.

## Where it stands among the four

| District        | Fits today's table             | New to the game                                     |
| --------------- | ------------------------------ | --------------------------------------------------- |
| Greywatch Rise  | Yes: in the game as a trial    | Nothing                                             |
| Emberwick Heath | All but its dead end           | Powder goblins on the road; a barricade             |
| Reedwater Flats | Yes: two roads and a side path | The look of a river: reeds, a ferry, boards         |
| The Hush Stones | All but its dead end           | One small rule; the mist; standing stones (new art) |

**The order I would build them in** stays as in `docs/proposals/EMBERWICK_HEATH.md`, with the Stones last: the
Rise, the Heath, the Flats, the Stones. The Stones' rules are nearly all there, but its look is the least known:
mist and worked stones are new 3D art, which the art and speed check (`docs/proposals/ART_DIRECTION.md`, section 16) comes before.
