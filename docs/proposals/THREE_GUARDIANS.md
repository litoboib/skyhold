# Three Guardians of Stonebridge: concept art

Status: **pictures and ideas, nothing built** (1 January 2027). The owner showed the three tank
concepts made with ChatGPT (Vanguard, Revenant and Gravewarden, which are built:
[SKILLS_FIT.md](SKILLS_FIT.md)) and asked to see Claude's own, as concept art. These are three Guardian
paths that come from the town itself: its lamps, its gate and its promises.

![The three side by side](../looks/guardian-allthree.jpg)

**About the pictures.** They are drawings, not paintings. Claude has no image generator, so each is
put together from shapes in code (section 6). They show who each character is, what they carry and
their colours. Section 5 has words for an image tool, for painted versions in the manner of the
package's pictures.

A path is for any Guardian. Each picture shows one person who walks it.

## 1. The Lamplighter

![The Lamplighter](../looks/guardian-lamplighter.jpg)

> “I count the lamps now. All lit.” (a townsperson at dusk, STORY_LINES.md)

**Who.** An old hand of the night watch, who carries the watch's lantern out through the portal.

**What you see.** A kettle helm with the watch's brass badge, a grey beard, and a long night-blue
watch coat over an iron breastplate. The lantern is set in the middle of his round shield. The pole
for lighting the street lamps is slung on his back, still lit, and an oil flask hangs at his belt. The
sword points down: he is there to see, not to charge. Night blue, iron, brass and lamp amber. Behind
him is a street of Stonebridge at night with every lamp lit.

| Skill          | The idea                                      |
| -------------- | --------------------------------------------- |
| Lamplight      | Always on. Nothing in the light is missed.    |
| Blinding Flash | Breaks a cast from far off.                   |
| All Lamps Lit  | The ultimate. The light reaches twice as far. |

## 2. The Gatekeeper

![The Gatekeeper](../looks/guardian-gatekeeper.jpg)

> “I hit a goblin with a gate hinge. Good hinge. It is back on the gate.” (Brannoc Thorne, blacksmith,
> STORY_LINES.md)

**Who.** The keeper of the town gate, who carries one leaf of it as his shield.

**What you see.** A great helm with a top like a tower and a visor barred like a portcullis. Spiked
shoulder plates, a brass keyhole plate on the chest, a rust-red cloth, and the gate's key at his belt.
The shield is a leaf of the arched gate, as tall as he is: oak boards in an iron frame, three long
hinges, studs, a barred hatch, a ring knocker, spikes along its edge and arrows still stuck in it. The
sword is planted in the ground: he does not step back. Iron grey, oak, rust red and brass. Behind him
is the gate arch with the town's light in it, and goblins at the edges.

| Skill          | The idea                                        |
| -------------- | ----------------------------------------------- |
| Spikes         | Always on. Whoever strikes him is hurt back.    |
| Drop the Gate  | Breaks a cast and pins them in place.           |
| The Gate Holds | The ultimate. He will not fall while it stands. |

## 3. The Oathsworn

![The Oathsworn](../looks/guardian-oathsworn.jpg)

> “I’m counting everyone through the portal. I want the same number coming back.” (the guard at the
> portal, in the game)

**Who.** A sworn bodyguard. She promises to bring one companion home, her ward, and a ribbon ties her
sword hand to the ward's wrist.

**What you see.** No helm, so her ward can always find her: dark hair tied back, a blue band, a scar
through one brow. Plain steel under a cream surcoat, with two linked rings on her chest and on her
shield: two lives, one oath. The wind carries her deep blue cape over her ward like a wing. She holds
the sword upright, the way an oath is sworn. The ward beside her is a healer in a pale hooded robe,
and the ribbon between them glows. Steel, cream and two blues. Behind them is the Mist: fog, dead
trees, crystals and eyes.

| Skill          | The idea                                          |
| -------------- | ------------------------------------------------- |
| The Oath       | Always on. Blows meant for her ward land on her.  |
| Behind Me      | Calls the monsters off her ward.                  |
| In Their Place | The ultimate. She takes the blow that would kill. |

## 4. What a rough trial showed

Before drawing, Claude tried a rough form of each path's always-on skill in copies of the game outside
the project. **None of it is in the game**, none of the other skills was tried, and every number is a
first guess.

- **The goblin town and the road to it:** `npm run paths -- 60 hard`, the yardstick of SKILLS_FIT.md
  (goblins 1.5, 1.75 and 2 times as strong for a Guardian of level 15, 30 and 40, 60 battles a row).
  Below is the mean of its six rows, which luck moves by about 5 points.
- **Single fights in the Mist:** a party of tank, healer and Assassin at 1★, played as a person would,
  560 fights a row.

| Guardian                          | Town and road won, with a healer | With an Archer in the healer's place | Mist fights won | Fallen a fight |
| --------------------------------- | -------------------------------- | ------------------------------------ | --------------- | -------------- |
| No path (today)                   | 61%                              | 17%                                  | 87%             | 0.46           |
| Gatekeeper, health and speed only | 71%                              | 26%                                  | 89%             | 0.41           |
| **Gatekeeper with Spikes**        | **86%**                          | **61%**                              | **93%**         | **0.28**       |
| Lamplighter, health only          | 66%                              | 20%                                  | 88%             | 0.41           |
| **Lamplighter with the light**    | **73%**                          | **39%**                              | **90%**         | **0.35**       |
| Oathsworn, health and speed only  | 67%                              | 24%                                  | 88%             | 0.42           |
| Oathsworn, the Oath as drawn      | 67%                              | 24%                                  | 89%             | 0.37           |
| Oathsworn, the Oath as a bond     | 74%                              | 23%                                  | 91%             | 0.34           |

