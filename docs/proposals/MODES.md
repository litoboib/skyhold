# Two modes: Normal and Hardcore

Status: **decided by the owner, 31 December 2026 and 1 January 2027 (section 7). Being built on the
branch `claude/modes`; not in the game yet.**
On 31 December 2026 you were asked
“Should the game have two modes: Normal, where fallen champions come back, and Hardcore, with
permanent death?” and chose “Two modes, start now” (earlier that day: “I thought we were going to do
permanent death for hardcover mode”, meaning Hardcore). This page says what each mode could be. Your
answers are recorded in section 7.

## The short version

- **Hardcore is today's game, untouched.** The fallen never return, and nothing may ever weaken that.
- **Normal needs one new rule:** what happens to a champion who falls. There are three whole ways to
  do it (section 3). You chose the first: **they wake at the inn, hurt for 3 game days.** One who
  fell in a fight the party won still shares in the win.
- **A fight is the same in both modes.** Whoever falls stays down until the fight is over. Only what
  happens afterwards differs. That keeps one set of monsters and one balance for single fights.
- **The mode belongs to the town and is chosen when the town is founded.** A Normal town may become
  Hardcore. A Hardcore town can never become Normal.
- **Towns that exist today stay Hardcore.** They have lived by that rule, and an upgrade must never
  make the game easier.

## 1. How death works today

This is what Hardcore keeps, word for word.

| Where a champion can die                          | What happens to their gear                                  |
| ------------------------------------------------- | ----------------------------------------------------------- |
| A dungeon battle or the goblin road               | One time in four, some of it is found. Otherwise it is lost |
| Defending the town when the dungeon breaks open   | All of it goes to the stash                                 |
| A trip into the Mist, by a monster or by hunger   | Lost with them, like everything the trip gathered           |
| The promotion rite (a stated chance each attempt) | All of it goes to the stash                                 |

- **The moment someone falls, it is written down** (the death note, DEATH_RECORD.md). Closing the
  app, an old copy of the save or a second window cannot bring them back.
- **The town feels it.** Friends grieve, champions grow afraid and may leave the party, and the hall
  keeps the story of the fallen. A funeral helps the grieving.
- **Crystals carried only come home with a win.**
- **If your own hero falls,** your champions carry on without them.
- **If the last champion is gone** and nothing is left to call another, the town has fallen and you
  start a new one.
- **Not deaths:** dissolving a spare champion into star essence is your own choice. Nobody is ever
  lost over the tax or the jail.

## 2. Hardcore

Today's game, unchanged: every line of section 1. Three promises go with it.

1. **Nothing added for Normal may reach a Hardcore town.** No waking at the inn, no buying back.
2. **No way out.** A Hardcore town cannot become Normal, and no save can be copied, exported,
   imported or kept in a slot. That rule stays for both modes.
3. **Skills that stop a killing blow are not a way back.** You allowed the Revenant's Refuse Death on
   31 December: it works inside a fight, before anyone has fallen.

The skills package (docs/proposals/skills-package, on another branch) says of a Guardian at zero
health: “Follow the normal recovery system. No permanent loss.” That describes Normal. In Hardcore a
Guardian dies like anyone else.

## 3. Normal: three ways it could work

In all three, a champion who falls **stays down for the rest of that fight**. Nobody is raised in the
middle of a battle, so the rule “no healing in combat” stands in both modes, and potions and healers
work exactly as today.

### Option A: they wake at the inn, hurt (recommended)

Whoever falls is carried home and wakes at the inn (or in their own house), **hurt for some days**: I
propose 3. While hurt they cannot fight, work, defend the town or go on a trip. They keep their gear.

### Option B: carried home only if the party wins

If the party wins, the fallen are carried home as in option A. **If the whole party falls, they are
lost for good**, as in Hardcore.

### Option C: bought back with crystals

The fallen wait in the hall. You may bring each one back for crystals, and **the price rises every
time** that champion falls. Whoever is not brought back within some days is gone.

