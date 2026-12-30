# The road to the goblin town: moves, layout and props (a survey, 30 December 2026)

Nothing here is built into the game. The pictures are made again with the tools in `tools/godot-check/design/`
(each file's first lines say how): `survey.gd`, `strips.py`, `measure.py`, `walk.gd`, `lookout.py`, `mistmap.py`.

## 1. How everybody moves, worst first

Each class with its starting weapon and each goblin kind, from the game's camera. The tank's Sweeping Slash is left out.

1. **Skills without a move.** In 26 of 36 skills the body stands still and only the effect moves: all of the archer's,
   necromancer's, enhancer's and sabotager's; Ember Bolt, Fireball, Inferno, Repel; Taunt, Shield Wall, Second Wind;
   Cleave, Grit, Blood Thirst; Vanish, Shadow Step, Shadow Clone; Shield Bubble. Only the signal `lunge` starts a blow.
2. **The hit comes before the blow.** Damage and flash are there in the first picture; the hand is furthest forward 0.1 s
   later (goblin), 0.25 s (assassin), 0.4 s (brawler, kobold, hobgoblin).
3. **Kobold and Hobgoblin glide.** A planted foot goes along with 72 to 88 % of the body's speed. They still have the old
   body: nothing in the hand, and their run is their walk.
4. **Nobody flinches** when hit: a flash and a small push only.
5. **The weapon points the wrong way.** The healer's mace points back while the bolt flies; the archer never lifts the bow.
   Shield Bash swings the sword.
6. **Feet too fast at a run.** The usual body's planted foot slips back at about the speed the body goes forward; tank,
   healer and mage at about half that.
7. The Granary Troll, struck down, is still on his feet 1.4 s later (the survey stops there); tank, healer and mage take
   over 1.4 s to go down.

Good as they are: Warchief, Goblin Archer's aimed shot, Shaman's chant, Powder Goblin, Goblin Knight.

**Done on 30 December 2026:** the first two (`scenes/battle/fx.gd`, `scenes/battle/skill_moves.gd`; how: `godot/scenes/effects/README.md`).

## 2. The two areas

- The Fields are bare for whole pictures at a time: the turn to the farm, the stretch before the bend, the farm lane.
- Five bands stand with their leader in a puddle (K15 and H6 in the Fields; J23, F14 and O14 in the Wood).
- Only the farm and the den show why goblins are there.
- At the Wood's fork both ways look the same, and its signpost is half off the picture.

What stands solid must keep to closed ground (`closed.gd`). Where goblins stand, how paths run and what closes ground are
the owner's to decide.

## 3. Eight props

| Prop                              | Why                                                           | Made by     |
| --------------------------------- | ------------------------------------------------------------- | ----------- |
| Goblin lookout (in the game)      | Seen from afar over flat fields; says why a band stands there | Blender     |
| Drag marks and spilled grain (in) | Leads the eye from the road to the goblins; can be walked on  | Blender     |
| Rough planks over puddles (in)    | Gives puddles a use and shows a path that is used             | Blender     |
| Line of pans and bones (in)       | Warns of the den at the fork                                  | Blender     |
| Tipped harvest cart, sheaves (in) | Something to walk to at the turn to the farm                  | Blender     |
| Pot on three sticks (was there)   | The den looks lived in                                        | Blender     |
| Great hollow oak                  | The one tree in the Wood to remember                          | Meshy/Tripo |
| Arch of thorn roots               | Marks the way out of the Wood, toward the goblin town         | Meshy/Tripo |

Prompts for the two:

- _Oak:_ "Ancient dead hollow oak, wide split trunk with a dark opening, thick crooked roots, few bare broken branches, moss
  on one side, dark medieval fantasy, muted browns, game prop, no ground, no leaves, single object."
- _Arch:_ "Natural archway of twisted thorny briar roots growing from two mounds of earth, wide enough for three people
  side by side, dark medieval fantasy, muted browns, game prop, no ground plane, single object."

**In on 30 December 2026** (`tools/godot-check/design/roadprops.py`): the cart at the turn to the farm, in place of the goods
cart (1,968 triangles); the drag marks from it across the road to the first band, painted into the ground picture, so they cost
nothing in a fight; the line on the den's side of the Wood's signpost (1,476); boards over two puddles in each area (84), lower
than the rings and warnings on the floor. The den's fire has had its pot all along.

The lookout sample: 1,958 triangles, one 512 picture, one more draw. The busiest views measured along the way have 34 draws
and 113,000 triangles (Fields), 42 and 119,000 (Wood); the limits are 52 and 132,072. The owner's phone has no time to
spare beside the farmhouse, so nothing goes there. None of the props has been timed on a phone.

## 4. A road map under the Mist (the owner's wish)

The land from above under a sea of mist; what has been reached lies clear, the next place is a shape, the rest is hidden.
In the game it would be one still picture with a moving layer of mist over it, drawn only while the map is open.
