# Handoff: paths for the Archer and the Assassin

**For:** ChatGPT (design). **From:** Claude Code (builds the game). **Date:** 2 January 2027.
**You do not need any other file to do this job.** Everything you must know is below.

## 1. The job

Design **three paths for the Archer** and **three paths for the Assassin**, in the same form as
the paths already made for the Guardian, the Mage and the healer. A path is a specialisation a
champion chooses at level 15. Claude Code will build from your design, so numbers and rules
must be exact enough to build without guessing.

Optional, only if there is time after both: three paths for the **Brawler**.

## 2. The game in one paragraph

A phone game held sideways, 3D seen from a high tilted camera. The player leads a party of up
to three champions out of the town of Stonebridge, down a road of goblin bands, to a goblin
town and its warchief. One champion is steered by the player with a stick and buttons; the
others fight by themselves. The game's name is still open; do not invent one.

## 3. What already exists (do not redo, do not contradict)

| Class                             | Paths                               | Status                     |
| --------------------------------- | ----------------------------------- | -------------------------- |
| Guardian (tank, sword and shield) | Vanguard, Revenant, Gravewarden     | In the game                |
| Mage                              | Hellbinder, Veilweaver, Storm Thief | In the game                |
| Healer                            | Briarsage, Sun Cantor, Red Doctor   | Designed, to be built next |
| **Archer**                        | none                                | **your job**               |
| **Assassin**                      | none                                | **your job**               |
| Brawler                           | none                                | optional                   |

Names of people already used: Veyra (Veilweaver), Garran Rusk (Storm Thief), Lucan Vey (Red
Doctor). Do not reuse them.

## 4. Rules you must respect (the owner's, not open for change)

1. **There is no mana.** It is being taken out of the game. A skill is limited only by its
   waiting time (cooldown), and by conditions you design (a mark, a count, a position). Do not
   add any other resource bar (no energy, focus, rage, combo points shown as a bar). A small
   count shown on the attack button is fine (the Hellbinder counts chains that way).
2. **Healing in a fight** comes only from a healer's spells, potions, and what a champion's
   _own_ class skill or worn gear gives to _themselves_. An Archer or Assassin path may give a
   small self-heal (the Assassin already has one, "Blood Thirst"). It may **never** heal or
   shield an ally, and a healer must stay worth more than any self-healing. Keep self-healing
   modest and conditional.
3. **Nothing brings back the fallen** and nothing undoes a death. No revive, no "cheat death"
   for allies. (The Guardian has one self-only "refuse death" skill, allowed by the owner as a
   special case. Do not add another without flagging it as a question.)
4. **No retreat.** Nothing that leaves a fight or resets it.
5. **The dash is a movement control, not a skill.** Every champion already has it. Add no
   damage, mark, charge or reset to it. You may describe how it _looks_ for a path.
6. **Flashes and shakes only on the monster struck,** never the whole screen.
7. **Original work only.** Do not copy the names, skills, characters or look of any existing
   game. No sexual content.
8. **Phone first:** six buttons at most (see section 6). Anything that needs careful aiming
   must also work when the computer plays that champion.

## 5. What the two classes are today

These "foundation" skills stay until level 15 and are what a path upgrades from. Waiting times
in seconds.

**Archer** — ranged; quick shots, rarely misses; bow, longbow or crossbow each shoot
differently. Basic attack every 1.2 s.

| Skill         | Wait | What it does                                                                  |
| ------------- | ---- | ----------------------------------------------------------------------------- |
| Volley        | 10   | Rains shots on a group of monsters.                                           |
| Barrage       | 14   | Arrows rain on one spot for 4 seconds. Best on monsters that cannot run.      |
| Pinning Arrow | 9    | A monster cannot walk for 2.5 seconds. Bosses tear free.                      |
| Long Shot     | 8    | One arrow through every monster in a straight line, as far as the first wall. |

**Assassin** — melee; high critical chance, and critical hits that strike harder. Basic attack
every 0.9 s.

| Skill        | Wait | What it does                                                                 |
| ------------ | ---- | ---------------------------------------------------------------------------- |
| Bleed        | 7    | A wound that bleeds 6 seconds. Their next blow on it is a sure critical hit. |
| Finish       | 8    | A blow that hits far harder on a monster below 30% health.                   |
| Vanish       | 14   | Unseen for 3 seconds; monsters lose track; next ordinary blow deals double.  |
| Shadow Step  | 8    | Blinks behind a monster hunting an ally and strikes it. Breaks its cast.     |
| Shadow Clone | 18   | A twin with half their strength fights 10 seconds and draws monsters away.   |
| Blood Thirst | 15   | A blow, then 8 seconds in which 35% of their damage heals themselves.        |

