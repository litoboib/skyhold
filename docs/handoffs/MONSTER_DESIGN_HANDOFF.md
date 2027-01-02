# Handoff: the monsters of Greywatch Rise and Emberwick Heath

**For:** ChatGPT (design; you drew both districts). **From:** Claude Code (builds the game).
**Date:** 2 January 2027. You need no other file for this job.

## 1. The job

Your two districts are walked today by the same goblins as everywhere else. Design what should
live there:

1. **Two or three new kinds of enemy for each district,** each with one clear trick the player
   must answer.
2. **One mini-boss for each district,** with every attack described exactly.
3. **Where they stand:** for each of your bands, which of today's goblins are replaced by which
   new kind, so each road grows harder as it goes.

Claude Code builds from your design, so rules and numbers must be exact enough to build without
guessing. Do not write code.

## 2. The game in one paragraph

A phone game held sideways, 3D from a high tilted camera. The player leads a party of up to
three champions out of the town of Stonebridge, along roads of goblin bands, to a goblin town
and its warchief. The player steers one champion with a stick and buttons (basic attack, skills,
a dash); the others fight by themselves. The game's name is open; do not invent one.

## 3. What lives on the roads today

Strength is given against an ordinary goblin (health 1, blow 1).

| Kind            | Health | Blow | Its trick, and the answer                                                                                            |
| --------------- | ------ | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Goblin          | 1      | 1    | Small, mean, never alone.                                                                                            |
| Kobold          | 0.6    | 0.7  | Lays a snare ring on the ground and waits behind it. Walk round the ring.                                            |
| Powder goblin   | 0.7    | 1    | Lights the keg on its back and runs at you. Shoot it early, or lead it into its friends. (Goblin town only, so far.) |
| Goblin archer   | 0.65   | 0.6  | Aims along a red line, then shoots hard down it. Step off the line.                                                  |
| Goblin shaman   | 0.75   | 1    | Its chant makes goblins around it hit harder. Break the chant, or kill it first.                                     |
| Hobgoblin       | 1.4    | 1.15 | A bigger, disciplined goblin. No trick.                                                                              |
| Goblin knight   | 1.5    | 1.05 | Its shield stops most of a blow from the front. Go round behind. (Goblin town only.)                                 |
| Goblin warchief | boss   | boss | Wide swings to get behind, a war horn that calls goblins: stop it with a cast-breaking skill.                        |
| Granary Troll   | 6      | 1.4  | A mini-boss in the goblin town.                                                                                      |

**Named goblins today** are about a hobgoblin's strength (1.4 health, 1.15 blow) with one
borrowed trick: Sackfingers (a kobold who runs to his friends when hurt), Mother Bramble (a
shaman with a longer chant), and on Greywatch Rise the stand-ins Longeye (an archer with the
horn) and Deepnose (a kobold).

**Small events the road already has:** a lookout whose horn (4 s) puts the next band on its
guard unless felled first; a scarecrow that is a goblin; a cart whose find opens when its band
falls; a warning line that readies or dazes a band depending on which side it is crossed from.

## 4. Your two districts, as built or checked

**Greywatch Rise** (a trial area in the game now): the road round the broken watchtower, in at
K30, out at J1, with the cart ruts leaving at I22 and rejoining at K8. Its goblins are half
again as tough and hit 1.8 times as hard as the first road's, because it felt too easy. It has
34 goblins. Bands are named: scouts, the tower band, the cart band, the ridge band.

