# Greywatch Rise: a trial area

Status: **a trial, asked for by the owner on 1 January 2027** (asked “Shall we build Greywatch Rise first, as a trial
area you can walk on your phone?”, the owner answered “Yeah”). Designed by ChatGPT from
`docs/handoffs/ROAD_DESIGN_HANDOFF.md`. **Every name and number here is a stand-in until the owner decides.** The
rules do not hold this area yet: its look is in the Godot game, and its table entry is below, ready to be put in.

Picture: `docs/looks/first-zone/greywatch-trial.jpg` (the tower and Longeye; the tipped cart; the dig end with
Deepnose and the sleeper; where the dig end leaves the cart ruts).

## What it is

A dry ridge by day. The road splits at I22 round a broken watchtower and a ridge of rock, and meets again at K8.

| Way                | Squares                                           | Length      | What is on it                                    |
| ------------------ | ------------------------------------------------- | ----------- | ------------------------------------------------ |
| Road, by the tower | K30 K27 I25 I22 F20 E17 E14 G11 I9 K8 L6 L4 J2 J1 | 3,533 steps | The watch of four with the horn (Longeye)        |
| Cart ruts (a loop) | I22 M22 P20 P16 M14 L11 K8                        | 2,154 steps | Two bands of three, the tipped cart and its find |
| Dig end (dead end) | P16 R15 R12 R9                                    | 824 steps   | Deepnose and two more, a sleeper, a pouch        |

22 goblins of today's kinds in six bands and a sleeper; five finds; no new models.

The three small events are step 1's, with no new rule: the cart's find opens when its band falls; Longeye's horn
(4 seconds) puts the band on the ridge on its guard; Deepnose, hurt, runs to wake the goblin asleep in the cut.

## What was checked

- **The design, before building** (`tools/godot-check/design/district.py`, on ChatGPT's own data): 23 checks, 0
  wrong. Every open square, monster and find is reached; stretch lengths as stated; road widths clear closed ground;
  the nearest two bands stand 361 steps apart; the nearest monster to the way in is 412 steps off.
- **By the rules alone**, with the entry below put in by hand in place of the Fields (`npm run road -- 20 …`, four
  kinds of party, 80 trips): every party reached the way out, by the road (13 killed) and by the side ways (18
  killed); none got stuck. Nobody fell, at the Fields' strength (a stand-in: how hard is the owner's to say).
- **The look in Godot** (`tools/godot-check/scenes/road.gd`, same stand-in): 11 of 12 checks pass; at most 46 draws
  and 109,012 triangles in a view (52 and 120,719 allowed; the Wood has 46 and 104,687). The twelfth asks for boards
  over puddles, which the Fields and the Wood have and a dry ridge has not: the check needs to know the area.
- The Fields after these changes: 12 checks, 0 wrong, 37 draws and 102,105 triangles, as before.
- **Not done:** nothing was tried on a phone. No test of the web game or the Godot game was run with the area in.

## What was changed from ChatGPT's design

1. **The sleeper (S10) is a band of his own.** In the design he stood in Deepnose's band; by the rules he would
   wake with it and the event would do nothing.