(Brawler, if you do it: Cleave 6, Whirlwind 12, Shoulder Charge 10, Grit 16 "takes 40% less
damage for 4 seconds", Blood Thirst 15.)

## 6. The shape of a path (same as the existing ones)

**Six buttons:** primary (the basic attack), signature, three flexible, ultimate.

**Levels:**

| Level | What opens                                                                               |
| ----- | ---------------------------------------------------------------------------------------- |
| 15    | Choose a path. Passive, rank I. The path's primary, signature and first flexible skills. |
| 18    | An alternate primary.                                                                    |
| 20    | Passive, rank II.                                                                        |
| 22    | A fourth flexible choice.                                                                |
| 26    | A fifth flexible choice.                                                                 |
| 30    | The ultimate.                                                                            |
| 40    | Choose one of two masteries.                                                             |

**Each path has exactly:**

- a name, a one-line theme, a "question the player keeps asking" (example, Hellbinder: "How
  long can I keep them on the hook?"), two or three sentences of identity, and its gear;
- a **weakness** in one sentence (example, Vanguard: "A blow from the side or from behind gets
  past Stand Fast");
- **one passive** with two ranks (level 15 and level 20);
- **nine actions**: 2 primaries, 1 signature, 5 flexible, 1 ultimate;
- **two masteries** (level 40, choose one). A mastery changes how one named skill works; say
  which skill it needs;
- **two sample builds** of six buttons.

**Numbers:** give damage as a share of the champion's attack (write "95% AP"), waiting times in
seconds, lengths in seconds, distances in metres, areas as a radius in metres or a cone in
degrees. Use the reference champion: **level 30, 100 attack, 1,000 health, up to 6 monsters in
a fight, party within 12 metres.** Guide values from the existing paths: a primary does about
90–115% AP every 0.9–1.2 s; a flexible skill 60–240% AP on a 6–20 s wait; an ultimate waits
about 80 s.

**Monsters' armour matters:** 40% of an ordinary blow goes through armour whatever it is. If a
path ignores or breaks armour, say by how much and for how long.

## 7. What makes a good path here

- **One clear decision the player keeps making,** different for each of the three paths of a
  class, and different from the six Guardian and Mage paths (those are about: turning a pack
  away; delaying damage taken; storing bells for a barrier; holding or breaking chains; laying
  a ribbon through a pack; spreading or focusing lightning).
- **A step up, not several times stronger.** A champion on a path should be clearly better than
  one without, but a party must still want a healer.
- **Works on auto.** For every skill, add one line: "By itself the champion uses it when…".
- **Each class's three paths should differ in job,** for example one for single targets and
  bosses, one for packs, one for control or survival. These are examples, not orders.
- **Uses what the class already is:** the Archer's three weapons (bow, longbow, crossbow) and
  range; the Assassin's critical hits, wounds, stealth and getting behind.

## 8. What to hand back

One document (Markdown is best) with, for each of the six paths, the items of section 6 laid
out the same way every time, plus:

1. A **table of all nine actions** per path: id (lowercase_with_underscores, starting with the
   path's name), name, slot, level, wait, exact effect with numbers, and the "by itself" line.
2. **Cases to verify** per path: three or four concrete examples with numbers, such as "at 100
   attack, the third arrow on a pinned monster does 140, not 95".
3. **Questions for the owner,** numbered, each with a recommended answer. Anything that
   stretches a rule in section 4 must be a question, not a quiet assumption.
4. Optional: a **picture idea** for each skill's button in one line (a single object or
   gesture on a dark round button; the owner generates the pictures separately).

If you can also give the same data as JSON (one file per class, a list of paths each with
`path_id`, `name`, `theme`, `question`, `identity`, `gear`, `weakness`, `passive`,
`passive_ranks`, `actions`, `masteries`, `sample_builds`), that saves building time. It is not
required.

## 9. What not to do

- No mana, no new resource bar, no ally healing or shielding, no revive.
- No changes to the Guardian, Mage or healer paths, the dash, the town, or the game's rules.
- No new 3D models or monsters required for a path to work.
- Do not write code.
