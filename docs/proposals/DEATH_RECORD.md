# A record of every death

Status: **decided by the owner, 22 December 2026**: yes, as recommended, with the memories. It is
being built in steps.

Permadeath is your first rule: the fallen never come back. This page says where the game breaks that
rule today and how to close the gap. Clearing the phone’s browser storage by hand is left out: it
wipes the whole town, and no game in a browser can prevent it.

## What can happen today

**The gap is bigger than we thought.** We knew about a save that fails at the moment of a death. The
common case is much simpler: a battle for the goblin town, a deeper level or the town’s defence
saves nothing until it is over. If the app closes before then, everyone who fell in it is alive
again.

| What happens                                                                  | Do the dead return? | On a real phone                                                                                         |
| ----------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------- |
| The app closes during a battle for the goblin town or a deeper level          | **Yes**             | **Likely.** A phone may drop the app during a call, and anyone can do it on purpose                     |
| The app closes while the town is being defended                               | **Yes**             | **Likely**, for the same reasons. The invaders also come again                                          |
| The game hits an error in such a battle and you tap Reload                    | **Yes**             | Rare                                                                                                    |
| The phone goes dead, or the browser crashes, soon after any death             | **Yes**             | Rare. Chrome can be a minute or more late in really storing a save (94 seconds in a test on a computer) |
| The game is open twice, and the other window saved last                       | **Yes**             | Rare by accident, easy on purpose. The game warns you but lets you play on                              |
| The phone refuses to save as someone falls on a trip or in a promotion        | **Yes**             | Very rare. The game uses about 6% of its room, and a trip tries again within 30 seconds                 |
| A fault in the game stops all saving                                          | **Yes**             | Very rare. After an error at the start, “Keep playing anyway” saves nothing and does not say so         |
| The main save is damaged and the backup copy is out of date                   | **Yes**             | Practically never: three things must fail together                                                      |
| The app closes at any moment of a trip into the Mist, and the trip carries on | No                  | Tested on 24 trips with 30 deaths. Each death was saved at once                                         |
| The app updates itself                                                        | No                  | It replaces the game, never the save                                                                    |
| The phone’s clock is changed                                                  | No                  | Tested up to ten years each way                                                                         |

## The fix I recommend

**A death note.** The moment a champion falls, in any way, the game writes one short line: which
town, which champion, how and where. Only then does the fight go on. Each time the game opens, it
reads the notes first. If someone named there is alive in the saved town, they are buried before you
see anything.

- **It is written in two places.** One is room kept free beside the save, so it works even when the
  storage is full. The other is a second kind of storage that confirms each write. In a test on a
  computer it took under a hundredth of a second, and it still had the death when Chrome was killed
  half a second later.
- **One window plays at a time.** If you open the game twice, the older window stops.
- **A note is crossed out** once both the save and its backup show the death.
- **The rest of the unfinished battle is still forgotten**, as now: no loot and no level won. What a
  champion wore is lost with them. In the town’s defence it goes to the stash, as today.

You can still close the game just before a champion falls in these battles, much as you can tap
Retreat. That undoes no death, so it stays.

## What it must never do

**Kill a living champion by mistake.** When in doubt, the champion lives.

- **A name used twice.** There are only 200 names, so two towns of ten share at least one about four
  times in ten. The hero creator also checks a name only against the living, so a new hero can be
  called like someone who fell. A name alone therefore never counts. Each town and each champion
  gets a number that is never given again, and both must match. The hero creator should also refuse
  the names of the fallen: today two such graves would share one memorial.
- **A new town** has a new number, so old notes mean nothing there.
- **A damaged note** is ignored, and the notes beside it still count.
- **Old saves** lose nobody. Their champions get numbers when the game first opens, and until those
  are saved no note can touch them. The old list of the fallen is never used to decide who is dead.
- **It never gives anything back** and cannot be opened, copied or changed from inside the game.

## What you would see

- **Normally:** nothing.
- **After a battle that was cut short:** one message when you return. “Dunor fell before the game
  closed. The town remembers them.”
- **If neither place accepts the note:** the fight stops. “This phone cannot save Dunor’s death.
  Free some space, then tap Try again.” Closing the game at that point can still bring Dunor back.
  If a phone refuses everything, no game can prevent that.
- **If the phone never lets the game save** (some private windows): a clear message at the start,
  and you may play on. There is no saved town to go back to.

Today the save warning is hidden behind the battle, and its Retry button does nothing there.

## Remembering who they were

The day a champion dies, the game forgets most of them. It keeps the name, class, wins, weapon, a
kept promise and the level they fell on. It loses their personality, friends, rivals, husband or
wife, who was with them, where it was and what killed them. The story (question 7) needs all of
these.

Keeping them costs very little: about 330 letters for each champion, so a hundred dead take less
than 1% of the room. Both ideas need the same thing, one place in the code that every death passes
through, so it is cheapest to do them together. These memories belong in the town’s own save, on the
memorial, not in the death note. Champions who have already fallen cannot be filled in.

## A simpler alternative

Save the whole town at each death in every battle, as trips already do, with no separate note. This
closes the two likely gaps and needs no numbers for champions. The rare ones stay: a phone that
dies, a game open twice, a save that is refused. It is a good first step if you want less.

## How it would be tested

- Every way to die, with the game closed right after: the dead stay dead, everyone else lives.
- Thousands of random fights, closed or refused a save at random moments, against a simple list of
  who was seen to fall.
- Every “must never” above, and all the old saves we keep: nobody lost.
- A real browser killed outright just after a death, then opened again.
- The messages, on a small phone held sideways.

## The question

**Should the game write down every death the moment it happens and check those notes each time it
opens, so that a fallen champion can never return, even when the app closes in the middle of a
battle? Yes or no.**

If yes, I would keep the memories too; answer “yes, without the memories” to leave them out. I would
build it before the tax, which adds a new way to die.

## For whoever builds it

- **The two likely gaps:** `dungeonFinish` and `defenseFinish` (`js/raid.js`) are the first to
  record a death (the first through `runResult` in `js/combat.js`), and `js/main.js` does not save a
  hidden page during a battle unless a trip is out. Trips do it right: `buryFallen` in `js/trip.js`.
- **Bury them on the trip too.** If the note removes someone from the town while the trip in the
  save still has them alive, `recoverMist` (`js/mistrecovery.js`) stops with “Missing expedition
  champion” and the game no longer opens.
- **A window that is out of date** (`save()` would answer `changed`) must not write a note: its town
  is no longer the real one.
- **The numbers** must not come from `rand()` (it would change the dice) or from a counter: a town
  that goes back to an older save would give the same number twice. Drop notes that match nobody.
- **The second storage** (IndexedDB, with strict durability) answers a little later, so reading it
  comes before `load()`, with a time limit. Both belong in `js/platform.js`.
- **What killed them** is known in `raidHurtUnit` but not passed to `raidFall` (`js/raidfight.js`).
- **An older copy of the game** ignores the notes, so ship them with a new save version.
- **Chrome’s delay** is its own rule: at most 60 writes and about 10 MB an hour
  (`local_storage_impl.cc`). Putting the app away makes it write early. Safari’s code waits half a
  second.