2. **The cart ruts are the area's second road, and the dig end its side path.** Today's table holds two roads and
   one side path, and that is exactly what the Rise has. ChatGPT wanted the ruts narrow (120 steps): Godot paints
   them as a footpath (`ruts` in the area's ground, `ground_paint.gd`); the web game would paint a road.
3. **A travel circle at K29,** beside the way in, as the Fields and the Wood have: the table needs one.
4. **Find kinds are today's:** purse, watch supplies, harvest cart, supplies, stolen pouch.

## The table entry

For `ROAD_LAYOUTS` in `js/roadtable.js`. Bands count from 0: the ridge's band is 4, Deepnose's 5, the sleeper 6.

```js
  // Greywatch Rise (a trial area; ChatGPT's design of 1 January 2027, checked square by square). Every name and number
  // here is a stand-in until the owner decides.
  greywatch: {
    daylight: true,
    entrance: 'K30',
    circle: 'K29',
    exit: 'J1',
    // The road round the broken watchtower, and the cart ruts that leave it at I22 and meet it again at K8.
    roads: ['K30 K27 I25 I22 F20 E17 E14 G11 I9 K8 L6 L4 J2 J1', 'I22 M22 P20 P16 M14 L11 K8'],
    width: 200,
    fork: true,
    blocks: [
      ['rocks', 'A1', 'H3'],
      ['trees', 'A4', 'D10'],
      ['ruined', 'E4', 'I6'],
      ['trees', 'A11', 'B19'],
      ['ruined', 'C12', 'C13'],
      ['campfire', 'C14', 'C14'],
      ['bushes', 'C17', 'C19'],
      ['thicket', 'A20', 'D24'],
      ['rocks', 'A25', 'G30'],
      ['fence', 'E24', 'G24'],
      ['trees', 'H28', 'I30'],
      ['ruined', 'I12', 'J13'],
      ['cart', 'K12', 'K13'],
      ['rocks', 'H14', 'K17'],
      ['bushes', 'G15', 'G17'],
      ['thicket', 'H18', 'M19'],
      ['rocks', 'J20', 'M20'],
      ['bushes', 'L16', 'M17'],
      ['rocks', 'M1', 'T2'],
      ['trees', 'N3', 'T6'],
      ['ruined', 'M8', 'N9'],
      ['rocks', 'O7', 'Q8'],
      ['rocks', 'R7', 'T7'],
      ['rocks', 'P9', 'P14'],
      ['crates', 'O11', 'O12'],
      ['rocks', 'T8', 'T16'],
      ['bushes', 'R17', 'T20'],
      ['trees', 'R21', 'T25'],
      ['fence', 'O24', 'Q25'],
      ['thicket', 'O26', 'T30'],
      ['rocks', 'M26', 'N30'],
    ],
    groups: [
      [
        ['goblin', 'J26'],
        ['goblin', 'I26'],
        ['goblin_archer', 'K25'],
      ],
      // The watch at the tower. Longeye has the horn: blown, the band on the ridge (4) is on its guard.
      [
        ['goblin_archer', 'E14', { role: 'lookout', named: 'longeye' }],
        ['goblin', 'E15'],
        ['goblin', 'E13'],
        ['kobold', 'F14'],
      ],
      [
        ['kobold', 'M22'],
        ['goblin', 'N21'],
        ['goblin_archer', 'O21'],
      ],
      // Those who empty the tipped cart (the closed squares K12 and K13).
      [
        ['goblin', 'K11'],
        ['goblin', 'M11'],
        ['goblin_archer', 'M10'],
      ],
      [
        ['hobgoblin', 'L4'],
        ['goblin', 'K4'],
        ['goblin', 'M5'],
        ['goblin_shaman', 'K3'],
        ['goblin_archer', 'K5'],
      ],
    ],
    finds: [
      ['purse', 'K28', -1],
      ['watchSupply', 'F13', 1],
      ['harvestCart', 'L12', 3],
      ['supply', 'L2', 4],
    ],
    // The dig end: a dead end off the cart ruts, into a cut in the rock.
    side: {
      name: 'dig',
      road: 'P16 R15 R12 R9',
      width: 120,
      groups: [
        [
          ['kobold', 'R12', { named: 'deepnose' }],
          ['kobold', 'R11'],
          ['goblin_archer', 'Q9'],
        ],
        // (By himself, as the goblin in the hay is: he sleeps until Deepnose reaches him.)
        [['goblin', 'S10', 'sleep']],
      ],
      names: ['dig', 'digSleeper'],
      finds: [['stolenPouch', 'R9', 5]],
      flee: { named: 'deepnose', to: 6 },
      horn: { readies: 4 },
    },
  },
```

It also needs, each a stand-in:

- `ROAD_NAMED`: `longeye: { hp: 1.4 / 0.65, atk: 1, size: 1.25 }` and
  `deepnose: { hp: 1.4 / 0.6, atk: 1 / 0.7, size: 1.3 }` (a hobgoblin's health and a goblin's blow, as Sackfingers and
  Mother Bramble).
- Wording: `field.road.named.longeye` “Longeye”, `field.road.named.deepnose` “Deepnose”, `field.road.band.dig`
  “The dig end”, `field.road.band.digSleeper` “Asleep in the cut”. The bands on the two roads take their names by
  their number today (the third would be called the den).
- How strong its goblins are (`ROADS.goblins.foes`), and how a player gets there. A way in from the road map waits
  for the owner's answer on where the Rise joins the road.

## Still the owner's to decide

Names (the Rise, Longeye, Deepnose, the ways); whether the named two keep their tricks; the mix of goblins; how
hard; what they carry and whether they come back each trip; a travel circle of its own; the River Gate; a side
trip or on the way; whether the events repeat; crystals; slopes. None is decided here.