### What each does to the rest of the game

|                                | A: wake hurt                                                  | B: home only with a win                      | C: bought back                                 |
| ------------------------------ | ------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------- |
| **What a fall costs**          | Days without that champion                                    | Days, or the champion on a wipe              | Crystals, more each time                       |
| **Potions**                    | As today: they keep people standing, which saves days         | Worth most: they prevent the wipe            | Worth less: crystals can stand in for them     |
| **Healers**                    | Still the best way to lose no days                            | Still decide whether a party survives        | Must be worth more than the price of a life    |
| **The town's defence**         | Defenders wake hurt. A town with everyone hurt cannot defend  | A lost defence kills the defenders, as today | A lost defence can cost more than the town has |
| **Your own hero**              | Wakes hurt like anyone                                        | Can still be lost on a wipe                  | Can be bought back                             |
| **Crystals and finds carried** | Still lost without a win                                      | Still lost without a win                     | Still lost without a win                       |
| **Grief and fear in town**     | Not needed. A short worry line instead                        | As today after a wipe                        | Grief while they wait in the hall              |
| **“The town has fallen”**      | Cannot happen through deaths                                  | Still possible                               | Possible if you cannot pay                     |
| **How hard the game must be**  | Same monsters as Hardcore. The long game is gentler by itself | Same monsters. Close to Hardcore             | Crystal income must be balanced again          |
| **How much there is to build** | Least                                                         | A little more                                | Most: it touches the whole economy             |

**Why A.** It is the easiest to explain in one sentence. It fits the inn you already planned.
It keeps healers and potions worth having, because every fall costs days. It needs no new numbers for
crystals. B is Hardcore with a softer edge, which makes two modes that feel alike. C lets crystals buy
lives, and then every price in the game has to be weighed against that.

**Three places needed a decision** (your answers, 31 December 2026):

- **The town's defence: breaks come as today.** The clock does not wait for hurt defenders. A town
  may have to defend with whoever is left, and the buildings take the damage if nobody can. (I had
  proposed a pause until the defenders are back; you chose otherwise.)
- **Hunger in the Mist:** they come home hurt and empty-handed.
- **The promotion rite:** the chance of death becomes a chance to be hurt, and the promotion fails.

## 4. When the mode is chosen

- **When a town is founded,** on one clear screen that says what each mode means. Never in the
  middle of a battle or a trip.
- **One way only.** A Normal town may become Hardcore, after a question that says it cannot be
  undone. A Hardcore town never becomes Normal.
- **One town at a time, as today.** The mode is part of the town. To play the other mode you found a
  new town. Keeping a Normal town and a Hardcore town side by side would be two save slots, which
  your rules forbid; it is in the questions in case you want it anyway.
- **Towns that exist today are Hardcore.**

**Telling them apart.** A Hardcore town carries a mark: on the town's name, on the start screen and
in the hall of the fallen. Records (deepest level, days lived, towns before this one) are kept for
each mode by itself. I recommend that Hardcore earns **honour only** (a banner, a title, a frame
round the portrait) and no extra power or loot: more power would make Hardcore easier, which is the
opposite of its point.

## 5. What must never be possible

1. **Turning a Hardcore loss back,** by any path: switching mode, an older copy of the save, a second
   window, closing the app. The death note stays exactly as it is.
2. **Changing Hardcore to Normal.** The change of mode is written down the way a death is, so an old
   copy of the save cannot undo it either.
3. **Moving anything between towns of different modes:** champions, gear, crystals.
4. **Copying saves** in either mode: no export, no import, no slots.
5. **A Normal rule leaking into a fight.** Nobody rises during a battle in either mode.

## 6. What it costs to build and test

- **One gate.** Every death in the game already passes through one place in the rules. Normal is a
  second way through that gate, so the change is narrow. It has to be made in both games (the web
  game and Godot) and compared step by step, as the road was.