What was tried, with the second number from level 20:

- **Gatekeeper:** 20% more health, 10% slower. Spikes: a monster that strikes him hand to hand is hurt
  for 30% of his attack (45%), each monster at most once a second.
- **Lamplighter:** 10% more health. The light: near him no shot at a monster misses, and every blow on
  it does 10% more (15%).
- **Oathsworn:** 15% more health, 5% faster. The Oath as drawn: 25% of every blow meant for the ward,
  the frailest companion, lands on her instead (35%). The Oath as a bond: the ward is the healer, or the
  frailest companion where there is none; the ward's heals on her mend 25% more, and the ward's blows
  on a monster that is fighting her hurt 25% more (35%).

What it shows:

1. **Spikes is strong.** The fights end sooner, so fewer fall. For scale, the built three with all
   their skills win 85 to 91% with a healer and 54 to 75% without (SKILLS_FIT.md): Spikes alone puts
   the Gatekeeper among them, so its numbers would have to come down. As with the built paths, a healer
   then matters less: the healer's worth drops from 44 points to 25.
2. **The light helps, most where somebody shoots.** In the Mist with an Archer in the Assassin's place
   the party wins 91% and loses 0.29 a fight, against 87% and 0.44 with the health alone; with a Mage
   97% and 0.09 against 93% and 0.24. An earlier form, monsters' warnings lasting longer, did little
   more than luck does.
3. **The Oath as drawn does nothing that can be measured.** In 168 fights in the Mist, 67 of the 79
   blows that would have killed a companion came after the Guardian had already fallen. Companions die
   once the Guardian is gone, so a Guardian who takes their blows only falls sooner. As a bond it looks
   better with a healer, by 7 points where luck moves one by about 5, and it is the only one of the
   three that makes a healer worth more (from 43 points to 51). The character stands; her first rule
   does not.

Not tried: the other skills, whole trips, and anything past dungeon level 1.

## 5. Words for an image tool

The easiest way is to give the tool the drawn sheet and ask it to paint that character in the manner of
the package's pictures. Or paste these.

- **Lamplighter, full figure.** Dark fantasy, painterly and realistic, plain warm grey backdrop. An
  old night watchman with a grey beard and a drooping moustache, his eyes in the shadow of a brimmed
  iron kettle helm with a small brass badge. A long night-blue watch coat with a short shoulder cape
  over a worn iron breastplate, brown trousers and boots. On his left arm a round steel shield with a
  shuttered brass lantern set in its middle, glowing warm amber and lighting the ground. A long
  lamplighter's pole slung across his back, its small flame still burning. A brass oil flask at the
  belt. A plain sword held point down. Moths round the light. Calm, tired, steady.
- **Gatekeeper, full figure.** The same style and backdrop. A broad, heavy knight in dark iron plate.
  A great helm with a flat crenellated top like a tower and a visor of iron bars like a portcullis,
  ember-orange eyes behind it. Spiked shoulder plates, a brass keyhole plate on the chest, a rust-red
  cloth hanging from the belt, a large brass key at the hip. His shield is plainly one leaf of an
  arched town gate, as tall as he is: oak boards in an iron frame, three long black strap hinges,
  square studs, a small barred hatch, a ring knocker, iron spikes along its outer edge, broken arrows
  stuck in the wood. A broad sword planted point down in front of him, one hand on the pommel.
  Immovable.
- **Oathsworn, full figure with her ward.** The same style and backdrop. A tall woman knight with no
  helmet: brown skin, dark hair tied back, a thin blue headband, a scar through one eyebrow, calm.
  Plain polished steel plate with mail sleeves, a cream surcoat with two linked rings on the chest, a
  deep blue cape blown sideways by the wind. A blue shield with two linked rings, one cream and one
  gold. A longsword held upright in front of her. A glowing sky-blue ribbon runs from her sword hand
  to the wrist of the one she guards: a smaller healer close behind her in a pale hooded robe with a
  green sash, holding a staff with a soft light. Watchful and kind.
- **The three side by side.** Three tall panels. Left: the Lamplighter in a cobbled street at night, a
  row of lit street lamps behind him, a wide pool of amber light from his shield. Middle: the
  Gatekeeper in the arch of the town gate with the portcullis raised, the town's warm light behind
  him, small goblins with spears at the edges. Right: the Oathsworn and her ward in grey fog among
  dead trees and pale crystals, wolf eyes in the fog.

## 6. Drawing them again

`node tools/conceptart/build.js` draws all four into `docs/looks/` (it needs Playwright, as the tests
do). Each character is one file of shapes, `tools/conceptart/lamplighter.js` and so on: change a shape
there and run it again.

## 7. If any of them goes further

- The owner says which, and whether beside the built three or in place of one.
- Its skills then need numbers and the same measuring as SKILLS_FIT.md. The Oathsworn needs a new rule
  first.
- A model, a lantern that lights the street or a gate for a shield is new 3D art: the art and speed
  check (ART_DIRECTION.md, section 16) comes before those.