**Emberwick Heath** (checked, not built; it waits for the owner's word): a burnt heath, in at
J30, out at J1, splitting three ways at I24 (Fuse Road, Rutted Hollow, Ragged Ridge) that meet
at K7, with a dead end (the barred cut) to S9. 20 goblins in six bands (2, 4, 3, 3, 5, 3): 10
goblins, 4 archers, 1 shaman, 2 hobgoblins, 3 powder goblins. Named: Old Sootwick (powder
goblin, L16), the Hauler (hobgoblin, D18), Ironhat (hobgoblin, S11). Events: the sack cart, the
cold fuse (rag line K19 to M19), the last horn (archer at Q18).

Keep both layouts as they are. This job changes who stands on them, not the ground.

## 5. How a fight works (what a monster can be made of)

- **A warning, then the blow.** Dangerous attacks show their shape on the ground first: a red
  line, a circle, a cone or a ring. The player steps out; computer-led champions step out too,
  not always in time. Give every such attack its shape, its size in metres, and how long the
  warning lasts (today 0.8 to 2 seconds).
- **Casts can be broken.** A monster that chants or winds up can be interrupted by certain
  champion skills (Shield Bash, Shadow Step, and several path skills). Say for each cast whether
  it can be broken. Bosses' biggest casts should be breakable, with a real cost for missing it.
- **Front and back.** A monster faces its target. A shield can stop blows from the front; some
  champions hit harder from behind.
- **Who it attacks.** Monsters go for whoever threatens them most; the Guardian's Taunt pulls
  them. A monster may ignore this only if its trick says so (for example, one that hunts the
  healer), and then the party must have a way to answer it.
- **Lasting harm that exists:** bleed (loses health every second), poison (a little, for long),
  chill (30% slower), weakness (hits 25% softer), a pin (cannot walk), a slow.
- **Distances:** a goblin notices at about 6.5 metres, on its guard at about 10; champions see
  about 12. Melee reach is about 1.5 metres.

## 6. Rules you must respect (the owner's)

1. **Monsters never heal themselves or each other in a fight** unless you flag it as a question.
   Healing must stay the healer's business.
2. **No monster may bring back the dead,** theirs or ours, and nothing forces the party to
   leave: the party wins or falls.
3. **Every dangerous attack is answerable** by stepping away, breaking a cast, getting behind,
   or killing something first. Nothing is unavoidable damage except ordinary blows.
4. **A party without a healer must be able to win** with care and potions; a party with one
   should find it plainly safer.
5. **Flashes and shakes only on the one struck,** never the whole screen.
6. **At most five in a band;** bands far enough apart that one fight does not wake the next,
   except by a horn or an event you design.
7. **Original work only.** No names, creatures or looks copied from an existing game. No sexual
   content.
8. **No new 3D models are needed for your design to work.** Say which existing body each new
   kind can borrow (goblin, kobold, archer, shaman, hobgoblin, knight, troll, wolf) and what
   would set it apart (size, colour, one prop). A picture idea for a later model is welcome,
   marked as optional.

## 7. What makes a good monster here

- **One trick, one answer,** readable at a glance on a small screen. If it needs two sentences
  to explain, it is two monsters.
- **It belongs to its place.** Greywatch Rise is a watchtower, a ridge and a cart track;
  Emberwick Heath is fire, fuses, ash and hauling.
- **It gives the new champion paths work.** Now being built: an Archer who holds pursuers off
  companions, one who times arrow rains on where a pack will stand, one who must stand still
  and far; an Assassin who breaks casts, one who gets behind, one who wounds. Casters worth
  interrupting, pursuers worth holding, and packs that move are all wanted.
- **It asks something different from what the list in section 3 already asks.**
- **A mini-boss has two or three attacks and one moment of danger,** lasts about 40 to 90
  seconds for a party of three, and should not need more than 6 to 8 times a goblin's health.

## 8. What to hand back

One document (Markdown is best), with for each new kind and each mini-boss:

1. **Name, district, one-line description** (the line shown to the player, under 90 letters).
2. **Strength** against an ordinary goblin: health and blow, as in section 3.
3. **Each attack:** what starts it, the warning's shape, size and length, the damage as a
   multiple of its ordinary blow, what it leaves (bleed, pin...), its waiting time, whether a
   cast can be broken, and the player's answer.
4. **How it moves and whom it chooses.**
5. **The body it borrows,** and what sets it apart.
6. **Placement:** a table per district, band by band (use your own square names), of what
   stands there today and what should stand there, and where the mini-boss is.
7. **Cases to verify:** three or four per kind, with numbers ("warned for 1.2 s; a champion who
   leaves the cone at 1.1 s takes nothing").
8. **Questions for the owner,** numbered, each with your recommended answer. Anything that
   stretches a rule in section 6 must be a question.

If you can also give it as JSON (a list of kinds, each with `id`, `name`, `district`, `hp`,
`atk`, `borrows`, `attacks`, `placement`), that saves building time. It is not required.
