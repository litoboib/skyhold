# A record of every death

Status: **decided by the owner, 22 December 2026, and built.** Asked “Shall I record every death the
moment it happens, so nobody who falls can come back?”, you answered “Yes”: as recommended, with the
memories. The two sections at the end say how it was built and tested.

Permadeath is your first rule: the fallen never come back. This page says where the game used to
break that rule and how the gap was closed. Clearing the phone’s browser storage by hand is left
out: it wipes the whole town, and no game in a browser can prevent it.

## What could happen before

**The gap was bigger than we thought.** We knew about a save that fails at the moment of a death. The
common case was much simpler: a battle for the goblin town, a deeper level or the town’s defence
saved nothing until it was over. If the app closed before then, everyone who fell in it was alive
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

## The fix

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
  champion wore follows today’s rules: usually lost with them (one time in four some of it is found),
  and in the town’s defence it goes to the stash.

You can still close the game just before a champion falls in these battles, much as you can tap
Retreat. That undoes no death, so it stays.

## What it must never do

**Kill a living champion by mistake.** When in doubt, the champion lives.

- **A name used twice.** There are only 200 names, so two towns of ten share at least one about four
  times in ten. A name alone therefore never counts. Each town and each champion
  gets a number that is never given again, and both must match. The hero creator also refuses the
  names of the fallen, so two graves never share one memorial.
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
- **If you open the game twice:** the older window says “Skyhold is open in another window” and
  offers “Play here instead”.

The save warning now shows over a battle too, and its button works there.

## Remembering who they were

The day a champion died, the game used to forget most of them. It kept the name, class, wins, weapon,
a kept promise and the level they fell on. Now the memorial also keeps their personality, stars and
looks, up to four friends and four rivals, husband or wife, their own memories, who was with them,
where it was, when, and what killed them. The story (question 7) needs all of these. No screen shows
them yet.

It costs 300 to 500 letters for each champion, so a hundred dead take about 2% of the room, backup
included. The memories are in the town’s own save, not in the death note. Champions who had already
fallen cannot be filled in.

## How it was tested

- Every way to die, with the game closed right after: the dead stay dead, everyone else lives.
- 5,000 random fights and trips in which 5,238 champions fell, closed at a random moment on a phone
  that refuses to save at random. Nobody else died and nobody was buried twice. Nobody came back
  unless both places had refused the note, and then the fight had stopped to say so.
- Every “must never” above, with each letter of a note damaged in turn, and all the old saves we
  keep: nobody lost.
- The real game in a real Chrome, killed outright a third of a second after a death (a battle, the
  town’s defence, a trip, a promotion), then opened again: the dead stay dead.
- 120 seeded battles, trips and promotions played before and after: the same dice, the same endings.
- The messages, on a phone held sideways at 640x360.

## How it is built

- **One place for every death: `js/burial.js`.** Battles and trips call `bury()`. For a death in the
  town itself (the promotion rite, and the tax when it comes) call
  `const lines = die(champion, { L: 0, by: 'tax' })`, then `save()`: the champion is buried, their
  gear goes to the stash, and `lines` names the friends who mourn them. No other file may write the
  list of the fallen (a test checks).
- **A death in a battle** goes on the save at once as `S.slain`, and the end of the battle turns it
  into a grave. If the battle was cut short, the next start does.
- **The notes: `js/deathnote.js`.** Beside the save under `skyhold-deaths`, always 4,096 letters
  long so that it fits even when the storage is full, and in a small database of its own
  (`second` in `js/platform.js`), kept there for at least an hour because Chrome may be a minute or
  more late in storing the save.
- **The numbers** (`S.id`, and `id` on each champion) come from the device’s own dice, not from
  `rand()`. A town or champion without one gets it the next time the town is saved.
  The first time a town from an older version is read, its numbers are made from its saved text, so
  that a start that fails before saving gives the same ones the next time.
- **“Keep playing anyway” after an error at the start** still saves nothing, but now says so, and
  the notes work there too: whoever falls is buried when the game next opens.
- **Someone buried by a note while out on a trip** lies down in it as well, so the game always opens.
- **While no place has taken a death, `RUN.hold` stops every fight.** `js/onewindow.js` stops the
  older window.
- **The save version went from 4 to 5**, so an older copy of the game, which would ignore the notes,
  leaves the town alone.
- **What is left:** a phone that refuses everything and is then closed can still bring someone back,
  and so can clearing the browser’s storage by hand. No game in a browser can prevent either.