- **What it touches:** that gate, the death note, the town's defence, trips, the promotion rite,
  grief and fear, the “town has fallen” screen, the screen where a town is founded, and the wording.
- **The save** gets one new line (the mode). Old towns read as Hardcore.
- **Tests stay on dungeon level 1.** Single-fight balance is shared by both modes and needs no second
  run. The long reports (the 120-day soak, trips, the road) run once for each mode.
- **Size:** A is the smallest. B is A plus the wipe. C is the largest and needs the crystal economy
  weighed again. I have measured none of this; these are estimates from reading the rules.

## 7. Your answers

Answered by your taps in the main session on 31 December 2026 (about 19:25 UTC).

| #   | Question                                 | Your answer                                                     |
| --- | ---------------------------------------- | --------------------------------------------------------------- |
| 1   | What happens to the fallen in Normal?    | **A: they wake at the inn, hurt**                               |
| 2   | How long are they hurt?                  | **3 game days** (about 3 hours with the game open; see below)   |
| 3   | May a Normal town become Hardcore later? | **Yes, one way,** after a warning, and never back (see below)   |
| 4   | How many towns at once?                  | **One, as today**                                               |
| 5   | What does Hardcore earn?                 | **Honour only:** a mark, a banner, its own records              |
| 6   | The town's defence in Normal             | **Breaks come as today** (not my pick: the clock does not wait) |
| 7   | Hunger in the Mist in Normal             | **Home hurt, empty-handed**                                     |
| 8   | The promotion rite in Normal             | **Hurt instead of dead;** the promotion fails                   |
| 9   | Your own hero in Normal                  | **Wakes hurt like anyone**                                      |
| 10  | Newcomers while the hurt fill the inn    | **“With sufficient magic crystals.”** (see below)               |

### Answered on 1 January 2027

The building helper showed you eight points as built (09:16 UTC). You answered (09:23 UTC): **“keep
all as built, but fallen champions share in the win”**.

| #   | Question                                          | Decided                                                              |
| --- | ------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | Is “3 days” 3 game days?                          | **Yes:** about 3 hours with the game open                            |
| 2   | May a Normal town become Hardcore later?          | **Yes,** after a warning, and never back                             |
| 3   | The whole party falls                             | **All wake hurt and keep their gear; the crystals carried are lost** |
| 4   | A champion falls but the party wins: a share?     | **Yes, they share in the win** (your change; it was built as “no”)   |
| 5   | A newcomer's price while others are hurt          | **The usual crystal price**                                          |
| 6   | Is the bed free while they are hurt?              | **Yes,** in the inn's sickroom                                       |
| 7   | Does a tax bill wait until they are up again?     | **Yes**                                                              |
| 8   | Does a fall frighten the others, as a death does? | **No**                                                               |

Asked next whether that share covers the crystals of a won trip into the Mist, you answered (09:29
UTC): **“yes, give them a share of the crystals too”**.

**What “share in the win” is, as built** (as the main session reported it to me; I have not read the
code): in Normal, whoever fell in a fight the party **won** climbs the level, has the win counted, and
gains mood, courage and bonds like the others. They are still hurt for 3 days. On a trip that comes
home, the struck-down get the same share of the crystals. A **lost** fight gives nobody anything.
Hardcore is unchanged: the fallen are dead.

**One reading that is the building helper's, not your words:** a champion who went down from
**hunger** in the Mist still gets no crystals, because your earlier answer for hunger was “home hurt,
empty-handed” (question 7 above). Say so if the share should reach them too.

**Question 10, asked while the rules were being built** (1 January 2027, 01:37 UTC): “In Normal, may
the portal bring newcomers while hurt champions fill the inn?” You answered: **“With sufficient magic
crystals.”** As built: in Normal a hurt champion takes up no bed as far as the portal counts, so
newcomers can still come, and Hardcore is unchanged. The price is the usual one. That reading of
“sufficient” is the building helper's, not your own words: say so if you meant a higher price while
the inn is full of the hurt.
