# Skill effects

What is seen when a skill is used. Adding one takes no programming: put the pictures in `art/`, and describe the
effect in `effects.json`.

## Adding an effect, step by step

1. Put the picture (a PNG) into `art/`. Its file name, without `.png`, is how the table calls it.
2. Write a line about it in `art/LICENCES.md`: the file, where it came from, its licence. Without that it does not go in.
3. Open `effects.json` and find the skill. Every skill of the game is there by name. One with only a name keeps
   today's drawn marks.
4. Say what is seen at each moment (a skill has those that fit it):
   - `cast`: at whoever uses the skill
   - `flight`: on the way to the target (for skills that fly or shine across)
   - `hit`: where it lands
   - `stays`: on the ground for as long as the skill works there (burning ground, a snare, a banner)
   - `worn`: on a champion for as long as it works on them (Shield Bubble, Grit, Vigor). Also what gathers round a
     healer who prays (`h:prayer`), a shaman who chants (`g:chanting`) and a boss about to strike (`g:gather`)
   - Ordinary blows have a mark for each way to strike (`a:slash`, `a:back`, `a:hew`, `a:stab`, `a:punch`); which comes when, and
     how the body moves, is `BLOWS` in `godot/scenes/battle/skill_moves.gd`
   - Ordinary shots: each element of a mage, a necromancer, a healer, an enhancer and a sabotager have their own (`a:ember` to
     `a:thorn`, chosen by `shot()` in `effects.gd`); `a:bolt` is for anybody else
   - What is drunk or thrown from the pack has lines too (`p:potion`, `p:tonicS`, …): health wells up from the ground,
     mana comes down from above, and one, two or three rings tell the sizes apart
   - `wide`: once in the middle, for a skill that reaches the whole party
   - `friend`: at each companion it helps
   - `puff`: where a champion vanishes or appears
   - `sure`: only when it struck a sure hit
5. Look at it: the trial's Battle, button Effects.

Each moment is a list of small pictures, all played at once. A moment that is left out keeps today's mark; `"none"`
shows nothing at all.

```json
"hit": [
  { "picture": "shock", "color": "#ffa53a", "till": "#c41e08", "lies": true, "size": 1.5, "grow": 2, "time": 0.4 },
  { "picture": "ember", "color": "#ffeeb0", "count": 8, "size": 0.12, "rise": 1.5, "time": 0.8 }
]
```

| Word                    | What it does                                                                                  | If left out |
| ----------------------- | --------------------------------------------------------------------------------------------- | ----------- |
| `picture`               | One of ours (below), or a file in `art/`, without `.png`                                      | (needed)    |
| `color`                 | Its colour, or `"skill"` for the colour the game gives that shot                              | `"skill"`   |
| `till`                  | The colour it has at its end                                                                  | the same    |
| `size`                  | How wide, in metres (a champion stands about 1.4 high)                                        | 0.5         |
| `reach`                 | Instead of `size`: as wide as the skill reaches (1: exactly; 1.3: a little further)           |             |
| `grow`                  | How many times as large at its end (0.5: it shrinks)                                          | 1           |
| `time`                  | Seconds it lasts, at most 1.5                                                                 | 0.4         |
| `wait`                  | Seconds before it starts                                                                      | 0           |
| `count`                 | How many of them, at most 16                                                                  | 1           |
| `apart`                 | Seconds between one and the next of `count`                                                   | 0           |
| `spread`                | How far they are scattered at the start, in metres                                            | 0           |
| `speed`, `rise`, `fall` | How fast they fly outward and upward (metres a second), and how strongly they drop            | 0           |
| `turn`                  | `"way"`: turned toward the target. `"any"`: each turned at random. `"out"`: along its own way | upright     |
| `spin`                  | Turns a second. With `"swings": true` instead: one swing that wide, like a blade              | 0           |
| `cone`                  | Only toward the target, this part of a full circle (0.25: a quarter)                          | all round   |
| `along`                 | `true`, in `flight`: `count` of them left behind on the way, like a trail of fire             |             |
| `over`                  | Scattered over what the skill reaches (1: all of it). With `"rim": true`: round its rim       |             |
| `ahead`                 | How far in front of the caster, toward the target, in metres                                  | 0           |
| `again`                 | In `stays` and `worn`: comes again and again elsewhere, at most this many seconds later       | stays put   |
| `lands`                 | Falls from its `height` and is down after so many seconds (arrows, stones)                    |             |
| `springs`               | `true`: shoots up out of the ground and sinks back at the end (spikes, hands)                 |             |
| `lean`                  | Turned from the start, as a part of a full turn                                               | 0           |
| `height`                | How high above the ground, in metres                                                          | 0.75, or 0  |
| `lies`                  | `true`: flat on the ground                                                                    | facing us   |
| `stands`                | `true`: stands up from the ground, like a shaft of light                                      |             |
| `stretch`               | `true`, in `flight`: one long ray from the caster to the target; with `lies`, on the ground   |             |
| `follows`               | `true`: goes along with whoever it is on                                                      |             |
| `hot`                   | How white it glows where it is brightest, from 0 to 1                                         | 1           |
| `body`                  | How much it covers what is behind it, from 0 (pure light) to 1. Lets light show on pale sand  | 0.6         |
| `held`                  | `true`: at the end of what they hold. `"trail"`: sparks left behind it. `"edge"`: a ribbon    | at the body |
| `solid`                 | `true`: covers what is behind it (smoke, soot). Otherwise it shines, like light               | shines      |
| `frames`                | How many pictures stand beside each other in one row of the file: played in turn              | 1           |
| `strong`                | How strong, from 0 to 1                                                                       | 1           |

## Our own pictures

All on one sheet, `art/sheet.png`, so that the phone draws them all in one go:

- **On the ground:** `shock` (a wave), `shout` (a wave of voices), `crack`, `scorch`, `swirl`, `web`, `thorns`, and the
  magic circles `sun` (healing), `arcane` (mages), `pact` (curses and the dead), `banner` (war cries and guards).
- **Light and blows:** `burst`, `glow`, `spark`, `streak`, `cut`, `crescent`, `shaft`, `bolt` (lightning, moves).
- **Things:** `fire` (moves), `smoke`, `splash`, `spire` (ice and stone), `orb`, `shield`, `arrow`, `hand`, `wisp`, `bone`,
  `leaf`, `ember`.

The sheet is not looked through like an ordinary picture: red says how light a spot is, green in which order it comes
apart as it goes, blue how much of it is there. The signs in the magic circles are made up, and are no letters of any
people; keep it so (nor six-pointed stars, nor crosses).

## Keeping it quick and readable

At most 128 small pictures at once in a battle (the oldest go first), 16 from one line, none longer than 1.5 seconds (but
for `stays` and `worn`) or wider than 7 metres. A file of your own costs one more drawing each time it is seen. What costs a phone most is large
pictures lying over one another: at most two or three as wide as the skill reaches, the rest small. What is empty in a
picture of ours is not painted: its edges, its corners and the hole of a ring are cut away (`sheet.json` says how much).

A whole skill should be over in about a second. What lies on the ground is drawn under the battle's own marks, so the
red warnings of the enemy lie over all of it, and smoke is drawn behind everything that shines. The warnings must stay easy
to see, so nothing solid and red on the ground.

**Where much is going on at once:** when all together are larger than 60 square metres (`FULL` in `effects.gd`), new
glows, smoke and shafts of light stay away. When what other skills show is larger than 35 (`CROWD`), the rest are fewer
and smaller too, and waves run out less far. So a skill by itself keeps its look.

**The Graphics quality of the settings** counts too, and so does the phone's own stepping down: on Medium three of
four small pictures, on Low two of four, without glows on the ground, smoke, and the shafts of light and magic circles
round a caster. Whom a heal, a shield or a blow reaches shows on every quality. (A phone on Auto begins on Medium.) How often the whole screen is painted over at the worst moment, at 933x704:
Inferno, Choir of Dawn and Taunt together 1.5 on High, 1.2 on Medium, 0.8 on Low; three mages with Inferno and Fireball
2.0, 1.6 and 0.8; the dearest skill alone (Inferno) 1.4 on High; ordinary blows 0.15.

Changing Animations to off in the game's settings shows today's marks instead of effects.

## Looking for pictures

- **Kind:** single shapes on a **transparent** background: glows, sparks, streaks, rings, slashes, smoke, flames, magic
  circles, cracks. White or grey is best, as the table gives the colour, and one picture then serves many skills.
- **Direction:** anything that flies or strikes points to the **right** in the picture.
- **Size:** square, 128 or 256 dots wide. 512 only for something as large as a magic circle. Larger is wasted.
- **Moving ones:** a **sheet**, with 4 to 8 pictures of the same size in **one row** in one file. (Sheets with several
  rows can be cut into one row; send them as they are.) Not GIFs or videos.
- **Licence:** **CC0** ("public domain") only. The page must say so. Keep its address.
- **Not:** black backgrounds, whole scenes, painted people, or effects made as projects for another game engine.

## For programmers

The Sweeping Slash is more than small pictures: `scenes/battle/sweep.gd` moves the sword arm along the half circle, draws
the trail (`sweep.gdshader`), and has the fight stand still for four pictures as it lands. Whoever it strikes, and nothing else, is all white in the first and all black
in the second.
All its times are at the top of that file; check: `tools/godot-check/scenes/sweep.gd`.

**A blow is seen when the arm is there.** The rules strike at once; the number, the flash, the recoil, the health bar, the
sparks, the sound and the fall are held back together until the weapon, the arrow or the bolt is at its mark
(`scenes/battle/fx.gd`: `HITS`, `FLIES`), for ordinary blows, for skills an arm strikes with and for the slash alike. Where
each body's clip begins for that: `STRIKES` in `fighter.gd`, `blow` in `own_moves.gd`; check: `tools/godot-check/scenes/blows.gd`.

**The body moves of skills** are in `scenes/battle/skill_moves.gd`: `POSES` says where the hands are, moment by moment,
and `MOVES` which skill has which. A new skill needs a line there (the same check names those without).

`effects.gd` learns which skill was used from the name over its champion's head (`tag`), and where from the battle's
`fx` marks and signals; the rules know nothing of effects. After a new skill in `js/`:
`node tools/godot-check/scenes/effectlist.mjs` adds its line. The sheet and `sheet.json` (where each picture is on it) are
drawn by `python3 tools/godot-check/scenes/effectart.py` (needs Pillow and numpy). `sheet.png` must stay imported without
loss: squeezed as other pictures are, its three layers run into one another. `blows.gd` checks the table: every skill has
its effects, every picture is there, every word is known, and nothing red and solid lies on the ground.
